"""
EPIC 2 — CPN-03: post-redemption card issuance (coupon -> linked card).

When a coupon pass whose config carries a ``linked_card_id`` is redeemed, the
configured card is issued to the redeeming customer: a CustomerPass is
created (one per customer per card), an Enrollment records the
``coupon_redemption`` method, and the issuance is linked to the redemption on
both sides (``Transaction.transaction_data`` and the issued pass's
``pass_data``).

Semantics under test:
 - single-use / multi-use coupon limits gate the redemption itself
 - exactly one pass per (customer, linked card) no matter how many redemptions
 - retries are idempotent (gateway idempotency key + get_or_create)
 - an already-enrolled customer is a no-op (link still recorded)
 - a missing, deleted, inactive or cross-tenant linked card never breaks the
   redemption and never issues anything
 - the wallet/automation redemption path issues the same way
 - QR generation and the wallet enroll notification follow the same
   notification-consent rules as QR self-enrollment
"""

from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4

from apps.cards.models import Card
from apps.customers.models import CustomerPass
from apps.transactions.models import Enrollment, Transaction, TransactionType
from tests.test_rewards_accrual import AccrualBaseTestCase


class LinkedCardIssuanceBase(AccrualBaseTestCase):
    """Coupon + linked-card fixtures."""

    def make_linked_card(self, *, is_active=True, tenant=None, **metadata):
        return Card.objects.create(
            tenant=tenant or self.tenant,
            card_type="stamp",
            name="Tarjeta Lealtad",
            is_active=is_active,
            is_published=True,
            metadata={"stamps_required": 5, "reward_description": "Café gratis", **metadata},
        )

    def make_coupon_pass(self, *, linked_card=None, usage_limit=1, consent=False, customer=None):
        metadata = {
            "discount_type": "percentage",
            "discount_value": 10,
            "usage_limit_per_customer": usage_limit,
        }
        if linked_card is not None:
            metadata.update(
                {
                    "linked_card_id": str(linked_card.id),
                    "linked_card_name": linked_card.name,
                    "linked_card_type": linked_card.card_type,
                }
            )
        card = Card.objects.create(
            tenant=self.tenant,
            card_type="coupon",
            # Card names are unique per tenant; keep fixtures independent.
            name=f"Cupón Test {uuid4().hex[:8]}",
            is_active=True,
            is_published=True,
            metadata=metadata,
        )
        owner = customer or self.customer
        customer_pass = CustomerPass.objects.create(customer=owner, card=card, is_active=True)
        if consent:
            customer_pass.update_pass_data({"notification_consent": True})
        return customer_pass

    def spy_task(self, module, name):
        """Record task enqueues without running them (repo spy convention)."""
        calls: list = []
        original = getattr(module, name)
        setattr(module, name, SimpleNamespace(delay=lambda *a, **k: calls.append((a, k))))
        self.addCleanup(lambda: setattr(module, name, original))
        return calls

    def spy_calls(self, module, name):
        """Record direct calls to a plain function (repo spy convention)."""
        calls: list = []
        original = getattr(module, name)

        def _spy(*args, **kwargs):
            calls.append((args, kwargs))

        setattr(module, name, _spy)
        self.addCleanup(lambda: setattr(module, name, original))
        return calls


class LinkedCardIssuanceTest(LinkedCardIssuanceBase):
    """Redeeming the coupon issues the configured card."""

    def test_redeem_issues_linked_card_and_links_it_to_the_redemption(self):
        linked = self.make_linked_card()
        coupon_pass = self.make_coupon_pass(linked_card=linked)

        result = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))

        self.assertTrue(result.success)
        issued = CustomerPass.objects.get(customer=self.customer, card=linked)
        self.assertTrue(issued.is_active)

        enrollment = Enrollment.objects.get(tenant=self.tenant, customer=self.customer, card=linked)
        self.assertEqual(enrollment.enrollment_method, "coupon_redemption")

        txn = Transaction.objects.get(customer_pass=coupon_pass, transaction_type=TransactionType.COUPON_REDEEMED)
        self.assertEqual(
            txn.transaction_data["linked_card_issued"],
            {
                "card_id": str(linked.id),
                "card_name": linked.name,
                "card_type": linked.card_type,
                "pass_id": str(issued.id),
            },
        )
        self.assertEqual(
            issued.pass_data["issued_from"],
            {
                "coupon_pass_id": str(coupon_pass.id),
                "coupon_card_id": str(coupon_pass.card_id),
                "transaction_id": str(txn.id),
            },
        )

    def test_single_use_coupon_issues_exactly_once(self):
        linked = self.make_linked_card()
        coupon_pass = self.make_coupon_pass(linked_card=linked, usage_limit=1)

        first = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))
        self.assertTrue(first.success)

        second = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))
        self.assertFalse(second.success)

        self.assertEqual(CustomerPass.objects.filter(customer=self.customer, card=linked).count(), 1)
        self.assertEqual(Enrollment.objects.filter(customer=self.customer, card=linked).count(), 1)

    def test_multi_use_coupon_never_duplicates_the_issued_pass(self):
        linked = self.make_linked_card()
        coupon_pass = self.make_coupon_pass(linked_card=linked, usage_limit=2)

        self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))
        self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))

        self.assertEqual(CustomerPass.objects.filter(customer=self.customer, card=linked).count(), 1)
        self.assertEqual(Enrollment.objects.filter(customer=self.customer, card=linked).count(), 1)

    def test_retry_with_idempotency_key_is_idempotent(self):
        linked = self.make_linked_card()
        coupon_pass = self.make_coupon_pass(linked_card=linked)

        first = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"), idempotency_key="retry-1")
        replay = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"), idempotency_key="retry-1")

        self.assertTrue(first.success)
        self.assertTrue(replay.success)
        self.assertTrue(replay.idempotent_replay)
        self.assertEqual(CustomerPass.objects.filter(customer=self.customer, card=linked).count(), 1)
        self.assertEqual(
            Transaction.objects.filter(
                customer_pass=coupon_pass, transaction_type=TransactionType.COUPON_REDEEMED
            ).count(),
            1,
        )

    def test_already_enrolled_customer_is_a_no_op_with_link_recorded(self):
        linked = self.make_linked_card()
        coupon_pass = self.make_coupon_pass(linked_card=linked)
        existing = CustomerPass.objects.create(customer=self.customer, card=linked, is_active=True)

        result = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))

        self.assertTrue(result.success)
        self.assertEqual(CustomerPass.objects.filter(customer=self.customer, card=linked).count(), 1)
        self.assertEqual(Enrollment.objects.filter(customer=self.customer, card=linked).count(), 0)
        txn = Transaction.objects.get(customer_pass=coupon_pass, transaction_type=TransactionType.COUPON_REDEEMED)
        self.assertEqual(txn.transaction_data["linked_card_issued"]["pass_id"], str(existing.id))


class LinkedCardSafetyTest(LinkedCardIssuanceBase):
    """Broken configs never break the redemption and never issue anything."""

    def test_coupon_without_linked_card_issues_nothing(self):
        coupon_pass = self.make_coupon_pass()

        result = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))

        self.assertTrue(result.success)
        self.assertEqual(CustomerPass.objects.filter(customer=self.customer).count(), 1)
        txn = Transaction.objects.get(customer_pass=coupon_pass, transaction_type=TransactionType.COUPON_REDEEMED)
        self.assertNotIn("linked_card_issued", txn.transaction_data)

    def test_missing_linked_card_is_safe(self):
        coupon_pass = self.make_coupon_pass(linked_card=self.make_linked_card())
        # The linked card disappears after the coupon was configured.
        Card.objects.filter(pk=coupon_pass.card.metadata["linked_card_id"]).delete()

        result = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))

        self.assertTrue(result.success)
        self.assertFalse(CustomerPass.objects.exclude(pk=coupon_pass.pk).exists())

    def test_cross_tenant_linked_card_is_never_issued(self):
        other_tenant_linked = self.make_linked_card(tenant=self._other_tenant(), name="Tarjeta Ajena")
        coupon_pass = self.make_coupon_pass()
        # Simulate drifted config (save-time validation would reject this).
        Card.objects.filter(pk=coupon_pass.card_id).update(
            metadata={
                **coupon_pass.card.metadata,
                "linked_card_id": str(other_tenant_linked.id),
                "linked_card_name": other_tenant_linked.name,
                "linked_card_type": other_tenant_linked.card_type,
            }
        )
        coupon_pass.refresh_from_db()

        result = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))

        self.assertTrue(result.success)
        self.assertEqual(CustomerPass.objects.filter(customer=self.customer).count(), 1)

    def test_inactive_linked_card_is_not_issued(self):
        linked = self.make_linked_card(is_active=False)
        coupon_pass = self.make_coupon_pass(linked_card=linked)

        result = self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))

        self.assertTrue(result.success)
        self.assertEqual(CustomerPass.objects.filter(customer=self.customer, card=linked).count(), 0)

    def _other_tenant(self):
        from apps.tenants.models import Tenant

        return Tenant.objects.create(
            name="Otro Negocio",
            email="otro@test.com",
            phone="0888888888",
        )


class LinkedCardWalletPathTest(LinkedCardIssuanceBase):
    """Issuance works on the wallet/automation redemption path too."""

    def test_process_pass_transaction_issues_the_linked_card(self):
        linked = self.make_linked_card()
        coupon_pass = self.make_coupon_pass(linked_card=linked)

        result = coupon_pass.process_transaction("redeem", Decimal("50"))

        self.assertTrue(result["success"])
        self.assertEqual(CustomerPass.objects.filter(customer=self.customer, card=linked).count(), 1)
        self.assertEqual(Enrollment.objects.filter(customer=self.customer, card=linked).count(), 1)


class LinkedCardFulfillmentTest(LinkedCardIssuanceBase):
    """QR generation and the wallet enroll notification follow consent rules."""

    def test_issuance_enqueues_qr_generation(self):
        import apps.customers.tasks as customer_tasks

        qr_calls = self.spy_task(customer_tasks, "generate_qr_for_pass")
        linked = self.make_linked_card()
        coupon_pass = self.make_coupon_pass(linked_card=linked)

        with self.captureOnCommitCallbacks(execute=True):
            self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))

        issued = CustomerPass.objects.get(customer=self.customer, card=linked)
        self.assertEqual([call[0][0] for call in qr_calls], [str(issued.id)])

    def test_enroll_notification_requires_program_optin_and_customer_consent(self):
        import apps.customers.pass_engine.notify as notify_module
        import apps.customers.tasks as customer_tasks

        notify_calls = self.spy_calls(notify_module, "notify_event")
        qr_calls = self.spy_task(customer_tasks, "generate_qr_for_pass")
        linked = self.make_linked_card(
            wallet_settings={
                "notifications": {"onEnroll": {"enabled": True, "header": "Bienvenido", "message": "Tu tarjeta lista"}}
            }
        )

        # No customer consent -> QR only, no wallet notification.
        coupon_pass = self.make_coupon_pass(linked_card=linked)
        with self.captureOnCommitCallbacks(execute=True):
            self.run_gateway(coupon_pass, intent="redeem", amount=Decimal("50"))
        self.assertEqual(len(notify_calls), 0)
        self.assertEqual(len(qr_calls), 1)

        # Consent carries over from the redeemed coupon pass -> notification fires.
        from apps.customers.models import Customer

        other_customer = Customer.objects.create(
            tenant=self.tenant,
            first_name="Luis",
            last_name="Paz",
            email="luis@test.com",
        )
        consented_coupon = self.make_coupon_pass(linked_card=linked, consent=True, customer=other_customer)
        with self.captureOnCommitCallbacks(execute=True):
            self.run_gateway(consented_coupon, intent="redeem", amount=Decimal("50"))
        self.assertEqual(len(notify_calls), 1)
        self.assertEqual(len(qr_calls), 2)

        issued = CustomerPass.objects.get(customer=other_customer, card=linked)
        self.assertTrue(issued.pass_data.get("notification_consent"))

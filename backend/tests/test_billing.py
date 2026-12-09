"""
Loyallia Billing Tests
Tests for Invoice, PaymentMethod, Subscription lifecycle,
plan limits, and trial period behavior.
"""

from datetime import timedelta
from decimal import Decimal

from django.db import IntegrityError
from django.test import TestCase
from django.utils import timezone
from ninja.errors import HttpError

from apps.billing.models import SubscriptionPlan, SubscriptionStatus
from apps.billing.payment_models import Invoice, PaymentMethod, WebhookEvent
from common.plan_enforcement import check_plan_limit
from tests.factories import (
    make_card,
    make_customer,
    make_plan,
    make_subscription,
    make_tenant,
    make_user,
)

# Invoice Model Tests


class InvoiceModelTest(TestCase):
    """Tests for Invoice model."""

    def setUp(self):
        self.tenant = make_tenant()
        self.plan = make_plan(price_monthly=Decimal("75.00"))
        self.subscription = make_subscription(self.tenant, plan=self.plan)

    def test_create_invoice(self):
        invoice = Invoice.objects.create(
            tenant=self.tenant,
            subscription=self.subscription,
            invoice_number="LYL-TEST-00001",
            subtotal=Decimal("75.00"),
            tax_rate=Decimal("0.1500"),
            tax_amount=Decimal("11.25"),
            total=Decimal("86.25"),
            period_start=timezone.now(),
            period_end=timezone.now() + timedelta(days=30),
        )
        self.assertIsNotNone(invoice.id)
        self.assertEqual(invoice.status, Invoice.InvoiceStatus.DRAFT)

    def test_invoice_str(self):
        invoice = Invoice.objects.create(
            tenant=self.tenant,
            subscription=self.subscription,
            invoice_number="LYL-TEST-00002",
            subtotal=Decimal("75.00"),
            tax_amount=Decimal("11.25"),
            total=Decimal("86.25"),
            period_start=timezone.now(),
            period_end=timezone.now() + timedelta(days=30),
        )
        self.assertIn("LYL-TEST-00002", str(invoice))

    def test_generate_invoice_number_sequential(self):
        num1 = Invoice.generate_invoice_number(self.tenant)
        Invoice.objects.create(
            tenant=self.tenant,
            subscription=self.subscription,
            invoice_number=num1,
            subtotal=Decimal("75.00"),
            tax_amount=Decimal("11.25"),
            total=Decimal("86.25"),
            period_start=timezone.now(),
            period_end=timezone.now() + timedelta(days=30),
        )
        num2 = Invoice.generate_invoice_number(self.tenant)
        self.assertNotEqual(num1, num2)

    def test_calculate_amounts(self):
        invoice = Invoice(
            tenant=self.tenant,
            subscription=self.subscription,
            invoice_number="LYL-CALC-00001",
            subtotal=Decimal("100.00"),
            tax_rate=Decimal("0.1500"),
            period_start=timezone.now(),
            period_end=timezone.now() + timedelta(days=30),
        )
        invoice.calculate_amounts()
        self.assertEqual(invoice.tax_amount, Decimal("15.00"))
        self.assertEqual(invoice.total, Decimal("115.00"))

    def test_calculate_amounts_rounding(self):
        invoice = Invoice(
            tenant=self.tenant,
            subscription=self.subscription,
            invoice_number="LYL-ROUND-00001",
            subtotal=Decimal("33.33"),
            tax_rate=Decimal("0.1500"),
            period_start=timezone.now(),
            period_end=timezone.now() + timedelta(days=30),
        )
        invoice.calculate_amounts()
        self.assertEqual(invoice.tax_amount, Decimal("5.00"))
        self.assertEqual(invoice.total, Decimal("38.33"))

    def test_mark_paid(self):
        invoice = Invoice.objects.create(
            tenant=self.tenant,
            subscription=self.subscription,
            invoice_number="LYL-PAID-00001",
            subtotal=Decimal("75.00"),
            tax_amount=Decimal("11.25"),
            total=Decimal("86.25"),
            period_start=timezone.now(),
            period_end=timezone.now() + timedelta(days=30),
        )
        invoice.mark_paid("charge_abc123")
        invoice.refresh_from_db()
        self.assertEqual(invoice.status, Invoice.InvoiceStatus.PAID)
        self.assertEqual(invoice.gateway_charge_id, "charge_abc123")
        self.assertIsNotNone(invoice.paid_at)

    def test_invoice_status_choices(self):
        expected = ["draft", "open", "paid", "void", "uncollectible"]
        actual = [s.value for s in Invoice.InvoiceStatus]
        self.assertEqual(sorted(actual), sorted(expected))

    def test_invoice_currency_default(self):
        invoice = Invoice.objects.create(
            tenant=self.tenant,
            subscription=self.subscription,
            invoice_number="LYL-CURR-00001",
            subtotal=Decimal("75.00"),
            tax_amount=Decimal("11.25"),
            total=Decimal("86.25"),
            period_start=timezone.now(),
            period_end=timezone.now() + timedelta(days=30),
        )
        self.assertEqual(invoice.currency, "USD")


# PaymentMethod Model Tests


class PaymentMethodModelTest(TestCase):
    """Tests for PaymentMethod model."""

    def setUp(self):
        self.tenant = make_tenant()

    def test_create_payment_method(self):
        pm = PaymentMethod.objects.create(
            tenant=self.tenant,
            gateway_token="tok_test123",
            card_brand="Visa",
            card_last_four="4242",
            card_exp_month=12,
            card_exp_year=2027,
        )
        self.assertIsNotNone(pm.id)
        self.assertTrue(pm.is_active)

    def test_display_name(self):
        pm = PaymentMethod.objects.create(
            tenant=self.tenant,
            gateway_token="tok_test456",
            card_brand="Mastercard",
            card_last_four="5555",
        )
        self.assertIn("Mastercard", pm.display_name)
        self.assertIn("5555", pm.display_name)

    def test_str_representation(self):
        pm = PaymentMethod.objects.create(
            tenant=self.tenant,
            gateway_token="tok_test789",
            card_brand="Visa",
            card_last_four="1234",
        )
        self.assertIn("Visa", str(pm))
        self.assertIn("1234", str(pm))

    def test_default_flag(self):
        pm = PaymentMethod.objects.create(
            tenant=self.tenant,
            gateway_token="tok_default",
            is_default=True,
        )
        self.assertTrue(pm.is_default)


# WebhookEvent Model Tests


class WebhookEventModelTest(TestCase):
    """Tests for WebhookEvent idempotency model."""

    def test_create_webhook_event(self):
        event = WebhookEvent.objects.create(
            event_id="evt_123",
            event_type="invoice.paid",
            payload_hash="abc123hash",
        )
        self.assertIsNotNone(event.id)

    def test_unique_event_id(self):
        WebhookEvent.objects.create(
            event_id="evt_dup",
            event_type="invoice.paid",
            payload_hash="hash1",
        )
        with self.assertRaises(IntegrityError):
            WebhookEvent.objects.create(
                event_id="evt_dup",
                event_type="invoice.paid",
                payload_hash="hash2",
            )

    def test_str_representation(self):
        event = WebhookEvent.objects.create(
            event_id="evt_str",
            event_type="subscription.created",
            payload_hash="hash_str",
        )
        self.assertIn("subscription.created", str(event))


# Subscription Lifecycle Tests


class SubscriptionLifecycleTest(TestCase):
    """Tests for subscription status transitions."""

    def setUp(self):
        self.tenant = make_tenant()
        self.plan = make_plan()

    def test_trial_to_active(self):
        sub = make_subscription(
            self.tenant,
            plan=self.plan,
            status=SubscriptionStatus.TRIALING,
            trial_end=timezone.now() + timedelta(days=10),
        )
        sub.activate_paid()
        self.assertEqual(sub.status, SubscriptionStatus.ACTIVE)

    def test_active_to_past_due(self):
        sub = make_subscription(self.tenant, plan=self.plan)
        sub.record_payment_failure("Card declined")
        self.assertEqual(sub.status, SubscriptionStatus.PAST_DUE)

    def test_past_due_to_suspended_after_3_failures(self):
        sub = make_subscription(self.tenant, plan=self.plan)
        for _ in range(3):
            sub.record_payment_failure("Card declined")
        self.assertEqual(sub.status, SubscriptionStatus.SUSPENDED)

    def test_suspend_after_exactly_3_failures(self):
        sub = make_subscription(self.tenant, plan=self.plan)
        sub.record_payment_failure("Error 1")
        self.assertEqual(sub.status, SubscriptionStatus.PAST_DUE)
        sub.record_payment_failure("Error 2")
        self.assertEqual(sub.status, SubscriptionStatus.PAST_DUE)
        sub.record_payment_failure("Error 3")
        self.assertEqual(sub.status, SubscriptionStatus.SUSPENDED)

    def test_cancel_and_execute(self):
        sub = make_subscription(self.tenant, plan=self.plan)
        sub.cancel()
        self.assertTrue(sub.cancel_at_period_end)
        sub.execute_cancellation()
        self.assertEqual(sub.status, SubscriptionStatus.CANCELED)
        self.assertIsNotNone(sub.canceled_at)

    def test_annual_billing_cycle_period(self):
        sub = make_subscription(
            self.tenant,
            plan=self.plan,
            status=SubscriptionStatus.TRIALING,
            billing_cycle="annual",
        )
        sub.activate_paid()
        self.assertEqual(sub.status, SubscriptionStatus.ACTIVE)
        days_diff = (sub.current_period_end - sub.current_period_start).days
        self.assertGreaterEqual(days_diff, 364)


# Plan Limit Tests


class PlanLimitTest(TestCase):
    """Tests for plan limit enforcement per resource."""

    def test_customers_limit(self):
        plan = make_plan(max_customers=5)
        t = make_tenant()
        make_subscription(t, plan=plan)
        for i in range(5):
            make_customer(t, email=f"lim{i}@test.com")
        with self.assertRaises(HttpError):
            check_plan_limit(t, "customers")

    def test_programs_limit(self):
        plan = make_plan(max_programs=2)
        t = make_tenant()
        make_subscription(t, plan=plan)
        make_card(t, name="Card 1")
        make_card(t, name="Card 2")
        with self.assertRaises(HttpError):
            check_plan_limit(t, "programs")

    def test_users_limit(self):
        plan = make_plan(max_users=3)
        t = make_tenant()
        make_subscription(t, plan=plan)
        for _i in range(3):
            make_user(tenant=t, role="STAFF")
        with self.assertRaises(HttpError):
            check_plan_limit(t, "users")


# Trial Period Tests


class TrialPeriodTest(TestCase):
    """Tests for trial period behavior."""

    def test_trial_days_remaining(self):
        t = make_tenant()
        sub = make_subscription(t, status=SubscriptionStatus.TRIALING)
        sub.trial_end = timezone.now() + timedelta(days=7)
        sub.save(update_fields=["trial_end"])
        self.assertGreaterEqual(sub.days_until_trial_end, 6)

    def test_trial_expired_zero_days(self):
        t = make_tenant()
        sub = make_subscription(t, status=SubscriptionStatus.TRIALING)
        sub.trial_end = timezone.now() - timedelta(days=1)
        sub.save(update_fields=["trial_end"])
        self.assertEqual(sub.days_until_trial_end, 0)

    def test_trial_grants_unlimited_access(self):
        t = make_tenant()
        sub = make_subscription(t, status=SubscriptionStatus.TRIALING)
        # C4/H4: Trial limits are finite (500 customers), not infinite
        self.assertEqual(sub.get_limit("customers"), 500)
        self.assertTrue(sub.has_feature("any_feature"))

    def test_trial_is_access_allowed(self):
        t = make_tenant()
        sub = make_subscription(
            t,
            status=SubscriptionStatus.TRIALING,
            trial_end=timezone.now() + timedelta(days=5),
        )
        self.assertTrue(sub.is_access_allowed)

    def test_activate_trial_sets_dates(self):
        t = make_tenant()
        sub = make_subscription(t, status=SubscriptionStatus.ACTIVE)
        sub.activate_trial()
        self.assertEqual(sub.status, SubscriptionStatus.TRIALING)
        self.assertIsNotNone(sub.trial_end)


# Plan AI Level Tests (ai_level ceiling - owner decision 2026-12-08)


class PlanAILevelTest(TestCase):
    """The plan's ai_level is the ceiling for per-role AI modes."""

    def test_ai_level_default_off(self):
        # Field-level default (the make_plan factory deliberately grants
        # "full" so pipeline tests are not gated; direct create shows the
        # real model default).
        plan = SubscriptionPlan.objects.create(name="Plain AI", slug="plain-ai")
        self.assertEqual(plan.ai_level, SubscriptionPlan.AILevel.OFF)

    def test_ai_level_choices(self):
        self.assertEqual(
            {c.value for c in SubscriptionPlan.AILevel}, {"off", "restricted", "full"}
        )


class PlanCatalogAILevelTest(TestCase):
    """Canonical catalog: approved ai_level matrix (2026-12-08)."""

    @classmethod
    def setUpTestData(cls):
        from django.core.management import call_command

        call_command("seed_subscription_plans")

    def test_fixture_ai_levels(self):
        expected = {
            "trial": "full",
            "starter": "off",
            "professional": "restricted",
            "enterprise": "full",
        }
        for slug, level in expected.items():
            plan = SubscriptionPlan.objects.get(slug=slug)
            self.assertEqual(plan.ai_level, level, slug)

    def test_fixture_professional_has_ai_assistant(self):
        plan = SubscriptionPlan.objects.get(slug="professional")
        self.assertIn("ai_assistant", plan.features or [])

    def test_fixture_trial_ai_quota_capped(self):
        plan = SubscriptionPlan.objects.get(slug="trial")
        self.assertEqual(plan.max_ai_queries_month, 200)

    def test_trial_limits_match_catalog(self):
        # TRIAL_LIMITS is the enforcement source for trialing subscriptions;
        # it must not drift from the canonical catalog row.
        from apps.billing.constants import TRIAL_LIMITS

        plan = SubscriptionPlan.objects.get(slug="trial")
        self.assertEqual(TRIAL_LIMITS["ai_queries_month"], plan.max_ai_queries_month)

"""
Regression tests for independent-audit findings in the Redemption Engine.

* HIGH-1 — ``usage_limit_per_customer`` has ONE canonical source shared by
  config validation and enforcement (``redemption_rules`` first, legacy
  ``metadata`` keys as fallback), and the legacy ``coupon_used`` single-use
  flag no longer permanently denies passes with remaining uses.
* HIGH-2 — ``TimeWindowValidator`` localizes naive rule datetimes instead of
  raising ``TypeError`` against the aware ``scanned_at``.
* MEDIUM-4 — numeric inputs are bounded at the API schema, command and
  context layers (no negative / non-finite amounts, no out-of-range quantity).
* LOW-3 — the ``transact_v2`` response carries the full
  ``RedemptionResult.to_api_response()`` contract (``spent_amount`` /
  ``total_count`` / ``denial_reasons`` / ``rules_evaluated`` included).
* LOW-4 — gateway denials keep their human-readable message.
* LOW-7 — idempotent replays preserve ``spent_amount`` / ``total_count`` /
  ``message_code``.
* LOW-8 — a stamp scan crossing several thresholds banks every earned reward
  instead of capping at one.
"""

from decimal import Decimal
from typing import Any, cast

from django.test import TestCase
from django.utils import timezone
from pydantic import ValidationError

from apps.cards.models import CardType
from apps.customers.models import CustomerPass
from apps.redemption.api import ScanTransactIn
from apps.redemption.command import MAX_TRANSACTION_QUANTITY, RedemptionCommand
from apps.redemption.context import RedemptionContext
from apps.redemption.gateway import RedemptionGateway
from apps.redemption.idempotency import check as idempotency_check
from apps.redemption.idempotency import clear as idempotency_clear
from apps.redemption.idempotency import store as idempotency_store
from apps.redemption.result import RedemptionResult
from apps.redemption.strategies.registry import get_strategy
from tests.factories import (
    make_card,
    make_customer,
    make_customer_pass,
    make_staff,
    make_tenant,
)


class CouponUsageLimitEnforcementTest(TestCase):
    """HIGH-1: configured per-customer limits are honored from either store."""

    def setUp(self):
        self.tenant = make_tenant()
        self.customer = make_customer(self.tenant)
        self.gateway = RedemptionGateway()

    def redeem(self, customer_pass):
        command = RedemptionCommand(
            tenant_id=str(self.tenant.id),
            qr_code=customer_pass.qr_code,
            intent="redeem",
            scanned_at=timezone.now(),
        )
        return self.gateway.process(command, self.tenant)

    def test_metadata_limit_allows_configured_uses_then_denies(self):
        """limit=3 stored ONLY in metadata: 3 uses pass, the 4th is denied.

        Before the fix enforcement only read ``redemption_rules``, so a
        metadata limit was silently enforced as unlimited.
        """
        card = make_card(
            self.tenant,
            card_type=CardType.COUPON,
            metadata={"usage_limit_per_customer": 3},
        )
        customer_pass = make_customer_pass(self.customer, card)

        for _ in range(3):
            result = self.redeem(customer_pass)
            self.assertTrue(result.success)

        result = self.redeem(customer_pass)
        self.assertFalse(result.success)
        self.assertIn("usage_limit_exceeded", result.denial_reasons)

    def test_limit_one_stays_single_use(self):
        """limit=1: the second use is denied (count-based)."""
        card = make_card(
            self.tenant,
            card_type=CardType.COUPON,
            metadata={"usage_limit_per_customer": 1},
        )
        customer_pass = make_customer_pass(self.customer, card)

        self.assertTrue(self.redeem(customer_pass).success)
        result = self.redeem(customer_pass)
        self.assertFalse(result.success)
        self.assertIn("usage_limit_exceeded", result.denial_reasons)

    def test_limit_one_honors_legacy_coupon_used_flag(self):
        """limit=1: a legacy pass flagged coupon_used is denied without
        any counted transaction (pre-engine single-use semantics)."""
        card = make_card(
            self.tenant,
            card_type=CardType.COUPON,
            metadata={"usage_limit_per_customer": 1},
        )
        customer_pass = make_customer_pass(self.customer, card, pass_data={"coupon_used": True})

        result = self.redeem(customer_pass)
        self.assertFalse(result.success)
        self.assertIn("usage_limit_exceeded", result.denial_reasons)

    def test_legacy_flag_does_not_deny_when_uses_remain(self):
        """HIGH-1 regression: coupon_used=True used to deny FOREVER even when
        the configured limit still allowed remaining uses."""
        card = make_card(
            self.tenant,
            card_type=CardType.COUPON,
            metadata={"usage_limit_per_customer": 3},
        )
        customer_pass = make_customer_pass(self.customer, card, pass_data={"coupon_used": True})

        result = self.redeem(customer_pass)
        self.assertTrue(result.success)
        self.assertEqual(result.remaining_uses, 2)

        self.assertTrue(self.redeem(customer_pass).success)
        self.assertTrue(self.redeem(customer_pass).success)
        result = self.redeem(customer_pass)
        self.assertFalse(result.success)
        self.assertIn("usage_limit_exceeded", result.denial_reasons)

    def test_rules_limit_takes_precedence_over_metadata(self):
        """redemption_rules is the engine's canonical store and wins."""
        card = make_card(
            self.tenant,
            card_type=CardType.COUPON,
            metadata={"usage_limit_per_customer": 1},
            redemption_rules={"usage_limit_per_customer": 2},
        )
        customer_pass = make_customer_pass(self.customer, card)

        self.assertTrue(self.redeem(customer_pass).success)
        self.assertTrue(self.redeem(customer_pass).success)
        self.assertFalse(self.redeem(customer_pass).success)


class TimeWindowNaiveDatetimeTest(TestCase):
    """HIGH-2: naive rule datetimes must not crash rule evaluation."""

    def setUp(self):
        self.tenant = make_tenant()
        self.customer = make_customer(self.tenant)
        self.gateway = RedemptionGateway()

    def redeem(self, customer_pass):
        command = RedemptionCommand(
            tenant_id=str(self.tenant.id),
            qr_code=customer_pass.qr_code,
            intent="redeem",
            scanned_at=timezone.now(),
        )
        return self.gateway.process(command, self.tenant)

    def test_naive_valid_from_in_future_denies_without_type_error(self):
        """A naive ISO datetime used to raise TypeError (naive vs aware
        comparison) and surfaced as a 500 instead of a clean denial."""
        card = make_card(
            self.tenant,
            card_type=CardType.COUPON,
            metadata={"usage_limit_per_customer": 5},
            redemption_rules={"valid_from": "2099-01-01T00:00:00"},
        )
        customer_pass = make_customer_pass(self.customer, card)

        result = self.redeem(customer_pass)
        self.assertFalse(result.success)
        self.assertIn("time_window_invalid", result.denial_reasons)

    def test_naive_valid_until_in_past_denies_without_type_error(self):
        card = make_card(
            self.tenant,
            card_type=CardType.COUPON,
            metadata={"usage_limit_per_customer": 5},
            redemption_rules={"valid_until": "2020-01-01T00:00:00"},
        )
        customer_pass = make_customer_pass(self.customer, card)

        result = self.redeem(customer_pass)
        self.assertFalse(result.success)
        self.assertIn("time_window_invalid", result.denial_reasons)

    def test_naive_valid_from_in_past_allows(self):
        card = make_card(
            self.tenant,
            card_type=CardType.COUPON,
            metadata={"usage_limit_per_customer": 5},
            redemption_rules={"valid_from": "2020-01-01T00:00:00"},
        )
        customer_pass = make_customer_pass(self.customer, card)

        self.assertTrue(self.redeem(customer_pass).success)


class NumericInputBoundsTest(TestCase):
    """MEDIUM-4: amount/quantity are bounded at every engine entry point."""

    def setUp(self):
        self.tenant = make_tenant()
        self.customer = make_customer(self.tenant)
        self.card = make_card(self.tenant, card_type=CardType.COUPON)
        self.customer_pass = make_customer_pass(self.customer, self.card)

    def test_command_rejects_negative_amount(self):
        with self.assertRaises(ValueError):
            RedemptionCommand(tenant_id="t", qr_code="q", amount=Decimal("-1"))

    def test_command_rejects_non_finite_amount(self):
        with self.assertRaises(ValueError):
            RedemptionCommand(tenant_id="t", qr_code="q", amount=Decimal("NaN"))
        with self.assertRaises(ValueError):
            RedemptionCommand(tenant_id="t", qr_code="q", amount=Decimal("Infinity"))

    def test_command_rejects_out_of_range_quantity(self):
        with self.assertRaises(ValueError):
            RedemptionCommand(tenant_id="t", qr_code="q", quantity=0)
        with self.assertRaises(ValueError):
            RedemptionCommand(tenant_id="t", qr_code="q", quantity=MAX_TRANSACTION_QUANTITY + 1)

    def test_context_rejects_negative_amount(self):
        """Internal callers build RedemptionContext without a command."""
        with self.assertRaises(ValueError):
            RedemptionContext(
                tenant=self.tenant,
                customer_pass=self.customer_pass,
                card=self.card,
                amount=Decimal("-5"),
                quantity=1,
                staff_id=None,
                location_id=None,
                scanned_at=timezone.now(),
                intent="redeem",
            )

    def test_api_schema_rejects_out_of_bounds_input(self):
        with self.assertRaises(ValidationError):
            ScanTransactIn(qr_code="x", amount=-1)
        with self.assertRaises(ValidationError):
            ScanTransactIn(qr_code="x", amount=float("nan"))
        with self.assertRaises(ValidationError):
            ScanTransactIn(qr_code="x", quantity=0)
        with self.assertRaises(ValidationError):
            ScanTransactIn(qr_code="x", quantity=MAX_TRANSACTION_QUANTITY + 1)


class TransactResponseContractTest(TestCase):
    """LOW-3: the v2 response must expose the full result contract."""

    def test_transact_v2_response_carries_full_result_contract(self):
        from apps.redemption.api import transact_v2
        from tests.redemption_fixtures import _FakeRequest, _prepare_qr

        tenant = make_tenant()
        card = make_card(tenant, card_type=CardType.CASHBACK)
        customer_pass = make_customer_pass(make_customer(tenant), card)
        qr = _prepare_qr(customer_pass)
        request = _FakeRequest(tenant, make_staff(tenant))

        response = transact_v2(request, ScanTransactIn(qr_code=qr, amount=80, intent="earn"))

        self.assertTrue(response["success"])
        for key in (
            "transaction_id",
            "spent_amount",
            "total_count",
            "denial_reasons",
            "rules_evaluated",
            "new_state",
            "field_keys",
            "idempotent_replay",
        ):
            self.assertIn(key, response)
        self.assertIsNotNone(response["spent_amount"])


class GatewayDenialMessageTest(TestCase):
    """LOW-4: _deny used to drop its human-readable message entirely."""

    def test_pass_not_found_denial_keeps_message(self):
        tenant = make_tenant()
        gateway = RedemptionGateway()
        command = RedemptionCommand(tenant_id=str(tenant.id), qr_code="missing-qr", intent="redeem")

        result = gateway.process(command, tenant)

        self.assertFalse(result.success)
        self.assertIn("pass_not_found", result.denial_reasons)
        self.assertEqual(len(result.rules_evaluated), 1)
        self.assertEqual(result.rules_evaluated[0]["rule_code"], "pass_not_found")
        self.assertTrue(result.rules_evaluated[0]["message"])


class IdempotentReplayFieldsTest(TestCase):
    """LOW-7: replays must return the same fields as the original result."""

    def test_replay_preserves_spent_total_and_message_code(self):
        tenant_id = "tenant-1"
        key = "replay-fields-1"
        idempotency_clear(tenant_id, key)
        original = RedemptionResult(
            success=True,
            transaction_id="txn-1",
            transaction_type="cashback_earned",
            pass_updated=True,
            message_code="TRANSACTION_RECORDED",
            spent_amount="12.50",
            total_count="4",
        )

        idempotency_store(tenant_id, key, original)
        cached = idempotency_check(tenant_id, key)

        self.assertIsNotNone(cached)
        self.assertEqual(cached["spent_amount"], "12.50")
        self.assertEqual(cached["total_count"], "4")
        self.assertEqual(cached["message_code"], "TRANSACTION_RECORDED")
        # The replay builds a full result without missing-field defaults.
        replay = RedemptionResult(**cast("dict[str, Any]", cached))
        self.assertEqual(replay.spent_amount, "12.50")
        idempotency_clear(tenant_id, key)


class StampMultiRewardTest(TestCase):
    """LOW-8: every crossed threshold banks a reward, not just the first."""

    def setUp(self):
        self.tenant = make_tenant()
        self.customer = make_customer(self.tenant)
        self.card = make_card(
            self.tenant,
            card_type=CardType.STAMP,
            metadata={"stamps_required": 10, "reward_description": "Free coffee"},
        )
        self.customer_pass = make_customer_pass(self.customer, self.card)

    def make_context(self, intent, quantity=1):
        return RedemptionContext(
            tenant=self.tenant,
            customer_pass=self.customer_pass,
            card=self.card,
            amount=Decimal("0"),
            quantity=quantity,
            staff_id=None,
            location_id=None,
            scanned_at=timezone.now(),
            intent=intent,
        )

    def test_scan_crossing_two_thresholds_banks_two_rewards(self):
        result = get_strategy("stamp", "earn").execute(self.make_context("earn", quantity=25))
        self.assertTrue(result.success)
        self.assertTrue(result.reward_earned)

        self.customer_pass.refresh_from_db()
        self.assertEqual(self.customer_pass.pass_data.get("rewards_pending"), 2)
        self.assertEqual(self.customer_pass.stamp_count, 5)

    def test_both_pending_rewards_can_be_redeemed(self):
        get_strategy("stamp", "earn").execute(self.make_context("earn", quantity=25))

        self.customer_pass.refresh_from_db()
        result = get_strategy("stamp", "redeem").execute(self.make_context("redeem"))
        self.assertTrue(result.success)
        self.customer_pass.refresh_from_db()
        self.assertEqual(self.customer_pass.lifecycle_state, CustomerPass.LifecycleState.REWARD_READY)
        self.assertEqual(self.customer_pass.pass_data.get("rewards_pending"), 1)

        result = get_strategy("stamp", "redeem").execute(self.make_context("redeem"))
        self.assertTrue(result.success)
        self.customer_pass.refresh_from_db()
        self.assertEqual(self.customer_pass.lifecycle_state, CustomerPass.LifecycleState.ACTIVE)

        result = get_strategy("stamp", "redeem").execute(self.make_context("redeem"))
        self.assertFalse(result.success)
        self.assertIn("reward_not_ready", result.denial_reasons)

    def test_single_threshold_keeps_legacy_pass_shape(self):
        """One earned reward must not introduce new pass fields (the
        field_keys contract of single-reward passes is asserted elsewhere)."""
        result = get_strategy("stamp", "earn").execute(self.make_context("earn", quantity=10))
        self.assertTrue(result.success)
        self.customer_pass.refresh_from_db()
        self.assertNotIn("rewards_pending", self.customer_pass.pass_data)

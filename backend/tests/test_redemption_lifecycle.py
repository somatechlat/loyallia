"""
EPIC 1 — Redemption lifecycle on live transactions.

Redeeming a reward works at the scanner/API with correct state transitions,
balances, transaction history, and reward re-arming for the next cycle:

 - stamp cards: REWARD_READY -> ACTIVE on redeem (multi-threshold banking
   keeps the pass REWARD_READY until the last pending reward is used), and
   the counter re-arms toward the next reward
 - points/cashback cards: earn credits, burn them against purchases with the
   configured minimum redemption, insufficient balance is denied
 - coupons: usage limits (single-use and multi-use) are enforced per
   customer and the remaining-uses signal drives the scanner UI
"""

from decimal import Decimal

from apps.customers.models import CustomerPass
from apps.transactions.models import Transaction, TransactionType
from tests.test_rewards_accrual import TIER_LADDER, AccrualBaseTestCase


class StampLifecycleTest(AccrualBaseTestCase):
    """Stamp cards: earn -> ready -> redeem -> re-arm."""

    def test_full_cycle_rearms_for_next_reward(self):
        customer_pass = self.make_stamp_pass(stamps_required=5)

        earn = self.run_gateway(customer_pass, intent="earn", quantity=5, amount=Decimal("50"))
        self.assertTrue(earn.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.lifecycle_state, CustomerPass.LifecycleState.REWARD_READY)

        redeem = self.run_gateway(customer_pass, intent="redeem")
        self.assertTrue(redeem.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.lifecycle_state, CustomerPass.LifecycleState.ACTIVE)
        self.assertEqual(customer_pass.stamp_count, 0)

        # Second cycle: stamps accrue toward the next reward again.
        earn_again = self.run_gateway(customer_pass, intent="earn", quantity=5, amount=Decimal("50"))
        self.assertTrue(earn_again.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.lifecycle_state, CustomerPass.LifecycleState.REWARD_READY)

        # History records both cycles in order.
        types = list(
            Transaction.objects.filter(customer_pass=customer_pass)
            .order_by("created_at")
            .values_list("transaction_type", flat=True)
        )
        self.assertEqual(
            types,
            [
                TransactionType.STAMP_EARNED,
                TransactionType.STAMP_REDEEMED,
                TransactionType.STAMP_EARNED,
            ],
        )

    def test_redeem_without_ready_reward_is_denied(self):
        customer_pass = self.make_stamp_pass(stamps_required=5)

        result = self.run_gateway(customer_pass, intent="redeem")

        self.assertFalse(result.success)
        self.assertIn("reward_not_ready", result.denial_reasons)
        self.assertFalse(
            Transaction.objects.filter(
                customer_pass=customer_pass,
                transaction_type=TransactionType.STAMP_REDEEMED,
            ).exists()
        )

    def test_multi_threshold_banking_keeps_pass_ready_until_last_redeem(self):
        """A bundle scan can unlock several rewards; each redeem consumes one."""
        customer_pass = self.make_stamp_pass(stamps_required=5)

        # 12 stamps = 2 rewards banked, 2 stamps kept as remainder.
        self.run_gateway(customer_pass, intent="earn", quantity=12, amount=Decimal("120"))
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.lifecycle_state, CustomerPass.LifecycleState.REWARD_READY)
        self.assertEqual(customer_pass.pass_data.get("rewards_pending"), 2)
        self.assertEqual(customer_pass.stamp_count, 2)

        first = self.run_gateway(customer_pass, intent="redeem")
        self.assertTrue(first.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.lifecycle_state, CustomerPass.LifecycleState.REWARD_READY)
        self.assertEqual(customer_pass.pass_data.get("rewards_pending"), 1)

        second = self.run_gateway(customer_pass, intent="redeem")
        self.assertTrue(second.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.lifecycle_state, CustomerPass.LifecycleState.ACTIVE)

        # The remainder (2 stamps) carries over into the next cycle.
        self.run_gateway(customer_pass, intent="earn", quantity=3, amount=Decimal("30"))
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.lifecycle_state, CustomerPass.LifecycleState.REWARD_READY)


class CashbackLifecycleTest(AccrualBaseTestCase):
    """Points/cashback cards: earn credits, burn them, keep the history."""

    def test_earn_then_burn_records_history_and_balances(self):
        customer_pass = self.make_cashback_pass(tiers=TIER_LADDER, total_spent=Decimal("0"))

        earn = self.run_gateway(customer_pass, intent="auto", amount=Decimal("200"))
        self.assertTrue(earn.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("20.00"))

        redeem = self.run_gateway(customer_pass, intent="redeem", amount=Decimal("15"))
        self.assertTrue(redeem.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("5.00"))
        self.assertEqual(redeem.new_balance, "5.00")

        types = list(
            Transaction.objects.filter(customer_pass=customer_pass)
            .order_by("created_at")
            .values_list("transaction_type", flat=True)
        )
        self.assertEqual(types, [TransactionType.CASHBACK_EARNED, TransactionType.CASHBACK_REDEEMED])

    def test_redeem_beyond_balance_is_denied(self):
        customer_pass = self.make_cashback_pass()
        self.run_gateway(customer_pass, intent="auto", amount=Decimal("100"))  # earns 10.00

        result = self.run_gateway(customer_pass, intent="redeem", amount=Decimal("25"))

        self.assertFalse(result.success)
        self.assertIn("insufficient_cashback_balance", result.denial_reasons)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("10.00"))

    def test_minimum_redemption_is_enforced(self):
        customer_pass = self.make_cashback_pass(extra_metadata={"minimum_redemption": 10})
        self.run_gateway(customer_pass, intent="auto", amount=Decimal("100"))  # earns 10.00

        below = self.run_gateway(customer_pass, intent="redeem", amount=Decimal("5"))
        self.assertFalse(below.success)
        self.assertIn("minimum_redemption_not_met", below.denial_reasons)

        ok = self.run_gateway(customer_pass, intent="redeem", amount=Decimal("10"))
        self.assertTrue(ok.success)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.cashback_balance, Decimal("0.00"))


class CouponLifecycleTest(AccrualBaseTestCase):
    """Coupon cards: usage limits and single-use semantics per customer."""

    def make_coupon_pass(self, *, usage_limit_per_customer=1):
        card = self._coupon_card(usage_limit_per_customer=usage_limit_per_customer)
        return CustomerPass.objects.create(customer=self.customer, card=card, is_active=True)

    def _coupon_card(self, *, usage_limit_per_customer):
        from apps.cards.models import Card

        return Card.objects.create(
            tenant=self.tenant,
            card_type="coupon",
            name="Cupón Test",
            is_active=True,
            is_published=True,
            metadata={
                "discount_type": "percentage",
                "discount_value": 10,
                "usage_limit_per_customer": usage_limit_per_customer,
            },
        )

    def test_single_use_coupon_blocks_second_redemption(self):
        customer_pass = self.make_coupon_pass(usage_limit_per_customer=1)

        first = self.run_gateway(customer_pass, intent="redeem", amount=Decimal("50"))
        self.assertTrue(first.success)
        self.assertEqual(first.remaining_uses, 0)
        customer_pass.refresh_from_db()
        self.assertEqual(customer_pass.coupon_redemption_count, 1)
        self.assertTrue(customer_pass.pass_data.get("coupon_used"))

        second = self.run_gateway(customer_pass, intent="redeem", amount=Decimal("50"))
        self.assertFalse(second.success)
        self.assertIn("usage_limit_exceeded", second.denial_reasons)

    def test_multi_use_coupon_reports_remaining_uses_to_the_limit(self):
        customer_pass = self.make_coupon_pass(usage_limit_per_customer=2)

        first = self.run_gateway(customer_pass, intent="redeem", amount=Decimal("50"))
        self.assertTrue(first.success)
        self.assertEqual(first.remaining_uses, 1)

        second = self.run_gateway(customer_pass, intent="redeem", amount=Decimal("50"))
        self.assertTrue(second.success)
        self.assertEqual(second.remaining_uses, 0)

        third = self.run_gateway(customer_pass, intent="redeem", amount=Decimal("50"))
        self.assertFalse(third.success)
        self.assertIn("usage_limit_exceeded", third.denial_reasons)

        self.assertEqual(
            Transaction.objects.filter(
                customer_pass=customer_pass,
                transaction_type=TransactionType.COUPON_REDEEMED,
            ).count(),
            2,
        )

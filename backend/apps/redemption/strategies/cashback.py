"""
Loyallia Redemption Engine — Cashback Card Strategies

Implements the earn and redeem flows for cashback-based loyalty cards.
Customers earn a percentage of their purchase as credit and can later
redeem that credit against new purchases.
"""

import logging
from decimal import Decimal, InvalidOperation
from typing import TYPE_CHECKING

from apps.transactions.models import TransactionType
from common.messages import get_message

from ..accrual import (
    build_accrual_record,
    compute_cashback_earned,
    resolve_happy_hour_multiplier,
    resolve_tier_multiplier,
    scan_wall_time,
)
from ..context import RedemptionContext
from .base import REWARD_EVENT_TIER_UPGRADED, BaseRedemptionStrategy, PassStateMutation

if TYPE_CHECKING:
    from apps.customers.models import CustomerPass

logger = logging.getLogger(__name__)


class CashbackEarnStrategy(BaseRedemptionStrategy):
    """Earn cashback/points credit based on purchase amount.

    Credit is only awarded when ``amount`` meets or exceeds the card's
    ``minimum_purchase`` threshold. The earned value is

        amount * cashback_percentage / 100
        * happy_hour_multiplier * tier_multiplier

    rounded half up at the cent (CBK-03/04 enforcement at point-earning
    time): the happy-hour multiplier is resolved from ``happy_hours`` on the
    scan timestamp in the tenant's business wall clock, and the tier
    multiplier from ``cashback_tiers`` against the post-transaction
    accumulated spend (``total_spent + amount``) so a threshold-crossing
    purchase earns the new tier's multiplier — the same rung the pass shows
    afterwards ("300/500"). The resolved factors are persisted on the earn
    transaction (``Transaction.transaction_data.accrual``) for audit, and a
    tier upgrade unlocks a reward notification.

    The earned credit is added to both the typed ``cashback_balance`` column
    and ``pass_data``.
    """

    def __init__(self) -> None:
        """Initialize the earn strategy for cashback cards."""
        super().__init__(card_type="cashback")

    def validate(self, context: RedemptionContext) -> list[str]:
        """Validate that the purchase meets the minimum threshold."""
        violations: list[str] = []
        metadata = context.card.metadata or {}

        try:
            minimum_purchase = Decimal(str(metadata.get("minimum_purchase", 0)))
        except (InvalidOperation, TypeError, ValueError):
            minimum_purchase = Decimal("0")

        if context.amount < minimum_purchase:
            violations.append("minimum_purchase_not_met")

        return violations

    def _compute_mutation(self, locked_pass: "CustomerPass", context: RedemptionContext) -> PassStateMutation:
        """Compute the credit earned (with multipliers) and updated balance."""
        metadata = context.card.metadata or {}

        try:
            percentage = Decimal(str(metadata.get("cashback_percentage", 0)))
        except (InvalidOperation, TypeError, ValueError):
            percentage = Decimal("0")

        happy_multiplier = resolve_happy_hour_multiplier(
            metadata.get("happy_hours"),
            scan_wall_time(context.scanned_at, context.tenant.timezone),
        )

        # Tier ladder vs accumulated spend, including this purchase — the
        # same value the pass display renders after the transaction.
        tiers = metadata.get("cashback_tiers")
        customer = locked_pass.customer
        spend_before = customer.total_spent or Decimal("0")
        spend_after = spend_before + context.amount
        tier_multiplier, tier_name = resolve_tier_multiplier(tiers, spend_after)
        _, previous_tier_name = resolve_tier_multiplier(tiers, spend_before)

        earned = compute_cashback_earned(context.amount, percentage, happy_multiplier, tier_multiplier)

        current_balance = locked_pass.cashback_balance or Decimal("0")
        new_balance = current_balance + earned
        new_balance_str = str(new_balance)

        reward_description = get_message("TRANSACTION_CASHBACK_EARNED").format(
            amount=str(earned), balance=new_balance_str
        )

        updates = {
            "cashback_balance": new_balance_str,
            "last_message": reward_description,
        }

        unlock_events: list[dict] = []
        if tier_name is not None and tier_name != previous_tier_name:
            unlock_events.append({"type": REWARD_EVENT_TIER_UPGRADED, "tier_name": tier_name})

        return PassStateMutation(
            is_valid=True,
            updates=updates,
            transaction_type=TransactionType.CASHBACK_EARNED,
            transaction_amount=earned,
            reward_description=reward_description,
            new_balance=new_balance_str,
            transaction_data={
                "accrual": build_accrual_record(
                    amount=context.amount,
                    cashback_percentage=percentage,
                    happy_hour_multiplier=happy_multiplier,
                    tier_multiplier=tier_multiplier,
                    tier_name=tier_name,
                    earned=earned,
                )
            },
            unlock_events=unlock_events,
        )

    def _resolve_intent(self, context: RedemptionContext) -> str:
        """Return the resolved intent for cashback earn."""
        return "earn"


class CashbackRedeemStrategy(BaseRedemptionStrategy):
    """Redeem cashback credit against a purchase.

    Validates that the requested ``amount`` does not exceed the current
    ``cashback_balance``. If the card metadata defines a
    ``minimum_redemption`` threshold, the requested amount must also meet
    or exceed it. The deducted balance is serialized as a string in
    ``pass_data`` to preserve Decimal precision.
    """

    def __init__(self) -> None:
        """Initialize the redeem strategy for cashback cards."""
        super().__init__(card_type="cashback")

    def validate(self, context: RedemptionContext) -> list[str]:
        """Validate that the redemption amount is within balance limits."""
        violations: list[str] = []
        current_balance = context.customer_pass.cashback_balance or Decimal(
            str(context.customer_pass.pass_data.get("cashback_balance", "0"))
        )

        if context.amount > current_balance:
            violations.append("insufficient_cashback_balance")

        metadata = context.card.metadata or {}
        minimum_redemption = metadata.get("minimum_redemption")
        if minimum_redemption is not None:
            try:
                if context.amount < Decimal(str(minimum_redemption)):
                    violations.append("minimum_redemption_not_met")
            except (InvalidOperation, TypeError, ValueError):
                logger.warning("Invalid minimum_redemption config, ignoring.")

        return violations

    def _compute_mutation(self, locked_pass: "CustomerPass", context: RedemptionContext) -> PassStateMutation:
        """Compute the balance deduction after locking."""
        current_balance = locked_pass.cashback_balance or Decimal(
            str(locked_pass.pass_data.get("cashback_balance", "0"))
        )

        if context.amount > current_balance:
            return PassStateMutation(
                is_valid=False,
                violations=["insufficient_cashback_balance"],
            )

        new_balance = current_balance - context.amount
        new_balance_str = str(new_balance)

        reward_description = get_message("TRANSACTION_CASHBACK_REDEEMED").format(amount=str(context.amount))

        updates = {
            "cashback_balance": new_balance_str,
            "last_message": reward_description,
        }

        return PassStateMutation(
            is_valid=True,
            updates=updates,
            transaction_type=TransactionType.CASHBACK_REDEEMED,
            transaction_amount=context.amount,
            reward_description=reward_description,
            new_balance=new_balance_str,
        )

    def _resolve_intent(self, context: RedemptionContext) -> str:
        """Return the resolved intent for cashback redeem."""
        return "redeem"

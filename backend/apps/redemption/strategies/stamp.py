"""
Loyallia Redemption Engine — Stamp Card Strategies

Implements the earn and redeem flows for stamp-based loyalty cards.
A customer collects stamps until reaching a configurable threshold,
at which point a reward becomes available for redemption.
"""

import logging

from apps.customers.models import CustomerPass
from apps.transactions.models import TransactionType
from common.messages import get_message

from ..context import RedemptionContext
from .base import REWARD_EVENT_REWARD_READY, BaseRedemptionStrategy, PassStateMutation

logger = logging.getLogger(__name__)


def _pending_rewards(customer_pass: "CustomerPass") -> int:
    """Rewards earned but not yet redeemed on this pass.

    The explicit ``rewards_pending`` counter is authoritative when present;
    otherwise a legacy ``reward_ready`` flag / ``REWARD_READY`` lifecycle
    state means exactly one unclaimed reward.
    """
    raw = customer_pass.pass_data.get("rewards_pending")
    if raw is not None:
        try:
            return max(int(raw), 0)
        except (TypeError, ValueError):
            return 0
    ready = customer_pass.lifecycle_state == CustomerPass.LifecycleState.REWARD_READY or customer_pass.pass_data.get(
        "reward_ready", False
    )
    return 1 if ready else 0


class StampEarnStrategy(BaseRedemptionStrategy):
    """Earn stamps toward a reward on a stamp card.

    Each scan adds ``quantity`` stamps. When the cumulative count crosses
    ``stamps_required`` (default 10) the pass transitions to
    ``REWARD_READY`` and the counter resets to the remainder.
    """

    def __init__(self) -> None:
        """Initialize the earn strategy for stamp cards."""
        super().__init__(card_type="stamp")

    def validate(self, context: RedemptionContext) -> list[str]:
        """Validate that the stamp quantity is positive."""
        violations: list[str] = []
        if context.quantity <= 0:
            violations.append("invalid_quantity")
        return violations

    def _compute_mutation(self, locked_pass: "CustomerPass", context: RedemptionContext) -> PassStateMutation:
        """Compute stamp accumulation and reward readiness."""
        metadata = context.card.metadata or {}

        try:
            stamps_required = int(metadata.get("stamps_required", 10))
            if stamps_required <= 0:
                stamps_required = 10
        except (TypeError, ValueError):
            stamps_required = 10

        current_stamps = locked_pass.stamp_count or locked_pass.pass_data.get("stamp_count", 0)
        added = context.quantity
        new_stamps = current_stamps + added

        updates: dict = {}
        reward_earned = False
        reward_description = ""
        reward_label = metadata.get("reward_description") or get_message("WALLET_REWARD_DEFAULT")

        if new_stamps >= stamps_required:
            reward_earned = True
            reward_description = get_message("TRANSACTION_REWARD_READY", reward=reward_label)
            updates["reward_ready"] = True
            updates["lifecycle_state"] = CustomerPass.LifecycleState.REWARD_READY
            # A single scan can cross the threshold more than once (quantity
            # bundles): bank every earned reward and keep only the remainder
            # as the new stamp balance. One reward used to be the hard cap
            # regardless of how many thresholds were crossed.
            rewards_earned = new_stamps // stamps_required
            pending = _pending_rewards(locked_pass) + rewards_earned
            if pending > 1 or "rewards_pending" in locked_pass.pass_data:
                # The counter is only written once more than one reward is at
                # stake so legacy single-reward passes keep their pass shape.
                updates["rewards_pending"] = pending
            new_stamps = new_stamps % stamps_required
            # Each earn that unlocks reward(s) notifies once (reward unlock
            # reuses the notification plumbing — see base._dispatch_unlock_events).
            unlock_events = [{"type": REWARD_EVENT_REWARD_READY}]
        else:
            reward_description = get_message(
                "TRANSACTION_STAMP_ADDED",
                count=added,
                current=new_stamps,
                required=stamps_required,
            )
            unlock_events = []

        updates["stamp_count"] = new_stamps
        # Visible pass field so pass.json always diffs (and Apple changeMessage
        # fires). Reward-ready copy is distinct from the new-stamp copy.
        updates["last_message"] = reward_description

        return PassStateMutation(
            is_valid=True,
            updates=updates,
            transaction_type=TransactionType.STAMP_EARNED,
            transaction_quantity=added,
            reward_earned=reward_earned,
            reward_description=reward_description,
            new_balance=str(new_stamps),
            unlock_events=unlock_events,
        )

    def _resolve_intent(self, context: RedemptionContext) -> str:
        """Return the resolved intent for stamp earn."""
        return "earn"


class StampRedeemStrategy(BaseRedemptionStrategy):
    """Redeem a completed stamp reward.

    The pass must be in ``REWARD_READY`` state (either via the typed
    ``lifecycle_state`` column or the legacy ``reward_ready`` flag in
    ``pass_data``). On success the reward is consumed and the pass
    returns to ``ACTIVE``.
    """

    def __init__(self) -> None:
        """Initialize the redeem strategy for stamp cards."""
        super().__init__(card_type="stamp")

    def validate(self, context: RedemptionContext) -> list[str]:
        """Validate that the reward is ready before redemption."""
        violations: list[str] = []
        if not self._is_reward_ready(context.customer_pass):
            violations.append("reward_not_ready")
        return violations

    def _compute_mutation(self, locked_pass: "CustomerPass", context: RedemptionContext) -> PassStateMutation:
        """Compute the reward consumption and state reset.

        Consumes exactly one earned reward. When more rewards are pending
        (multi-threshold earns) the pass stays ``REWARD_READY`` until the
        last one is redeemed.
        """
        if not self._is_reward_ready(locked_pass):
            return PassStateMutation(
                is_valid=False,
                violations=["reward_not_ready"],
            )

        reward_description = get_message("TRANSACTION_REWARD_REDEEMED")
        pending = max(_pending_rewards(locked_pass), 1)
        remaining = pending - 1
        updates = {
            "reward_ready": remaining > 0,
            "lifecycle_state": (
                CustomerPass.LifecycleState.REWARD_READY if remaining > 0 else CustomerPass.LifecycleState.ACTIVE
            ),
            # Visible field so the pass.json diff is non-empty on redeem even
            # though stamp_count is intentionally left untouched.
            "last_message": reward_description,
        }
        if "rewards_pending" in locked_pass.pass_data:
            # Only tracked passes keep the counter (legacy pass shape and its
            # field_keys contract stay untouched).
            updates["rewards_pending"] = remaining

        return PassStateMutation(
            is_valid=True,
            updates=updates,
            transaction_type=TransactionType.STAMP_REDEEMED,
            reward_description=reward_description,
            new_balance=str(locked_pass.stamp_count),
        )

    @staticmethod
    def _is_reward_ready(customer_pass: "CustomerPass") -> bool:
        """Check whether the pass has a reward ready for redemption."""
        return customer_pass.lifecycle_state == CustomerPass.LifecycleState.REWARD_READY or customer_pass.pass_data.get(
            "reward_ready", False
        )

    def _resolve_intent(self, context: RedemptionContext) -> str:
        """Return the resolved intent for stamp redeem."""
        return "redeem"

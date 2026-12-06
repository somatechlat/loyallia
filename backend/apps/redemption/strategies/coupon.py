"""
Loyallia Redemption Engine — Coupon Redemption Strategy

Implements redemption for coupon cards using the NEW ``coupon_redemption_count``
field.  Validates against ``card.redemption_rules`` (usage limits, time windows,
and minimum purchase) and increments the per-customer redemption counter.

CPN-03: when the coupon carries a ``linked_card_id`` config, the linked card
is issued to the redeeming customer right after the redemption (see
``_post_record`` and ``apps.customers.services.linked_card_issuance``).
"""

import logging

from apps.transactions.models import Transaction, TransactionType
from common.messages import get_message

from ..context import RedemptionContext
from ..rule_datetime import parse_rule_datetime
from .base import BaseRedemptionStrategy, PassStateMutation

logger = logging.getLogger(__name__)


def _coupon_discount_label(metadata: dict) -> str:
    """Human label for the coupon's discount, for the redeemed message.

    ``TRANSACTION_COUPON_REDEEMED`` is templated with ``{discount}``, so the
    value has to be supplied at send time instead of hardcoding copy.
    """
    discount_type = metadata.get("discount_type")
    value = metadata.get("discount_value", 0)
    if discount_type == "percentage":
        return f"{value}%"
    if discount_type == "fixed_amount":
        return f"${value}"
    return str(metadata.get("promo_text") or value)


class CouponRedeemStrategy(BaseRedemptionStrategy):
    """Redemption strategy for coupon ("coupon") cards."""

    def __init__(self) -> None:
        """Initialize the strategy for coupon cards."""
        super().__init__("coupon")

    def validate(self, context: RedemptionContext) -> list[str]:
        """Validate the redemption request before locking.

        Checks (in order):
        1. ``usage_limit_per_customer`` — canonical limit resolved from
           ``redemption_rules`` (falling back to the legacy ``metadata`` keys)
           against the pass's prior redemptions.
        2. ``valid_from`` / ``valid_until`` — time-window bounds.
        3. ``min_purchase`` — required spend threshold.
        """
        violations: list[str] = []
        rules = context.card.redemption_rules or {}
        customer_pass = context.customer_pass
        scanned_at = context.scanned_at

        usage_limit = context.card.usage_limit_per_customer()
        # Legacy single-use flag is only honored when the effective limit is 1
        # (see _compute_mutation).
        over_limit = usage_limit == 1 and customer_pass.pass_data.get("coupon_used", False)
        if not over_limit and usage_limit is not None:
            over_limit = self._usage_count(customer_pass) >= usage_limit
        if over_limit:
            violations.append("usage_limit_exceeded")

        valid_from = rules.get("valid_from")
        valid_until = rules.get("valid_until")

        if valid_from is not None:
            valid_from_dt = self._parse_rule_datetime(valid_from)
            if valid_from_dt and scanned_at < valid_from_dt:
                violations.append("time_window_invalid")

        if valid_until is not None:
            valid_until_dt = self._parse_rule_datetime(valid_until)
            if valid_until_dt and scanned_at > valid_until_dt:
                violations.append("time_window_invalid")

        min_purchase = rules.get("min_purchase")
        if min_purchase is not None:
            try:
                min_purchase = float(min_purchase)
            except (TypeError, ValueError):
                min_purchase = None

            if min_purchase is not None and float(context.amount) < min_purchase:
                violations.append("min_purchase_not_met")

        return violations

    @staticmethod
    def _usage_count(customer_pass) -> int:
        """Effective redemptions for this pass.

        The persisted ``coupon_redemption_count`` and the recorded
        ``coupon_redeemed`` transactions are both partial sources of truth
        (pre-engine passes may have one without the other), so the higher of
        the two wins.
        """
        txn_count = Transaction.objects.filter(
            customer_pass=customer_pass,
            transaction_type=TransactionType.COUPON_REDEEMED,
        ).count()
        return max(customer_pass.coupon_redemption_count or 0, txn_count)

    def _compute_mutation(self, locked_pass, context: RedemptionContext) -> PassStateMutation:
        """Compute the state change for a coupon redemption.

        Re-checks the usage limit after acquiring the row lock to guard
        against race conditions. The legacy ``pass_data.coupon_used``
        single-use flag is only honored when the effective limit is 1; with a
        higher limit it must not permanently deny passes that still have
        remaining uses.
        """
        usage_limit = context.card.usage_limit_per_customer()

        # Legacy single-use flag (pre-engine passes): meaningful only for
        # single-use coupons.
        if usage_limit == 1 and locked_pass.pass_data.get("coupon_used", False):
            return PassStateMutation(
                is_valid=False,
                violations=["usage_limit_exceeded"],
            )

        current_count = self._usage_count(locked_pass)
        if usage_limit is not None and current_count >= usage_limit:
            return PassStateMutation(
                is_valid=False,
                violations=["usage_limit_exceeded"],
            )

        new_count = current_count + 1

        metadata = context.card.metadata or {}
        reward_description = metadata.get("coupon_description") or get_message(
            "TRANSACTION_COUPON_REDEEMED",
            discount=_coupon_discount_label(metadata),
        )

        remaining_uses = None
        if usage_limit is not None:
            remaining_uses = max(usage_limit - new_count, 0)

        return PassStateMutation(
            is_valid=True,
            updates={
                "coupon_redemption_count": new_count,
                "coupon_used": True,
                "last_message": reward_description,
            },
            transaction_type=TransactionType.COUPON_REDEEMED,
            transaction_amount=context.amount,
            transaction_quantity=1,
            reward_earned=True,
            reward_description=reward_description,
            remaining_uses=remaining_uses,
        )

    def _resolve_intent(self, context) -> str:
        """Return the resolved intent for coupon redemption."""
        return "redeem"

    def _post_record(self, context, mutation, locked_pass, txn) -> None:
        """Issue the CPN-03 linked card together with the redemption.

        The issuance commits in the same database transaction as the coupon
        redemption, and the link is recorded on both sides (the redemption's
        ``Transaction.transaction_data`` and the issued pass's
        ``pass_data.issued_from``). A broken linked-card config never breaks
        the redemption (see ``issue_linked_card_for_redemption``).
        """
        super()._post_record(context, mutation, locked_pass, txn)

        from apps.customers.services.linked_card_issuance import issue_linked_card_for_redemption

        issued = issue_linked_card_for_redemption(context.card, locked_pass, txn)
        if issued is None:
            return

        mutation.transaction_data = {**(mutation.transaction_data or {}), "linked_card_issued": issued}
        if txn is not None:
            txn_data = dict(txn.transaction_data or {})
            txn_data["linked_card_issued"] = issued
            txn.transaction_data = txn_data
            txn.save(update_fields=["transaction_data"])

        # Surface the issuance on the pass ("the card converts") and to the
        # staff response via the reward description.
        note = get_message("TRANSACTION_LINKED_CARD_ISSUED", card=issued["card_name"])
        mutation.reward_description = f"{mutation.reward_description} {note}".strip()
        mutation.updates["last_message"] = mutation.reward_description
        locked_pass.update_pass_data({"last_message": mutation.reward_description})

    @staticmethod
    def _parse_rule_datetime(value, tz=None):
        """Parse a datetime/date value from ``redemption_rules`` JSON.

        Delegates to :func:`apps.redemption.rule_datetime.parse_rule_datetime`
        (the shared parser also used by ``TimeWindowValidator``): supports
        ``datetime``, ``date`` and ISO strings, normalizes ``date`` to 00:00:00
        and localizes naive datetimes so they compare safely against the
        aware ``context.scanned_at``.
        """
        return parse_rule_datetime(value, tz)

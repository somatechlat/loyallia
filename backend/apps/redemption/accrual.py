"""
Loyallia Redemption Engine — Accrual formulas (CBK-02/03/04 enforcement).

Point-in-time resolution of the cashback/points accrual configuration so
every transaction-creation path earns the same way:

    earned = amount * cashback_percentage / 100
             * happy_hour_multiplier * tier_multiplier

rounded half up at the cent (integer-cent safe, no binary floats).

Semantics mirror the two locked rule sources exactly:

 - :mod:`apps.cards.rewards` — config validation contract stored in
   ``Card.metadata`` (``happy_hours``, ``cashback_tiers``).
 - ``frontend/src/lib/cashback-rewards.ts`` — display contract on the pass:
   active happy hour on a wall clock (start inclusive, end exclusive;
   weekdays ``0`` = Sunday .. ``6`` = Saturday as in JavaScript's
   ``Date.getDay()``) and tier progress ``current/target`` ("300/500") as
   the highest rung whose accumulated-spend threshold is met.

Happy hours are a point-of-sale concept and are evaluated on the transaction
timestamp in the TENANT's business wall clock (:class:`~apps.tenants.models.Tenant`
``timezone``); the pass display keeps rendering them on the viewer's clock.

Tier resolution includes the current transaction: the rung is chosen against
``total_spent + amount`` (the post-transaction accumulated spend shown by the
display), so a purchase that crosses a threshold earns the new tier's
multiplier.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from zoneinfo import ZoneInfo

from apps.cards.rewards import parse_hhmm

MONEY_QUANT = Decimal("0.01")

#: The formula applied at accrual time — kept verbatim in the audit record
#: written to ``Transaction.transaction_data`` so every earn is traceable.
ACCRUAL_FORMULA = "amount * cashback_percentage / 100 * happy_hour_multiplier * tier_multiplier"

NO_MULTIPLIER = Decimal("1")


def _as_decimal(value: object) -> Decimal | None:
    """Coerce a JSON value to :class:`~decimal.Decimal`, else ``None``."""
    try:
        result = value if isinstance(value, Decimal) else Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        return None
    return result if result.is_finite() else None


def _dec_str(value: Decimal) -> str:
    """JSON-safe decimal string without trailing zeros (``1.50`` -> ``1.5``)."""
    text = format(value, "f")
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text or "0"


def _money_str(value: Decimal) -> str:
    """JSON-safe money string with exactly two decimals (``10`` -> ``10.00``)."""
    return format(value.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP), "f")


def scan_wall_time(scanned_at: datetime, timezone_name: str | None) -> datetime:
    """Return the scan instant on the business wall clock.

    ``timezone_name`` is the tenant's IANA timezone. Naive datetimes are
    treated as UTC and unknown zone names fall back to UTC so accrual never
    fails on bad tenant configuration.
    """
    if scanned_at.tzinfo is None:
        scanned_at = scanned_at.replace(tzinfo=UTC)
    try:
        zone = ZoneInfo(timezone_name or "UTC")
    except (KeyError, ValueError):
        zone = UTC
    return scanned_at.astimezone(zone)


def resolve_happy_hour_multiplier(windows: object, at_local: datetime) -> Decimal:
    """Return the points multiplier of the happy-hour window covering ``at_local``.

    ``at_local`` must already be the business wall clock (see
    :func:`scan_wall_time`). ``windows`` is the ``happy_hours`` config list of
    ``{days, start, end, multiplier, label?}`` entries where ``days`` uses the
    JavaScript weekday convention and ``start`` is inclusive while ``end`` is
    exclusive. Malformed entries are skipped (config is validated at save
    time). With no matching window the multiplier is ``1``.
    """
    if not isinstance(windows, Sequence) or isinstance(windows, (str, bytes)):
        return NO_MULTIPLIER

    if at_local.tzinfo is None:
        at_local = at_local.replace(tzinfo=UTC)
    js_weekday = (at_local.weekday() + 1) % 7  # Python 0=Monday -> JS 0=Sunday
    minutes = at_local.hour * 60 + at_local.minute

    for window in windows:
        if not isinstance(window, Mapping):
            continue
        days = window.get("days")
        if not isinstance(days, Sequence) or isinstance(days, (str, bytes)) or not days:
            continue
        if js_weekday not in days:
            continue
        start = parse_hhmm(window.get("start"))
        end = parse_hhmm(window.get("end"))
        if start is None or end is None or end <= start:
            continue
        if not (start <= minutes < end):
            continue
        multiplier = _as_decimal(window.get("multiplier"))
        if multiplier is None or multiplier <= 0:
            continue
        return multiplier

    return NO_MULTIPLIER


def resolve_tier_multiplier(tiers: object, accumulated_spend: Decimal) -> tuple[Decimal, str | None]:
    """Return ``(multiplier, tier_name)`` for the spend level reached.

    ``tiers`` is the ``cashback_tiers`` config list of
    ``{name, threshold, multiplier, benefits?}`` entries. The resolved rung is
    the highest one whose ``threshold`` is met by ``accumulated_spend``
    (inclusive), matching the ``current/target`` progress rendered on the
    pass. Without a qualifying rung the multiplier is ``1`` and the name is
    ``None``. Malformed entries are skipped.
    """
    if not isinstance(tiers, Sequence) or isinstance(tiers, (str, bytes)):
        return NO_MULTIPLIER, None

    spend = _as_decimal(accumulated_spend) or Decimal("0")
    best: tuple[Decimal, Decimal, str] | None = None  # (threshold, multiplier, name)

    for tier in tiers:
        if not isinstance(tier, Mapping):
            continue
        name = tier.get("name")
        if not isinstance(name, str) or not name.strip():
            continue
        threshold = _as_decimal(tier.get("threshold"))
        multiplier = _as_decimal(tier.get("multiplier"))
        if threshold is None or threshold < 0 or multiplier is None or multiplier <= 0:
            continue
        if threshold > spend:
            continue
        if best is None or threshold > best[0]:
            best = (threshold, multiplier, name.strip())

    if best is None:
        return NO_MULTIPLIER, None
    return best[1], best[2]


def compute_cashback_earned(
    amount: object,
    cashback_percentage: object,
    happy_hour_multiplier: object,
    tier_multiplier: object,
) -> Decimal:
    """Return the credit earned by one purchase, rounded half up at the cent.

    ``earned = amount * cashback_percentage / 100 * happy * tier``.
    """
    value_amount = _as_decimal(amount) or Decimal("0")
    value_percentage = _as_decimal(cashback_percentage) or Decimal("0")
    value_happy = _as_decimal(happy_hour_multiplier) or NO_MULTIPLIER
    value_tier = _as_decimal(tier_multiplier) or NO_MULTIPLIER

    raw = value_amount * value_percentage / Decimal("100") * value_happy * value_tier
    return raw.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)


def build_accrual_record(
    *,
    amount: object,
    cashback_percentage: object,
    happy_hour_multiplier: object,
    tier_multiplier: object,
    tier_name: str | None,
    earned: object,
) -> dict:
    """Build the JSON-safe audit block stored on the earn transaction.

    Every resolved factor is recorded so the credit on a customer's balance
    can be reproduced from the transaction history alone.
    """
    value_amount = _as_decimal(amount) or Decimal("0")
    value_percentage = _as_decimal(cashback_percentage) or Decimal("0")
    value_happy = _as_decimal(happy_hour_multiplier) or NO_MULTIPLIER
    value_tier = _as_decimal(tier_multiplier) or NO_MULTIPLIER
    value_earned = _as_decimal(earned) or Decimal("0")

    base_credit = (value_amount * value_percentage / Decimal("100")).quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)

    return {
        "formula": ACCRUAL_FORMULA,
        "amount": _money_str(value_amount),
        "cashback_percentage": _dec_str(value_percentage),
        "base_credit": _money_str(base_credit),
        "happy_hour_multiplier": _dec_str(value_happy),
        "tier_multiplier": _dec_str(value_tier),
        "tier_name": tier_name,
        "earned": _money_str(value_earned),
    }

"""Cashback rewards configuration: validation and pass display payload.

Covers three card-metadata contracts:

* **CBK-02 — Lifetime points.** Points either never expire (``permanent``)
  or expire after a duration expressed in days/months/years (``limited``).
* **CBK-03 — Happy hours.** Weekly windows (weekday set + time range) that
  apply a points multiplier.
* **CBK-04 — Cashback tiers.** A 4-5 entry ladder where each tier carries a
  name, an accumulated-spend threshold, a points multiplier and optional
  benefits, rendered on the pass as ``current/target`` progress. Stored under
  ``cashback_tiers`` because ``tiers`` already names the discount card's
  ``{tier_name, threshold, discount_percentage}`` array.

The module is deliberately free of model imports so the rules can be unit
tested in isolation and shared by the ``Card`` model validators and the public
pass endpoint. All arithmetic is done in :class:`~decimal.Decimal` so money and
multiplier boundaries never drift through binary floats.

Time-of-day handling uses the customer's local wall clock: happy hours are a
business-hours concept and the pass page renders them where the member is.
Weekdays are ``0`` (Sunday) .. ``6`` (Saturday), matching JavaScript's
``Date.getDay()``. NOTE: the redemption rule ``allowed_days_of_week``
(``apps/redemption/rules.py``) uses the opposite convention — Python's
``datetime.weekday()``, 0=Monday .. 6=Sunday.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from decimal import Decimal, InvalidOperation

# --- CBK-02: points lifetime -------------------------------------------------

POINTS_LIFETIME_MODES = frozenset({"permanent", "limited"})
POINTS_LIFETIME_UNITS = frozenset({"days", "months", "years"})

# --- CBK-03: happy hours -----------------------------------------------------

MAX_HAPPY_HOURS = 10
MAX_HAPPY_HOUR_LABEL = 60
MIN_MULTIPLIER = Decimal("1")  # exclusive: a multiplier of 1 is not a promotion
MAX_MULTIPLIER = Decimal("10")
WEEKDAYS = frozenset(range(7))

# --- CBK-04: tiers -----------------------------------------------------------

MIN_TIERS = 4
MAX_TIERS = 5
MAX_TIER_NAME = 40
MAX_TIER_BENEFITS = 200


class RewardsConfigError(ValueError):
    """A cashback rewards metadata block violates its contract.

    Subclasses :class:`ValueError` so it is caught by the same
    ``except ValueError`` handlers that already guard the cards API and
    service layer, keeping one exception type across every card rule.
    """


def _fail(message: str) -> None:
    """Raise :class:`RewardsConfigError` (typed ``-> None`` for narrow branches)."""
    raise RewardsConfigError(message)


# --------------------------------------------------------------------------- #
# Primitive coercion helpers
# --------------------------------------------------------------------------- #


def is_int(value: object) -> bool:
    """True for a real ``int`` — ``bool`` is rejected because ``True == 1``."""
    return isinstance(value, int) and not isinstance(value, bool)


def as_decimal(value: object) -> Decimal | None:
    """Coerce a JSON number to a finite :class:`Decimal`, or ``None``.

    Strings and ``bool`` are rejected: metadata values must be real JSON
    numbers so the contract cannot drift into ``"100"``-style coercion.
    """
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, Decimal):
        return value if value.is_finite() else None
    if isinstance(value, (int, float)):
        try:
            result = Decimal(str(value))
        except (InvalidOperation, ValueError):
            return None
        return result if result.is_finite() else None
    return None


def parse_hhmm(value: object) -> int | None:
    """Parse a strict 24h ``HH:MM`` string into minutes since midnight.

    Returns ``None`` for anything that is not exactly ``HH:MM`` with a valid
    hour and minute, so callers can reject malformed ranges uniformly.
    """
    if not isinstance(value, str):
        return None
    parts = value.split(":")
    if len(parts) != 2:
        return None
    hh, mm = parts
    if len(hh) != 2 or len(mm) != 2 or not hh.isdigit() or not mm.isdigit():
        return None
    hours, minutes = int(hh), int(mm)
    if hours > 23 or minutes > 59:
        return None
    return hours * 60 + minutes


def minutes_to_hhmm(minutes: int) -> str:
    """Inverse of :func:`parse_hhmm` — used by error messages and display payloads."""
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


# --------------------------------------------------------------------------- #
# CBK-02 — points lifetime
# --------------------------------------------------------------------------- #


def validate_points_lifetime(meta: Mapping) -> None:
    """Validate the ``points_lifetime_*`` keys (CBK-02).

    Absent keys are valid: programs created before CBK-02 simply keep their
    implicit, non-permanent behaviour.
    """
    mode = meta.get("points_lifetime_mode")
    value = meta.get("points_lifetime_value")
    unit = meta.get("points_lifetime_unit")

    if mode is None and value is None and unit is None:
        return

    if mode not in POINTS_LIFETIME_MODES:
        _fail("points_lifetime_mode must be 'permanent' or 'limited'")

    if mode == "permanent":
        if value is not None:
            _fail("points_lifetime_value must be omitted when points_lifetime_mode is 'permanent'")
        if unit is not None:
            _fail("points_lifetime_unit must be omitted when points_lifetime_mode is 'permanent'")
        return

    # mode == "limited": both a duration and a unit are mandatory.
    if not is_int(value) or value <= 0:
        _fail("points_lifetime_value must be a positive integer when points_lifetime_mode is 'limited'")
    if unit not in POINTS_LIFETIME_UNITS:
        _fail("points_lifetime_unit must be 'days', 'months' or 'years'")


def points_lifetime_days(meta: Mapping) -> int | None:
    """Return the points lifetime in days, or ``None`` when permanent/absent.

    Months are approximated as 30 days and years as 365; the stored value and
    unit are kept verbatim so a future accrual engine can use exact calendar
    arithmetic instead of this convenience conversion.
    """
    if meta.get("points_lifetime_mode") != "limited":
        return None
    value = meta.get("points_lifetime_value")
    unit = meta.get("points_lifetime_unit")
    if not is_int(value) or value <= 0:
        return None
    per_unit = {"days": 1, "months": 30, "years": 365}
    factor = per_unit.get(unit)
    return None if factor is None else value * factor


# --------------------------------------------------------------------------- #
# CBK-03 — happy hours
# --------------------------------------------------------------------------- #


def _validate_happy_hour_window(index: int, window: object) -> tuple[tuple[int, int], set[int]]:
    """Validate one window and return its ``((start, end), weekdays)`` data.

    ``start``/``end`` are minutes since midnight and ``weekdays`` is the set of
    days the window applies to, so the caller can collect intervals per
    weekday for the overlap check. Days use the JavaScript convention
    (0=Sunday … 6=Saturday); note this is the OPPOSITE of the redemption rule
    ``allowed_days_of_week`` (``apps/redemption/rules.py``), which uses
    Python's ``datetime.weekday()`` (0=Monday). Do not copy values between
    the two.
    """
    label = f"happy_hours[{index}]"
    if not isinstance(window, Mapping):
        _fail(f"{label} must be an object")

    days = window.get("days")
    if not isinstance(days, Sequence) or isinstance(days, (str, bytes)) or len(days) == 0:
        _fail(f"{label}.days must be a non-empty array of weekdays 0-6")
    seen_days: set[int] = set()
    for day in days:
        if not is_int(day) or day not in WEEKDAYS:
            _fail(f"{label}.days must contain integers 0-6 (0=Sunday)")
        if day in seen_days:
            _fail(f"{label}.days must not contain duplicates")
        seen_days.add(day)

    start = parse_hhmm(window.get("start"))
    end = parse_hhmm(window.get("end"))
    if start is None or end is None:
        _fail(f"{label}.start and {label}.end must be valid 'HH:MM' times")
    if end <= start:
        _fail(f"{label}.end must be after {label}.start (overnight ranges are not supported)")

    multiplier = as_decimal(window.get("multiplier"))
    if multiplier is None:
        _fail(f"{label}.multiplier must be a number")
    if multiplier <= MIN_MULTIPLIER or multiplier > MAX_MULTIPLIER:
        _fail(f"{label}.multiplier must be greater than 1 and at most 10")

    window_label = window.get("label")
    if window_label is not None:
        if not isinstance(window_label, str):
            _fail(f"{label}.label must be a string")
        if len(window_label) > MAX_HAPPY_HOUR_LABEL:
            _fail(f"{label}.label must be at most {MAX_HAPPY_HOUR_LABEL} characters")

    return (start, end), seen_days


def validate_happy_hours(meta: Mapping) -> None:
    """Validate the ``happy_hours`` key (CBK-03).

    Windows may not overlap *within the same weekday*: two promotions running
    at the same moment would make the effective multiplier ambiguous. Windows
    on different weekdays are independent, and adjacent ranges (18:00-20:00
    then 20:00-22:00) are allowed.
    """
    windows = meta.get("happy_hours")
    if windows is None:
        return
    if not isinstance(windows, Sequence) or isinstance(windows, (str, bytes)):
        _fail("happy_hours must be an array")
    if len(windows) > MAX_HAPPY_HOURS:
        _fail(f"happy_hours must have at most {MAX_HAPPY_HOURS} entries")

    # weekday -> list of (start, end) minute intervals
    per_weekday: dict[int, list[tuple[int, int]]] = {}
    for index, window in enumerate(windows):
        (start, end), weekdays = _validate_happy_hour_window(index, window)
        for weekday in weekdays:
            per_weekday.setdefault(weekday, []).append((start, end))

    for weekday, intervals in per_weekday.items():
        intervals.sort()
        previous_end = -1
        for start, end in intervals:
            if start < previous_end:
                _fail(
                    f"happy_hours must not overlap on weekday {weekday}: "
                    f"the {minutes_to_hhmm(start)}-{minutes_to_hhmm(end)} window overlaps a previous one"
                )
            previous_end = end


# --------------------------------------------------------------------------- #
# CBK-04 — tiers
# --------------------------------------------------------------------------- #


def _validate_tier(index: int, tier: object) -> tuple[str, Decimal, Decimal]:
    """Validate one tier and return ``(name, threshold, multiplier)``."""
    label = f"cashback_tiers[{index}]"
    if not isinstance(tier, Mapping):
        _fail(f"{label} must be an object")

    name = tier.get("name")
    if not isinstance(name, str) or not name.strip():
        _fail(f"{label}.name must be a non-empty string")
    name = name.strip()
    if len(name) > MAX_TIER_NAME:
        _fail(f"{label}.name must be at most {MAX_TIER_NAME} characters")

    threshold = as_decimal(tier.get("threshold"))
    if threshold is None or threshold < 0:
        _fail(f"{label}.threshold must be a number greater than or equal to 0")

    multiplier = as_decimal(tier.get("multiplier"))
    if multiplier is None:
        _fail(f"{label}.multiplier must be a number")
    if multiplier < MIN_MULTIPLIER or multiplier > MAX_MULTIPLIER:
        _fail(f"{label}.multiplier must be between 1 and 10")

    benefits = tier.get("benefits")
    if benefits is not None:
        if not isinstance(benefits, str):
            _fail(f"{label}.benefits must be a string")
        if len(benefits) > MAX_TIER_BENEFITS:
            _fail(f"{label}.benefits must be at most {MAX_TIER_BENEFITS} characters")

    return name, threshold, multiplier


def validate_tiers(meta: Mapping) -> None:
    """Validate the ``cashback_tiers`` key (CBK-04).

    An absent or empty list means the tier ladder is switched off and is
    always valid — programs created before CBK-04 keep working. Once a ladder
    is configured it must hold 4-5 tiers with strictly increasing thresholds,
    so every tier represents a distinct spending milestone.
    """
    tiers = meta.get("cashback_tiers")
    if tiers is None:
        return
    if not isinstance(tiers, Sequence) or isinstance(tiers, (str, bytes)):
        _fail("cashback_tiers must be an array")
    if len(tiers) == 0:
        return
    if not (MIN_TIERS <= len(tiers) <= MAX_TIERS):
        _fail(f"cashback_tiers must have between {MIN_TIERS} and {MAX_TIERS} entries when configured")

    seen_names: set[str] = set()
    previous_threshold: Decimal | None = None
    for index, tier in enumerate(tiers):
        name, threshold, _multiplier = _validate_tier(index, tier)

        normalized = name.casefold()
        if normalized in seen_names:
            _fail(f"cashback_tiers[{index}].name must be unique (case-insensitive)")
        seen_names.add(normalized)

        if previous_threshold is not None and threshold <= previous_threshold:
            _fail(
                f"cashback_tiers[{index}].threshold must be greater than the previous tier's "
                f"threshold ({previous_threshold})"
            )
        previous_threshold = threshold


# --------------------------------------------------------------------------- #
# Entry points
# --------------------------------------------------------------------------- #


def validate_rewards_config(meta: Mapping | None) -> None:
    """Validate every rewards key stored on a cashback card.

    Raises :class:`RewardsConfigError` (a ``ValueError``) on the first
    violation. Keys that are absent are skipped so cards saved before these
    features existed remain valid.
    """
    if not meta:
        return
    if not isinstance(meta, Mapping):
        _fail("metadata must be an object")
    validate_points_lifetime(meta)
    validate_happy_hours(meta)
    validate_tiers(meta)


def build_rewards_payload(
    meta: Mapping | None,
    *,
    accumulated_spend: Decimal | None = None,
) -> dict:
    """Build the rewards section of the public pass payload.

    Returns only merchant-authored configuration plus the member's
    accumulated spend, the single metric the three displays need. All
    formatting and progress maths (active happy hour, ``300/500`` progress)
    happen on the client so labels stay localised and there is a single
    implementation of the display rules.

    Returns an empty dict when the card has no rewards configuration, so
    callers can treat the field as optional.
    """
    if not meta or not isinstance(meta, Mapping):
        return {}

    payload: dict = {}

    if meta.get("points_lifetime_mode") in POINTS_LIFETIME_MODES:
        entry: dict = {"mode": meta["points_lifetime_mode"]}
        if entry["mode"] == "limited":
            entry["value"] = meta.get("points_lifetime_value")
            entry["unit"] = meta.get("points_lifetime_unit")
        payload["points_lifetime"] = entry

    happy_hours = meta.get("happy_hours")
    if isinstance(happy_hours, Sequence) and not isinstance(happy_hours, (str, bytes)) and happy_hours:
        payload["happy_hours"] = [
            {
                "days": list(window.get("days") or []),
                "start": window.get("start"),
                "end": window.get("end"),
                "multiplier": window.get("multiplier"),
                "label": window.get("label") or "",
            }
            for window in happy_hours
            if isinstance(window, Mapping)
        ]

    tiers = meta.get("cashback_tiers")
    if isinstance(tiers, Sequence) and not isinstance(tiers, (str, bytes)) and tiers:
        payload["cashback_tiers"] = [
            {
                "name": tier.get("name"),
                "threshold": tier.get("threshold"),
                "multiplier": tier.get("multiplier"),
                "benefits": tier.get("benefits") or "",
            }
            for tier in tiers
            if isinstance(tier, Mapping)
        ]

    if not payload:
        return {}

    if accumulated_spend is not None:
        payload["accumulated_spend"] = str(accumulated_spend)
    return payload

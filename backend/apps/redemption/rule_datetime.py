"""
Loyallia Redemption Engine — Rule datetime parsing.

Single canonical parser for datetime values stored in ``card.redemption_rules``
JSON (``valid_from`` / ``valid_until``). Values may be ``datetime``, ``date``
or ISO-8601 strings; naive values are localized to the active timezone so they
can be safely compared against the timezone-aware ``RedemptionContext.scanned_at``
without raising ``TypeError``.
"""

from __future__ import annotations

from datetime import date, datetime


def parse_rule_datetime(value, tz=None) -> datetime | None:
    """Parse a datetime/date/string rule value into an aware ``datetime``.

    Supports ``datetime``, ``date``, and ISO-formatted strings.
    ``date`` values are normalized to ``datetime`` at 00:00:00 so they can be
    compared against ``context.scanned_at``. Naive datetimes are assumed to be
    in the provided (or current) timezone. Unparseable values return ``None``.
    """
    from django.utils import timezone

    if tz is None:
        tz = timezone.get_current_timezone()
    parsed: datetime | None = None
    if isinstance(value, datetime):
        parsed = value
    elif isinstance(value, str):
        try:
            parsed = datetime.fromisoformat(value)
        except ValueError:
            try:
                parsed = datetime.combine(date.fromisoformat(value), datetime.min.time())
            except ValueError:
                return None
    elif isinstance(value, date):
        parsed = datetime.combine(value, datetime.min.time())
    if parsed is not None and parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=tz)
    return parsed

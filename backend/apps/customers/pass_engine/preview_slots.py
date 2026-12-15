"""
Preview-slot resolution — the export-parity port of the frontend resolvers.

Mirrors, rule for rule (the parity tests pin both sides against the same
golden fixture and the same value strings):

  - ``frontend/src/components/wallet/utils/hero-metric.ts`` (``resolveHeroMetric``)
  - ``frontend/src/components/wallet/utils/header-badge.ts``
    (``resolveHeaderBadgeValue`` / ``resolveHeaderBadgeLabel``)
  - ``frontend/src/components/wallet/utils/design-slots.ts`` (WD-5 blank rule,
    ``resolvePillSlot``, first-non-blank ordering)
  - ``frontend/src/components/wallet/apple-wallet-helpers.ts``
    (``resolveLegacyTemplate`` token resolution)
  - ``frontend/src/components/wallet/utils/field-formatting.ts`` (the
    non-destructive value formatting used by the hero/pill user-field path)

WD-5 blank rule (the export parity target): a field renders only when its
**resolved** value is non-blank. An empty slot is omitted entirely — label and
all — never rendered as a label over an empty body and never filled with
invented copy. What the preview omits, the exported pass omits.

Number printing mirrors JavaScript template literals byte-for-byte:
``String(5.0)`` is ``"5"`` (Python ``str(5.0)`` is ``"5.0"``), the hero coupon
money is ``val.toFixed(2)`` while the pill coupon money is the raw number, and
fractions print with spaces around the slash (``"3 / 10"``).

Locale note (honest scope): display formatting of the *user's own* field values
follows the viewer's browser locale in the preview and is **not baked** into
the exported pass — the export keeps the raw value plus PassKit
``dateStyle``/``numberStyle``/``currencyCode`` so Apple renders it in the
device locale. Only the *derived* hero/pill strings (the ones this module
builds and the export bakes verbatim) are locale-independent, and they are
printed exactly like the JS resolvers. ``format_field_value`` here renders
deterministic ``es-ES`` (the product default) for the cases the preview formats.
"""

from __future__ import annotations

import re
from collections.abc import Callable

from common.messages import get_message

__all__ = [
    "LABEL_MESSAGE_CODES",
    "message_label",
    "js_number",
    "js_fixed2",
    "flat_context",
    "resolve_legacy_template",
    "format_field_value",
    "resolve_field_display",
    "is_blank_field",
    "first_non_blank_field",
    "resolve_header_badge_value",
    "resolve_header_badge_label",
    "resolve_hero_metric",
    "resolve_pill_slot",
]

Translate = Callable[[str], str]


# --------------------------------------------------------------------------
# Labels — the frontend i18n keys the resolvers use, mapped to the backend
# message catalog. `frontend/src/components/wallet/types/__tests__/golden/
# preview-labels.json` pins key → Spanish string on both sides, so the label
# printed on an exported pass is byte-identical to the preview's.
# --------------------------------------------------------------------------

LABEL_MESSAGE_CODES: dict[str, str] = {
    "wallet.studio.currency.symbol": "WALLET_CURRENCY_SYMBOL",
    "wallet.preview.stampAccumulated": "WALLET_PREVIEW_STAMP_ACCUMULATED",
    "wallet.preview.defaultHeader.cashbackRate": "WALLET_PREVIEW_HEADER_CASHBACK_RATE",
    "wallet.preview.defaultHeader.stamp": "WALLET_PREVIEW_HEADER_STAMP",
    "wallet.preview.defaultHeader.coupon": "WALLET_PREVIEW_HEADER_COUPON",
    "wallet.preview.defaultHeader.vip": "WALLET_PREVIEW_HEADER_VIP",
    "wallet.preview.defaultHeader.referral": "WALLET_PREVIEW_HEADER_REFERRAL",
    "wallet.preview.defaultHeader.discount": "WALLET_PREVIEW_HEADER_DISCOUNT",
    "wallet.preview.defaultHeader.gift": "WALLET_PREVIEW_HEADER_GIFT",
    "wallet.preview.defaultHeader.affiliate": "WALLET_PREVIEW_HEADER_AFFILIATE",
    "wallet.preview.defaultHeader.corporate": "WALLET_PREVIEW_HEADER_CORPORATE",
    "wallet.preview.offer": "WALLET_PREVIEW_OFFER",
    "wallet.preview.currentDiscount": "WALLET_PREVIEW_CURRENT_DISCOUNT",
    "wallet.preview.membership": "WALLET_PREVIEW_MEMBERSHIP",
    "wallet.preview.referralCode": "WALLET_PREVIEW_REFERRAL_CODE",
    "wallet.preview.passesIncluded": "WALLET_PREVIEW_PASSES_INCLUDED",
    "wallet.preview.affiliateCode": "WALLET_PREVIEW_AFFILIATE_CODE",
    "wallet.preview.corporateDiscount": "WALLET_PREVIEW_CORPORATE_DISCOUNT",
    "wallet.preview.remainingUses": "WALLET_PREVIEW_REMAINING_USES",
    "wallet.studio.vip.badgeGold": "WALLET_VIP_BADGE_GOLD",
    "wallet.studio.vip.badgeSilver": "WALLET_VIP_BADGE_SILVER",
    "wallet.studio.vip.badgePlatinum": "WALLET_VIP_BADGE_PLATINUM",
    "wallet.studio.vip.badgeBronze": "WALLET_VIP_BADGE_BRONZE",
}


def message_label(key: str, lang: str | None = None) -> str:
    """``t()`` equivalent: frontend i18n key → localized label string."""
    code = LABEL_MESSAGE_CODES.get(key)
    if code is None:
        return key
    return get_message(code, lang=lang)


# --------------------------------------------------------------------------
# JavaScript number printing (template-literal parity).
# --------------------------------------------------------------------------


def js_number(value) -> str:
    """``String(number)`` parity: ``5.0`` → ``"5"``, ``5.5`` → ``"5.5"``."""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if value.is_integer() and abs(value) < 1e21:
            return str(int(value))
        return repr(value)
    return str(value)


def js_fixed2(value) -> str:
    """``Number.prototype.toFixed(2)`` parity: ``5`` → ``"5.00"``."""
    return f"{float(value):.2f}"


# --------------------------------------------------------------------------
# Token resolution — port of `resolveLegacyTemplate`
# (frontend/src/components/wallet/apple-wallet-helpers.ts).
# --------------------------------------------------------------------------

#: Pass-schema `{{namespace.leaf}}` → flat context key map (JS parity).
SCHEMA_TOKEN_TO_CTX_KEY: dict[str, str] = {
    "customer.name": "customer_name",
    "customer.first_name": "first_name",
    "customer.last_name": "last_name",
    "customer.email": "email",
    "customer.phone": "phone_number",
    "customer.visit_count": "visit_count",
    "customer.purchase_total": "purchase_total",
    "membership.id": "membership_id",
    "membership.tier": "membership_tier",
    "membership.tier_name": "membership_tier",
    "stamp.count": "stamp_count",
    "stamp.total": "stamps_required",
    "stamp.display": "stamp_display",
    "loyalty.points_balance": "loyalty_points",
    "cashback.balance": "cashback_balance",
    "cashback.earned": "cashback_balance",
    "cashback.percentage": "cashback_percentage",
    "coupon.discount_amount": "discount_percentage",
    "coupon.used_count": "coupon_redemption_count",
    "coupon.remaining_uses": "remaining_uses",
    "gift.balance": "gift_balance",
    "program.name": "program_name",
    "program.card_name": "card_name",
    "program.reward_description": "reward_description",
    "program.description": "description",
    "merchant.name": "business_name",
    "merchant.company_name": "company_name",
    "referral.code": "referral_code",
    "referral.count": "referral_count",
    "referral.friend_name": "friend_name",
    "session.count": "session_count",
    "pass.qr_code": "qr_code",
    "pass.barcode_data": "barcode_data",
    "pass.last_message": "last_message",
    "pass.expiration_date": "expiration_date",
    "pass.current_date": "current_date",
    "pass.enrolled_date": "enrolled_date",
    "discount.percentage": "discount_percentage",
    "discount.tier": "discount_tier",
    "multipass.remaining_uses": "multipass_remaining",
    "affiliate.code": "affiliate_code",
}

_SCHEMA_TOKEN_RE = re.compile(r"\{\{\s*([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\s*\}\}")
_LEGACY_SINGLE_BRACE_RE = re.compile(r"\{(\w+)\}")


def _snake_to_camel_leaf(leaf: str) -> str:
    return re.sub(r"_([a-z])", lambda m: m.group(1).upper(), leaf)


def _ctx_hit(ctx: dict, flat_key: str, ns: str, leaf: str):
    """JS ``ctx[flatKey] ?? ctx[ns_leaf] ?? ctx[snakeToCamelLeaf(flatKey)]``.

    ``??`` falls through on null/missing ONLY — the first key that exists
    decides the result, and an empty hit resolves to empty (never an invented
    fallback).
    """
    missing = object()
    for key in (flat_key, f"{ns}_{leaf}", _snake_to_camel_leaf(flat_key)):
        hit = ctx.get(key, missing)
        if hit is missing or hit is None:
            continue
        return "" if hit == "" else str(hit)
    return ""


def flat_context(ctx: dict) -> dict:
    """Flat lookup view of a template context for the JS-resolver parity path.

    The frontend context is flat; backend contexts carry nested namespaces too.
    Flattening the namespaces to ``ns_leaf`` keys (real flat keys win) lets
    ``resolve_legacy_template`` see the same keys the JS resolver sees.
    """
    flat = {key: val for key, val in ctx.items() if not isinstance(val, dict)}
    for namespace, group in ctx.items():
        if isinstance(group, dict):
            for leaf, val in group.items():
                flat.setdefault(f"{namespace}_{leaf}", val)
    return flat


def resolve_legacy_template(value: str | None, ctx: dict) -> str:
    """Resolve ``{{namespace.leaf}}`` tokens and legacy ``{key}`` placeholders.

    Mirrors the JS resolver exactly: an unknown/unresolvable token resolves to
    the empty string (never raw on a card), and empty hits are treated as no
    data.
    """
    if not value or not isinstance(value, str):
        return ""

    def schema_replacer(match: re.Match) -> str:
        ns, leaf = match.group(1), match.group(2)
        map_key = f"{ns}.{leaf}"
        flat_key = (
            SCHEMA_TOKEN_TO_CTX_KEY.get(map_key)
            or SCHEMA_TOKEN_TO_CTX_KEY.get(f"{ns}.{_snake_to_camel_leaf(leaf)}")
            or f"{ns}_{leaf}"
        )
        return _ctx_hit(ctx, flat_key, ns, leaf)

    out = _SCHEMA_TOKEN_RE.sub(schema_replacer, value)
    out = _LEGACY_SINGLE_BRACE_RE.sub(
        lambda m: str(ctx[m.group(1)]) if ctx.get(m.group(1)) not in (None, "") else "",
        out,
    )
    return out


# --------------------------------------------------------------------------
# Value formatting — port of `formatFieldValue`
# (frontend/src/components/wallet/utils/field-formatting.ts), rendered with the
# product-default ``es-ES`` locale (see the locale note in the module
# docstring).
# --------------------------------------------------------------------------

_ES_SHORT_MONTHS = ("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic")


def parse_plain_number(value: str) -> float | None:
    """Parse ONLY unambiguous plain numbers (JS ``parsePlainNumber`` parity).

    A value already carrying a currency symbol, letters, a comma decimal or a
    compound (``3/10``) is display text and passes through verbatim.
    """
    raw = value.strip()
    if not raw:
        return None
    is_plain = re.fullmatch(r"[+-]?\d+(?:\.\d+)?", raw) is not None
    is_us_thousands = re.fullmatch(r"[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?", raw) is not None
    if not is_plain and not is_us_thousands:
        return None
    try:
        number = float(raw.replace(",", ""))
    except ValueError:
        return None
    return number if number == number and number not in (float("inf"), float("-inf")) else None


def _es_number(number: float) -> str:
    """``toLocaleString('es-ES')``: thousands ``.``, decimal ``,``."""
    if number == int(number) and abs(number) < 1e21:
        return f"{int(number):,}".replace(",", ".")
    int_part, _, frac = f"{number:.10f}".rstrip("0").partition(".")
    grouped = f"{int(int_part):,}".replace(",", ".")
    return f"{grouped},{frac}" if frac else grouped


def _es_currency(number: float, currency: str) -> str:
    """``toLocaleString('es-ES', {style: 'currency', currency})`` shape."""
    return f"{_es_number(number)} {currency}"


def format_field_value(value: str, data_type: str | None, *, currency: str = "USD") -> str:
    """Non-destructive display formatting (JS ``formatFieldValue`` parity).

    Rendered with the deterministic ``es-ES`` locale (see the locale note in
    the module docstring).
    """
    if not value:
        return value
    kind = data_type or "text"
    if kind == "date":
        from datetime import datetime

        for fmt in ("%Y-%m-%d", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%dT%H:%M:%S.%f", "%d/%m/%Y", "%Y-%m-%d %H:%M:%S"):
            try:
                parsed = datetime.strptime(value.strip(), fmt)
                break
            except ValueError:
                continue
        else:
            return value
        return f"{parsed.day:02d} {_ES_SHORT_MONTHS[parsed.month - 1]} {parsed.year}"
    if kind == "number":
        number = parse_plain_number(value)
        return value if number is None else _es_number(number)
    if kind == "currency":
        number = parse_plain_number(value)
        return value if number is None else _es_currency(number, currency)
    if kind == "phone":
        digits = re.sub(r"\D", "", value)
        if len(digits) == 10:
            return f"({digits[:3]}) {digits[3:6]}-{digits[6:]}"
        return value
    return value


def resolve_field_display(
    value: str | None,
    data_type: str | None,
    ctx: dict,
) -> str:
    """Resolve a design field's display value (JS ``resolveFieldDisplay``)."""
    return format_field_value(resolve_legacy_template(value or "", ctx), data_type or "text")


# --------------------------------------------------------------------------
# WD-5 blank rule and first-non-blank ordering (design-slots.ts).
# --------------------------------------------------------------------------


def is_blank_field(value: str | None, ctx: dict) -> bool:
    """WD-5: the slot is empty when the **resolved** value is blank."""
    return resolve_legacy_template(value or "", ctx).strip() == ""


def first_non_blank_field(fields: list | None, ctx: dict) -> dict | None:
    """The first field that would actually render (blank slots cease to exist)."""
    for field in fields or []:
        if isinstance(field, dict) and not is_blank_field(field.get("value", ""), ctx):
            return field
    return None


# --------------------------------------------------------------------------
# Header status badge (header-badge.ts).
# --------------------------------------------------------------------------


def _config_of(config: dict | None, card_type: str) -> dict | None:
    if isinstance(config, dict) and config.get("cardType") == card_type:
        return config
    return None


def resolve_header_badge_value(
    card_type: str,
    config: dict | None,
    t: Translate,
    live_stamp_count: int | None = None,
) -> str:
    """The pill value from real designer configuration ('' = omit, never invent).

    ``live_stamp_count`` binds the stamp fraction's numerator to an issued
    pass's live count (frozen-hero fix). ``None`` — the design-time sample —
    keeps ``cardTypeConfig.stampsAtIssue``, so the JS mirror (header-badge.ts),
    which has no customer, stays byte-identical. A live ``0`` is a real count
    and wins over the sample.
    """
    if card_type == "stamp":
        cfg = _config_of(config, "stamp")
        if live_stamp_count is not None:
            stamps_at = live_stamp_count
        else:
            stamps_at = (cfg or {}).get("stampsAtIssue", 0)
        if stamps_at is None:
            stamps_at = 0
        stamps_req = (cfg or {}).get("stampsRequired")
        if stamps_req is None:
            return ""
        return f"{js_number(stamps_at)} / {js_number(stamps_req)}"
    if card_type == "cashback":
        cfg = _config_of(config, "cashback")
        pct = (cfg or {}).get("cashbackPercentage")
        return "" if pct is None else f"{js_number(pct)}%"
    if card_type == "coupon":
        cfg = _config_of(config, "coupon")
        val = (cfg or {}).get("discountValue")
        if val is None:
            return ""
        discount_type = (cfg or {}).get("discountType") or "percentage"
        if discount_type == "percentage":
            return f"{js_number(val)}%"
        return f"{t('wallet.studio.currency.symbol')}{js_number(val)}"
    if card_type == "vip_membership":
        cfg = _config_of(config, "vip_membership")
        style_keys = {
            "gold": "wallet.studio.vip.badgeGold",
            "silver": "wallet.studio.vip.badgeSilver",
            "platinum": "wallet.studio.vip.badgePlatinum",
            "bronze": "wallet.studio.vip.badgeBronze",
        }
        style = (cfg or {}).get("memberBadgeStyle")
        key = style_keys.get(style) if style else None
        return t(key) if key else ""
    if card_type == "referral_pass":
        cfg = _config_of(config, "referral_pass")
        max_ref = (cfg or {}).get("maxReferralsPerCustomer")
        if max_ref is None:
            return ""
        made = (cfg or {}).get("referralsMade")
        if made is None:
            made = 0
        return f"{js_number(made)} / {js_number(max_ref)}"
    if card_type == "discount":
        cfg = _config_of(config, "discount")
        tiers = (cfg or {}).get("tiers") or []
        if tiers and isinstance(tiers[0], dict):
            return tiers[0].get("tierName") or ""
        return ""
    if card_type in ("gift_certificate", "affiliate"):
        return ""
    if card_type == "corporate_discount":
        cfg = _config_of(config, "corporate_discount")
        pct = (cfg or {}).get("corporateDiscountPercentage")
        return "" if pct is None else f"{js_number(pct)}%"
    if card_type == "multipass":
        cfg = _config_of(config, "multipass")
        size = (cfg or {}).get("bundleSize")
        if size is None:
            return ""
        uses = (cfg or {}).get("usesRemaining")
        if uses is None:
            uses = size
        return f"{js_number(uses)} / {js_number(size)}"
    return ""


#: Badge label keys per card type (header-badge.ts `resolveHeaderBadgeLabel`).
_HEADER_BADGE_LABEL_KEYS: dict[str, str] = {
    "stamp": "wallet.preview.defaultHeader.stamp",
    "cashback": "wallet.preview.defaultHeader.cashbackRate",
    "coupon": "wallet.preview.defaultHeader.coupon",
    "vip_membership": "wallet.preview.defaultHeader.vip",
    "referral_pass": "wallet.preview.defaultHeader.referral",
    "discount": "wallet.preview.defaultHeader.discount",
    "gift_certificate": "wallet.preview.defaultHeader.gift",
    "affiliate": "wallet.preview.defaultHeader.affiliate",
    "corporate_discount": "wallet.preview.defaultHeader.corporate",
    # The badge counts uses LEFT, so the label says so.
    "multipass": "wallet.preview.remainingUses",
}


def resolve_header_badge_label(card_type: str, t: Translate) -> str:
    key = _HEADER_BADGE_LABEL_KEYS.get(card_type)
    return t(key) if key else ""


# --------------------------------------------------------------------------
# Hero metric (hero-metric.ts).
# --------------------------------------------------------------------------


def _real_code(value) -> str:
    """A real customer code, or '' — strict real-code-or-empty for hero sourcing.

    In the template context (``_build_v2_template_context``,
    apple_v2_builders.py) ``referral_code`` falls back to the pass QR string
    and ``affiliate_code`` to the QR string or the ``"N/A"`` sentinel. Those
    QR/sentinel fallbacks and the ``affiliateCodePattern``/``referralCodePattern``
    generation formats are never displayable codes and must never become hero
    values. Callers pass hero context built from system data only; this
    sentinel guard (blank or "N/A" ⇒ no code) is the second line of defence.
    The preview mirror enforces the same rule on the pattern fallbacks
    (``resolveCustomerCode`` in hero-metric.ts).
    """
    code = str(value or "").strip()
    return "" if code.casefold() == "n/a" else code


def resolve_hero_metric(
    card_type: str,
    card_type_config: dict | None,
    ctx: dict,
    t: Translate,
    primary_field: dict | None = None,
    live_stamp_count: int | None = None,
) -> dict | None:
    """The face's one big value (WD §7.1): design field → labelled config
    metric → omit. Never invented, never a pattern/fallback code.

    ``live_stamp_count`` binds the stamp fraction's numerator to an issued
    pass's live count (frozen-hero fix). ``None`` — the design-time sample —
    keeps ``cardTypeConfig.stampsAtIssue``, so the JS mirror (hero-metric.ts),
    which has no customer, stays byte-identical. A live ``0`` is a real count
    and wins over the sample.
    """
    if primary_field:
        value = resolve_field_display(primary_field.get("value", ""), primary_field.get("dataType"), ctx)
        if value.strip() != "":
            return {
                "value": value,
                "label": primary_field.get("displayName") or primary_field.get("label", ""),
            }
    cfg = card_type_config if isinstance(card_type_config, dict) else None
    if card_type == "stamp":
        if not cfg:
            return None
        if live_stamp_count is not None:
            at = live_stamp_count
        else:
            at = cfg.get("stampsAtIssue", 0)
        if at is None:
            at = 0
        req = cfg.get("stampsRequired")
        if req is None:
            return None
        return {"value": f"{js_number(at)} / {js_number(req)}", "label": t("wallet.preview.stampAccumulated")}
    if card_type == "cashback":
        pct = (cfg or {}).get("cashbackPercentage") if cfg else None
        if pct is None:
            return None
        return {"value": f"{js_number(pct)}%", "label": t("wallet.preview.defaultHeader.cashbackRate")}
    if card_type == "coupon":
        val = (cfg or {}).get("discountValue") if cfg else None
        if val is None:
            return None
        discount_type = (cfg or {}).get("discountType") if cfg else None
        discount_type = discount_type or "percentage"
        symbol = t("wallet.studio.currency.symbol")
        if discount_type == "percentage":
            value = f"{js_number(val)}%"
        else:
            value = f"{symbol}{js_fixed2(val)}"
        return {"value": value, "label": t("wallet.preview.offer")}
    if card_type == "discount":
        tiers = (cfg or {}).get("tiers") or [] if cfg else []
        pct = tiers[0].get("discountPercentage") if tiers and isinstance(tiers[0], dict) else None
        # No configured tier → omit, never invent a rate (WD-5).
        if pct is None:
            return None
        return {"value": f"{js_number(pct)}%", "label": t("wallet.preview.currentDiscount")}
    if card_type == "gift_certificate":
        # Denominations are purchasable OPTIONS, not the card's value — no hero.
        return None
    if card_type == "vip_membership":
        name = ((cfg or {}).get("membershipName") if cfg else None) or ""
        name = str(name).strip()
        if not name:
            return None
        return {"value": name, "label": t("wallet.preview.membership")}
    if card_type == "referral_pass":
        # `referralCodePattern` is a generation format, not a displayable code —
        # only the customer's real code (system data) may be the hero.
        code = _real_code(ctx.get("referral_code"))
        if not code:
            return None
        return {"value": code, "label": t("wallet.preview.referralCode")}
    if card_type == "multipass":
        size = (cfg or {}).get("bundleSize") if cfg else None
        if size is None:
            return None
        return {"value": js_number(size), "label": t("wallet.preview.passesIncluded")}
    if card_type == "affiliate":
        # `affiliateCodePattern` is a generation format, not a displayable code —
        # only the affiliate's real code (system data) may be the hero.
        code = _real_code(ctx.get("affiliate_code"))
        if not code:
            return None
        return {"value": code, "label": t("wallet.preview.affiliateCode")}
    if card_type == "corporate_discount":
        pct = (cfg or {}).get("corporateDiscountPercentage") if cfg else None
        if pct is None:
            return None
        return {"value": f"{js_number(pct)}%", "label": t("wallet.preview.corporateDiscount")}
    # Unmapped card type: nothing real to show, so there is no hero.
    return None


# --------------------------------------------------------------------------
# Header pill slot (design-slots.ts).
# --------------------------------------------------------------------------


def resolve_pill_slot(
    fields: list | None,
    card_type: str,
    card_type_config: dict | None,
    ctx: dict,
    t: Translate,
    live_stamp_count: int | None = None,
) -> dict | None:
    """WD §7.1: the design's first non-blank header field, else the config
    status, else no pill at all.

    ``live_stamp_count`` binds the derived stamp fraction to an issued pass's
    live count (frozen-hero fix); ``None`` keeps the design-time sample value
    — see :func:`resolve_header_badge_value`.
    """
    for field in fields or []:
        if not isinstance(field, dict):
            continue
        value = resolve_field_display(field.get("value", ""), field.get("dataType"), ctx)
        if value.strip() != "":
            return {"label": field.get("label", ""), "value": value}
    derived = resolve_header_badge_value(card_type, card_type_config, t, live_stamp_count=live_stamp_count)
    if derived.strip() != "":
        return {"label": resolve_header_badge_label(card_type, t), "value": derived}
    return None

"""
WalletStudio V2 helpers for Apple Wallet pass builders.

Extracted from apple_pass_builders.py to keep file sizes under the project
architectural limit. This module handles parsing WalletStudio V2 metadata
and converting UnifiedField definitions into Apple PassKit field groups.
"""

import logging
import re
from datetime import datetime

from apps.customers.pass_engine import preview_slots
from apps.customers.pass_engine.schema import resolve_template
from common.messages import get_message

logger = logging.getLogger(__name__)


def _get_wallet_studio(card) -> dict:
    """Return the wallet_studio dict from card metadata, if any."""
    metadata = card.metadata or {}
    if isinstance(metadata, dict):
        return metadata.get("wallet_studio", {}) or {}
    return {}


def _coupon_remaining_uses(customer_pass, metadata: dict) -> int:
    """Remaining coupon uses from the configured limit minus redemptions."""
    raw_limit = metadata.get("usage_limit", metadata.get("usage_limit_per_customer", 0))
    try:
        limit = int(raw_limit or 0)
    except (TypeError, ValueError):
        limit = 0
    used = customer_pass.coupon_redemption_count or 0
    if limit <= 0:
        return 0
    return max(limit - used, 0)


def _build_v2_template_context(card, customer_pass) -> dict:
    """Build a template substitution context from customer/pass/card data."""
    customer = customer_pass.customer
    pass_data = customer_pass.pass_data or {}
    metadata = card.metadata or {}
    wallet_studio = _get_wallet_studio(card)
    card_type_config = wallet_studio.get("cardTypeConfig", {}) or {}

    total_stamps = (
        card_type_config.get("stampsRequired") or metadata.get("stamps_required") or metadata.get("total_stamps", 6)
    )
    current_stamps = customer_pass.stamp_count_val
    reward = (
        card_type_config.get("rewardDescription")
        or metadata.get("reward_description")
        or get_message("WALLET_REWARD_DEFAULT")
    )
    # Text-presentation block glyphs (not emoji) for stamp progress.
    stamps_display = "█" * current_stamps + "░" * (max(total_stamps - current_stamps, 0))
    enrolled_date = ""
    if customer_pass.enrolled_at:
        enrolled_date = customer_pass.enrolled_at.strftime("%d/%m/%Y")

    customer_name = f"{customer.first_name} {customer.last_name}".strip()
    current_date = datetime.now().strftime("%Y-%m-%d")

    return {
        "customer_name": customer_name,
        "customer_id": str(customer.id)[:8],
        "customer_email": customer.email or "",
        "customer_phone": customer.phone or "",
        "program_name": card.name or "",
        "merchant_name": card.tenant.name if card.tenant else "",
        "description": card.description or "",
        "qr_code": customer_pass.qr_code or "",
        "barcode_data": customer_pass.qr_code or "",
        "stamp_count": str(current_stamps),
        "stamps_required": str(total_stamps),
        "stamp_display": stamps_display,
        "reward_description": reward,
        "loyalty_points": str(customer_pass.cashback_balance_val),
        "points_balance": str(customer_pass.cashback_balance_val),
        "cashback_balance": str(customer_pass.cashback_balance_val),
        "cashback_percentage": str(
            card_type_config.get("cashbackPercentage") or metadata.get("cashback_percentage", 10)
        ),
        "cashback_earned": str(customer_pass.cashback_balance_val),
        "tier_name": pass_data.get("membership_tier", pass_data.get("discount_tier", "")),
        "membership_id": str(customer.id)[:8].upper(),
        "visit_count": str(customer.total_visits or 0),
        "purchase_total": "",
        "discount_amount": "",
        "gift_amount": str(customer_pass.gift_balance_val),
        "remaining_uses": str(customer_pass.multipass_remaining_val or 0),
        "session_count": "0",
        "referral_code": customer.referral_code or customer_pass.qr_code or "",
        "company_name": pass_data.get("company_name") or metadata.get("company_name") or "",
        "employee_id": pass_data.get("employee_id") or "",
        "department": pass_data.get("department") or "",
        "phone_number": customer.phone or "",
        "email_address": customer.email or "",
        "enrolled_date": enrolled_date,
        "current_date": current_date,
        "expiration_date": pass_data.get("expiry_date") or metadata.get("coupon_end_date") or "",
        "last_message": str(pass_data.get("last_message", "") or ""),
        "coupon_redemption_count": str(customer_pass.coupon_redemption_count or 0),
        "referral_count": str(customer_pass.referral_count_val),
        "benefits": (
            ", ".join(metadata.get("benefits", []))
            if isinstance(metadata.get("benefits"), list)
            else str(metadata.get("benefits", ""))
        ),
        "affiliate_code": customer_pass.qr_code or str(pass_data.get("affiliate_code", "N/A")),
        # Nested namespaces for {{namespace.leaf}} resolution (schema.resolve_token).
        "customer": {
            "name": customer_name,
            "first_name": customer.first_name or "",
            "last_name": customer.last_name or "",
            "phone": customer.phone or "",
            "email": customer.email or "",
            "visit_count": str(customer.total_visits or 0),
            "purchase_total": pass_data.get("purchase_total") or "",
        },
        "membership": {
            "id": str(customer.id)[:8].upper(),
            "tier": pass_data.get("membership_tier", pass_data.get("discount_tier", "")),
        },
        "stamp": {
            "count": str(current_stamps),
            "total": str(total_stamps),
        },
        "loyalty": {
            "points_balance": str(customer_pass.cashback_balance_val),
        },
        "cashback": {
            "earned": str(customer_pass.cashback_balance_val),
            "balance": str(customer_pass.cashback_balance_val),
        },
        "coupon": {
            "discount_amount": pass_data.get("discount_amount") or "",
            "used_count": str(customer_pass.coupon_redemption_count or 0),
            "remaining_uses": str(_coupon_remaining_uses(customer_pass, metadata)),
        },
        "gift": {
            "balance": str(customer_pass.gift_balance_val),
        },
        "program": {
            "name": card.name or "",
            "reward_description": reward,
        },
        "merchant": {
            "name": card.tenant.name if card.tenant else "",
            "company_name": pass_data.get("company_name") or metadata.get("company_name") or "",
            "department": pass_data.get("department") or "",
            "employee_id": pass_data.get("employee_id") or "",
        },
        "referral": {
            "code": customer.referral_code or customer_pass.qr_code or "",
            "friend_name": pass_data.get("friend_name") or "",
        },
        "session": {
            "count": "0",
        },
        "pass": {
            "expiration_date": pass_data.get("expiry_date") or metadata.get("coupon_end_date") or "",
            "current_date": current_date,
            "enrolled_date": enrolled_date,
            "barcode_data": customer_pass.qr_code or "",
            "qr_code": customer_pass.qr_code or "",
            "last_message": str(pass_data.get("last_message", "") or ""),
        },
    }


# Legacy single-brace {key} that is not part of a {{...}} token.
_LEGACY_SINGLE_BRACE_RE = re.compile(r"(?<!\{)\{([a-zA-Z0-9_]+)\}(?!\})")


def _resolve_v2_dynamic_value(value: str, context: dict) -> str:
    """Resolve pass-schema {{namespace.leaf}} tokens and legacy {key} placeholders.

    Namespaced tokens resolve via schema.resolve_token (the target vocabulary),
    then the preview-parity flat lookups (``preview_slots.resolve_legacy_template``,
    JS ``resolveLegacyTemplate`` mirror). WD-5: an unknown/unresolvable token
    resolves to the EMPTY STRING — never raw on an issued pass and never as a
    stray ``}`` — exactly what the preview shows (a blank slot the blank rule
    then omits). Legacy single-brace {key} still works for pre-P1 data; unknown
    single-brace keys resolve to empty for the same reason.
    """
    if not isinstance(value, str):
        return value

    value = resolve_template(value, context)

    def legacy_replacer(match: re.Match) -> str:
        key = match.group(1)
        if key in context and context[key] is not None:
            resolved = context[key]
            if isinstance(resolved, str):
                return resolved
            return str(resolved)
        # WD-5: an unknown {key} is no data — never the raw text on a pass.
        return ""

    value = _LEGACY_SINGLE_BRACE_RE.sub(legacy_replacer, value)
    # Preview parity for anything left: flat map/ns_leaf/camel lookups, and
    # unknown {{namespace.leaf}} tokens resolve to '' (never raw on a card).
    return preview_slots.resolve_legacy_template(value, preview_slots.flat_context(context))


# Default Apple changeMessages for well-known mutable field ids. Used only
# when the Studio field has no explicit notification config so a redemption
# never leaves Wallet silent on a field whose value the engine mutates.
_DEFAULT_CHANGE_MESSAGES: dict[str, str] = {
    "stamps": "WALLET_CHANGE_NEW_STAMP",
    "stamp_count": "WALLET_CHANGE_NEW_STAMP",
    "balance": "WALLET_CHANGE_BALANCE_UPDATED",
    "cashback_balance": "WALLET_CHANGE_BALANCE_UPDATED",
    "gift_balance": "WALLET_CHANGE_BALANCE_UPDATED",
    "remaining": "WALLET_REMAINING_USES_CHANGE",
    "remaining_uses": "WALLET_REMAINING_USES_CHANGE",
    "multipass_remaining": "WALLET_REMAINING_USES_CHANGE",
    "status": "WALLET_CHANGE_USED_COUNT",
    "coupon_redemption_count": "WALLET_CHANGE_USED_COUNT",
    "refs": "WALLET_CHANGE_REFERRAL_COUNT",
    "referral_count": "WALLET_CHANGE_REFERRAL_COUNT",
    "tier": "WALLET_CHANGE_TIER_UPDATED",
    "current_tier_name": "WALLET_CHANGE_TIER_UPDATED",
    "last_message": "WALLET_CHANGE_NEW_MESSAGE",
}


def _map_v2_field_to_apple(field: dict, context: dict) -> dict:
    """Map a Wallet Pass Studio V2 UnifiedField to Apple PassKit format."""
    value = field.get("value", "")
    is_dynamic = field.get("isDynamic", False)
    if is_dynamic:
        template = field.get("dynamicTemplate") or value
        value = _resolve_v2_dynamic_value(template, context)
    else:
        value = _resolve_v2_dynamic_value(value, context)

    apple_field = {
        "key": field.get("id", "field"),
        "label": field.get("label", ""),
        "value": value,
        # Kept only for in-memory sort; stripped before pass.json is written.
        "_order": field.get("order", 0),
    }

    apple_options = field.get("appleOptions", {}) or {}
    # Structured notification config takes precedence
    notifications = field.get("notifications", {}) or {}
    apple_change_cfg = notifications.get("appleChangeMessage")
    if isinstance(apple_change_cfg, dict) and apple_change_cfg.get("enabled"):
        apple_field["changeMessage"] = apple_change_cfg.get("message", "")
    elif isinstance(apple_change_cfg, str) and apple_change_cfg:
        apple_field["changeMessage"] = apple_change_cfg
    elif apple_options.get("changeMessage"):
        apple_field["changeMessage"] = apple_options["changeMessage"]
    else:
        default_msg_code = _DEFAULT_CHANGE_MESSAGES.get(str(field.get("id", "")))
        if default_msg_code:
            apple_field["changeMessage"] = get_message(default_msg_code)
    if apple_options.get("textAlignment"):
        apple_field["textAlignment"] = apple_options["textAlignment"]
    if apple_options.get("dateStyle"):
        apple_field["dateStyle"] = apple_options["dateStyle"]
    if apple_options.get("timeStyle"):
        apple_field["timeStyle"] = apple_options["timeStyle"]
    if apple_options.get("numberStyle"):
        apple_field["numberStyle"] = apple_options["numberStyle"]
    if apple_options.get("currencyCode"):
        apple_field["currencyCode"] = apple_options["currencyCode"]
    if apple_options.get("attributedValue"):
        apple_field["attributedValue"] = _resolve_v2_dynamic_value(apple_options["attributedValue"], context)
    elif field.get("formatting", {}).get("isLink"):
        link_url = field.get("formatting", {}).get("linkUrl", "")
        apple_field["attributedValue"] = f"<a href='{link_url}'>{value}</a>"

    return apple_field


def _build_v2_apple_fields(card, customer_pass) -> dict | None:
    """Build Apple PassKit fields from Wallet Pass Studio V2 state."""
    wallet_studio = _get_wallet_studio(card)
    fields = wallet_studio.get("fields")
    if not fields or not isinstance(fields, list):
        return None

    context = _build_v2_template_context(card, customer_pass)
    # INF-02 parity: the card-info runtime keys ({terms}, {expiry},
    # {next_reward}, {points_to_next_reward}, {reward_level_descriptions},
    # {issuer_info}, ...) resolve on Apple back fields exactly as Google's
    # `_replacer` resolves them — without this merge the raw {key} placeholder
    # would leak onto the issued pass.
    from .builders.card_info import _build_card_info_values

    context.update(_build_card_info_values(card, customer_pass, customer_pass.customer, card.tenant))

    groups = {
        "headerFields": [],
        "primaryFields": [],
        "secondaryFields": [],
        "auxiliaryFields": [],
        "backFields": [],
    }
    group_map = {
        "header": "headerFields",
        "headerFields": "headerFields",
        "primary": "primaryFields",
        "primaryFields": "primaryFields",
        "secondary": "secondaryFields",
        "secondaryFields": "secondaryFields",
        "auxiliary": "auxiliaryFields",
        "auxiliaryFields": "auxiliaryFields",
        "back": "backFields",
        "backFields": "backFields",
    }

    for field in fields:
        if not isinstance(field, dict):
            continue
        if not field.get("showOnApple", True):
            continue
        group = field.get("fieldGroup")
        if not isinstance(group, str):
            continue
        apple_group = group_map.get(group)
        if not apple_group:
            continue
        mapped = _map_v2_field_to_apple(field, context)
        # WD-5 blank rule (export parity, utils/design-slots.ts): a field whose
        # RESOLVED value is blank is omitted entirely — label and all — exactly
        # as the preview omits it. Never a label over an empty body.
        if str(mapped.get("value", "") if mapped.get("value") is not None else "").strip() == "":
            continue
        groups[apple_group].append(mapped)

    # Sort each group by order, then drop the sort key so pass.json stays clean
    for group_fields in groups.values():
        group_fields.sort(key=lambda f: f.get("_order", 0))
        for apple_f in group_fields:
            apple_f.pop("_order", None)

    # Add V2 back content fields. The designer keeps two parallel back-field
    # stores (fields with fieldGroup "back" and backContent.fields); when both
    # carry the same entry, de-duplicate by label + value so the pass back
    # never renders the same field twice.
    back_content = wallet_studio.get("backContent", {}) or {}
    back_fields_v2 = back_content.get("fields", [])
    seen_back_keys = {(apple_f.get("label", ""), apple_f.get("value", "")) for apple_f in groups["backFields"]}
    for back_field in back_fields_v2:
        if not isinstance(back_field, dict):
            continue
        field_id = back_field.get("id", f"back_{len(groups['backFields'])}")
        label = back_field.get("label", "")
        value = _resolve_v2_dynamic_value(back_field.get("value", ""), context)
        # WD-5 blank rule (export parity): a back row whose resolved value is
        # blank is omitted — link rows included (AppleWalletBackCard applies
        # the same rule to plain and link rows from both back stores).
        if str(value if value is not None else "").strip() == "":
            continue
        if (label, value) in seen_back_keys:
            continue
        seen_back_keys.add((label, value))
        apple_back = {"key": field_id, "label": label, "value": value}
        if back_field.get("isLink"):
            link_url = back_field.get("url") or back_field.get("value", "")
            if link_url:
                display = label or value or link_url
                apple_back["attributedValue"] = f"<a href='{link_url}'>{display}</a>"
        groups["backFields"].append(apple_back)

    # WD-5 export parity — bake the derived hero/pill exactly like the preview
    # (`preview_slots.py` mirrors utils/hero-metric.ts and utils/header-badge.ts).
    # When the design's own slots are empty, the exported pass gets the same
    # labelled cardTypeConfig metric the preview shows — never an invented
    # value. The referral/affiliate heroes use ONLY the customer's real code
    # (system data): the template context's qr_code / "N/A" fallbacks and the
    # referralCodePattern / affiliateCodePattern generation formats must never
    # become hero values.
    wallet_cfg = wallet_studio.get("cardTypeConfig") or {}
    card_kind = str(wallet_studio.get("cardType") or card.card_type or "")
    hero_ctx = {
        "referral_code": str(getattr(customer_pass.customer, "referral_code", "") or ""),
        "affiliate_code": str((customer_pass.pass_data or {}).get("affiliate_code") or ""),
    }
    # Frozen-hero fix: the derived stamp fraction binds to the pass's LIVE
    # count (customer_pass.stamp_count_val), never the static design sample
    # (cardTypeConfig.stampsAtIssue) — the preview shows the sample only at
    # design time; an issued pass shows the customer's real stamps.
    live_stamp_count = customer_pass.stamp_count_val
    if not groups["primaryFields"]:
        hero = preview_slots.resolve_hero_metric(
            card_kind,
            wallet_cfg,
            hero_ctx,
            preview_slots.message_label,
            live_stamp_count=live_stamp_count,
        )
        if hero:
            groups["primaryFields"].append({"key": "hero", "label": hero["label"], "value": hero["value"]})
    if not groups["headerFields"]:
        pill = preview_slots.resolve_pill_slot(
            None,
            card_kind,
            wallet_cfg,
            hero_ctx,
            preview_slots.message_label,
            live_stamp_count=live_stamp_count,
        )
        if pill:
            groups["headerFields"].append({"key": "status_badge", "label": pill["label"], "value": pill["value"]})

    # Remove empty groups to keep pass.json clean
    return {k: v for k, v in groups.items() if v}

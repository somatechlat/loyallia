"""
Back-content → Google Wallet module mapping (INF-02 / INF-03).

The designer's "Información de Tarjeta" toggles create ``card-info-*`` back
fields whose values are runtime tokens. This module turns those tokens into
real per-pass values, maps the field selection to Google's ``infoModuleData``
label/value rows — the Android counterpart of the Apple card-info back
fields — and builds ``linksModuleData`` URIs from the designer's back links.
"""

import logging
import re
from urllib.parse import quote

from django.conf import settings

from apps.tenants.models import PlatformSetting
from common.messages import get_message

logger = logging.getLogger(__name__)

#: Every key `_build_card_info_values` resolves (INF-02 / INF-03 vocabulary).
CARD_INFO_VALUE_KEYS = frozenset(
    {
        "terms",
        "expiry",
        "expiration_date",
        "next_reward",
        "points_to_next_reward",
        "points_balance",
        "loyalty_points",
        "total_visits",
        "visit_count",
        "reward_levels",
        "reward_level_descriptions",
        "locations",
        "issuer_info",
        "serial_number",
        "created_by",
        "last_updated",
        "referral_share",
    }
)


def _get_v2_google_info_module_config(card) -> dict:
    """Return the Google info-module config (INF-03) from WalletStudio V2 state.

    Absent on states saved before INF-03 — those keep the legacy rendering.
    """
    from .base import _get_wallet_studio

    wallet_studio = _get_wallet_studio(card)
    google_cfg = wallet_studio.get("google") or {}
    info_module = google_cfg.get("infoModule") if isinstance(google_cfg, dict) else None
    return info_module if isinstance(info_module, dict) else {}


def _points_to_next_reward(card_type_config: dict, metadata: dict, customer_pass, customer) -> str:
    """Points still missing for the next reward (client: "puntos de la próxima recompensa").

    Semantics per program shape:
        - stamp cards: stamps still missing for the configured reward;
        - levelled programs (``cardTypeConfig.tiers`` or ``cashback_tiers``):
          remaining amount against the next threshold from the accumulated
          spend (``customer.total_spent``);
        - programs without a level ladder: empty string (never a raw token).
    """
    stamps_required = card_type_config.get("stampsRequired") or metadata.get("stamps_required")
    if stamps_required:
        current = getattr(customer_pass, "stamp_count_val", 0) or 0
        return str(max(int(stamps_required) - int(current), 0))

    thresholds: list = []
    for tier in card_type_config.get("tiers") or []:
        if isinstance(tier, dict):
            try:
                thresholds.append(float(tier.get("threshold", 0)))
            except (TypeError, ValueError):
                continue
    for tier in metadata.get("cashback_tiers") or []:
        if isinstance(tier, dict):
            try:
                thresholds.append(float(tier.get("threshold", 0)))
            except (TypeError, ValueError):
                continue
    thresholds.sort()
    if not thresholds:
        return ""

    try:
        spent = float(getattr(customer, "total_spent", 0) or 0)
    except (TypeError, ValueError):
        spent = 0.0
    for threshold in thresholds:
        if threshold > spent:
            remaining = threshold - spent
            return str(int(remaining)) if remaining.is_integer() else f"{remaining:.2f}"
    return "0"


def _reward_level_descriptions(card_type_config: dict, metadata: dict) -> str:
    """One description per reward level (client: "descripción de cada nivel de recompensa").

    Cashback tiers use the merchant-authored benefits text; discount tiers use
    name + percentage + threshold. Levels without any description are skipped.
    """
    parts = []
    for tier in metadata.get("cashback_tiers") or []:
        if not isinstance(tier, dict) or not tier.get("name"):
            continue
        benefits = str(tier.get("benefits") or "").strip()
        parts.append(f"{tier['name']}: {benefits}" if benefits else str(tier["name"]))
    if not parts:
        for tier in card_type_config.get("tiers") or []:
            if not isinstance(tier, dict) or not tier.get("tierName"):
                continue
            pieces = [str(tier["tierName"])]
            if tier.get("discountPercentage") is not None:
                pieces.append(f"{tier.get('discountPercentage')}%")
            if tier.get("threshold") is not None:
                pieces.append(f"({tier.get('threshold')})")
            parts.append(" ".join(pieces))
    return "; ".join(parts)


def _issuer_info() -> str:
    """Issuer block: Loyallia branding plus the configured support contact."""
    contact = PlatformSetting.get("WALLET_SUPPORT_EMAIL", default=getattr(settings, "DEFAULT_FROM_EMAIL", "") or "")
    branding = get_message("WALLET_POWERED_BY")
    return f"{branding} · {contact}" if contact else branding


def _build_card_info_values(card, customer_pass, customer, tenant) -> dict:
    """Real values for the card-info runtime vocabulary (INF-02 / INF-03).

    Mirrors the Apple V2 template context so the same designer tokens resolve
    to the same data on both ecosystems. Sources without data resolve to an
    empty string — a raw ``{token}`` placeholder must never leak onto a pass.
    """
    pass_data = getattr(customer_pass, "pass_data", None) or {}
    metadata = card.metadata or {}
    wallet_studio = metadata.get("wallet_studio") or {}
    back_content = wallet_studio.get("backContent") or {}
    card_type_config = wallet_studio.get("cardTypeConfig") or {}

    expiration = str(pass_data.get("expiry_date") or metadata.get("coupon_end_date") or "")
    last_updated = getattr(customer_pass, "last_updated", None)

    tiers_cfg = card_type_config.get("tiers") or []
    if isinstance(tiers_cfg, list) and tiers_cfg:
        reward_levels = ", ".join(
            f"{tier.get('tierName', '')} {tier.get('discountPercentage', '')}%".strip()
            for tier in tiers_cfg
            if isinstance(tier, dict) and tier.get("tierName")
        )
    else:
        reward_levels = str(card_type_config.get("tierName") or pass_data.get("membership_tier", "") or "")

    location_names = ""
    if card.tenant_id:
        location_qs = card.tenant.locations.filter(is_active=True)[: settings.PASS_GOOGLE_MAX_LOCATIONS]
        location_names = ", ".join(f"{loc.name} ({loc.city})" if loc.city else str(loc.name) for loc in location_qs)

    enroll_base = PlatformSetting.get("ENROLL_BASE_URL", default=getattr(settings, "PUBLIC_BASE_URL", "") or "")
    referral_share = f"{str(enroll_base).rstrip('/')}/enroll/{card.id}" if enroll_base else ""

    # A card with no configured end date is open-ended: the client asks for
    # "validez: ilimitado" instead of an empty value (B.7.4 expiry row).
    expiry_value = expiration or get_message("WALLET_UNLIMITED")

    return {
        "terms": str(back_content.get("termsAndConditions") or ""),
        "expiry": expiry_value,
        "expiration_date": expiry_value,
        "next_reward": str(card_type_config.get("rewardDescription") or metadata.get("reward_description") or ""),
        "points_to_next_reward": _points_to_next_reward(card_type_config, metadata, customer_pass, customer),
        "points_balance": str(getattr(customer_pass, "cashback_balance_val", 0)),
        "loyalty_points": str(getattr(customer_pass, "cashback_balance_val", 0)),
        "total_visits": str(getattr(customer, "total_visits", 0) or 0),
        "visit_count": str(getattr(customer, "total_visits", 0) or 0),
        "reward_levels": reward_levels,
        "reward_level_descriptions": _reward_level_descriptions(card_type_config, metadata),
        "locations": location_names,
        "issuer_info": _issuer_info(),
        "serial_number": str(getattr(customer_pass, "id", "") or ""),
        "created_by": get_message("WALLET_INFO_CREATED_BY"),
        "last_updated": last_updated.strftime("%d/%m/%Y") if last_updated else "",
        "referral_share": referral_share,
    }


def _build_v2_info_module_data(card, customer_pass, customer, tenant) -> dict | None:
    """Build Google Wallet infoModuleData (INF-03) from card-info back fields.

    The enabled ``card-info-*`` back fields (the same designer toggles that
    drive the Apple back) become label/value rows paired two per row, matching
    the studio preview. Returns ``None`` when the merchant has not enabled the
    module so legacy passes keep their text-module rendering untouched.
    """
    # Lazy import: base imports this module at import time (card-info values).
    from .base import _get_wallet_studio, _resolve_v2_dynamic_value

    info_module = _get_v2_google_info_module_config(card)
    if not info_module.get("enabled"):
        return None

    wallet_studio = _get_wallet_studio(card)
    back_content = wallet_studio.get("backContent") or {}
    back_fields = back_content.get("fields") if isinstance(back_content, dict) else []
    if not isinstance(back_fields, list):
        back_fields = []

    active = sorted(
        (
            back_field
            for back_field in back_fields
            # Every enabled card-info field becomes a row (Apple parity: link
            # fields render as a row and additionally as a clickable link).
            if isinstance(back_field, dict) and str(back_field.get("id") or "").startswith("card-info-")
        ),
        key=lambda f: f.get("order", 0),
    )

    columns = []
    for back_field in active:
        label = str(back_field.get("label") or "")
        value = _resolve_v2_dynamic_value(str(back_field.get("value") or ""), card, customer_pass, customer, tenant)
        if not label and not value:
            continue
        columns.append({"label": label, "value": value})

    label_value_rows = [{"columns": columns[i : i + 2]} for i in range(0, len(columns), 2)]
    return {
        "labelValueRows": label_value_rows,
        "showLastUpdateTime": bool(info_module.get("showLastUpdateTime", True)),
    }


def _build_v2_links_module_data(card) -> list:
    """Build Google Wallet linksModuleData.uris from WalletStudio V2 back content.

    Link values are template-resolved and must be real URIs — a raw ``{token}``
    placeholder is never emitted (Google rejects or renders it as garbage).
    The card-info ``locations`` link expands to one maps URI per active branch
    ("Location links (all branches)" in the card-info spec).
    """
    # Lazy import: base imports this module at import time (card-info values).
    from .base import _get_v2_google_config, _get_wallet_studio, _resolve_v2_dynamic_value

    wallet_studio = _get_wallet_studio(card)
    back_content = wallet_studio.get("backContent") or {}
    back_fields = back_content.get("fields") if isinstance(back_content, dict) else []
    if not isinstance(back_fields, list):
        return []

    uris = []
    for back_field in back_fields:
        if not isinstance(back_field, dict):
            continue
        if not back_field.get("isLink"):
            continue
        description = back_field.get("label") or back_field.get("description") or "Link"
        field_id = back_field.get("id") or f"link_{len(uris)}"

        if field_id == "card-info-locations":
            if card.tenant_id:
                for loc in card.tenant.locations.filter(is_active=True)[: settings.PASS_GOOGLE_MAX_LOCATIONS]:
                    query = ", ".join(str(part) for part in (loc.name, loc.address, loc.city) if part)
                    if not query:
                        continue
                    uris.append(
                        {
                            "uri": f"https://maps.google.com/?q={quote(query)}",
                            "description": str(loc.name) or description,
                            "id": f"card-info-location-{loc.id}",
                        }
                    )
            continue

        uri = _resolve_v2_dynamic_value(
            str(back_field.get("value") or back_field.get("url") or ""), card, None, None, card.tenant
        )
        if not uri:
            continue
        if uri.startswith("www."):
            uri = f"https://{uri}"
        if not re.match(r"^(https?://|tel:|mailto:)", uri):
            logger.warning("Non-URI link value dropped from linksModuleData (%s): %s", field_id, uri)
            continue
        uris.append({"uri": uri, "description": description, "id": field_id})

    # Also include any explicit links from google config
    google_cfg = _get_v2_google_config(card)
    extra_links = google_cfg.get("linksModuleUris") or []
    if isinstance(extra_links, list):
        for link in extra_links:
            if isinstance(link, dict) and link.get("uri"):
                uris.append(
                    {
                        "uri": link["uri"],
                        "description": link.get("description", "Link"),
                        "id": link.get("id") or f"google_link_{len(uris)}",
                    }
                )

    return uris

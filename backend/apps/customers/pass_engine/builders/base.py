"""
Base utilities for Google Wallet pass builders.
"""

import logging
import re
from datetime import datetime
from typing import Any

from django.conf import settings

from apps.customers.pass_engine import preview_slots
from apps.customers.pass_engine.schema import resolve_template
from apps.tenants.models import PlatformSetting
from common.messages import get_message
from common.platform_config import get_platform_config

from .card_info import CARD_INFO_VALUE_KEYS, _build_card_info_values, _get_v2_google_info_module_config

logger = logging.getLogger(__name__)

# Google Wallet API barcode type mapping (ref: developers.google.com/wallet/generic/rest/v1/Barcode)
GOOGLE_BARCODE_FORMATS = {
    "qr_code": "QR_CODE",
    "aztec": "AZTEC",
    "code_128": "CODE_128",
    "pdf417": "PDF_417",
    "data_matrix": "DATA_MATRIX",
}


def _get_barcode_type(card) -> str:
    """Map Loyallia card barcode_type to Google Wallet Barcode.type."""
    return GOOGLE_BARCODE_FORMATS.get(card.barcode_type, "QR_CODE")


def _get_issuer_id() -> str:
    """Return the Google Wallet Issuer ID from Vault (not cached settings).

    This ensures the real issuer ID is always used, even if Django settings
    were loaded before the Vault secret was set.
    """
    from common.vault import get_secret

    issuer_id = get_secret("google_wallet_issuer_id", default="")
    if issuer_id and issuer_id not in ("", "n/a", "PLACEHOLDER_ISSUER_ID"):
        return issuer_id
    # Fallback to settings for backward compatibility
    return getattr(settings, "GOOGLE_WALLET_ISSUER_ID", "")


def _map_card_type_to_style(card_type: str) -> dict:
    """Map Loyallia card type to Google Wallet loyalty program fields."""
    styles = {
        "stamp": {"programName": get_message("WALLET_PROGRAM_STAMP")},
        "cashback": {"programName": get_message("WALLET_PROGRAM_CASHBACK")},
        "coupon": {"programName": get_message("WALLET_PROGRAM_COUPON")},
        "vip_membership": {"programName": get_message("WALLET_PROGRAM_VIP")},
        "gift_certificate": {"programName": get_message("WALLET_PROGRAM_GIFT")},
        "referral_pass": {"programName": get_message("WALLET_PROGRAM_REFERRAL")},
        "discount": {"programName": get_message("WALLET_PROGRAM_DISCOUNT")},
        "corporate_discount": {"programName": get_message("WALLET_PROGRAM_CORPORATE")},
        "multipass": {"programName": get_message("WALLET_PROGRAM_MULTIPASS")},
        "affiliate": {"programName": get_message("WALLET_PROGRAM_AFFILIATE")},
    }
    return styles.get(card_type, {"programName": get_message("WALLET_PROGRAM_LOYALTY")})


def _resolve_gw_type(card_type: str) -> str:
    """
    Map Loyallia card_type to the correct Google Wallet API class family.
    Reference: https://developers.google.com/wallet/generic/rest/v1
    """
    OFFER_TYPES = {"coupon", "discount", "corporate_discount", "referral_pass"}
    GIFT_TYPES = {"gift_certificate"}
    if card_type in OFFER_TYPES:
        return "offer"
    elif card_type in GIFT_TYPES:
        return "giftCard"
    return "loyalty"


def _is_local_or_private_url(url: str) -> bool:
    """Check if a URL uses a local/private IP that Google servers cannot reach."""
    if not url:
        return False
    local_patterns = [
        r"http://localhost[:/]",
        r"http://127\.\d+\.\d+\.\d+[:/]",
        r"http://192\.168\.\d+\.\d+[:/]",
        r"http://10\.\d+\.\d+\.\d+[:/]",
        r"http://172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+[:/]",
        r"https?://\[?::1\]?[:/]",
    ]
    return any(re.search(pattern, url, re.IGNORECASE) for pattern in local_patterns)


def _resolve_url(url: str, base_url: str) -> str:
    """Convert relative image URLs to absolute for Google Wallet API.

    Google Wallet servers fetch images directly, so they need full URLs.
    If the base URL is a local/private IP, returns a public placeholder
    so Google Wallet works during development.
    """
    if not url:
        return url
    if url.startswith("http://") or url.startswith("https://"):
        if _is_local_or_private_url(url):
            return _public_placeholder_for_url(url)
        return url
    if url.startswith("/"):
        if not base_url:
            base_url = get_platform_config("public_base_url", getattr(settings, "PUBLIC_BASE_URL", ""))
        if not base_url:
            logger.warning("Cannot resolve relative URL %s: no base_url available", url)
            return url
        resolved = base_url.rstrip("/") + url
        if _is_local_or_private_url(resolved):
            return _public_placeholder_for_url(url)
        return resolved
    return url


def _public_placeholder_for_url(original_url: str) -> str:
    """Return the platform placeholder image URL for unreachable asset URLs.

    Google Wallet servers cannot fetch local/private network IPs, so whenever
    an asset URL resolves to one (any environment) it is replaced by the
    `WALLET_PLACEHOLDER_IMAGE` PlatformSetting — which may be "" (no image),
    not a guaranteed working URL.
    """
    return PlatformSetting.get("WALLET_PLACEHOLDER_IMAGE", default="")


def _get_google_locations(card) -> list:
    """Build location array from tenant locations for Google Wallet geo-push."""
    locations = []
    # Locations belong to the Tenant
    tenant_locations = card.tenant.locations.filter(is_active=True)[: settings.PASS_GOOGLE_MAX_LOCATIONS]

    for loc in tenant_locations:
        try:
            if loc.latitude and loc.longitude:
                locations.append({"latitude": float(loc.latitude), "longitude": float(loc.longitude)})
        except (ValueError, TypeError):
            continue
    return locations


# ---------------------------------------------------------------------------
# WalletStudio V2 helpers
# ---------------------------------------------------------------------------


def _get_wallet_studio(card) -> dict:
    """Return the wallet_studio dict from card metadata, if any."""
    metadata = card.metadata or {}
    if isinstance(metadata, dict):
        return metadata.get("wallet_studio", {}) or {}
    return {}


def _get_v2_google_config(card) -> dict:
    """Return the google-specific config from WalletStudio V2 state."""
    return _get_wallet_studio(card).get("google", {}) or {}


def _get_v2_image_url(v2_images: dict, key: str) -> str:
    """Extract an absolute image URL from a WalletStudio V2 image asset."""
    asset = v2_images.get(key) if isinstance(v2_images, dict) else None
    if isinstance(asset, dict):
        return asset.get("url") or ""
    if isinstance(asset, str):
        return asset
    return ""


def _get_v2_image_crop(v2_images: dict, key: str) -> dict | None:
    """Extract a non-identity ``ImageAsset.crop`` from a WalletStudio V2 image asset."""
    asset = v2_images.get(key) if isinstance(v2_images, dict) else None
    if not isinstance(asset, dict) or not isinstance(asset.get("crop"), dict):
        return None
    crop = asset["crop"]
    if (
        float(crop.get("zoom") or 1) == 1
        and float(crop.get("offsetX") or 0) == 0
        and float(crop.get("offsetY") or 0) == 0
        and float(crop.get("rotate") or 0) == 0
        and not crop.get("flipH")
        and not crop.get("flipV")
    ):
        return None
    return crop


def _resolve_v2_dynamic_value(template: str, card, customer_pass, customer, tenant) -> str:
    """Resolve WalletStudio V2 dynamic templates to real values.

    Target vocabulary is pass-schema `{{namespace.leaf}}` via
    `apps.customers.pass_engine.schema.resolve_token` (see `resolve_template`),
    then the preview-parity flat lookups (`preview_slots.resolve_legacy_template`).
    Legacy single-brace `{key}` placeholders still resolve for pre-P1 data.

    WD-5 (identical to the Apple V2 resolver): an unknown/unresolvable token
    resolves to the EMPTY STRING — never raw on an issued pass. ``customer``/
    ``customer_pass`` may be None (the card-info links module resolves without
    them): customer tokens then resolve to empty strings. Supported legacy keys:
        {customer_name}, {first_name}, {last_name}, {email}
        {program_name}, {card_name}, {business_name}, {tenant_name}, {merchant_name}
        {stamp_count}, {cashback_balance}, {gift_balance}
        {referral_count}, {coupon_redemption_count}, {corporate_discount}
        {discount_tier}, {current_tier}, {membership_tier}
        {qr_code}, {account_id}, {balance}, {points}
        {bundle_remaining}, {bundle_size}, {enrolled_date}
        {coupon_end_date}, {usage_limit}, {company_name}
    Card-info runtime keys (INF-02/INF-03, mirrored from the Apple V2 context):
        {terms}, {expiry}, {expiration_date}, {next_reward}
        {points_to_next_reward}, {points_balance}, {loyalty_points}
        {total_visits}, {visit_count}, {reward_levels}
        {reward_level_descriptions}, {locations}, {issuer_info}
        {serial_number}, {created_by}, {last_updated}, {referral_share}
    """
    if not template or not isinstance(template, str):
        return template or ""

    pass_data = getattr(customer_pass, "pass_data", None) or {}
    metadata = card.metadata or {}
    wallet_studio = metadata.get("wallet_studio") or {}
    card_type_config = wallet_studio.get("cardTypeConfig") or {}
    customer_name = f"{getattr(customer, 'first_name', '') or ''} {getattr(customer, 'last_name', '') or ''}".strip()
    current_stamp = getattr(customer_pass, "stamp_count_val", 0)
    stamps_required = (
        card_type_config.get("stampsRequired")
        or metadata.get("stamps_required")
        or getattr(card, "stamps_required", 0)
        or 0
    )
    reward = card_type_config.get("rewardDescription") or metadata.get("reward_description") or ""
    # Card-info values (INF-02/INF-03) resolve lazily: templates without a
    # card-info token never touch the pass/tenant data those values need.
    card_info_values: dict | None = None
    schema_context = {
        "customer": {
            "name": customer_name,
            "first_name": getattr(customer, "first_name", "") or "",
            "last_name": getattr(customer, "last_name", "") or "",
            "email": getattr(customer, "email", "") or "",
            "phone": getattr(customer, "phone", "") or "",
        },
        "stamp": {
            "count": str(current_stamp),
            "total": str(stamps_required),
            "reward": reward,
        },
        "cashback": {
            "balance": str(getattr(customer_pass, "cashback_balance_val", 0)),
            "percentage": str(card_type_config.get("cashbackPercentage") or metadata.get("cashback_percentage", 0)),
        },
        "gift": {
            "balance": str(getattr(customer_pass, "gift_balance_val", 0)),
        },
        "program": {
            "name": getattr(card, "name", "") or "",
            "reward_description": reward,
        },
        "merchant": {
            "name": getattr(tenant, "name", "") or "",
        },
        "pass": {
            "qr_code": getattr(customer_pass, "qr_code", "") or "",
            "barcode_data": getattr(customer_pass, "qr_code", "") or "",
            "last_message": str(pass_data.get("last_message", "") or ""),
            "expiration_date": pass_data.get("expiry_date") or metadata.get("coupon_end_date") or "",
            "current_date": datetime.now().strftime("%Y-%m-%d"),
            "enrolled_date": (
                customer_pass.enrolled_at.strftime("%d/%m/%Y") if getattr(customer_pass, "enrolled_at", None) else ""
            ),
        },
    }
    template = resolve_template(template, schema_context)

    def _replacer(match: re.Match) -> str:
        nonlocal card_info_values
        key = match.group(1).strip().lower()

        if key == "customer_name":
            return customer_name
        # customer may be None (card_info links module resolves with
        # customer_pass=None, customer=None) — resolve to "" like the
        # schema context does instead of crashing the pass build.
        if key == "first_name":
            return getattr(customer, "first_name", "") or ""
        if key == "last_name":
            return getattr(customer, "last_name", "") or ""
        if key == "email":
            return getattr(customer, "email", "") or ""
        if key in ("program_name", "card_name"):
            return card.name or ""
        if key in ("business_name", "tenant_name", "merchant_name"):
            return tenant.name or ""
        if key == "stamp_count":
            return str(getattr(customer_pass, "stamp_count_val", 0))
        if key == "cashback_balance":
            return str(getattr(customer_pass, "cashback_balance_val", 0))
        if key == "gift_balance":
            return str(getattr(customer_pass, "gift_balance_val", 0))
        if key == "referral_count":
            return str(getattr(customer_pass, "referral_count_val", 0))
        if key == "coupon_redemption_count":
            return str(getattr(customer_pass, "coupon_redemption_count", 0))
        if key == "corporate_discount":
            return str(getattr(customer_pass, "corporate_discount", 0))
        if key == "discount_tier":
            return getattr(customer_pass, "discount_tier", "") or pass_data.get("discount_tier", "")
        if key == "current_tier":
            return getattr(customer_pass, "discount_tier", "") or pass_data.get("discount_tier", "")
        if key == "membership_tier":
            return pass_data.get("membership_tier", "")
        if key == "qr_code":
            return getattr(customer_pass, "qr_code", "") or ""
        if key == "account_id":
            return str(customer.id)[:8] if customer is not None else ""
        if key == "balance":
            return str(getattr(customer_pass, "gift_balance_val", 0))
        if key == "points":
            return str(getattr(customer_pass, "stamp_count_val", 0))
        if key == "bundle_remaining":
            return str(getattr(customer_pass, "multipass_remaining_val", 0))
        if key == "bundle_size":
            metadata = card.metadata or {}
            return str(metadata.get("bundle_size", settings.PASS_GOOGLE_BUNDLE_SIZE_DEFAULT))
        if key == "coupon_end_date":
            metadata = card.metadata or {}
            return str(metadata.get("coupon_end_date", pass_data.get("expiry_date", "")))
        if key == "enrolled_date":
            enrolled_at = getattr(customer_pass, "enrolled_at", None)
            return enrolled_at.strftime("%d/%m/%Y") if enrolled_at else ""
        if key == "usage_limit":
            metadata = card.metadata or {}
            return str(metadata.get("usage_limit", metadata.get("usage_limit_per_customer", 1)))
        if key == "company_name":
            metadata = card.metadata or {}
            return str(pass_data.get("company_name", metadata.get("company_name", card.name)))
        if key in CARD_INFO_VALUE_KEYS:
            if card_info_values is None:
                card_info_values = _build_card_info_values(card, customer_pass, customer, tenant)
            return card_info_values[key]

        # WD-5: an unknown {key} is no data — never the raw token on a pass
        # (the preview resolves it to empty and omits the slot).
        return ""

    template = re.sub(r"(?<!\{)\{([a-zA-Z0-9_]+)\}(?!\})", _replacer, template)
    # Preview parity for anything left: flat map/ns_leaf/camel lookups, and
    # unknown {{namespace.leaf}} tokens resolve to '' (never raw on a card).
    return preview_slots.resolve_legacy_template(template, preview_slots.flat_context(schema_context))


def _build_v2_text_modules_data(card, customer_pass, customer, tenant) -> list:
    """Build Google Wallet textModulesData from WalletStudio V2 fields and back content."""
    wallet_studio = _get_wallet_studio(card)
    fields = wallet_studio.get("fields") or []
    back_content = wallet_studio.get("backContent") or {}
    back_fields = back_content.get("fields") if isinstance(back_content, dict) else []
    if not isinstance(back_fields, list):
        back_fields = []

    # When the Google info module renders the card-info fields (INF-03), keep
    # them out of textModulesData so they never double-render on the pass.
    info_module_enabled = bool(_get_v2_google_info_module_config(card).get("enabled"))

    modules = []

    for field in fields:
        if not isinstance(field, dict):
            continue
        if not field.get("showOnGoogle", True):
            continue
        value = field.get("value", "")
        template = field.get("dynamicTemplate") or value
        # Always resolve schema tokens in the field value (not only when
        # isDynamic is set — seeded defaults mark isDynamic but may omit
        # dynamicTemplate).
        if isinstance(template, str) and ("{{" in template or (isinstance(value, str) and "{" in value)):
            value = _resolve_v2_dynamic_value(template, card, customer_pass, customer, tenant)
        header = field.get("label", "")
        body = _resolve_v2_dynamic_value(str(value), card, customer_pass, customer, tenant)
        field_id = field.get("id")
        if not field_id:
            field_id = f"field_{len(modules)}"
        # WD-5 blank rule (export parity, utils/design-slots.ts): a module whose
        # RESOLVED body is blank is omitted entirely — header and all — exactly
        # as the preview omits the row. Never a label over an empty body.
        if str(body if body is not None else "").strip() == "":
            continue
        # WD-5: an unresolved token remnant (a `{{...}}`-shaped string left
        # after resolution, e.g. a literal `{{}}`) is never shipped raw on an
        # issued pass — drop the module entirely. The preview renders such a
        # remnant as designer-visible junk; the issued pass must not carry it.
        if body and "{{" in body and "}}" in body:
            logger.warning("Unresolved Wallet Studio token left in field %s: %s", field_id, body)
            continue
        # Deduplicate by id so default + designer modules never double-render.
        if any(m.get("id") == field_id for m in modules):
            continue
        modules.append({"header": header, "body": body, "id": field_id})

    # Always surface pass_data["last_message"] on Google when campaigns/redeem
    # wrote it and no designer field already covers it.
    last_message = str((customer_pass.pass_data or {}).get("last_message") or "").strip()
    if last_message:
        already = any(m.get("id") == "last_message" for m in modules)
        if not already:
            modules.append(
                {
                    "header": get_message("WALLET_LABEL_MESSAGE") or "Mensaje",
                    "body": last_message,
                    "id": "last_message",
                }
            )

    # Append back content fields as plain text modules (links handled separately)
    for idx, back_field in enumerate(back_fields):
        if not isinstance(back_field, dict):
            continue
        if back_field.get("isLink"):
            continue
        if info_module_enabled and str(back_field.get("id") or "").startswith("card-info-"):
            continue
        header = back_field.get("label", "")
        # Resolve templates here too (Apple parity): static values pass through
        # unchanged, runtime tokens never leak raw onto the pass.
        body = _resolve_v2_dynamic_value(str(back_field.get("value") or ""), card, customer_pass, customer, tenant)
        field_id = back_field.get("id") or f"back_field_{idx}"
        # WD-5 blank rule (export parity): a back row whose resolved value is
        # blank is omitted — exactly what the preview omits.
        if str(body if body is not None else "").strip():
            modules.append({"header": header, "body": body, "id": field_id})

    return modules


def _transform_google_rows(rows: list) -> list:
    """Convert frontend google_rows format to Google Wallet API cardRowTemplateInfos format.

    Frontend format:
        [
            {"id": "...", "type": "oneItem", "items": [
                {"id": "...", "fieldPath": "object.accountName", "label": "..."}
            ]}
        ]

    Google format:
        [
            {"oneItem": {"item": {"firstValue": {"fields": [{"fieldPath": "..."}]}}}}
        ]
    """
    result = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        row_type = row.get("type")
        items = row.get("items", [])
        if not isinstance(items, list):
            continue

        try:
            if row_type == "oneItem" and len(items) >= 1:
                field_path = items[0].get("fieldPath", "")
                if field_path:
                    result.append({"oneItem": {"item": {"firstValue": {"fields": [{"fieldPath": field_path}]}}}})
            elif row_type == "twoItems" and len(items) >= 2:
                start_fp = items[0].get("fieldPath", "")
                end_fp = items[1].get("fieldPath", "")
                if start_fp and end_fp:
                    result.append(
                        {
                            "twoItems": {
                                "startItem": {"firstValue": {"fields": [{"fieldPath": start_fp}]}},
                                "endItem": {"firstValue": {"fields": [{"fieldPath": end_fp}]}},
                            }
                        }
                    )
            elif row_type == "threeItems" and len(items) >= 3:
                start_fp = items[0].get("fieldPath", "")
                middle_fp = items[1].get("fieldPath", "")
                end_fp = items[2].get("fieldPath", "")
                if start_fp and middle_fp and end_fp:
                    result.append(
                        {
                            "threeItems": {
                                "startItem": {"firstValue": {"fields": [{"fieldPath": start_fp}]}},
                                "middleItem": {"firstValue": {"fields": [{"fieldPath": middle_fp}]}},
                                "endItem": {"firstValue": {"fields": [{"fieldPath": end_fp}]}},
                            }
                        }
                    )
        except (AttributeError, IndexError, TypeError):
            # Skip malformed items
            continue
    return result


# Valid Google Wallet card row fieldPath prefixes by class family.
# Apple-style paths (class.header[0], class.primary[0], …) must never be sent.
_GOOGLE_FIELD_PATHS_BY_FAMILY = {
    "loyalty": (
        "object.",
        "class.programName",
        "class.issuerName",
        "class.loyaltyPointsName",
        "class.heroImage",
        "class.wideLogo",
        "class.programLogo",
        "class.rewardsTier",
        "class.rewardsTierLabel",
    ),
    "offer": (
        "object.",
        "class.title",
        "class.provider",
        "class.heroImage",
        "class.wideLogo",
        "class.titleImage",
    ),
    "giftCard": (
        "object.",
        "class.merchantName",
        "class.issuerName",
        "class.heroImage",
        "class.wideLogo",
        "class.programLogo",
    ),
}


def _is_valid_google_field_path(path: str, family: str = "loyalty") -> bool:
    """Return True when a fieldPath is valid for the given Google class family."""
    if not isinstance(path, str) or not path:
        return False
    path = path.strip()
    prefixes = _GOOGLE_FIELD_PATHS_BY_FAMILY.get(family, _GOOGLE_FIELD_PATHS_BY_FAMILY["loyalty"])
    return path.startswith(prefixes)


def _google_text_module_path(field_id: str) -> str:
    """Field path for a designer field backed by its own text module.

    Google Wallet supports referencing text modules from card row templates
    via ``object.textModulesData['<id>']`` (see SRS-004 B.7). This is the
    canonical, API-valid path for custom designer fields, which have no
    fixed object/class path of their own. The referenced module is emitted
    into ``textModulesData`` by ``_build_v2_text_modules_data`` using the
    same field id.
    """
    safe_id = str(field_id).replace("'", "")
    return f"object.textModulesData['{safe_id}']"


def _derive_google_rows_from_fields(fields: list) -> list:
    """Map V2 UnifiedField list to Google rows using valid fieldPaths.

    Designer field groups (header/primary/…) are Apple PassKit concepts.
    Google Loyalty/Offer/GiftCard classes do not expose those arrays, so we
    map well-known field ids onto real object/class paths. Custom fields
    (ids outside the well-known map and without an explicit fieldPath) are
    mapped dynamically onto their own text module path
    (``object.textModulesData['<id>']``) so configured fields are never
    silently dropped from the Google payload. Designer values always reach
    Google via textModulesData on the object as well.
    """
    id_to_path = {
        "customer_name": "object.accountName",
        "program_name": "class.programName",
        "membership_id": "object.accountId",
        "stamps": "object.loyaltyPoints.balance",
        "balance": "object.loyaltyPoints.balance",
        "gift_balance": "object.balance.money",
        "cashback_balance": "object.loyaltyPoints.balance",
        "tier": "class.rewardsTier",
        "membership_tier": "class.rewardsTier",
        "business_name": "class.issuerName",
        "tenant_name": "class.issuerName",
    }

    rows = []
    for field in fields:
        if not isinstance(field, dict):
            continue
        if not field.get("showOnGoogle", True):
            continue
        # WD-5 blank rule: a field with no configured value has nothing to show
        # in the row either — the preview drops the item the same way. Template
        # values are checked on the RESOLVED value at module level (see
        # `_build_v2_text_modules_data`, which omits a body that resolves
        # blank); the row itself is the structural fieldPath reference and only
        # knows the raw value here.
        if str(field.get("value", "") or "").strip() == "":
            continue
        group = field.get("fieldGroup") or ""
        if group == "back":
            continue
        field_id = str(field.get("id", "") or "")
        field_path = field.get("fieldPath") or id_to_path.get(field_id, "")
        dynamic = False
        if not field_path and field_id:
            # Custom designer field: reference its text module instead of
            # dropping the configured field from the Google rows.
            field_path = _google_text_module_path(field_id)
            dynamic = True
        if not _is_valid_google_field_path(field_path):
            continue
        item = {
            "id": field.get("id", ""),
            "fieldPath": field_path,
            "label": field.get("label", ""),
            "displayName": field.get("label", ""),
        }
        if dynamic:
            # Custom rows carry label + value for parity with the designer
            # row model; the Google transform only consumes fieldPath.
            item["value"] = field.get("value", "")
        rows.append(
            {
                "id": field.get("id", ""),
                "type": "oneItem",
                "items": [item],
            }
        )
    return rows


def _apply_card_template_override(card, payload: dict) -> None:
    """Add cardTemplateOverride only when rows use valid Google fieldPaths."""
    wallet_studio = _get_wallet_studio(card)
    google_cfg = wallet_studio.get("google", {}) or {}
    family = _resolve_gw_type(card.card_type)
    google_rows = google_cfg.get("rows")
    if not google_rows or not isinstance(google_rows, list):
        fields = wallet_studio.get("fields") or []
        if fields and isinstance(fields, list):
            google_rows = _derive_google_rows_from_fields(fields)
    if not google_rows or not isinstance(google_rows, list):
        return
    # Drop any designer/exported rows that still carry Apple-only paths.
    cleaned = []
    for row in google_rows:
        if not isinstance(row, dict):
            continue
        items = row.get("items") or []
        valid_items = [
            item
            for item in items
            if isinstance(item, dict) and _is_valid_google_field_path(item.get("fieldPath", ""), family)
        ]
        if not valid_items:
            continue
        row_type = row.get("type") or (
            "oneItem" if len(valid_items) == 1 else "twoItems" if len(valid_items) == 2 else "threeItems"
        )
        cleaned.append({**row, "type": row_type, "items": valid_items})
    if not cleaned:
        return
    infos = _transform_google_rows(cleaned)
    if infos:
        payload["cardTemplateOverride"] = {"cardRowTemplateInfos": infos}


def _normalize_review_status(value: str | None) -> str | None:
    """Normalize reviewStatus to valid Google Wallet API enum values.

    The frontend historically saved 'underReview' (camelCase) instead of
    'UNDER_REVIEW' (the actual API enum). This fixes existing cards.
    """
    if not value:
        return None
    mapping = {
        "underreview": "UNDER_REVIEW",
        "under_review": "UNDER_REVIEW",
        "approved": "APPROVED",
        "rejected": "REJECTED",
    }
    normalized = mapping.get(value.lower())
    return normalized if normalized else value


def _normalize_multiple_devices(value: Any) -> str | None:
    """Normalize allowMultipleUsers to valid Google Wallet API enum values.

    Handles both boolean and string values.
    Maps frontend 'MULTIPLE_USERS' → API 'MULTIPLE_HOLDERS'.
    """
    if value is None:
        return None
    if isinstance(value, bool):
        return "MULTIPLE_HOLDERS" if value else "ONE_USER_ALL_DEVICES"
    if isinstance(value, str):
        mapping = {
            "multiple_users": "MULTIPLE_HOLDERS",
            "multiple_holders": "MULTIPLE_HOLDERS",
            "one_user_all_devices": "ONE_USER_ALL_DEVICES",
            "one_user_one_device": "ONE_USER_ONE_DEVICE",
        }
        mapped = mapping.get(value.lower())
        if mapped:
            return mapped
        # Already a valid API value
        if value in {"MULTIPLE_HOLDERS", "ONE_USER_ALL_DEVICES", "ONE_USER_ONE_DEVICE"}:
            return value
    return None


def _apply_google_advanced_to_class(card, payload: dict) -> None:
    """Apply WalletStudio V2 google config to class payloads."""
    advanced = _get_v2_google_config(card)
    if not advanced:
        return

    review_status = _normalize_review_status(advanced.get("reviewStatus"))
    if review_status:
        payload["reviewStatus"] = review_status
    multi_device = _normalize_multiple_devices(advanced.get("allowMultipleUsers"))
    if multi_device:
        payload["multipleDevicesAndHoldersAllowedStatus"] = multi_device
    if advanced.get("homepageUri"):
        payload["homepageUri"] = advanced["homepageUri"]
    if advanced.get("helpUri"):
        payload["helpUri"] = advanced["helpUri"]
    if advanced.get("merchantName"):
        payload["merchantName"] = advanced["merchantName"]
    if advanced.get("programName"):
        payload["programName"] = advanced["programName"]
    if advanced.get("messages") and isinstance(advanced["messages"], list):
        payload.setdefault("messages", []).extend(advanced["messages"])
    _apply_links_module_uris(advanced, payload)

    # V2 color override takes precedence
    v2_colors = _get_wallet_studio(card).get("colors") or {}
    if advanced.get("hexBackgroundColor"):
        payload["hexBackgroundColor"] = advanced["hexBackgroundColor"]
    elif v2_colors.get("background"):
        payload["hexBackgroundColor"] = v2_colors["background"]

    # V2 hero image for Google
    hero_url = _get_v2_image_url(_get_wallet_studio(card).get("images") or {}, "strip")
    if not hero_url:
        hero_url = _get_v2_image_url(_get_wallet_studio(card).get("images") or {}, "strip2x")
    google_hero = advanced.get("heroImage")
    if isinstance(google_hero, dict) and google_hero.get("url"):
        hero_url = google_hero["url"]
    if hero_url and "heroImage" not in payload:
        payload["heroImage"] = {
            "sourceUri": {"uri": _resolve_url(hero_url, "")},
            "contentDescription": {
                "defaultValue": {
                    "language": "es",
                    "value": payload.get("programName", "") or payload.get("title", "") or "Hero",
                }
            },
        }


def _apply_google_advanced_to_object(card, payload: dict) -> None:
    """Apply WalletStudio V2 google config to object payloads."""
    advanced = _get_v2_google_config(card)
    if not advanced:
        return
    if advanced.get("messages") and isinstance(advanced["messages"], list):
        payload.setdefault("messages", []).extend(advanced["messages"])
    _apply_links_module_uris(advanced, payload)

    # Smart Tap redemption value from V2
    if advanced.get("smartTapRedemptionValue"):
        payload["smartTapRedemptionValue"] = advanced["smartTapRedemptionValue"]
    if advanced.get("groupingId"):
        payload["groupingId"] = advanced["groupingId"]

    # Hero image from V2 Google-specific heroImage asset
    hero_url = ""
    google_hero = advanced.get("heroImage")
    if isinstance(google_hero, dict) and google_hero.get("url"):
        hero_url = google_hero["url"]
    if not hero_url:
        hero_url = _get_v2_image_url(_get_wallet_studio(card).get("images") or {}, "strip")
    if not hero_url:
        hero_url = _get_v2_image_url(_get_wallet_studio(card).get("images") or {}, "strip2x")
    if hero_url and "heroImage" not in payload:
        payload["heroImage"] = {
            "sourceUri": {"uri": _resolve_url(hero_url, "")},
            "contentDescription": {
                "defaultValue": {
                    "language": "es",
                    "value": payload.get("programName", "") or payload.get("title", "") or "Hero",
                }
            },
        }


def _apply_links_module_uris(advanced: dict, payload: dict) -> None:
    """Merge custom linksModuleUris into linksModuleData."""
    links = advanced.get("linksModuleUris")
    if not links or not isinstance(links, list):
        return
    existing = payload.get("linksModuleData", {}).get("uris", [])
    new_uris = []
    for link in links:
        if isinstance(link, dict) and link.get("uri") and link.get("description"):
            new_uris.append(
                {
                    "uri": link["uri"],
                    "description": link["description"],
                    "id": link.get("id", f"custom_link_{len(existing) + len(new_uris)}"),
                }
            )
    if new_uris:
        payload.setdefault("linksModuleData", {"uris": []})
        payload["linksModuleData"]["uris"] = existing + new_uris

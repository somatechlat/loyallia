"""
WD-5 export-parity tests — the hero/pill slot resolvers and the blank rule.

The frontend owns the canonical resolver rules
(`frontend/src/components/wallet/utils/{hero-metric,header-badge,design-slots}.ts`
and `apple-wallet-helpers.ts`). This module proves the backend export port
(`apps.customers/pass_engine/preview_slots.py`) agrees with the committed golden
label fixture, prints numbers exactly like JavaScript template literals, and
applies the WD-5 blank rule (a field whose RESOLVED value is blank is omitted
entirely — label and all) in both the Apple and the Google builders.

The golden fixture (`frontend/src/components/wallet/types/__tests__/golden/
preview-labels.json`) is pinned on BOTH sides:
  - here, against `common.messages.get_message` via `LABEL_MESSAGE_CODES`;
  - in `frontend/src/components/wallet/types/__tests__/preview-labels.test.ts`,
    against the shipped es.json / en.json locale catalogs.
A label printed on an exported pass is therefore byte-identical to the
preview's.
"""

from __future__ import annotations

import json
from pathlib import Path

# <root>/backend/tests/test_preview_slots_parity.py -> <root>
GOLDEN = (
    Path(__file__).resolve().parents[2]
    / "frontend"
    / "src"
    / "components"
    / "wallet"
    / "types"
    / "__tests__"
    / "golden"
    / "preview-labels.json"
)


def _golden_labels() -> dict:
    return json.loads(GOLDEN.read_text(encoding="utf-8"))["labels"]


def _t(key: str) -> str:
    """Identity translator (frontend tests pin label KEYS the same way)."""
    return key


# --------------------------------------------------------------------------
# Golden label parity (both sides against one fixture).
# --------------------------------------------------------------------------


def test_label_codes_cover_golden_exactly():
    from apps.customers.pass_engine.preview_slots import LABEL_MESSAGE_CODES

    assert set(LABEL_MESSAGE_CODES) == set(_golden_labels())


def test_message_catalog_matches_frontend_golden_spanish():
    from apps.customers.pass_engine.preview_slots import LABEL_MESSAGE_CODES
    from common.messages import get_message

    for key, entry in _golden_labels().items():
        code = LABEL_MESSAGE_CODES[key]
        assert get_message(code, lang="es") == entry["es"], key
        # Default lang (None) is Spanish — the product default.
        assert get_message(code) == entry["es"], key


def test_message_catalog_matches_frontend_golden_english():
    from apps.customers.pass_engine.preview_slots import LABEL_MESSAGE_CODES
    from common.messages import get_message

    for key, entry in _golden_labels().items():
        code = LABEL_MESSAGE_CODES[key]
        assert get_message(code, lang="en") == entry["en"], key


def test_message_label_maps_frontend_keys():
    from apps.customers.pass_engine.preview_slots import message_label

    for key, entry in _golden_labels().items():
        assert message_label(key) == entry["es"], key
    # Unknown key: pass through verbatim (JS `t()` returns the key).
    assert message_label("wallet.unknown.key") == "wallet.unknown.key"


# --------------------------------------------------------------------------
# JavaScript number printing (template-literal parity).
# --------------------------------------------------------------------------


def test_js_number_drops_trailing_point_zero():
    from apps.customers.pass_engine.preview_slots import js_number

    assert js_number(5.0) == "5"  # Python str(5.0) == "5.0" — the trap
    assert js_number(5) == "5"
    assert js_number(5.5) == "5.5"
    assert js_number(10.0) == "10"
    assert js_number("3") == "3"


def test_js_fixed2_parity():
    from apps.customers.pass_engine.preview_slots import js_fixed2

    assert js_fixed2(5) == "5.00"
    assert js_fixed2(5.0) == "5.00"
    assert js_fixed2(4.5) == "4.50"
    assert js_fixed2("10") == "10.00"


def test_stamp_fraction_prints_with_spaces():
    from apps.customers.pass_engine.preview_slots import (
        resolve_header_badge_value,
        resolve_hero_metric,
    )

    cfg = {"cardType": "stamp", "stampsAtIssue": 3, "stampsRequired": 10}
    # `${at} / ${req}` — spaces around the slash on BOTH slots.
    assert resolve_header_badge_value("stamp", cfg, _t) == "3 / 10"
    hero = resolve_hero_metric("stamp", cfg, {}, _t)
    assert hero == {"value": "3 / 10", "label": "wallet.preview.stampAccumulated"}


def test_stamp_slots_bind_to_the_live_count_on_issuance():
    """Issuance binds the derived stamp hero/pill and header badge to the
    LIVE count; design-time samples (no live count) keep
    ``cardTypeConfig.stampsAtIssue`` — the JS mirror has no customer and must
    stay byte-identical (hero-metric.ts / header-badge.ts)."""
    from apps.customers.pass_engine.preview_slots import (
        resolve_header_badge_value,
        resolve_hero_metric,
        resolve_pill_slot,
    )

    cfg = {"cardType": "stamp", "stampsAtIssue": 3, "stampsRequired": 10}

    # Design-time sample: no live count -> stampsAtIssue (JS mirror parity).
    assert resolve_hero_metric("stamp", cfg, {}, _t) == {
        "value": "3 / 10",
        "label": "wallet.preview.stampAccumulated",
    }
    assert resolve_pill_slot(None, "stamp", cfg, {}, _t) == {
        "label": "wallet.preview.defaultHeader.stamp",
        "value": "3 / 10",
    }

    # Issued pass: the live count wins over stampsAtIssue on every slot.
    assert resolve_hero_metric("stamp", cfg, {}, _t, live_stamp_count=1) == {
        "value": "1 / 10",
        "label": "wallet.preview.stampAccumulated",
    }
    assert resolve_pill_slot(None, "stamp", cfg, {}, _t, live_stamp_count=1) == {
        "label": "wallet.preview.defaultHeader.stamp",
        "value": "1 / 10",
    }
    assert resolve_header_badge_value("stamp", cfg, _t, live_stamp_count=1) == "1 / 10"
    # A live zero is a real count too — never the design-time fallback.
    assert resolve_header_badge_value("stamp", cfg, _t, live_stamp_count=0) == "0 / 10"


def test_coupon_money_printing_parity():
    from apps.customers.pass_engine.preview_slots import (
        resolve_header_badge_value,
        resolve_hero_metric,
    )

    cfg = {"cardType": "coupon", "discountValue": 5, "discountType": "fixed"}
    # Hero money is `val.toFixed(2)`; pill money is the raw number.
    hero = resolve_hero_metric("coupon", cfg, {}, _t)
    assert hero == {"value": "wallet.studio.currency.symbol5.00", "label": "wallet.preview.offer"}
    assert resolve_header_badge_value("coupon", cfg, _t) == "wallet.studio.currency.symbol5"


def test_percent_printing_parity():
    from apps.customers.pass_engine.preview_slots import (
        resolve_header_badge_value,
        resolve_hero_metric,
    )

    cfg = {"cardType": "cashback", "cashbackPercentage": 5.0}
    assert resolve_hero_metric("cashback", cfg, {}, _t) == {
        "value": "5%",
        "label": "wallet.preview.defaultHeader.cashbackRate",
    }
    assert resolve_header_badge_value("cashback", cfg, _t) == "5%"


def test_multipass_size_prints_as_integer():
    from apps.customers.pass_engine.preview_slots import resolve_hero_metric

    cfg = {"cardType": "multipass", "bundleSize": 5.0}
    hero = resolve_hero_metric("multipass", cfg, {}, _t)
    assert hero == {"value": "5", "label": "wallet.preview.passesIncluded"}


# --------------------------------------------------------------------------
# Token resolution parity (resolveLegacyTemplate port).
# --------------------------------------------------------------------------


def test_schema_tokens_resolve_and_unresolvable_vanish():
    from apps.customers.pass_engine.preview_slots import resolve_legacy_template

    ctx = {"customer_name": "Ana García", "referral_code": "REF-ANA-042"}
    assert resolve_legacy_template("Hola {{customer.name}}", ctx) == "Hola Ana García"
    # Empty/unknown tokens resolve to '' — never raw `{{...}}` on a card.
    assert resolve_legacy_template("{{pass.last_message}}", ctx) == ""
    assert resolve_legacy_template("{{nope.nothing}}", ctx) == ""
    # A hit that exists but is empty is NO data (JS `??` does not fall through).
    assert resolve_legacy_template("{{referral.code}}", {"referral_code": ""}) == ""
    # Legacy single-brace placeholders still resolve.
    assert resolve_legacy_template("{customer_name}", ctx) == "Ana García"


# --------------------------------------------------------------------------
# WD-5 blank rule and first-non-blank ordering.
# --------------------------------------------------------------------------


def test_blank_rule_runs_on_resolved_value():
    from apps.customers.pass_engine.preview_slots import is_blank_field

    assert is_blank_field("", {}) is True
    assert is_blank_field("   ", {}) is True
    assert is_blank_field("{{pass.last_message}}", {}) is True  # resolves to no data
    assert is_blank_field("{{customer.name}}", {"customer_name": "Ana"}) is False
    assert is_blank_field("Texto fijo", {}) is False


def test_first_non_blank_field_skips_blank_slots():
    from apps.customers.pass_engine.preview_slots import first_non_blank_field

    fields = [
        {"id": "a", "value": ""},
        {"id": "b", "value": "{{pass.last_message}}"},
        {"id": "c", "value": "Real"},
        {"id": "d", "value": "También real"},
    ]
    assert first_non_blank_field(fields, {})["id"] == "c"
    assert first_non_blank_field(fields[:2], {}) is None
    assert first_non_blank_field(None, {}) is None


# --------------------------------------------------------------------------
# Derived hero/pill sourcing — per card type, and the strict code rule.
# --------------------------------------------------------------------------


def test_derived_hero_per_card_type():
    from apps.customers.pass_engine.preview_slots import resolve_hero_metric

    cases = [
        ("cashback", {"cashbackPercentage": 10}, "10%"),
        ("discount", {"tiers": [{"tierName": "Oro", "discountPercentage": 15}]}, "15%"),
        ("vip_membership", {"membershipName": "Club Oro"}, "Club Oro"),
        ("referral_pass", None, "REF-1"),  # the customer's real code (ctx) is the hero
        ("multipass", {"bundleSize": 5}, "5"),
        ("corporate_discount", {"corporateDiscountPercentage": 20}, "20%"),
        ("gift_certificate", {"denominations": [10, 20]}, None),  # options, not a value
    ]
    for card_type, cfg, expected in cases:
        hero = resolve_hero_metric(card_type, cfg, {"referral_code": "REF-1"}, _t)
        assert (hero or {}).get("value") == expected, card_type


def test_hero_never_pattern_or_qr_fallback_codes():
    """The strict real-code-or-empty rule (WD-5).

    The sentinel guard rejects the qr_code/``"N/A"`` context fallbacks and
    blanks — they must never become hero values. The
    referralCodePattern/affiliateCodePattern generation formats are kept out
    of hero sourcing one level up: the export builds hero context from system
    data only (apple_v2_builders ``hero_ctx``) and the preview screens the
    pattern seed with ``resolveCustomerCode`` (hero-metric.ts).
    """
    from apps.customers.pass_engine.preview_slots import resolve_hero_metric

    for sentinel in ("N/A", "n/a", "", "  ", None):
        ctx = {"referral_code": sentinel, "affiliate_code": sentinel}
        assert resolve_hero_metric("referral_pass", None, ctx, _t) is None
        assert resolve_hero_metric("affiliate", None, ctx, _t) is None
    # A real code does become the hero.
    assert resolve_hero_metric("affiliate", None, {"affiliate_code": "AFF-77"}, _t) == {
        "value": "AFF-77",
        "label": "wallet.preview.affiliateCode",
    }


def test_pill_prefers_design_field_then_config_badge():
    from apps.customers.pass_engine.preview_slots import resolve_pill_slot

    fields = [
        {"label": "Vence", "value": ""},  # blank → skipped
        {"label": "Sede", "value": "Centro"},
    ]
    # The badge resolver narrows the config by `cardType` (header-badge.ts
    # `configOf`) — a real designer config always carries it.
    badge_cfg = {"cardType": "stamp", "stampsAtIssue": 3, "stampsRequired": 10}
    pill = resolve_pill_slot(fields, "stamp", badge_cfg, {}, _t)
    assert pill == {"label": "Sede", "value": "Centro"}

    # No non-blank design field → the labelled config badge.
    pill = resolve_pill_slot(fields[:1], "stamp", badge_cfg, {}, _t)
    assert pill == {"label": "wallet.preview.defaultHeader.stamp", "value": "3 / 10"}

    # Nothing real at all → no pill (never invented).
    assert resolve_pill_slot(fields[:1], "stamp", {"cardType": "stamp"}, {}, _t) is None


def test_multipass_pill_label_says_remaining_uses():
    from apps.customers.pass_engine.preview_slots import (
        resolve_header_badge_label,
        resolve_header_badge_value,
    )

    cfg = {"cardType": "multipass", "bundleSize": 10, "usesRemaining": 3}
    # The badge counts uses LEFT, so the label says so.
    assert resolve_header_badge_label("multipass", _t) == "wallet.preview.remainingUses"
    assert resolve_header_badge_value("multipass", cfg, _t) == "3 / 10"


# --------------------------------------------------------------------------
# Builder-level pins — blank omission + derived baking in the exports.
# --------------------------------------------------------------------------


def _v2_wallet_studio(fields: list, back_fields: list | None = None, **overrides) -> dict:
    studio = {
        "version": 2,
        "id": "ws-preview-parity",
        "name": "Parity Card",
        "cardType": "stamp",
        "colors": {
            "background": "#123456",
            "foreground": "#FFFFFF",
            "label": "#CCCCCC",
            "accent": "#FF5733",
        },
        "images": {},
        "fields": fields,
        "cardTypeConfig": {"cardType": "stamp", "stampsAtIssue": 3, "stampsRequired": 10},
        "barcode": {"type": "qr_code", "altText": "Escanea"},
        "backContent": {"fields": back_fields or []},
        "apple": {"passType": "storeCard"},
        "google": {"passType": "loyalty", "programName": "Parity Card"},
        "ui": {},
    }
    studio.update(overrides)
    return studio


def test_apple_export_omits_blank_fields_including_back(db):
    from apps.cards.models import CardType
    from apps.customers.pass_engine.apple_v2_builders import _build_v2_apple_fields
    from tests.factories import make_full_stack

    fields = [
        {"id": "empty", "label": "Vacío", "value": "", "fieldGroup": "secondaryFields",
         "order": 0, "showOnApple": True, "showOnGoogle": True, "isDynamic": False},
        {"id": "token_nodata", "label": "Sin dato", "value": "{{pass.last_message}}",
         "fieldGroup": "secondaryFields", "order": 1, "showOnApple": True,
         "showOnGoogle": True, "isDynamic": True},
        {"id": "real", "label": "Real", "value": "Con dato", "fieldGroup": "secondaryFields",
         "order": 2, "showOnApple": True, "showOnGoogle": True, "isDynamic": False},
    ]
    back_fields = [
        {"id": "back_empty", "label": "Respaldo vacío", "value": ""},
        {"id": "back_real", "label": "Respaldo real", "value": "Visible"},
    ]
    tenant, _user, _sub, card, customer, customer_pass = make_full_stack(card_type=CardType.STAMP)
    card.metadata = {"wallet_studio": _v2_wallet_studio(fields, back_fields)}
    card.save(update_fields=["metadata"])

    apple = _build_v2_apple_fields(card, customer_pass)

    secondary = {f["label"]: f["value"] for f in apple.get("secondaryFields", [])}
    assert "Vacío" not in secondary
    assert "Sin dato" not in secondary  # resolves to no data → omitted
    assert secondary == {"Real": "Con dato"}

    back = {f["label"]: f["value"] for f in apple.get("backFields", [])}
    assert "Respaldo vacío" not in back
    assert back.get("Respaldo real") == "Visible"


def test_apple_export_bakes_derived_hero_and_pill_when_slots_empty(db):
    # The builder's contract: a non-empty front field list is required before it
    # emits anything (zero fields ⇒ legacy layouts). WD-5 applies when the
    # design's fields all resolve blank — the slots are then empty and the
    # derived hero/pill bake like the preview shows them, but bound to the
    # pass's LIVE stamp count (frozen-hero bug fix): the customer here holds 3
    # stamps, so the hero reads 3 / 10 — the design's stampsAtIssue is only
    # the design-time sample value.
    from apps.cards.models import CardType
    from apps.customers.pass_engine.apple_v2_builders import _build_v2_apple_fields
    from tests.factories import make_full_stack

    blank_fields = [
        {"id": "empty", "label": "Vacío", "value": "", "fieldGroup": "secondaryFields",
         "order": 0, "showOnApple": True, "showOnGoogle": True, "isDynamic": False},
    ]
    tenant, _user, _sub, card, customer, customer_pass = make_full_stack(card_type=CardType.STAMP)
    card.metadata = {"wallet_studio": _v2_wallet_studio(blank_fields)}
    card.save(update_fields=["metadata"])
    customer_pass.stamp_count = 3
    customer_pass.save(update_fields=["stamp_count"])

    apple = _build_v2_apple_fields(card, customer_pass)

    # Same labelled metric the preview shows (golden labels, ES default).
    assert apple["primaryFields"] == [
        {"key": "hero", "label": "Sellos acumulados", "value": "3 / 10"}
    ]
    assert apple["headerFields"] == [
        {"key": "status_badge", "label": "Sellos", "value": "3 / 10"}
    ]


def test_apple_export_derived_hero_shows_live_count_not_stamps_at_issue(db):
    """Regression (frozen hero): an issued pass derived hero/pill shows the
    customer's LIVE count, never the static cardTypeConfig stampsAtIssue."""
    from apps.cards.models import CardType
    from apps.customers.pass_engine.apple_v2_builders import _build_v2_apple_fields
    from tests.factories import make_full_stack

    blank_fields = [
        {"id": "empty", "label": "Vacío", "value": "", "fieldGroup": "secondaryFields",
         "order": 0, "showOnApple": True, "showOnGoogle": True, "isDynamic": False},
    ]
    tenant, _user, _sub, card, customer, customer_pass = make_full_stack(card_type=CardType.STAMP)
    # stampsAtIssue is 3 in the studio fixture; the customer really holds 1.
    card.metadata = {"wallet_studio": _v2_wallet_studio(blank_fields)}
    card.save(update_fields=["metadata"])
    customer_pass.stamp_count = 1
    customer_pass.save(update_fields=["stamp_count"])

    apple = _build_v2_apple_fields(card, customer_pass)

    assert apple["primaryFields"] == [
        {"key": "hero", "label": "Sellos acumulados", "value": "1 / 10"}
    ]
    assert apple["headerFields"] == [
        {"key": "status_badge", "label": "Sellos", "value": "1 / 10"}
    ]


def test_apple_export_never_bakes_qr_fallback_hero(db):
    """`_build_v2_template_context` falls back to pass QR / "N/A" for the code
    tokens — those fallbacks must never reach the hero slot."""
    from apps.cards.models import CardType
    from apps.customers.pass_engine.apple_v2_builders import _build_v2_apple_fields
    from tests.factories import make_full_stack

    blank_fields = [
        {"id": "empty", "label": "Vacío", "value": "", "fieldGroup": "secondaryFields",
         "order": 0, "showOnApple": True, "showOnGoogle": True, "isDynamic": False},
    ]
    tenant, _user, _sub, card, customer, customer_pass = make_full_stack(
        card_type=CardType.AFFILIATE
    )
    card.metadata = {"wallet_studio": _v2_wallet_studio(
        blank_fields, cardType="affiliate", cardTypeConfig={"cardType": "affiliate"}
    )}
    card.save(update_fields=["metadata"])

    apple = _build_v2_apple_fields(card, customer_pass)

    # No real affiliate code on the pass → no hero at all (strict sourcing):
    # the template context's qr_code / "N/A" fallbacks never reach the slot.
    for field in apple.get("primaryFields", []):
        if field.get("key") == "hero":
            assert field.get("value") not in ("N/A", "n/a", customer_pass.qr_code)


def test_google_export_omits_blank_text_modules(db):
    from apps.cards.models import CardType
    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object
    from tests.factories import make_full_stack

    fields = [
        {"id": "empty", "label": "Vacío", "value": "", "fieldGroup": "secondaryFields",
         "order": 0, "showOnApple": True, "showOnGoogle": True, "isDynamic": False},
        {"id": "real", "label": "Real", "value": "Con dato", "fieldGroup": "secondaryFields",
         "order": 1, "showOnApple": True, "showOnGoogle": True, "isDynamic": False},
    ]
    tenant, _user, _sub, card, customer, customer_pass = make_full_stack(card_type=CardType.STAMP)
    card.metadata = {"wallet_studio": _v2_wallet_studio(fields)}
    card.save(update_fields=["metadata"])

    obj = _build_loyalty_object(customer_pass, card, customer, tenant, "")
    modules = {m.get("header"): m.get("body") for m in obj.get("textModulesData", [])}
    assert "Vacío" not in modules
    assert modules.get("Real") == "Con dato"

"""
Google Wallet pass payload and JWT claim tests (P5-5).

Locks the real Google enum for reviewStatus, exp on the save JWT,
and that object payloads carry classId while class embeds stay id-only.
"""

from __future__ import annotations

import inspect


def test_review_status_maps_to_google_enum():
    from apps.customers.pass_engine.builders.base import _normalize_review_status

    assert _normalize_review_status("underReview") == "UNDER_REVIEW"
    assert _normalize_review_status("under_review") == "UNDER_REVIEW"
    assert _normalize_review_status("UNDER_REVIEW") == "UNDER_REVIEW"
    assert _normalize_review_status("approved") == "APPROVED"
    assert _normalize_review_status("APPROVED") == "APPROVED"
    assert _normalize_review_status("rejected") == "REJECTED"
    assert _normalize_review_status("REJECTED") == "REJECTED"
    assert _normalize_review_status("") is None
    assert _normalize_review_status(None) is None


def test_review_status_passes_through_unknown_values():
    from apps.customers.pass_engine.builders.base import _normalize_review_status

    assert _normalize_review_status("DRAFT") == "DRAFT"


def test_loyalty_object_has_separate_id_and_class_id(db):
    from apps.cards.models import CardType
    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object
    from tests.factories import make_full_stack

    tenant, _user, _sub, card, customer, customer_pass = make_full_stack(
        card_type=CardType.STAMP, pass_data={"stamps": 3, "stamps_required": 10}
    )

    payload = _build_loyalty_object(customer_pass, card, customer, tenant, "")
    assert payload["id"] != payload["classId"]
    assert str(card.id) in payload["classId"]
    assert str(customer_pass.id) in payload["id"]


def test_save_jwt_has_exp_and_timestamps():
    """JWT claims must carry exp and iat — Google rejects otherwise."""
    from apps.customers.pass_engine import google_pass

    source = inspect.getsource(google_pass.generate_google_wallet_url)
    assert '"exp"' in source or "'exp'" in source
    assert '"iat"' in source or "'iat'" in source


def _decode_save_jwt(save_url: str) -> dict:
    import base64
    import json

    token = save_url.rsplit("/", 1)[-1]
    payload_b64 = token.split(".")[1]
    payload_b64 += "=" * (-len(payload_b64) % 4)
    return json.loads(base64.urlsafe_b64decode(payload_b64))


def test_save_jwt_embeds_class_on_create(db):
    from unittest import mock

    from apps.cards.models import CardType
    from apps.customers.pass_engine import google_pass
    from tests.factories import make_full_stack

    tenant, _user, _sub, card, customer, customer_pass = make_full_stack(
        card_type=CardType.STAMP, pass_data={"stamps": 1, "stamps_required": 5}
    )
    sa = {
        "client_email": "svc@test.iam.gserviceaccount.com",
        "private_key": _test_rsa_key(),
    }

    with (
        mock.patch.object(google_pass, "_load_service_account", return_value=sa),
        mock.patch.object(google_pass, "_get_issuer_id", return_value="issuer-1"),
    ):
        url = google_pass.generate_google_wallet_url(customer_pass, base_url="https://app.test")

    assert url is not None
    claims = _decode_save_jwt(url)
    payload = claims["payload"]
    assert any(k.endswith("Classes") for k in payload)
    assert any(k.endswith("Objects") for k in payload)


def test_save_jwt_omits_class_on_update(db):
    """Once google_pass_id exists the class is already in Google — JWT embeds only the object."""
    from unittest import mock

    from apps.cards.models import CardType
    from apps.customers.pass_engine import google_pass
    from tests.factories import make_full_stack

    tenant, _user, _sub, card, customer, customer_pass = make_full_stack(
        card_type=CardType.STAMP, pass_data={"stamps": 2, "stamps_required": 5}
    )
    customer_pass.google_pass_id = "issuer-1.loyallia-pass-existing"
    customer_pass.save(update_fields=["google_pass_id"])
    sa = {
        "client_email": "svc@test.iam.gserviceaccount.com",
        "private_key": _test_rsa_key(),
    }

    with (
        mock.patch.object(google_pass, "_load_service_account", return_value=sa),
        mock.patch.object(google_pass, "_get_issuer_id", return_value="issuer-1"),
    ):
        url = google_pass.generate_google_wallet_url(customer_pass, base_url="https://app.test")

    assert url is not None
    payload = _decode_save_jwt(url)["payload"]
    assert any(k.endswith("Objects") for k in payload)
    assert not any(k.endswith("Classes") for k in payload)


def _test_rsa_key() -> str:
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import rsa

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode()


# ─── INF-03: Google infoModuleData ────────────────────────────────────────────


def _info_module_wallet_studio(info_module: dict | None, back_fields: list) -> dict:
    """Minimal realistic WalletStudio V2 state with an optional info-module config."""
    google_cfg = {"passType": "loyalty", "programName": "Info Module Card"}
    if info_module is not None:
        google_cfg["infoModule"] = info_module
    return {
        "version": 2,
        "id": "ws-info-module-test",
        "name": "Info Module Card",
        "cardType": "stamp",
        "industry": "retail",
        "colors": {},
        "images": {},
        "fields": [],
        "cardTypeConfig": {},
        "barcode": {"type": "qr_code", "altText": "Escanea"},
        "backContent": {"fields": back_fields},
        "apple": {"passType": "storeCard"},
        "google": google_cfg,
        "ui": {},
    }


CARD_INFO_BACK_FIELDS = [
    {
        "id": "card-info-points_balance",
        "label": "Balance de puntos",
        "value": "{points_balance}",
        "order": 0,
    },
    {
        "id": "card-info-total_visits",
        "label": "Visitas totales",
        "value": "{total_visits}",
        "order": 1,
    },
    {
        "id": "card-info-terms",
        "label": "Términos de uso",
        "value": "Sin canje de premios por efectivo.",
        "order": 2,
    },
    {
        "id": "card-info-referral_share",
        "label": "Programa de referidos",
        "value": "{referral_share}",
        "isLink": True,
        "order": 3,
    },
]


def _full_stack_with_studio(info_module: dict | None, back_fields: list | None = None):
    from apps.cards.models import CardType
    from tests.factories import make_full_stack

    studio = _info_module_wallet_studio(info_module, CARD_INFO_BACK_FIELDS if back_fields is None else back_fields)
    tenant, user, sub, card, customer, customer_pass = make_full_stack(
        card_type=CardType.STAMP,
        card_kwargs={"metadata": {"wallet_studio": studio}},
        pass_data={"stamps": 3, "stamps_required": 10},
    )
    customer.total_visits = 7
    customer.save(update_fields=["total_visits"])
    return tenant, user, sub, card, customer, customer_pass


def test_info_module_data_rows_when_enabled(db):
    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object

    tenant, _user, _sub, card, customer, customer_pass = _full_stack_with_studio(
        {"enabled": True, "showLastUpdateTime": True}
    )

    obj = _build_loyalty_object(customer_pass, card, customer, tenant, "")

    info = obj["infoModuleData"]
    assert info["showLastUpdateTime"] is True
    rows = info["labelValueRows"]
    # Two columns per row, designer order preserved (Apple parity).
    assert [len(row["columns"]) for row in rows] == [2, 2]
    labels = [col["label"] for row in rows for col in row["columns"]]
    assert labels == ["Balance de puntos", "Visitas totales", "Términos de uso", "Programa de referidos"]
    values = {col["label"]: col["value"] for row in rows for col in row["columns"]}
    # Runtime tokens resolve to real per-pass data, never raw {token} text.
    assert values["Visitas totales"] == "7"
    assert values["Balance de puntos"] == str(customer_pass.cashback_balance_val)
    assert values["Términos de uso"] == "Sin canje de premios por efectivo."
    for value in values.values():
        assert "{" not in value


def test_info_module_show_last_update_time_flag(db):
    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object

    tenant, _user, _sub, card, customer, customer_pass = _full_stack_with_studio(
        {"enabled": True, "showLastUpdateTime": False}
    )

    obj = _build_loyalty_object(customer_pass, card, customer, tenant, "")

    assert obj["infoModuleData"]["showLastUpdateTime"] is False


def test_info_module_absent_when_not_configured(db):
    """States saved before INF-03 have no infoModule key and keep legacy output."""
    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object

    tenant, _user, _sub, card, customer, customer_pass = _full_stack_with_studio(None)

    obj = _build_loyalty_object(customer_pass, card, customer, tenant, "")

    assert "infoModuleData" not in obj


def test_info_module_absent_when_disabled(db):
    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object

    tenant, _user, _sub, card, customer, customer_pass = _full_stack_with_studio(
        {"enabled": False, "showLastUpdateTime": True}
    )

    obj = _build_loyalty_object(customer_pass, card, customer, tenant, "")

    assert "infoModuleData" not in obj


def test_card_info_fields_excluded_from_text_modules_when_info_module_enabled(db):
    """infoModuleData owns the card-info rows — they must not also render as text modules."""
    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object

    tenant, _user, _sub, card, customer, customer_pass = _full_stack_with_studio(
        {"enabled": True, "showLastUpdateTime": True}
    )

    obj = _build_loyalty_object(customer_pass, card, customer, tenant, "")

    module_ids = {m.get("id") for m in obj["textModulesData"]}
    assert not any(str(module_id).startswith("card-info-") for module_id in module_ids)


def test_card_info_fields_stay_in_text_modules_when_info_module_disabled(db):
    """Legacy rendering keeps the card-info fields in textModulesData."""
    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object

    tenant, _user, _sub, card, customer, customer_pass = _full_stack_with_studio(
        {"enabled": False, "showLastUpdateTime": True}
    )

    obj = _build_loyalty_object(customer_pass, card, customer, tenant, "")

    module_ids = {m.get("id") for m in obj["textModulesData"]}
    assert "card-info-points_balance" in module_ids
    # Even in the legacy path raw tokens never leak.
    terms = next(m for m in obj["textModulesData"] if m.get("id") == "card-info-terms")
    assert terms["body"] == "Sin canje de premios por efectivo."


def test_info_module_data_on_offer_and_giftcard_objects(db):
    from apps.cards.models import CardType
    from apps.customers.pass_engine.builders.giftcard import _build_gift_card_object
    from apps.customers.pass_engine.builders.offer import _build_offer_object
    from tests.factories import make_full_stack

    studio = _info_module_wallet_studio({"enabled": True, "showLastUpdateTime": True}, CARD_INFO_BACK_FIELDS)
    for card_type, builder in (
        (CardType.COUPON, _build_offer_object),
        (CardType.GIFT_CERTIFICATE, _build_gift_card_object),
    ):
        tenant, _user, _sub, card, customer, customer_pass = make_full_stack(
            card_type=card_type,
            card_kwargs={"metadata": {"wallet_studio": studio}},
        )
        obj = builder(customer_pass, card, customer, tenant, "")
        assert "infoModuleData" in obj, f"{builder.__name__} must carry the info module"
        assert obj["infoModuleData"]["labelValueRows"], f"{builder.__name__} rows must not be empty"


def test_card_info_links_module_data(db):
    """card-info link fields become real URIs: maps per branch, enroll for referrals."""
    from django.core.cache import cache

    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object
    from apps.tenants.models import PlatformSetting

    cache.clear()
    PlatformSetting.objects.update_or_create(key="ENROLL_BASE_URL", defaults={"value": "https://app.test"})

    back_fields = [
        {
            "id": "card-info-locations",
            "label": "Ubicaciones de sucursales",
            "value": "{locations}",
            "isLink": True,
            "order": 0,
        },
        {
            "id": "card-info-referral_share",
            "label": "Programa de referidos",
            "value": "{referral_share}",
            "isLink": True,
            "order": 1,
        },
    ]
    tenant, _user, _sub, card, customer, customer_pass = _full_stack_with_studio(
        {"enabled": True, "showLastUpdateTime": True}, back_fields=back_fields
    )
    tenant.locations.create(name="Sucursal Centro", city="Quito")
    tenant.locations.create(name="Sucursal Norte", city="Quito")

    obj = _build_loyalty_object(customer_pass, card, customer, tenant, "")

    uris = obj["linksModuleData"]["uris"]
    maps_links = [u for u in uris if u["uri"].startswith("https://maps.google.com/?q=")]
    assert [u["description"] for u in maps_links] == ["Sucursal Centro", "Sucursal Norte"]
    assert "Quito" in maps_links[0]["uri"]

    referral_links = [u for u in uris if u["id"] == "card-info-referral_share"]
    assert len(referral_links) == 1
    assert referral_links[0]["uri"] == f"https://app.test/enroll/{card.id}"


def test_non_uri_link_values_are_dropped(db):
    """A link value that resolves to plain text is never emitted as a URI."""
    from apps.customers.pass_engine.builders.loyalty import _build_loyalty_object

    back_fields = [
        {
            "id": "card-info-locations",
            "label": "Ubicaciones de sucursales",
            "value": "{locations}",
            "isLink": True,
            "order": 0,
        }
    ]
    tenant, _user, _sub, card, customer, customer_pass = _full_stack_with_studio(
        {"enabled": True, "showLastUpdateTime": True}, back_fields=back_fields
    )

    obj = _build_loyalty_object(customer_pass, card, customer, tenant, "")

    for uri in obj["linksModuleData"]["uris"]:
        assert "{" not in uri["uri"]
        assert uri["uri"].startswith(("http://", "https://", "tel:", "mailto:"))


def test_card_info_value_keys_match_constant(db):
    """CARD_INFO_VALUE_KEYS must describe exactly what _build_card_info_values resolves."""
    from apps.customers.pass_engine.builders.card_info import CARD_INFO_VALUE_KEYS, _build_card_info_values

    tenant, _user, _sub, card, customer, customer_pass = _full_stack_with_studio(
        {"enabled": True, "showLastUpdateTime": True}
    )

    values = _build_card_info_values(card, customer_pass, customer, tenant)

    assert set(values.keys()) == set(CARD_INFO_VALUE_KEYS)

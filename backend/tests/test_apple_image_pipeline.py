"""
Apple pass image pipeline tests: strip source fallback, crop threading and
loud treatment-failure logging.

Regression pins for the "illegible strip" incident. The preview mirrors
(``utils/wallet-previews.ts``) render ``images.strip ?? images.heroImage``
and ``crops?.strip ?? crops?.heroImage``; ``wallet_api.py`` save fallback is
``images.get("strip") or images.get("heroImage")``. The Apple build must bind
the same chain: a studio design that only carries a hero image still exports
its strip.png, cropped exactly like the preview shows it.

Also pins the silent-degradation guard in
:func:`apps.customers.pass_engine.apple_image_utils.prepare_role_image`: when
the role treatment fails, the pass is still built (untreated) but the failure
must be logged at ERROR so ops can see it — a WARNING under production log
levels is how the illegible strip shipped unnoticed.
"""

import io
import logging
import zipfile
from types import SimpleNamespace

import pytest

from apps.cards.models import CardType
from apps.customers.pass_engine import apple_pass as apple_pass_module
from apps.customers.pass_engine import image_effects
from apps.customers.pass_engine.apple_image_utils import _resize_image, prepare_role_image
from apps.customers.pass_engine.image_effects import ROLE_SIZES
from common.vault import clear_test_overrides, set_test_override
from tests.factories import make_card, make_customer, make_customer_pass, make_tenant
from tests.wallet_crypto_fixtures import TEST_CERT_PEM, TEST_KEY_PEM

pytestmark = pytest.mark.api

HERO_URL = "https://images.example.com/hero.png"
STRIP_URL = "https://images.example.com/strip.png"

# ImageAsset.crop schema (crop-style.ts DEFAULT_CROP keys). The hero crop pans
# half a box right so the crop exposes a transparent gap — a solid-colour
# source under a gapless crop is pixel-identical to an uncropped one.
HERO_CROP = {"zoom": 1.0, "offsetX": 0.5, "offsetY": 0.0, "rotate": 0, "flipH": False, "flipV": False}
STRIP_CROP = {"zoom": 1.1, "offsetX": 0.0, "offsetY": 0.2, "rotate": 0, "flipH": False, "flipV": False}

HERO_COLOR = (30, 90, 200, 255)  # blue
STRIP_COLOR = (200, 30, 30, 255)  # red

STUDIO_COLORS = {"background": "#123456", "foreground": "#FFFFFF", "label": "#CCCCCC", "accent": "#FF5733"}


@pytest.fixture(autouse=True)
def _clear_vault_overrides():
    """Clear Vault test overrides after each test."""
    yield
    clear_test_overrides()


@pytest.fixture
def apple_settings(settings):
    """Apple identification settings (mirrors the e2e override_settings pins)."""
    settings.APPLE_PASS_TYPE_IDENTIFIER = "pass.com.test.loyalty"
    settings.APPLE_TEAM_IDENTIFIER = "ABCDE12345"
    return settings


def _configure_apple():
    clear_test_overrides()
    set_test_override("apple_wallet_enabled", "true")
    set_test_override("apple_pass_type_identifier", "pass.com.test.loyalty")
    set_test_override("apple_team_identifier", "ABCDE12345")
    set_test_override("apple_cert_pem", TEST_CERT_PEM)
    set_test_override("apple_cert_key_pem", TEST_KEY_PEM)
    # Any loadable x509 PEM is a fine WWDR stand-in for tests (self-signed, OK
    # for test) — the signing chain is never validated against Apple here.
    set_test_override("apple_wwdr_cert_pem", TEST_CERT_PEM)


def _png_bytes(rgba):
    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGBA", (40, 20), rgba).save(buf, format="PNG")
    return buf.getvalue()


def _studio(images: dict) -> dict:
    return {
        "version": 2,
        "name": "Studio Strip Test",
        "cardType": "stamp",
        "colors": STUDIO_COLORS,
        "images": images,
        "fields": [
            {
                "id": "secondary_program",
                "label": "Programa",
                "value": "Fidelidad",
                "fieldGroup": "secondaryFields",
                "order": 0,
                "showOnApple": True,
                "showOnGoogle": True,
                "isDynamic": False,
            }
        ],
        "cardTypeConfig": {"cardType": "stamp", "stampsAtIssue": 3, "stampsRequired": 10},
    }


def _mock_storage_fetches(monkeypatch, payloads: dict) -> list:
    """Route _fetch_image_from_storage's HTTPS branch to in-memory PNGs."""
    import httpx

    from common import url_validator

    calls = []

    def fake_get(url, **kwargs):
        calls.append(url)
        return SimpleNamespace(status_code=200, content=payloads[url])

    monkeypatch.setattr(url_validator, "validate_external_url", lambda url, allow_http=False: None)
    monkeypatch.setattr(httpx, "get", fake_get)
    return calls


def _build_pkpass(studio_images: dict, payloads: dict, monkeypatch):
    _configure_apple()
    _mock_storage_fetches(monkeypatch, payloads)

    tenant = make_tenant()
    card = make_card(tenant, card_type=CardType.STAMP, metadata={"wallet_studio": _studio(studio_images)})
    customer = make_customer(tenant)
    cp = make_customer_pass(customer, card)
    return apple_pass_module.generate_pkpass(cp)


def _zip_entry(pkpass: bytes, name: str) -> bytes:
    with zipfile.ZipFile(io.BytesIO(pkpass)) as zf:
        return zf.read(name)


def _expected_strip_2x(raw: bytes, crop) -> bytes:
    """The exact build-time treatment generate_pkpass must have applied."""
    return _resize_image(
        prepare_role_image(raw, "strip", STUDIO_COLORS["background"], crop=crop),
        *ROLE_SIZES["strip"],
    )


class TestStripSourceChain:
    """strip ?? heroImage ?? card.strip_image_url — preview parity (G4)."""

    def test_hero_only_design_still_exports_the_strip(self, db, monkeypatch, apple_settings):
        """A design with only a hero image must still export strip.png —
        the preview shows the hero as the strip, so the pass must too."""
        hero = _png_bytes(HERO_COLOR)
        pkpass = _build_pkpass(
            {"heroImage": {"url": HERO_URL, "crop": HERO_CROP}},
            {HERO_URL: hero},
            monkeypatch,
        )

        assert pkpass is not None
        with zipfile.ZipFile(io.BytesIO(pkpass)) as zf:
            names = zf.namelist()
        assert "strip.png" in names
        assert "strip@2x.png" in names

    def test_hero_crop_is_baked_into_the_strip(self, db, monkeypatch, apple_settings):
        """The strip falls back to the hero CROP too (crops?.strip ??
        crops?.heroImage): two designs differing only in the hero crop must
        produce different strips."""
        hero = _png_bytes(HERO_COLOR)

        with_crop = _build_pkpass({"heroImage": {"url": HERO_URL, "crop": HERO_CROP}}, {HERO_URL: hero}, monkeypatch)
        without_crop = _build_pkpass({"heroImage": {"url": HERO_URL}}, {HERO_URL: hero}, monkeypatch)

        assert _zip_entry(with_crop, "strip@2x.png") != _zip_entry(without_crop, "strip@2x.png")

    def test_exported_strip_is_the_hero_image_treated_and_cropped(self, db, monkeypatch, apple_settings):
        """Byte-level pin of the whole chain: the exported strip@2x.png is the
        hero upload treated for the strip role with the hero crop baked."""
        hero = _png_bytes(HERO_COLOR)
        pkpass = _build_pkpass(
            {"heroImage": {"url": HERO_URL, "crop": HERO_CROP}},
            {HERO_URL: hero},
            monkeypatch,
        )

        assert _zip_entry(pkpass, "strip@2x.png") == _expected_strip_2x(hero, HERO_CROP)

    def test_explicit_strip_wins_over_hero_image(self, db, monkeypatch, apple_settings):
        """Both assets present: the strip asset is the source and keeps its own
        crop — the hero fallback never overrides an explicit strip."""
        hero = _png_bytes(HERO_COLOR)
        strip = _png_bytes(STRIP_COLOR)
        pkpass = _build_pkpass(
            {
                "strip": {"url": STRIP_URL, "crop": STRIP_CROP},
                "heroImage": {"url": HERO_URL, "crop": HERO_CROP},
            },
            {HERO_URL: hero, STRIP_URL: strip},
            monkeypatch,
        )

        assert _zip_entry(pkpass, "strip@2x.png") == _expected_strip_2x(strip, STRIP_CROP)


class TestTreatmentFailureIsLoud:
    """A failed role treatment degrades to the untreated upload (G5) but must
    never be silent."""

    def test_failure_logs_at_error_level_and_returns_untreated(self, db, monkeypatch, caplog):
        def boom(img, role, face_color, **kwargs):
            raise RuntimeError("synthetic treatment failure")

        monkeypatch.setattr(image_effects, "normalize_to_role", boom)
        png = _png_bytes(HERO_COLOR)

        with caplog.at_level(logging.DEBUG, logger="apps.customers.pass_engine.apple_image_utils"):
            out = prepare_role_image(png, "strip", "#1A1A2E")

        # Behavior unchanged: the decoded upload is served untreated.
        assert out is not None
        assert out.size == (40, 20)

        records = [r for r in caplog.records if "Image-effects treatment failed" in r.getMessage()]
        assert records, "the treatment failure must be logged"
        assert all(r.levelno >= logging.ERROR for r in records)

"""
Wallet Studio preview export tests.

Regression: exporting a preview from mid-edit studio state created a
temporary Card whose per-type business validation (Card.clean) failed —
the studio state nests its type config under wallet_studio and may be
incomplete — returning HTTP 500 on POST /api/v1/wallet/preview/.
The temp card is a throwaway render vehicle: it must not be validated
and must be deleted after generation.

HIGH-3 hardening covered here:

* temp rows carry unique ``Preview-{ulid}`` names so they can never collide
  with a real program name (e.g. a program literally named "Preview"),
* creation -> generation -> cleanup runs inside ONE try/finally so no failure
  path leaks a temp card or pass,
* cleanup deletes only rows created by the request — never the shared
  per-user preview Customer (its deletion cascades other previews' passes)
  and never real program rows.
"""

import re
from types import SimpleNamespace

import pytest

from apps.customers.models import Customer, CustomerPass
from tests.factories import (
    make_card,
    make_customer,
    make_customer_pass,
    make_owner,
    make_tenant,
)

STUDIO_STATE = {
    "wallet_studio": {
        "cardType": "stamp",
        "name": "Preview Stamp",
        "colors": {"background": "#123456", "foreground": "#FFFFFF"},
        "images": {},
    }
}

# Crockford base32 ULID body of a temp row name: `Preview-` + 26 chars.
PREVIEW_ULID_RE = r"^Preview-[0-9A-HJKMNP-TV-Z]{26}$"


def _request(tenant, owner):
    return SimpleNamespace(tenant=tenant, user=owner, META={"REMOTE_ADDR": "127.0.0.1"})


class TestStudioPreviewExport:
    def test_export_with_incomplete_studio_state_cleans_temp_records(self, db):
        from apps.cards.models import Card
        from apps.customers.wallet_api import StudioPreviewIn, studio_preview_export

        tenant = make_tenant()
        owner = make_owner(tenant)
        request = _request(tenant, owner)
        payload = StudioPreviewIn(platform="apple", studio_state=STUDIO_STATE)

        result = studio_preview_export(request, payload)

        assert result.pass_id
        # Temp records are removed after generation.
        assert not Card.objects.filter(name__regex=PREVIEW_ULID_RE).exists()
        # The temp card is never named after the studio design name.
        assert not Card.objects.filter(name="Preview Stamp").exists()
        assert not CustomerPass.objects.filter(id=result.pass_id).exists()
        # The shared preview customer is retained (deleting it would cascade
        # other previews' passes) but holds no leftover preview passes.
        preview_email = f"preview+{owner.id}@{tenant.slug or 'loyallia.local'}"
        assert Customer.objects.filter(email=preview_email).exists()
        assert not CustomerPass.objects.filter(customer__email=preview_email).exists()

    def test_export_defaults_to_stamp_when_card_type_missing(self, db):
        from apps.cards.models import Card
        from apps.customers.wallet_api import StudioPreviewIn, studio_preview_export

        tenant = make_tenant()
        owner = make_owner(tenant)
        request = _request(tenant, owner)
        state = {"wallet_studio": {"name": "Preview NoType", "colors": {}, "images": {}}}
        payload = StudioPreviewIn(platform="apple", studio_state=state)

        result = studio_preview_export(request, payload)

        assert result.pass_id
        assert not Card.objects.filter(name__regex=PREVIEW_ULID_RE).exists()
        assert not Card.objects.filter(name="Preview NoType").exists()

    def test_sample_export_binds_the_live_count_to_stamps_at_issue(self, db, monkeypatch):
        """Design-time sample semantics (frozen-hero fix): a studio preview
        export renders the design's SAMPLE value — cardTypeConfig
        stampsAtIssue — through the same live-count binding used for issued
        passes. The freshly created temp pass is seeded with the sample so its
        live count resolves to it; real passes (created=False) keep their own
        live count."""
        from apps.customers.pass_engine import apple_pass as apple_pass_module
        from apps.customers.wallet_api import StudioPreviewIn, studio_preview_export

        tenant = make_tenant()
        owner = make_owner(tenant)
        request = _request(tenant, owner)

        seen_counts = []

        def fake_generate_pkpass(customer_pass):
            seen_counts.append(customer_pass.stamp_count_val)
            return b"pkpass-bytes"

        monkeypatch.setattr(apple_pass_module, "is_apple_wallet_configured", lambda: True)
        monkeypatch.setattr(apple_pass_module, "generate_pkpass", fake_generate_pkpass)

        state = {
            "wallet_studio": {
                "cardType": "stamp",
                "name": "Preview Sample",
                "colors": {"background": "#123456", "foreground": "#FFFFFF"},
                "images": {},
                "cardTypeConfig": {"cardType": "stamp", "stampsAtIssue": 3, "stampsRequired": 10},
            }
        }
        result = studio_preview_export(request, StudioPreviewIn(platform="apple", studio_state=state))

        assert result.pass_id
        # The generated pass carries the SAMPLE count (3), never a frozen 0 —
        # the export's hero renders "3 / 10" exactly like the preview canvas.
        assert seen_counts == [3]
        # Temp-row cleanup still runs.
        assert not CustomerPass.objects.filter(id=result.pass_id).exists()

    def test_temp_rows_use_unique_preview_ulid_names(self, db, monkeypatch):
        """Temp rows are named `Preview-{ulid}` — unique per request and never
        the studio design name."""
        from apps.customers.pass_engine import apple_pass as apple_pass_module
        from apps.customers.wallet_api import StudioPreviewIn, studio_preview_export

        tenant = make_tenant()
        owner = make_owner(tenant)
        request = _request(tenant, owner)

        seen_card_names = []
        seen_qr_codes = []

        def fake_generate_pkpass(customer_pass):
            seen_card_names.append(customer_pass.card.name)
            seen_qr_codes.append(customer_pass.qr_code)
            return b"pkpass-bytes"

        monkeypatch.setattr(apple_pass_module, "is_apple_wallet_configured", lambda: True)
        monkeypatch.setattr(apple_pass_module, "generate_pkpass", fake_generate_pkpass)

        first = studio_preview_export(request, StudioPreviewIn(platform="apple", studio_state=STUDIO_STATE))
        second = studio_preview_export(request, StudioPreviewIn(platform="apple", studio_state=STUDIO_STATE))

        assert first.pass_id
        assert second.pass_id
        assert len(seen_card_names) == 2
        for name in seen_card_names:
            assert re.fullmatch(PREVIEW_ULID_RE, name)
        assert seen_card_names[0] != seen_card_names[1]
        assert seen_qr_codes[0] != seen_qr_codes[1]

    def test_existing_program_named_preview_is_untouched(self, db):
        """A real program may literally be named "Preview". Temp preview rows
        must never collide with it or delete it (HIGH-3)."""
        from apps.cards.models import Card
        from apps.customers.wallet_api import StudioPreviewIn, studio_preview_export

        tenant = make_tenant()
        owner = make_owner(tenant)
        request = _request(tenant, owner)
        real_card = make_card(tenant, name="Preview")
        real_customer = make_customer(tenant)
        real_pass = make_customer_pass(real_customer, real_card)

        # Studio export without a design name: the temp card gets a unique
        # `Preview-{ulid}` name instead of colliding with "Preview".
        studio_preview_export(
            request,
            StudioPreviewIn(platform="apple", studio_state={"wallet_studio": {"cardType": "stamp"}}),
        )

        assert Card.objects.filter(id=real_card.id).exists()
        assert Card.objects.filter(name="Preview").count() == 1
        assert CustomerPass.objects.filter(id=real_pass.id).exists()
        assert not Card.objects.filter(name__regex=PREVIEW_ULID_RE).exists()

        # A preview OF the real program must also leave every real row alone.
        result = studio_preview_export(request, StudioPreviewIn(platform="apple", program_id=str(real_card.id)))

        assert result.pass_id
        assert Card.objects.filter(id=real_card.id).exists()
        assert CustomerPass.objects.filter(id=real_pass.id).exists()
        # Only the preview pass created for the render is removed.
        assert not CustomerPass.objects.filter(id=result.pass_id).exists()

    def test_failure_between_create_and_generate_leaks_nothing(self, db, monkeypatch):
        """A failure after the temp card is created but before generation must
        still clean up: create -> generation -> cleanup is one try/finally
        (HIGH-3). Before the fix the temp card leaked forever and showed up in
        the program list as a fake active program."""
        from apps.cards.models import Card
        from apps.customers.wallet_api import StudioPreviewIn, studio_preview_export

        tenant = make_tenant()
        owner = make_owner(tenant)
        request = _request(tenant, owner)

        def boom(*args, **kwargs):
            raise RuntimeError("pass lookup failed")

        monkeypatch.setattr(CustomerPass.objects, "get_or_create", boom)

        with pytest.raises(RuntimeError):
            studio_preview_export(request, StudioPreviewIn(platform="apple", studio_state=STUDIO_STATE))

        assert not Card.objects.filter(name__regex=PREVIEW_ULID_RE).exists()
        assert not Card.objects.filter(name="Preview Stamp").exists()

    def test_generation_failure_still_cleans_temp_rows(self, db, monkeypatch):
        """Pass generation errors must not leak the temp card or pass either."""
        from apps.cards.models import Card
        from apps.customers.pass_engine import apple_pass as apple_pass_module
        from apps.customers.wallet_api import StudioPreviewIn, studio_preview_export

        tenant = make_tenant()
        owner = make_owner(tenant)
        request = _request(tenant, owner)

        def boom(customer_pass):
            raise RuntimeError("apple signing failed")

        monkeypatch.setattr(apple_pass_module, "is_apple_wallet_configured", lambda: True)
        monkeypatch.setattr(apple_pass_module, "generate_pkpass", boom)

        with pytest.raises(RuntimeError):
            studio_preview_export(request, StudioPreviewIn(platform="apple", studio_state=STUDIO_STATE))

        assert not Card.objects.filter(name__regex=PREVIEW_ULID_RE).exists()
        preview_email = f"preview+{owner.id}@{tenant.slug or 'loyallia.local'}"
        assert not CustomerPass.objects.filter(customer__email=preview_email).exists()

"""
Wallet Studio preview export tests.

Regression: exporting a preview from mid-edit studio state created a
temporary Card whose per-type business validation (Card.clean) failed —
the studio state nests its type config under wallet_studio and may be
incomplete — returning HTTP 500 on POST /api/v1/wallet/preview/.
The temp card is a throwaway render vehicle: it must not be validated
and must be deleted after generation.
"""

from types import SimpleNamespace

from apps.customers.models import Customer, CustomerPass
from tests.factories import make_owner, make_tenant

STUDIO_STATE = {
    "wallet_studio": {
        "cardType": "stamp",
        "name": "Preview Stamp",
        "colors": {"background": "#123456", "foreground": "#FFFFFF"},
        "images": {},
    }
}


class TestStudioPreviewExport:
    def test_export_with_incomplete_studio_state_cleans_temp_records(self, db):
        from apps.cards.models import Card
        from apps.customers.wallet_api import StudioPreviewIn, studio_preview_export

        tenant = make_tenant()
        owner = make_owner(tenant)
        request = SimpleNamespace(
            tenant=tenant, user=owner, META={"REMOTE_ADDR": "127.0.0.1"}
        )
        payload = StudioPreviewIn(platform="apple", studio_state=STUDIO_STATE)

        result = studio_preview_export(request, payload)

        assert result.pass_id
        # Temp records are removed after generation.
        assert not Card.objects.filter(name="Preview Stamp").exists()
        assert not CustomerPass.objects.filter(id=result.pass_id).exists()
        preview_email = f"preview+{owner.id}@{tenant.slug or 'loyallia.local'}"
        assert not Customer.objects.filter(email=preview_email).exists()

    def test_export_defaults_to_stamp_when_card_type_missing(self, db):
        from apps.cards.models import Card
        from apps.customers.wallet_api import StudioPreviewIn, studio_preview_export

        tenant = make_tenant()
        owner = make_owner(tenant)
        request = SimpleNamespace(
            tenant=tenant, user=owner, META={"REMOTE_ADDR": "127.0.0.1"}
        )
        state = {"wallet_studio": {"name": "Preview NoType", "colors": {}, "images": {}}}
        payload = StudioPreviewIn(platform="apple", studio_state=state)

        result = studio_preview_export(request, payload)

        assert result.pass_id
        assert not Card.objects.filter(name="Preview NoType").exists()

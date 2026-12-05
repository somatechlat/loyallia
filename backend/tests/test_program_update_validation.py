"""Program update must validate card configuration before saving (audit MEDIUM-8).

``services.update_program`` saves with ``update_fields``, which makes
``Card.save()`` skip its type-config ``clean()`` — PATCH used to be able to
persist an invalid card configuration (out-of-range stamps_required, metadata
that drops required keys, broken coupon limits). The service now runs the same
``clean()`` before writing: an update either keeps the configuration valid or
is rejected and leaves the row untouched.
"""

import json

from django.test import TestCase

from apps.authentication.models import UserRole
from apps.cards.models import CardType
from tests.factories import make_card, make_tenant, make_user
from tests.test_api import _get_auth_header


class UpdateProgramValidationTest(TestCase):
    """Service-level: update_program runs clean() before save."""

    def test_rejects_out_of_range_stamps_required_and_keeps_row(self):
        from apps.cards import services

        tenant = make_tenant()
        card = make_card(tenant, card_type=CardType.STAMP, stamps_required=10)

        with self.assertRaises(ValueError) as ctx:
            services.update_program(card, {"stamps_required": 150}, tenant)

        self.assertIn("VALIDATION_ERROR:", str(ctx.exception))
        self.assertIn("stamps_required", str(ctx.exception))
        card.refresh_from_db()
        self.assertEqual(card.stamps_required, 10)

    def test_rejects_metadata_that_drops_required_config(self):
        from apps.cards import services

        tenant = make_tenant()
        card = make_card(tenant, card_type=CardType.STAMP)

        # Full metadata replacement without reward_description.
        with self.assertRaises(ValueError) as ctx:
            services.update_program(card, {"metadata": {"stamps_required": 5}}, tenant)

        self.assertIn("VALIDATION_ERROR:", str(ctx.exception))
        self.assertIn("reward_description", str(ctx.exception))
        card.refresh_from_db()
        self.assertEqual(card.metadata.get("reward_description"), "Free coffee")

    def test_rejects_invalid_coupon_usage_limit(self):
        """The HIGH-1 coupon limit validator must run on update too."""
        from apps.cards import services

        tenant = make_tenant()
        card = make_card(tenant, card_type=CardType.COUPON)

        with self.assertRaises(ValueError) as ctx:
            services.update_program(
                card,
                {
                    "metadata": {
                        "discount_type": "percentage",
                        "discount_value": 20,
                        "coupon_description": "20% off",
                        "usage_limit_per_customer": -3,
                    }
                },
                tenant,
            )

        self.assertIn("usage_limit_per_customer", str(ctx.exception))
        card.refresh_from_db()
        self.assertEqual(card.metadata.get("usage_limit_per_customer"), 1)

    def test_valid_updates_still_save(self):
        """Control: the added validation must not block a valid change."""
        from apps.cards import services

        tenant = make_tenant()
        card = make_card(tenant, card_type=CardType.STAMP)

        updated = services.update_program(card, {"name": "Renamed", "stamps_required": 12}, tenant)

        self.assertEqual(updated.name, "Renamed")
        card.refresh_from_db()
        self.assertEqual(card.name, "Renamed")
        self.assertEqual(card.stamps_required, 12)


class ProgramPatchApiValidationTest(TestCase):
    """API-level: PATCH /programs/{id}/ answers 400 and persists nothing."""

    def setUp(self):
        self.tenant = make_tenant()
        self.user = make_user(tenant=self.tenant, role=UserRole.OWNER)
        self.header = _get_auth_header(self.user)

    def test_patch_invalid_stamps_required_returns_400(self):
        card = make_card(self.tenant, card_type=CardType.STAMP, stamps_required=10)

        resp = self.client.patch(
            f"/api/v1/programs/{card.id}/",
            data=json.dumps({"stamps_required": 0}),
            content_type="application/json",
            HTTP_AUTHORIZATION=self.header,
        )

        self.assertEqual(resp.status_code, 400)
        card.refresh_from_db()
        self.assertEqual(card.stamps_required, 10)

    def test_patch_valid_change_returns_200(self):
        card = make_card(self.tenant, card_type=CardType.STAMP)

        resp = self.client.patch(
            f"/api/v1/programs/{card.id}/",
            data=json.dumps({"name": "Patch ok", "stamps_required": 7}),
            content_type="application/json",
            HTTP_AUTHORIZATION=self.header,
        )

        self.assertEqual(resp.status_code, 200)
        card.refresh_from_db()
        self.assertEqual(card.name, "Patch ok")
        self.assertEqual(card.stamps_required, 7)

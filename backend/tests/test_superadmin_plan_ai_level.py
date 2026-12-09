"""
SuperAdmin plan API tests: ai_level on plan create/update/read.

Task 7 of docs/plans/2026-12-08-ai-plan-role-gating.md: the platform admin
edits the plan AI ceiling from the SuperAdmin UI, so the API must accept,
persist and return ``ai_level``. Coherence rule: the ``ai_assistant`` feature
and a non-off ceiling are two halves of the same switch — one without the
other is dead config and is rejected.
"""

import json
import uuid

from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from apps.authentication.models import User
from apps.authentication.tokens import create_access_token
from apps.billing.models import SubscriptionPlan
from apps.tenants.models import PlatformSetting  # noqa: F401 -- settings exist in prod

PLANS_URL = "/api/v1/admin/plans/"


def _plan_payload(**overrides):
    payload = {
        "name": "Super Plan",
        "slug": f"super-plan-{uuid.uuid4().hex[:8]}",
        "description": "test",
        "price_monthly": 10,
        "price_annual": 100,
        "max_ai_queries_month": 50,
        "features": ["ai_assistant"],
        "ai_level": "restricted",
    }
    payload.update(overrides)
    return payload


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class SuperAdminPlanAILevelTest(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()
        self.superadmin = User.objects.create_user(
            email="sa-plans@platform.com",
            password="testpass123",
            tenant=None,
            role="SUPER_ADMIN",
            is_active=True,
        )
        self.header = {
            "HTTP_AUTHORIZATION": "Bearer "
            + create_access_token(
                user_id=str(self.superadmin.id),
                tenant_id=None,
                role=self.superadmin.role,
            )
        }

    def _post(self, payload):
        return self.client.post(
            PLANS_URL, data=json.dumps(payload), content_type="application/json", **self.header
        )

    def test_create_persists_ai_level(self):
        payload = _plan_payload(ai_level="full")
        resp = self._post(payload)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["ai_level"], "full")
        self.assertEqual(SubscriptionPlan.objects.get(slug=payload["slug"]).ai_level, "full")

    def test_list_exposes_ai_level(self):
        SubscriptionPlan.objects.create(
            name="Listed", slug="listed-ai", features=["ai_assistant"], ai_level="restricted"
        )
        resp = self.client.get(PLANS_URL, **self.header)
        self.assertEqual(resp.status_code, 200)
        by_slug = {p["slug"]: p for p in resp.json()}
        self.assertEqual(by_slug["listed-ai"]["ai_level"], "restricted")

    def test_update_changes_ai_level(self):
        plan = SubscriptionPlan.objects.create(
            name="Editable", slug="editable-ai", features=["ai_assistant"], ai_level="restricted"
        )
        resp = self.client.patch(
            f"{PLANS_URL}{plan.id}/",
            data=json.dumps({"ai_level": "full"}),
            content_type="application/json",
            **self.header,
        )
        self.assertEqual(resp.status_code, 200)
        plan.refresh_from_db()
        self.assertEqual(plan.ai_level, "full")

    def test_create_rejects_unknown_ai_level(self):
        resp = self._post(_plan_payload(ai_level="turbo"))
        self.assertEqual(resp.status_code, 422)
        self.assertFalse(SubscriptionPlan.objects.filter(slug="super-plan-turbo").exists())

    def test_feature_enabled_requires_non_off_ceiling(self):
        resp = self._post(_plan_payload(features=["ai_assistant"], ai_level="off"))
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(SubscriptionPlan.objects.count(), 0)

    def test_ceiling_requires_the_feature(self):
        resp = self._post(
            _plan_payload(features=["data_export"], ai_level="full", max_ai_queries_month=0, max_exports_month=5)
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(SubscriptionPlan.objects.count(), 0)

    def test_off_ceiling_without_feature_is_valid(self):
        resp = self._post(
            _plan_payload(
                features=["data_export"],
                ai_level="off",
                max_ai_queries_month=0,
                max_exports_month=5,
            )
        )
        self.assertEqual(resp.status_code, 200)

"""
AI gate wiring tests: the plan+role matrix must reach the HTTP surface.

Behavior change (owner-approved 2026-12-08): the hardcoded MANAGER+ gate is
gone. Every AI endpoint resolves through common.ai_access — a role must be
GRANTED an AI mode (default off), chat allows "restricted", generation tools
require "full". Pipeline behavior for granted users is covered by
tests/test_ai_chat_lifecycle.py.
"""

from unittest import mock

from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from apps.ai.services import DesignerEngine
from apps.authentication.models import User
from apps.authentication.tokens import create_access_token
from apps.billing.models import Subscription, SubscriptionPlan
from apps.tenants.models import RoleAISetting, Tenant


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class AIGateAPITest(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()
        self.tenant = Tenant.objects.create(
            name="Gate Cafe",
            email="gate@cafe.com",
            phone="1234567890",
            industry="cafe",
        )
        self.plan = SubscriptionPlan.objects.create(
            name="Gate Full",
            slug="gate-full",
            features=["ai_assistant"],
            max_ai_queries_month=100,
            ai_level="full",
        )
        Subscription.objects.create(
            tenant=self.tenant, subscription_plan=self.plan, status="active"
        )
        self.user = User.objects.create_user(
            email="gate-owner@cafe.com",
            password="testpass123",
            tenant=self.tenant,
            role="OWNER",
            is_active=True,
        )
        self.auth = {
            "HTTP_AUTHORIZATION": "Bearer "
            + create_access_token(
                user_id=str(self.user.id),
                tenant_id=str(self.tenant.id),
                role=self.user.role,
            )
        }

    def grant(self, role, mode):
        return RoleAISetting.objects.create(
            tenant=self.tenant, role=role, ai_mode=mode
        )

    def _post(self, url, payload=None):
        return self.client.post(
            url, data=payload or {}, content_type="application/json", **self.auth
        )

    # chat message proxy: restricted minimum -----------------------------------

    def test_chat_proxy_denied_without_role_row(self):
        # OWNER is no longer enough by itself — the role must be granted.
        resp = self._post("/api/v1/tenants/me/ai-chat/", {"message": "hola"})
        self.assertEqual(resp.status_code, 403)

    def test_chat_proxy_denied_when_role_off(self):
        self.grant("OWNER", "off")
        resp = self._post("/api/v1/tenants/me/ai-chat/", {"message": "hola"})
        self.assertEqual(resp.status_code, 403)

    # chat session endpoints: restricted minimum --------------------------------

    def test_session_get_denied_without_role_row(self):
        resp = self.client.get("/api/v1/tenants/me/ai-chat/session/", **self.auth)
        self.assertEqual(resp.status_code, 403)

    def test_session_end_denied_without_role_row(self):
        resp = self._post("/api/v1/tenants/me/ai-chat/end/", {})
        self.assertEqual(resp.status_code, 403)

    def test_session_get_allowed_for_staff_restricted(self):
        # STAFF could never touch AI under the old MANAGER+ gate; a granted
        # restricted mode now opens the chat surface.
        self.user.role = "STAFF"
        self.user.save(update_fields=["role"])
        self.auth = {
            "HTTP_AUTHORIZATION": "Bearer "
            + create_access_token(
                user_id=str(self.user.id),
                tenant_id=str(self.tenant.id),
                role=self.user.role,
            )
        }
        self.grant("STAFF", "restricted")
        resp = self.client.get("/api/v1/tenants/me/ai-chat/session/", **self.auth)
        self.assertIn(resp.status_code, (200, 204))

    # generation tools: full only -----------------------------------------------

    def test_design_endpoint_denied_without_role_row(self):
        resp = self._post(
            "/api/v1/ai/generate-template/",
            {"description": "cafe", "card_type": "stamp", "industry": "cafe"},
        )
        self.assertEqual(resp.status_code, 403)

    def test_design_endpoint_denied_for_restricted_mode(self):
        self.grant("OWNER", "restricted")
        resp = self._post(
            "/api/v1/ai/generate-template/",
            {"description": "cafe", "card_type": "stamp", "industry": "cafe"},
        )
        self.assertEqual(resp.status_code, 403)

    def test_design_endpoint_allowed_for_full_mode(self):
        from apps.ai.tests.test_ai_endpoints import _mock_chat_completion

        self.grant("OWNER", "full")
        with mock.patch.object(
            DesignerEngine, "_call_chat_completion", side_effect=_mock_chat_completion
        ):
            resp = self._post(
                "/api/v1/ai/generate-template/",
                {"description": "cafe", "card_type": "stamp", "industry": "cafe"},
            )
        self.assertEqual(resp.status_code, 200)

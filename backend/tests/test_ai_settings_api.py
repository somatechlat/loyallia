"""
AI settings API tests: GET/PUT /api/v1/tenants/me/ai-settings/.

Owner decision 2026-12-08: the OWNER (or a platform SUPER_ADMIN) grants the
AI mode per role. Every role defaults to off (missing row), a grant can never
exceed the plan's ai_level ceiling, and STAFF is capped at restricted.
See docs/plans/2026-12-08-ai-plan-role-gating.md.
"""

import json

from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from apps.authentication.models import User, UserRole
from apps.authentication.tokens import create_access_token
from apps.billing.models import Subscription, SubscriptionPlan
from apps.tenants.models import RoleAISetting, Tenant

URL = "/api/v1/tenants/me/ai-settings/"


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class AISettingsAPITest(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()
        self.tenant = Tenant.objects.create(
            name="AI Settings Cafe",
            email="settings@cafe.com",
            phone="1234567890",
            industry="cafe",
        )
        self.plan = SubscriptionPlan.objects.create(
            name="Settings Restricted",
            slug="settings-restricted",
            features=["ai_assistant"],
            max_ai_queries_month=100,
            ai_level="restricted",
        )
        Subscription.objects.create(
            tenant=self.tenant, subscription_plan=self.plan, status="active"
        )
        self.owner = User.objects.create_user(
            email="settings-owner@cafe.com",
            password="testpass123",
            tenant=self.tenant,
            role="OWNER",
            is_active=True,
        )
        self.owner_header = self._header_for(self.owner)

    def _header_for(self, user):
        return {
            "HTTP_AUTHORIZATION": "Bearer "
            + create_access_token(
                user_id=str(user.id),
                tenant_id=str(user.tenant_id),
                role=user.role,
            )
        }

    def _put(self, payload, header=None):
        return self.client.put(
            URL,
            data=json.dumps(payload),
            content_type="application/json",
            **(header or self.owner_header),
        )

    # ── GET ────────────────────────────────────────────────────────────────

    def test_get_lists_every_role_off_by_default_with_plan_ceiling(self):
        resp = self.client.get(URL, **self.owner_header)
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["ai_level"], "restricted")
        modes = {row["role"]: row["ai_mode"] for row in body["roles"]}
        self.assertEqual(
            modes, {"OWNER": "off", "MANAGER": "off", "STAFF": "off"}
        )

    def test_get_denied_for_manager_and_staff(self):
        for role in ("MANAGER", "STAFF"):
            user = User.objects.create_user(
                email=f"settings-{role.lower()}@cafe.com",
                password="testpass123",
                tenant=self.tenant,
                role=role,
                is_active=True,
            )
            resp = self.client.get(URL, **self._header_for(user))
            self.assertEqual(resp.status_code, 403, role)

    # ── PUT: grants ────────────────────────────────────────────────────────

    def test_put_grants_role_and_get_reflects_it(self):
        resp = self._put({"roles": [{"role": "MANAGER", "ai_mode": "restricted"}]})
        self.assertEqual(resp.status_code, 200)
        modes = {row["role"]: row["ai_mode"] for row in resp.json()["roles"]}
        self.assertEqual(modes["MANAGER"], "restricted")
        self.assertEqual(modes["OWNER"], "off")  # untouched stays off
        self.assertEqual(RoleAISetting.objects.count(), 1)

    def test_put_upserts_existing_row_without_duplicates(self):
        RoleAISetting.objects.create(tenant=self.tenant, role="MANAGER", ai_mode="off")
        resp = self._put({"roles": [{"role": "MANAGER", "ai_mode": "restricted"}]})
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(RoleAISetting.objects.count(), 1)
        self.assertEqual(
            RoleAISetting.objects.get(tenant=self.tenant, role="MANAGER").ai_mode,
            "restricted",
        )

    def test_put_accepts_off_to_revoke(self):
        RoleAISetting.objects.create(
            tenant=self.tenant, role="MANAGER", ai_mode="restricted"
        )
        resp = self._put({"roles": [{"role": "MANAGER", "ai_mode": "off"}]})
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(
            RoleAISetting.objects.get(tenant=self.tenant, role="MANAGER").ai_mode,
            "off",
        )

    def test_put_denied_for_manager(self):
        user = User.objects.create_user(
            email="settings-mgr@cafe.com",
            password="testpass123",
            tenant=self.tenant,
            role="MANAGER",
            is_active=True,
        )
        resp = self._put(
            {"roles": [{"role": "OWNER", "ai_mode": "full"}]},
            header=self._header_for(user),
        )
        self.assertEqual(resp.status_code, 403)
        self.assertFalse(RoleAISetting.objects.exists())

    def test_superadmin_can_manage_tenant_settings(self):
        # SUPER_ADMIN operating inside a tenant carries the tenant as an
        # impersonation context (same pattern as tests/test_permission_matrix.py).
        superadmin = User.objects.create_user(
            email="settings-super@platform.com",
            password="testpass123",
            tenant=self.tenant,
            role="SUPER_ADMIN",
            is_active=True,
        )
        header = self._header_for(superadmin)
        resp = self._put(
            {"roles": [{"role": "OWNER", "ai_mode": "restricted"}]}, header=header
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(
            RoleAISetting.objects.get(tenant=self.tenant, role="OWNER").ai_mode,
            "restricted",
        )

    def test_superadmin_without_tenant_context_denied(self):
        # No impersonation context: no "me" tenant to configure.
        superadmin = User.objects.create_user(
            email="settings-super-bare@platform.com",
            password="testpass123",
            tenant=None,
            role="SUPER_ADMIN",
            is_active=True,
        )
        header = {
            "HTTP_AUTHORIZATION": "Bearer "
            + create_access_token(
                user_id=str(superadmin.id),
                tenant_id=None,
                role=superadmin.role,
            )
        }
        resp = self._put(
            {"roles": [{"role": "OWNER", "ai_mode": "restricted"}]}, header=header
        )
        self.assertEqual(resp.status_code, 403)
        self.assertFalse(RoleAISetting.objects.exists())

    # ── PUT: validation ────────────────────────────────────────────────────

    def test_put_rejects_mode_above_plan_ceiling(self):
        # Plan ceiling is "restricted": "full" is out of range for any role.
        resp = self._put({"roles": [{"role": "OWNER", "ai_mode": "full"}]})
        self.assertEqual(resp.status_code, 422)
        self.assertFalse(RoleAISetting.objects.exists())

    def test_put_rejects_staff_full(self):
        resp = self._put({"roles": [{"role": "STAFF", "ai_mode": "full"}]})
        self.assertEqual(resp.status_code, 422)
        self.assertFalse(RoleAISetting.objects.exists())

    def test_put_rejects_unknown_role(self):
        for role in ("SUPER_ADMIN", "ADMIN", ""):
            resp = self._put({"roles": [{"role": role, "ai_mode": "restricted"}]})
            self.assertEqual(resp.status_code, 422, role)
        self.assertFalse(RoleAISetting.objects.exists())

    def test_put_rejects_unknown_mode(self):
        resp = self._put({"roles": [{"role": "OWNER", "ai_mode": "turbo"}]})
        self.assertEqual(resp.status_code, 422)
        self.assertFalse(RoleAISetting.objects.exists())

    def test_put_is_atomic_across_rows(self):
        # Second row invalid: nothing from the batch is persisted.
        resp = self._put(
            {
                "roles": [
                    {"role": "MANAGER", "ai_mode": "restricted"},
                    {"role": "STAFF", "ai_mode": "full"},
                ]
            }
        )
        self.assertEqual(resp.status_code, 422)
        self.assertFalse(RoleAISetting.objects.exists())

"""
AI plan payload tests: the "my plan" surfaces expose the AI gating state.

Task 6 of docs/plans/2026-12-08-ai-plan-role-gating.md: the frontend must be
able to show/hide AI surfaces from the plan payload alone — ``ai_level`` is
the plan ceiling, ``ai_mode`` is the requesting user's effective mode
("off" | "restricted" | "full").
"""

import json

from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from apps.authentication.models import User
from apps.authentication.tokens import create_access_token
from apps.billing.models import Subscription, SubscriptionPlan
from apps.tenants.models import RoleAISetting, Tenant

PLAN_FEATURES_URL = "/api/v1/tenants/me/plan-features/"
BILLING_SUB_URL = "/api/v1/billing/subscription/"


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class AIPlanPayloadTest(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()
        self.tenant = Tenant.objects.create(
            name="Payload Cafe",
            email="payload@cafe.com",
            phone="1234567890",
            industry="cafe",
        )
        self.plan = SubscriptionPlan.objects.create(
            name="Payload Full",
            slug="payload-full",
            features=["ai_assistant"],
            max_ai_queries_month=100,
            ai_level="full",
        )
        Subscription.objects.create(
            tenant=self.tenant, subscription_plan=self.plan, status="active"
        )
        self.owner = User.objects.create_user(
            email="payload-owner@cafe.com",
            password="testpass123",
            tenant=self.tenant,
            role="OWNER",
            is_active=True,
        )
        self.header = {
            "HTTP_AUTHORIZATION": "Bearer "
            + create_access_token(
                user_id=str(self.owner.id),
                tenant_id=str(self.tenant.id),
                role=self.owner.role,
            )
        }

    def test_plan_features_exposes_ai_level_and_mode(self):
        RoleAISetting.objects.create(tenant=self.tenant, role="OWNER", ai_mode="full")
        resp = self.client.get(PLAN_FEATURES_URL, **self.header)
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["ai_level"], "full")
        self.assertEqual(body["ai_mode"], "full")

    def test_plan_features_ai_mode_off_by_default(self):
        resp = self.client.get(PLAN_FEATURES_URL, **self.header)
        body = resp.json()
        self.assertEqual(body["ai_level"], "full")
        self.assertEqual(body["ai_mode"], "off")

    def test_plan_features_ai_mode_is_per_requesting_user(self):
        # Owner granted full; a MANAGER colleague still sees off.
        RoleAISetting.objects.create(tenant=self.tenant, role="OWNER", ai_mode="full")
        manager = User.objects.create_user(
            email="payload-manager@cafe.com",
            password="testpass123",
            tenant=self.tenant,
            role="MANAGER",
            is_active=True,
        )
        header = {
            "HTTP_AUTHORIZATION": "Bearer "
            + create_access_token(
                user_id=str(manager.id),
                tenant_id=str(self.tenant.id),
                role=manager.role,
            )
        }
        resp = self.client.get(PLAN_FEATURES_URL, **header)
        self.assertEqual(resp.json()["ai_mode"], "off")

    def test_billing_subscription_exposes_ai_level_and_mode(self):
        RoleAISetting.objects.create(tenant=self.tenant, role="OWNER", ai_mode="restricted")
        resp = self.client.get(BILLING_SUB_URL, **self.header)
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["ai_level"], "full")
        self.assertEqual(body["ai_mode"], "restricted")

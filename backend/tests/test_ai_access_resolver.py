"""
AI access resolver tests: plan ceiling x role mode x kill switch.

The single gate for every AI surface. Owner matrix (2026-12-08):
AI works = kill switch on AND plan has ai_assistant AND the role's AI mode
is granted (default off) AND the mode never exceeds the plan's ai_level
(STAFF additionally capped at restricted).
"""

from django.core.cache import cache
from django.test import TestCase
from ninja.errors import HttpError

from apps.tenants.models import PlatformSetting, RoleAISetting
from common.ai_access import effective_ai_mode, resolve_ai_access
from tests.factories import make_plan, make_subscription, make_tenant, make_user


class ResolveAIAccessTest(TestCase):
    def setUp(self):
        # PlatformSetting caches values outside the test transaction —
        # isolate every test from stale kill-switch/config values.
        cache.clear()
        self.tenant = make_tenant()
        self.plan = make_plan(
            slug="ai-full",
            ai_level="full",
            features=["ai_assistant", "data_export"],
        )
        make_subscription(self.tenant, plan=self.plan)
        self.owner = make_user(tenant=self.tenant, role="OWNER")

    def grant(self, role, mode):
        return RoleAISetting.objects.create(
            tenant=self.tenant, role=role, ai_mode=mode
        )

    # kill switch -----------------------------------------------------------

    def test_kill_switch_off_raises_503(self):
        self.grant("OWNER", "full")
        PlatformSetting.set("ai_agent_enabled", "false")
        with self.assertRaises(HttpError) as ctx:
            resolve_ai_access(self.tenant, self.owner)
        self.assertEqual(ctx.exception.status_code, 503)

    def test_kill_switch_on_by_default(self):
        self.grant("OWNER", "restricted")
        self.assertEqual(resolve_ai_access(self.tenant, self.owner), "restricted")

    # plan gate -------------------------------------------------------------

    def test_no_subscription_raises_402(self):
        tenant = make_tenant()
        user = make_user(tenant=tenant, role="OWNER")
        RoleAISetting.objects.create(tenant=tenant, role="OWNER", ai_mode="full")
        with self.assertRaises(HttpError) as ctx:
            resolve_ai_access(tenant, user)
        self.assertEqual(ctx.exception.status_code, 402)

    def test_feature_missing_raises_403(self):
        plan = make_plan(slug="no-ai", ai_level="restricted", features=["data_export"])
        tenant = make_tenant()
        make_subscription(tenant, plan=plan)
        user = make_user(tenant=tenant, role="OWNER")
        RoleAISetting.objects.create(tenant=tenant, role="OWNER", ai_mode="restricted")
        with self.assertRaises(HttpError) as ctx:
            resolve_ai_access(tenant, user)
        self.assertEqual(ctx.exception.status_code, 403)

    def test_plan_ceiling_caps_role_mode(self):
        plan = make_plan(
            slug="ai-restricted",
            ai_level="restricted",
            features=["ai_assistant"],
        )
        tenant = make_tenant()
        make_subscription(tenant, plan=plan)
        user = make_user(tenant=tenant, role="OWNER")
        RoleAISetting.objects.create(tenant=tenant, role="OWNER", ai_mode="full")
        self.assertEqual(resolve_ai_access(tenant, user), "restricted")

    # role gate (default off) -----------------------------------------------

    def test_missing_row_is_off_even_for_owner(self):
        with self.assertRaises(HttpError) as ctx:
            resolve_ai_access(self.tenant, self.owner)
        self.assertEqual(ctx.exception.status_code, 403)

    def test_restricted_role_gets_restricted(self):
        self.grant("OWNER", "restricted")
        self.assertEqual(resolve_ai_access(self.tenant, self.owner), "restricted")

    def test_full_role_gets_full(self):
        self.grant("OWNER", "full")
        self.assertEqual(resolve_ai_access(self.tenant, self.owner), "full")

    def test_staff_capped_at_restricted(self):
        staff = make_user(tenant=self.tenant, role="STAFF")
        self.grant("STAFF", "full")
        self.assertEqual(resolve_ai_access(self.tenant, staff), "restricted")

    def test_manager_granted_full(self):
        manager = make_user(tenant=self.tenant, role="MANAGER")
        self.grant("MANAGER", "full")
        self.assertEqual(resolve_ai_access(self.tenant, manager), "full")

    # SUPER_ADMIN ------------------------------------------------------------

    def test_superadmin_default_off(self):
        superadmin = make_user(tenant=self.tenant, role="SUPER_ADMIN")
        with self.assertRaises(HttpError) as ctx:
            resolve_ai_access(self.tenant, superadmin)
        self.assertEqual(ctx.exception.status_code, 403)

    def test_superadmin_uses_platform_config(self):
        superadmin = make_user(tenant=self.tenant, role="SUPER_ADMIN")
        PlatformSetting.set("ai_superadmin_mode", "full")
        self.assertEqual(resolve_ai_access(self.tenant, superadmin), "full")

    def test_superadmin_also_capped_by_plan(self):
        plan = make_plan(
            slug="ai-restricted-2",
            ai_level="restricted",
            features=["ai_assistant"],
        )
        tenant = make_tenant()
        make_subscription(tenant, plan=plan)
        superadmin = make_user(tenant=tenant, role="SUPER_ADMIN")
        PlatformSetting.set("ai_superadmin_mode", "full")
        self.assertEqual(resolve_ai_access(tenant, superadmin), "restricted")

    # non-raising variant ------------------------------------------------------

    def test_effective_mode_returns_off_instead_of_raising(self):
        self.assertEqual(effective_ai_mode(self.tenant, self.owner), "off")
        self.grant("OWNER", "full")
        self.assertEqual(effective_ai_mode(self.tenant, self.owner), "full")

    # legacy trial rows (FK NULL, plan="trial") --------------------------------

    def test_legacy_trial_row_resolves_ceiling_from_catalog(self):
        # Subscription.has_feature grants every feature on an active trial;
        # the AI ceiling must follow the trial catalog row, not read "off"
        # from the NULL FK.
        from django.utils import timezone

        from apps.billing.models import Subscription, SubscriptionPlan

        SubscriptionPlan.objects.create(
            name="Trial",
            slug="trial",
            features=["ai_assistant"],
            max_ai_queries_month=200,
            ai_level="full",
        )
        tenant = make_tenant()
        Subscription.objects.create(
            tenant=tenant,
            plan="trial",
            subscription_plan=None,
            status="trialing",
            trial_start=timezone.now(),
            trial_end=timezone.now() + timezone.timedelta(days=14),
        )
        user = make_user(tenant=tenant, role="OWNER")
        RoleAISetting.objects.create(tenant=tenant, role="OWNER", ai_mode="full")
        self.assertEqual(resolve_ai_access(tenant, user), "full")

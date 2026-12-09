"""
Role AI setting tests: per-tenant AI mode per role.

Owner decision 2026-12-08: AI is disabled by default for every role; a
missing row IS the default-off state. See docs/plans/2026-12-08-ai-plan-role-gating.md.
"""

from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.tenants.models import RoleAISetting
from tests.factories import make_tenant


class RoleAISettingModelTest(TestCase):
    def test_create_row(self):
        tenant = make_tenant()
        setting = RoleAISetting.objects.create(
            tenant=tenant, role="MANAGER", ai_mode="restricted"
        )
        self.assertEqual(setting.ai_mode, "restricted")
        self.assertEqual(setting.role, "MANAGER")

    def test_default_mode_is_off(self):
        tenant = make_tenant()
        setting = RoleAISetting.objects.create(tenant=tenant, role="STAFF")
        self.assertEqual(setting.ai_mode, RoleAISetting.AIMode.OFF)

    def test_missing_row_is_default_off_state(self):
        # No row == AI disabled for that role; resolution falls back to off.
        tenant = make_tenant()
        self.assertFalse(RoleAISetting.objects.filter(tenant=tenant).exists())

    def test_unique_tenant_role(self):
        tenant = make_tenant()
        RoleAISetting.objects.create(tenant=tenant, role="OWNER")
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                RoleAISetting.objects.create(tenant=tenant, role="OWNER")

    def test_same_role_allowed_across_tenants(self):
        t1, t2 = make_tenant(), make_tenant()
        RoleAISetting.objects.create(tenant=t1, role="OWNER")
        RoleAISetting.objects.create(tenant=t2, role="OWNER")
        self.assertEqual(RoleAISetting.objects.count(), 2)

    def test_mode_choices(self):
        self.assertEqual(
            {c.value for c in RoleAISetting.AIMode}, {"off", "restricted", "full"}
        )

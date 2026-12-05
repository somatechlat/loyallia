"""
Password policy regression tests (audit MEDIUM-1).

The 12-character minimum (AUTH_PASSWORD_MIN_LENGTH_12, matching Django's
AUTH_PASSWORD_VALIDATORS) must hold on every password-setting path:

* POST /api/v1/auth/users/change-password/ — ChangePasswordIn carried no
  length validator (RegisterIn / ResetPasswordIn both had one), so any new
  password, even an empty one, was accepted.
* Super-admin owner password reset — enforced only 8 characters and reported
  the violation with a hardcoded Spanish string instead of the localized
  catalog message.
* System-generated temporary passwords — `secrets.token_urlsafe(8)` yields
  11 characters, below the minimum.
"""

import json

import pytest
from django.core import mail
from django.test import RequestFactory, TestCase, override_settings
from ninja.errors import HttpError
from pydantic import ValidationError

from apps.authentication.models import User, UserRole
from apps.authentication.schemas import ChangePasswordIn
from apps.authentication.users_api import change_password
from apps.tenants.super_admin_api.schemas import CreateTenantWizardIn
from apps.tenants.super_admin_api.tenants import (
    ResetOwnerPasswordIn,
    create_tenant,
    reset_owner_password,
)
from common.messages import get_message
from tests.factories import (
    make_plan,
    make_subscription,
    make_superadmin,
    make_tenant,
    make_user,
)
from tests.test_api import _get_auth_header
from tests.test_temp_password_email import LOCAL_EMAIL_SETTINGS, _extract_temp_password


class ChangePasswordPolicyTest(TestCase):
    """change-password enforces the same 12-char minimum as register/reset."""

    def test_schema_rejects_new_password_shorter_than_12(self):
        with pytest.raises(ValidationError) as exc:
            ChangePasswordIn(current_password="whatever", new_password="x" * 11)
        assert get_message("AUTH_PASSWORD_MIN_LENGTH_12") in str(exc.value)

    def test_schema_accepts_exactly_12_characters(self):
        payload = ChangePasswordIn(current_password="whatever", new_password="x" * 12)
        assert payload.new_password == "x" * 12

    def test_api_rejects_short_new_password_and_keeps_old_one(self):
        user = make_user()
        header = _get_auth_header(user)
        resp = self.client.post(
            "/api/v1/auth/users/change-password/",
            data=json.dumps({"current_password": user._test_password, "new_password": "short"}),
            content_type="application/json",
            HTTP_AUTHORIZATION=header,
        )
        self.assertEqual(resp.status_code, 422)
        self.assertIn(
            get_message("AUTH_PASSWORD_MIN_LENGTH_12"),
            json.dumps(resp.json(), ensure_ascii=False),
        )
        user.refresh_from_db()
        self.assertTrue(user.check_password(user._test_password))

    def test_api_accepts_new_password_of_12_characters(self):
        user = make_user()
        header = _get_auth_header(user)
        new_password = "Aa1-" + "x" * 8  # exactly 12 characters
        resp = self.client.post(
            "/api/v1/auth/users/change-password/",
            data=json.dumps({"current_password": user._test_password, "new_password": new_password}),
            content_type="application/json",
            HTTP_AUTHORIZATION=header,
        )
        self.assertEqual(resp.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.check_password(new_password))

    def test_handler_guard_blocks_short_password_even_if_schema_is_bypassed(self):
        """The enforcement site itself must reject short passwords (the audit
        named users_api.change_password), not only the request schema."""
        user = make_user()
        request = RequestFactory().post("/api/v1/auth/users/change-password/")
        request.user = user
        payload = ChangePasswordIn.model_construct(current_password=user._test_password, new_password="x")

        with pytest.raises(HttpError) as exc:
            change_password(request, payload)

        assert exc.value.status_code == 400
        assert exc.value.message == get_message("AUTH_PASSWORD_MIN_LENGTH_12")


class SuperAdminOwnerPasswordResetPolicyTest(TestCase):
    """reset-owner-password enforces 12 chars and reports it via get_message."""

    def setUp(self):
        self.tenant = make_tenant()
        self.owner = make_user(tenant=self.tenant, role=UserRole.OWNER)
        self.request = RequestFactory().post("/api/v1/admin/tenants/reset-owner-password/")
        self.request.user = make_superadmin()

    def test_short_password_is_rejected_with_catalog_message(self):
        with pytest.raises(HttpError) as exc:
            reset_owner_password(
                self.request,
                ResetOwnerPasswordIn(tenant_id=str(self.tenant.id), new_password="x" * 8),
            )

        self.assertEqual(exc.value.status_code, 400)
        self.assertEqual(exc.value.message, get_message("AUTH_PASSWORD_MIN_LENGTH_12"))
        self.owner.refresh_from_db()
        self.assertTrue(self.owner.check_password(self.owner._test_password))

    def test_password_of_12_characters_is_accepted(self):
        new_password = "Aa1-" + "y" * 8  # exactly 12 characters

        result = reset_owner_password(
            self.request,
            ResetOwnerPasswordIn(tenant_id=str(self.tenant.id), new_password=new_password),
        )

        self.assertTrue(result.success)
        self.owner.refresh_from_db()
        self.assertTrue(self.owner.check_password(new_password))


@override_settings(**LOCAL_EMAIL_SETTINGS)
class GeneratedTempPasswordPolicyTest(TestCase):
    """System-generated temporary passwords satisfy the 12-char minimum."""

    def test_super_admin_tenant_creation_temp_password_meets_minimum(self):
        request = RequestFactory().post(
            "/api/v1/admin/tenants/",
            data=json.dumps({}),
            content_type="application/json",
        )
        request.user = make_superadmin()
        plan = make_plan(slug="pwd-policy-plan")
        payload = CreateTenantWizardIn(
            name="Pwd Policy Tenant",
            legal_name="Pwd Policy SA",
            ruc="1790012345001",
            city="Quito",
            owner_email="owner-pwd-policy@test.com",
            owner_first_name="Policy",
            owner_last_name="Owner",
            plan_slug=plan.slug,
            locations=[
                {
                    "name": "Sede Principal",
                    "address": "Av. Siempre Viva",
                    "city": "Quito",
                    "is_primary": True,
                }
            ],  # type: ignore[reportArgumentType]
        )

        with self.captureOnCommitCallbacks(execute=True):
            response = create_tenant(request, payload)

        password = response.temp_password
        self.assertGreaterEqual(len(password), 12)
        owner = User.objects.get(email="owner-pwd-policy@test.com")
        self.assertTrue(owner.check_password(password))

    def test_team_invite_temp_password_meets_minimum(self):
        tenant = make_tenant()
        owner = make_user(tenant=tenant, role=UserRole.OWNER)
        header = _get_auth_header(owner)
        plan = make_plan(max_users=10)
        make_subscription(tenant, plan=plan)

        resp = self.client.post(
            "/api/v1/tenants/team/",
            data=json.dumps(
                {
                    "email": "team-pwd-policy@test.com",
                    "first_name": "Team",
                    "last_name": "Policy",
                    "role": "STAFF",
                }
            ),
            content_type="application/json",
            HTTP_AUTHORIZATION=header,
        )
        self.assertEqual(resp.status_code, 200)

        password = _extract_temp_password(mail.outbox[0])
        self.assertGreaterEqual(len(password), 12)
        member = User.objects.get(email="team-pwd-policy@test.com")
        self.assertTrue(member.check_password(password))

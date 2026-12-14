"""
Forced password change and temporary credential lifecycle tests.

Covered guarantees:
- Temporary password issuance flags the user (must_change_password) and
  records when the credential was issued (temp_password_created_at).
- Login returns must_change_password so the frontend can route to the
  forced-change screen.
- While the flag is set, normal API access is refused; only the dedicated
  change-password endpoint (and session identity/logout plumbing) is allowed.
  A successful password change clears the flag.
- Unused temporary credentials expire 72 hours after issuance: login rejects
  them with a Spanish message telling the user to request a new one.
- The super-admin re-issue flow (reset-owner-password) emails the new
  credential and surfaces email_sent; the create-tenant flow surfaces
  email_sent on the API response instead of failing silently.
- The half-wired team invite endpoint (dead flow) is gone.
"""

import json
from datetime import timedelta
from unittest import mock

from django.test import RequestFactory, TestCase, override_settings
from django.test.client import Client
from django.utils import timezone

from apps.authentication.models import User, UserRole
from apps.authentication.services import reset_user_password
from apps.tenants.super_admin_api.schemas import CreateTenantWizardIn
from apps.tenants.super_admin_api.tenants import ResetOwnerPasswordIn, create_tenant, reset_owner_password
from common.messages import get_message
from tests.factories import make_plan, make_subscription, make_tenant, make_user

LOCAL_EMAIL_SETTINGS = {
    "TRANSACTIONAL_EMAIL_HOST": "",
    "TRANSACTIONAL_EMAIL_HOST_USER": "",
    "TRANSACTIONAL_EMAIL_HOST_PASSWORD": "",
    "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
}

NEW_PASSWORD = "NuevaClave-Segura-2026!"


def _login(client: Client, user) -> dict:
    resp = client.post(
        "/api/v1/auth/login/",
        data=json.dumps({"email": user.email, "password": user._test_password}),
        content_type="application/json",
    )
    return resp


def _auth_header(token: str) -> dict:
    return {"HTTP_AUTHORIZATION": f"Bearer {token}"}


class LoginForcedChangeFlagTest(TestCase):
    """Login response must tell the frontend when a change is forced."""

    def setUp(self):
        self.tenant = make_tenant()
        self.user = make_user(tenant=self.tenant, role=UserRole.OWNER)

    def test_login_returns_must_change_password_true(self):
        self.user.must_change_password = True
        self.user.temp_password_created_at = timezone.now()
        self.user.save(update_fields=["must_change_password", "temp_password_created_at"])

        resp = _login(self.client, self.user)

        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json()["must_change_password"])

    def test_login_returns_must_change_password_false_for_normal_user(self):
        resp = _login(self.client, self.user)

        self.assertEqual(resp.status_code, 200)
        self.assertFalse(resp.json()["must_change_password"])

    def test_me_reports_the_flag(self):
        self.user.must_change_password = True
        self.user.temp_password_created_at = timezone.now()
        self.user.save(update_fields=["must_change_password", "temp_password_created_at"])

        resp = _login(self.client, self.user)
        token = resp.json()["access_token"]
        me = self.client.get("/api/v1/auth/users/me/", **_auth_header(token))

        self.assertEqual(me.status_code, 200)
        self.assertTrue(me.json()["must_change_password"])


class ForcedChangeBlocksNormalAccessTest(TestCase):
    """While the flag is set, only the change-password flow is reachable."""

    def setUp(self):
        self.tenant = make_tenant()
        self.owner = make_user(tenant=self.tenant, role=UserRole.OWNER)
        self.owner.must_change_password = True
        self.owner.temp_password_created_at = timezone.now()
        self.owner.save(update_fields=["must_change_password", "temp_password_created_at"])
        make_subscription(self.tenant, plan=make_plan(max_users=10))
        token = _login(self.client, self.owner).json()["access_token"]
        self.auth = _auth_header(token)

    def test_normal_api_access_is_refused(self):
        resp = self.client.get("/api/v1/tenants/team/", **self.auth)

        self.assertEqual(resp.status_code, 403)
        self.assertEqual(resp.json()["detail"], get_message("AUTH_MUST_CHANGE_PASSWORD"))
        # Machine-readable contract: the frontend routes to the forced-change
        # screen on this code instead of showing an error per request.
        self.assertEqual(resp.json()["code"], "MUST_CHANGE_PASSWORD")

    def test_ai_design_endpoint_is_refused(self):
        resp = self.client.post(
            "/api/v1/ai/generate-template/",
            data=json.dumps({"description": "cafe", "card_type": "stamp", "industry": "cafe"}),
            content_type="application/json",
            **self.auth,
        )

        self.assertEqual(resp.status_code, 403)
        self.assertEqual(resp.json()["message"], get_message("AUTH_MUST_CHANGE_PASSWORD"))

    def test_change_password_is_allowed_and_clears_the_flag(self):
        resp = self.client.post(
            "/api/v1/auth/users/change-password/",
            data=json.dumps({"current_password": self.owner._test_password, "new_password": NEW_PASSWORD}),
            content_type="application/json",
            **self.auth,
        )
        self.assertEqual(resp.status_code, 200)

        self.owner.refresh_from_db()
        self.assertFalse(self.owner.must_change_password)
        self.assertIsNone(self.owner.temp_password_created_at)
        self.assertTrue(self.owner.check_password(NEW_PASSWORD))

        # Normal access is restored once the password is changed.
        restored = self.client.get("/api/v1/tenants/team/", **self.auth)
        self.assertEqual(restored.status_code, 200)


class TempPasswordExpiryTest(TestCase):
    """Unused temporary credentials expire 72 hours after issuance."""

    def setUp(self):
        self.tenant = make_tenant()
        self.user = make_user(tenant=self.tenant, role=UserRole.OWNER)

    def _flag(self, created_at):
        self.user.must_change_password = True
        self.user.temp_password_created_at = created_at
        self.user.save(update_fields=["must_change_password", "temp_password_created_at"])

    def test_expired_temp_password_is_rejected_with_spanish_message(self):
        self._flag(timezone.now() - timedelta(hours=73))

        resp = _login(self.client, self.user)

        self.assertEqual(resp.status_code, 403)
        message = resp.json()["detail"]
        self.assertEqual(message, get_message("AUTH_TEMP_PASSWORD_EXPIRED"))
        self.assertIn("expirado", message)
        # The login screen keys its "create a new password" recovery action on
        # this code.
        self.assertEqual(resp.json()["code"], "TEMP_PASSWORD_EXPIRED")

    def test_unexpired_temp_password_still_logs_in_with_flag(self):
        self._flag(timezone.now() - timedelta(hours=71))

        resp = _login(self.client, self.user)

        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json()["must_change_password"])

    def test_flagged_user_without_timestamp_is_not_expired(self):
        self._flag(None)

        resp = _login(self.client, self.user)

        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json()["must_change_password"])

    def test_normal_user_is_unaffected_by_expiry(self):
        resp = _login(self.client, self.user)

        self.assertEqual(resp.status_code, 200)
        self.assertFalse(resp.json()["must_change_password"])


@override_settings(**LOCAL_EMAIL_SETTINGS)
class TempPasswordIssuanceTest(TestCase):
    """Every issued temporary password forces a change and surfaces email_sent."""

    def _create_tenant(self, owner_email: str):
        request = RequestFactory().post(
            "/api/v1/admin/tenants/",
            data=json.dumps({}),
            content_type="application/json",
        )
        request.user = make_user(tenant=None, role=UserRole.SUPER_ADMIN)
        plan = make_plan(slug="forced-change-plan")
        payload = CreateTenantWizardIn(
            name="Forced Change Tenant",
            legal_name="Forced Change Tenant SA",
            ruc="1790012345001",
            city="Quito",
            owner_email=owner_email,
            owner_first_name="Owner",
            owner_last_name="Forced",
            plan_slug=plan.slug,
            locations=[
                {"name": "Sede Principal", "address": "Av. Siempre Viva", "city": "Quito", "is_primary": True}
            ],  # type: ignore[reportArgumentType]
        )
        with self.captureOnCommitCallbacks(execute=True):
            return create_tenant(request, payload)

    def test_create_tenant_flags_owner_and_reports_email_sent(self):
        response = self._create_tenant("owner-forced-a@test.com")

        self.assertTrue(response.email_sent)
        owner = User.objects.get(email="owner-forced-a@test.com")
        self.assertTrue(owner.must_change_password)
        self.assertIsNotNone(owner.temp_password_created_at)

    def test_add_team_member_flags_the_new_user(self):
        tenant = make_tenant()
        owner = make_user(tenant=tenant, role=UserRole.OWNER)
        make_subscription(tenant, plan=make_plan(max_users=10))
        token = _login(self.client, owner).json()["access_token"]

        resp = self.client.post(
            "/api/v1/tenants/team/",
            data=json.dumps(
                {"email": "member-forced@test.com", "first_name": "New", "last_name": "Member", "role": "MANAGER"}
            ),
            content_type="application/json",
            **_auth_header(token),
        )

        self.assertEqual(resp.status_code, 200)
        member = User.objects.get(email="member-forced@test.com")
        self.assertTrue(member.must_change_password)
        self.assertIsNotNone(member.temp_password_created_at)

    def test_reset_owner_password_reissues_by_email_and_flags_the_owner(self):
        tenant = make_tenant()
        owner = make_user(tenant=tenant, role=UserRole.OWNER)
        request = RequestFactory().post("/api/v1/admin/tenants/reset-owner-password/")
        request.user = make_user(tenant=None, role=UserRole.SUPER_ADMIN)

        result = reset_owner_password(
            request,
            ResetOwnerPasswordIn(tenant_id=str(tenant.id), new_password=NEW_PASSWORD),
        )

        self.assertTrue(result.success)
        self.assertTrue(result.email_sent)
        owner.refresh_from_db()
        self.assertTrue(owner.must_change_password)
        self.assertIsNotNone(owner.temp_password_created_at)
        self.assertTrue(owner.check_password(NEW_PASSWORD))

    def test_reset_password_flow_clears_the_flag(self):
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode

        user = make_user(tenant=make_tenant(), role=UserRole.OWNER)
        user.must_change_password = True
        user.temp_password_created_at = timezone.now()
        user.save(update_fields=["must_change_password", "temp_password_created_at"])
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)

        result = reset_user_password(uid, token, NEW_PASSWORD)

        self.assertEqual(result, {"success": True})
        user.refresh_from_db()
        self.assertFalse(user.must_change_password)
        self.assertIsNone(user.temp_password_created_at)


@override_settings(**LOCAL_EMAIL_SETTINGS)
class TempPasswordEmailFailureTest(TestCase):
    """A failing transport never hides the failure from the API caller."""

    def test_create_tenant_surfaces_email_sent_false(self):
        request = RequestFactory().post(
            "/api/v1/admin/tenants/",
            data=json.dumps({}),
            content_type="application/json",
        )
        request.user = make_user(tenant=None, role=UserRole.SUPER_ADMIN)
        plan = make_plan(slug="forced-change-fail-plan")
        payload = CreateTenantWizardIn(
            name="Forced Change Fail Tenant",
            legal_name="Forced Change Fail Tenant SA",
            ruc="1790012345001",
            city="Quito",
            owner_email="owner-forced-fail@test.com",
            owner_first_name="Owner",
            owner_last_name="Forced",
            plan_slug=plan.slug,
            locations=[
                {"name": "Sede Principal", "address": "Av. Siempre Viva", "city": "Quito", "is_primary": True}
            ],  # type: ignore[reportArgumentType]
        )
        # The test battery always captures email, so a transport failure is
        # simulated at the transport boundary instead of via a real SMTP error.
        with mock.patch(
            "apps.tenants.services.email.send_branded_email",
            side_effect=RuntimeError("transport down"),
        ), self.captureOnCommitCallbacks(execute=True):
            response = create_tenant(request, payload)

        self.assertFalse(response.email_sent)
        owner = User.objects.get(email="owner-forced-fail@test.com")
        self.assertTrue(owner.must_change_password)


class DeadInviteFlowRemovedTest(TestCase):
    """The half-wired team invite endpoint (dead flow) must be gone."""

    def test_invite_endpoint_no_longer_exists(self):
        tenant = make_tenant()
        owner = make_user(tenant=tenant, role=UserRole.OWNER)
        token = _login(self.client, owner).json()["access_token"]

        resp = self.client.post(
            "/api/v1/auth/users/invite/",
            data=json.dumps({"email": "gone@test.com", "role": "STAFF"}),
            content_type="application/json",
            **_auth_header(token),
        )

        self.assertNotEqual(resp.status_code, 200)

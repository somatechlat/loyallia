"""E2E repro: super-admin create-business wizard against the real HTTP endpoint."""

import json

from django.test import TestCase, override_settings

from apps.authentication.models import UserRole
from tests.factories import make_plan, make_user

LOCAL_EMAIL_SETTINGS = {
    "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
    "TRANSACTIONAL_EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
}

VALID_BODY = {
    "entity_type": "juridica",
    "name": "Repro Cafe SA",
    "legal_name": "Repro Cafe SA",
    "ruc": "1790012345001",
    "industry": "food_beverage",
    "province": "pichincha",
    "city": "Quito",
    "address": "Av. Shyris 100",
    "phone": "0990000000",
    "email": "",  # corporate email is OPTIONAL in the wizard UI (no required marker)
    "website": "",
    "owner_email": "repro-owner@example.com",
    "owner_first_name": "Owner",
    "owner_last_name": "Repro",
    "locations": [
        {"name": "Sede Principal", "address": "Av. Shyris 100", "city": "Quito", "is_primary": True}
    ],
    "plan_slug": "professional",
    "billing_cycle": "monthly",
}


@override_settings(**LOCAL_EMAIL_SETTINGS)
class ReproCreateTenantTest(TestCase):
    def setUp(self):
        make_plan(slug="professional", name="Professional")

    def _auth(self) -> dict:
        user = make_user(tenant=None, role=UserRole.SUPER_ADMIN)
        resp = self.client.post(
            "/api/v1/auth/login/",
            data=json.dumps({"email": user.email, "password": user._test_password}),
            content_type="application/json",
        )
        assert resp.status_code == 200, resp.content[:400]
        return {"HTTP_AUTHORIZATION": f"Bearer {resp.json()['access_token']}"}

    def _post(self, body, owner_email):
        body = dict(body)
        body["owner_email"] = owner_email
        return self.client.post(
            "/api/v1/admin/tenants/",
            data=json.dumps(body),
            content_type="application/json",
            **self._auth(),
        )

    def test_wizard_as_filled_by_the_ui_without_corporate_email(self):
        """The wizard UI leaves `email` empty by default -> must NOT fail."""
        resp = self._post(VALID_BODY, "repro-a@example.com")
        print("STATUS (corporate email blank):", resp.status_code)
        print("BODY  (corporate email blank):", resp.content[:500])
        self.assertEqual(resp.status_code, 200)

    def test_email_key_absent_is_accepted(self):
        """Clients that omit the optional corporate email key must not fail."""
        body = {k: v for k, v in VALID_BODY.items() if k != "email"}
        resp = self._post(body, "repro-absent@example.com")
        print("STATUS (email key absent):", resp.status_code)
        self.assertEqual(resp.status_code, 200)

    def test_wizard_with_corporate_email_filled(self):
        body = dict(VALID_BODY)
        body["email"] = "contacto@repro.ec"
        resp = self._post(body, "repro-b@example.com")
        print("STATUS (corporate email filled):", resp.status_code)
        print("BODY  (corporate email filled):", resp.content[:500])
        self.assertEqual(resp.status_code, 200)

    def test_missing_plan_reports_400_not_500(self):
        body = dict(VALID_BODY)
        body["plan_slug"] = "no-such-plan"
        resp = self._post(body, "repro-c@example.com")
        print("STATUS (bad plan):", resp.status_code)
        print("BODY  (bad plan):", resp.content[:500])
        self.assertEqual(resp.status_code, 400)

    def test_invalid_corporate_email_still_rejected(self):
        """Optional must not mean unvalidated: a malformed value is still a 422."""
        body = dict(VALID_BODY)
        body["email"] = "not-an-email"
        resp = self._post(body, "repro-d@example.com")
        print("STATUS (invalid corporate email):", resp.status_code)
        self.assertEqual(resp.status_code, 422)

"""Customer segment route + malformed-ID regression tests.

Two real bugs (observed live 2026-12-04):

1. Route shape: the segment router was mounted at ``/customers/segments/`` but
   its own routes started with ``/segments/``, so every real endpoint lived at
   the doubled ``/api/v1/customers/segments/segments/...`` while the frontend
   (``lib/api.ts`` ``segmentMembers``) calls the single-prefix URL — 404.
2. Malformed path IDs: ``get_object_or_404(Model, id="not-a-uuid")`` lets
   Django's ``ValidationError`` (raised by ``UUIDField.to_python``) escape the
   handlers, turning "no such resource" into a 500. Must be 404.
"""

import json

from django.test import TestCase

from apps.authentication.models import UserRole
from tests.factories import make_user


def _auth_header(client, user):
    resp = client.post(
        "/api/v1/auth/login/",
        data=json.dumps({"email": user.email, "password": user._test_password}),
        content_type="application/json",
    )
    assert resp.status_code == 200
    return f"Bearer {resp.json()['access_token']}"


class CustomerSegmentRoutingTest(TestCase):
    """Segment endpoints live at the single-prefix URLs the frontend calls."""

    def setUp(self):
        from apps.billing.models import SubscriptionStatus
        from tests.factories import make_subscription, make_tenant

        tenant = make_tenant()
        self.owner = make_user(tenant=tenant, role=UserRole.OWNER)
        make_subscription(tenant, status=SubscriptionStatus.TRIALING)
        self.auth = _auth_header(self.client, self.owner)

    def test_segment_list_at_single_prefix(self):
        resp = self.client.get(
            "/api/v1/customers/segments/", HTTP_AUTHORIZATION=self.auth
        )
        self.assertEqual(resp.status_code, 200)
        self.assertIn("segments", resp.json())

    def test_segment_members_at_single_prefix(self):
        resp = self.client.get(
            "/api/v1/customers/segments/all/members/", HTTP_AUTHORIZATION=self.auth
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["segment_id"], "all")

    def test_segment_export_at_single_prefix(self):
        resp = self.client.get(
            "/api/v1/customers/segments/all/export/", HTTP_AUTHORIZATION=self.auth
        )
        self.assertEqual(resp.status_code, 200)
        self.assertIn("text/csv", resp["Content-Type"])


class MalformedIdIs404Test(TestCase):
    """Malformed resource IDs are 'not found', never 500."""

    def setUp(self):
        from apps.billing.models import SubscriptionStatus
        from tests.factories import make_subscription, make_tenant

        tenant = make_tenant()
        self.owner = make_user(tenant=tenant, role=UserRole.OWNER)
        make_subscription(tenant, status=SubscriptionStatus.TRIALING)
        self.auth = _auth_header(self.client, self.owner)

    def test_malformed_customer_id_is_404(self):
        resp = self.client.get(
            "/api/v1/customers/not-a-uuid/", HTTP_AUTHORIZATION=self.auth
        )
        self.assertEqual(resp.status_code, 404)

    def test_malformed_program_id_is_404(self):
        resp = self.client.get(
            "/api/v1/programs/not-a-uuid/", HTTP_AUTHORIZATION=self.auth
        )
        self.assertEqual(resp.status_code, 404)

    def test_malformed_customer_passes_id_is_404(self):
        resp = self.client.get(
            "/api/v1/customers/also-bad/passes/", HTTP_AUTHORIZATION=self.auth
        )
        self.assertEqual(resp.status_code, 404)

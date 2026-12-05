"""
Redemption audit logging tests.

Regression: failed redemptions referenced AuditStatus.FAILED (which does
not exist), so the audit write crashed with AttributeError and denial
attempts were never recorded. A denied transaction must produce an audit
entry with status DENIED.
"""

import uuid

import pytest
from django.conf import settings
from ninja.errors import HttpError

from apps.audit.models import AuditLog, AuditStatus
from tests.factories import make_staff, make_tenant


class _FakeRequest:
    """Minimal request stand-in (same shape as tests/test_scanner.py)."""

    def __init__(self, tenant, user, remote_addr="127.0.0.1"):
        self.tenant = tenant
        self.user = user
        self.META = {"REMOTE_ADDR": remote_addr}


class TestRedemptionAuditLogging:
    def test_denied_transact_is_audited_with_denied_status(self, db):
        from apps.customers.pass_engine.qr_generator import generate_qr_token
        from apps.redemption.api import ScanTransactIn, transact_v2

        tenant = make_tenant()
        staff = make_staff(tenant)
        request = _FakeRequest(tenant, staff)

        # Well-formed QR token for a pass that does not exist -> denial.
        qr_code = generate_qr_token(str(uuid.uuid4()), secret=settings.PASS_HMAC_SECRET)
        data = ScanTransactIn(qr_code=qr_code, amount=10.0, intent="auto")

        with pytest.raises(HttpError) as excinfo:
            transact_v2(request, data)

        assert excinfo.value.status_code == 422

        entry = AuditLog.objects.get(resource_type="redemption")
        assert entry.status == AuditStatus.DENIED
        assert str(entry.tenant_id) == str(tenant.id)

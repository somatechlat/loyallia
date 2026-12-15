"""
Tenant hard-delete tests (SuperAdmin delete + owner cascade).

Regression pin for the "Veterinaria" incident: a tenant with rows in EVERY
tenant-FK table (analytics, agent API, AI, backup, wallet, role AI settings)
plus the PROTECT chains (CustomerPass -> Card, Transaction -> User/Location,
Invoice -> Subscription) could not be deleted: `hard_delete_tenant` cleaned
only part of the child tables, then a raw SQL `DELETE FROM tenants` tripped
FK constraints — a 500 with the tenant half-destroyed.

Contract under test:
- The purge is exhaustive: every model with a FK/OneToOne to Tenant (plus the
  legacy nullable-tenant rows reached through their owners) is emptied.
- The purge is transactional: success deletes the tenant row; nothing is
  left half-deleted.
- PROTECT chains are respected: transactions go before users/locations,
  customer passes before cards, invoices before subscriptions.
- SuperAdmin API: justification < 10 chars → 400 and NOTHING is deleted;
  valid justification → delete + audit entry; internal failure → clean 500.
- Owner self-delete contract (require_scheduled_deletion) is preserved.
"""

import json
import uuid
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.agent_api.models import AgentAPICallLog, AgentAPIKey
from apps.ai.models import AIChatSession, AIQueryLog
from apps.analytics.models import CustomerAnalytics, DailyAnalytics, ProgramAnalytics
from apps.audit.models import AuditAction, AuditLog, AuditStatus
from apps.backup.models import BackupJob
from apps.billing.models import Subscription
from apps.billing.payment_models import Invoice
from apps.customers.models import Customer, CustomerPass
from apps.tenants.models import RoleAISetting, Tenant
from apps.tenants.tasks import hard_delete_tenant
from apps.transactions.models import Transaction, TransactionType
from apps.wallet.models import WalletPassOperationLog, WalletTemplate
from tests.factories import (
    make_card,
    make_customer,
    make_customer_pass,
    make_location,
    make_subscription,
    make_tenant,
    make_user,
)

pytestmark = pytest.mark.api


def _seed_every_child_table(tenant):
    """Create rows in every tenant-child table the purge must reach.

    Returns the models whose rows must be gone after a successful delete.
    """
    from apps.authentication.models import User

    owner = make_user(tenant=tenant, role="OWNER")
    staff = make_user(tenant=tenant, role="STAFF")
    location = make_location(tenant)
    card = make_card(tenant)
    customer = make_customer(tenant)
    customer_pass = make_customer_pass(customer, card)

    # PROTECT chain 1: Transaction.staff -> User, Transaction.location -> Location
    Transaction.objects.create(
        tenant=tenant,
        customer_pass=customer_pass,
        transaction_type=TransactionType.STAMP_EARNED,
        amount=Decimal("0"),
        quantity=1,
        staff=staff,
        location=location,
    )

    # PROTECT chain 2: CustomerPass.card -> Card (customer_pass created above)

    # PROTECT chain 3: Invoice.subscription -> Subscription
    subscription = make_subscription(tenant)
    Invoice.objects.create(
        tenant=tenant,
        subscription=subscription,
        invoice_number=f"INV-{uuid.uuid4().hex[:8]}",
        subtotal=Decimal("10.00"),
        tax_amount=Decimal("1.50"),
        total=Decimal("11.50"),
        period_start=timezone.now(),
        period_end=timezone.now() + timedelta(days=30),
    )

    # Analytics
    CustomerAnalytics.objects.create(tenant=tenant, customer=customer)
    ProgramAnalytics.objects.create(tenant=tenant, card=card)
    DailyAnalytics.objects.create(tenant=tenant, analytics_date=timezone.now().date())

    # Agent API
    api_key = AgentAPIKey.objects.create(
        tenant=tenant,
        name="Key",
        key_hash=uuid.uuid4().hex,
        key_prefix="sk-test",
        created_by_id=owner.id,
    )
    AgentAPICallLog.objects.create(tenant=tenant, api_key=api_key, endpoint="/v1/ai", method="POST")

    # AI
    AIQueryLog.objects.create(tenant=tenant, endpoint=AIQueryLog.Endpoint.CHAT)
    AIChatSession.objects.create(
        tenant=tenant,
        context_id=f"ctx-{uuid.uuid4().hex}",
        agent_profile="default",
        expires_at=timezone.now() + timedelta(hours=24),
    )

    # Backup
    BackupJob.objects.create(tenant=tenant)

    # Wallet
    WalletTemplate.objects.create(
        tenant=tenant,
        owner=owner,
        name="Plantilla",
        card_type="stamp",
        design_state={"version": 2},
    )
    WalletPassOperationLog.objects.create(tenant=tenant, user=owner, operation_type="template_create")

    # Tenants app
    RoleAISetting.objects.create(tenant=tenant, role="STAFF")

    # A pre-existing audit row must survive (anonymized), never block the delete.
    AuditLog.objects.create(
        actor_id=uuid.uuid4(),
        actor_email="old-actor@test.com",
        actor_role="owner",
        action=AuditAction.DELETE,
        resource_type="customer",
        resource_id="x",
        tenant_id=tenant.id,
        status=AuditStatus.SUCCESS,
    )

    return {
        "users": (User, owner, staff),
        "customer_pass": customer_pass,
        "invoice": Invoice,
        "subscription": subscription,
    }


def _assert_every_child_row_gone(tenant):
    """Every tenant-linked row in every child table must be gone."""
    assert not Tenant.objects.filter(id=tenant.id).exists()
    from apps.authentication.models import User

    assert not CustomerAnalytics.objects.filter(tenant=tenant).exists()
    assert not ProgramAnalytics.objects.filter(tenant=tenant).exists()
    assert not DailyAnalytics.objects.filter(tenant=tenant).exists()
    assert not AgentAPIKey.objects.filter(tenant=tenant).exists()
    assert not AgentAPICallLog.objects.filter(tenant=tenant).exists()
    assert not AIQueryLog.objects.filter(tenant=tenant).exists()
    assert not AIChatSession.objects.filter(tenant=tenant).exists()
    assert not BackupJob.objects.filter(tenant=tenant).exists()
    assert not WalletTemplate.objects.filter(tenant=tenant).exists()
    assert not WalletPassOperationLog.objects.filter(tenant=tenant).exists()
    assert not RoleAISetting.objects.filter(tenant=tenant).exists()
    assert not Subscription.objects.filter(tenant=tenant).exists()
    assert not Invoice.objects.filter(tenant=tenant).exists()
    assert not User.objects.filter(tenant=tenant).exists()
    assert not CustomerPass.objects.filter(tenant=tenant).exists()
    assert not Customer.objects.filter(tenant=tenant).exists()


def _login(client, user) -> str:
    resp = client.post(
        "/api/v1/auth/login/",
        data=json.dumps({"email": user.email, "password": user._test_password}),
        content_type="application/json",
    )
    assert resp.status_code == 200, f"login failed: {resp.content}"
    return f"Bearer {resp.json().get('access_token', '')}"


def _delete_via_api(client, auth, tenant_id, justification):
    return client.delete(
        f"/api/v1/admin/tenants/{tenant_id}/",
        data=json.dumps({"justification": justification}),
        content_type="application/json",
        HTTP_AUTHORIZATION=auth,
    )


# ── Core purge ───────────────────────────────────────────────────────────────


@pytest.mark.django_db
def test_hard_delete_tenant_is_exhaustive_and_removes_tenant_row():
    tenant = make_tenant()
    _seed_every_child_table(tenant)

    name = hard_delete_tenant(str(tenant.id), require_scheduled_deletion=False)

    assert name == tenant.name
    _assert_every_child_row_gone(tenant)


@pytest.mark.django_db
def test_hard_delete_tenant_anonymizes_preexisting_audit_rows():
    tenant = make_tenant()
    _seed_every_child_table(tenant)

    hard_delete_tenant(str(tenant.id), require_scheduled_deletion=False)

    audit_rows = AuditLog.objects.filter(tenant_id=tenant.id)
    assert audit_rows.count() == 1
    assert audit_rows.first().actor_email == "[DELETED]"


# ── SuperAdmin API ───────────────────────────────────────────────────────────


@pytest.mark.django_db
def test_api_delete_rejects_short_justification_and_deletes_nothing(client):
    tenant = make_tenant()
    _seed_every_child_table(tenant)
    superadmin = make_user(tenant=None, role="SUPER_ADMIN")
    auth = _login(client, superadmin)

    resp = _delete_via_api(client, auth, str(tenant.id), "corta")

    assert resp.status_code == 400
    assert Tenant.objects.filter(id=tenant.id).exists()
    assert CustomerPass.objects.filter(tenant=tenant).exists()
    assert Transaction.objects.filter(tenant=tenant).exists()


@pytest.mark.django_db
def test_api_delete_removes_all_data_and_writes_audit(client):
    tenant = make_tenant()
    _seed_every_child_table(tenant)
    superadmin = make_user(tenant=None, role="SUPER_ADMIN")
    auth = _login(client, superadmin)

    resp = _delete_via_api(client, auth, str(tenant.id), "Eliminación solicitada por el propietario")

    assert resp.status_code == 200
    assert resp.json()["success"] is True
    _assert_every_child_row_gone(tenant)

    audit = AuditLog.objects.filter(
        action=AuditAction.DELETE,
        resource_type="tenant",
        resource_id=str(tenant.id),
    ).first()
    assert audit is not None
    assert audit.actor_email == superadmin.email
    assert audit.justification == "Eliminación solicitada por el propietario"
    assert audit.details.get("deletion_type") == "superadmin_hard_delete"


@pytest.mark.django_db
def test_api_delete_returns_clean_500_when_deletion_fails(client, monkeypatch):
    from apps.tenants import tasks as tenant_tasks

    tenant = make_tenant()
    _seed_every_child_table(tenant)
    superadmin = make_user(tenant=None, role="SUPER_ADMIN")
    auth = _login(client, superadmin)

    def boom(tenant_id, *, require_scheduled_deletion=True):
        raise RuntimeError("synthetic purge failure")

    monkeypatch.setattr(tenant_tasks, "hard_delete_tenant", boom)

    resp = _delete_via_api(client, auth, str(tenant.id), "Eliminación solicitada por el propietario")

    assert resp.status_code == 500
    body = resp.json()
    assert body["success"] is False
    assert body["error"]  # clean SERVER_ERROR envelope, never a raw traceback
    # The failed purge must not have destroyed anything.
    assert Tenant.objects.filter(id=tenant.id).exists()
    assert CustomerPass.objects.filter(tenant=tenant).exists()


# ── Owner self-delete contract (delete_tenant_cascade) ───────────────────────


@pytest.mark.django_db
def test_require_scheduled_deletion_guard_is_preserved():
    tenant = make_tenant()
    _seed_every_child_table(tenant)

    assert hard_delete_tenant(str(tenant.id)) == ""
    assert Tenant.objects.filter(id=tenant.id).exists()
    assert CustomerPass.objects.filter(tenant=tenant).exists()

    tenant.scheduled_deletion_at = timezone.now()
    tenant.save(update_fields=["scheduled_deletion_at"])

    assert hard_delete_tenant(str(tenant.id)) == tenant.name
    _assert_every_child_row_gone(tenant)


@pytest.mark.django_db
def test_delete_tenant_cascade_task_still_deletes_scheduled_tenant():
    from apps.tenants.tasks import delete_tenant_cascade

    tenant = make_tenant(scheduled_deletion_at=timezone.now())
    _seed_every_child_table(tenant)

    delete_tenant_cascade(str(tenant.id))

    _assert_every_child_row_gone(tenant)
    # Final audit entry written by the task.
    assert AuditLog.objects.filter(resource_type="tenant", resource_id=str(tenant.id)).exists()

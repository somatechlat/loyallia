"""
Tenant lifecycle maintenance tasks.

The SuperAdmin / owner deletion flow funnels here: ``hard_delete_tenant``
performs the exhaustive, atomic purge and ``delete_tenant_cascade`` is the
Celery wrapper LOPDP Art. 18 schedules 24h after an owner self-deletes.
"""

import contextlib
import logging
import uuid

from celery import shared_task
from django.conf import settings
from django.db import transaction

from apps.tenants.models import Tenant

logger = logging.getLogger(__name__)


def _tenant_child_fields() -> dict[type, list[str]]:
    """Map every model with a direct FK/OneToOne to Tenant to its field names.

    Introspected from the app registry on purpose: a hand-maintained table
    list drifts (the "Veterinaria" incident — tables created after the list was
    written were missed, the raw-SQL tenant DELETE tripped FK constraints and
    the tenant was left half-destroyed). Models are keyed by their forward
    concrete fields only, and Tenant itself is excluded.
    """
    from django.apps import apps

    child_fields: dict[type, list[str]] = {}
    for model in apps.get_models():
        if model is Tenant:
            continue
        names = [
            field.name
            for field in model._meta.concrete_fields
            if (field.many_to_one or field.one_to_one) and field.related_model is Tenant
        ]
        if names:
            child_fields[model] = names
    return child_fields


def _deletion_order(child_fields: dict[type, list[str]]) -> list[type]:
    """Order the child models so PROTECT-edge sources are deleted first.

    Deleting the target of a PROTECT FK while protectors survive is refused by
    the ORM, so the known chains must run source-before-target: CustomerPass
    before Card, Transaction before User and Location, Invoice before
    Subscription. Ties break alphabetically by model label for determinism.
    """
    from django.db.models import PROTECT

    nodes = set(child_fields)
    must_delete_first: dict[type, set[type]] = {model: set() for model in nodes}
    for model in nodes:
        for field in model._meta.concrete_fields:
            # on_delete lives on the field's rel object, not the field.
            if getattr(field.remote_field, "on_delete", None) is not PROTECT:
                continue
            source, target = model, field.related_model
            if source in nodes and target in nodes and source is not target:
                must_delete_first[target].add(source)

    order: list[type] = []
    remaining = set(nodes)
    while remaining:
        ready = sorted(
            (model for model in remaining if must_delete_first[model].isdisjoint(remaining)),
            key=lambda model: model._meta.label,
        )
        if not ready:
            # Defensive: a PROTECT cycle cannot be ordered; take one
            # deterministic step and let the ORM refuse if the data really is
            # cyclically protected rather than looping forever.
            ready = [min(remaining, key=lambda model: model._meta.label)]
        for model in ready:
            order.append(model)
            remaining.discard(model)
    return order


def hard_delete_tenant(tenant_id: str, *, require_scheduled_deletion: bool = True) -> str:
    """
    Synchronously hard-delete ALL tenant data — atomically.

    The purge runs in ONE transaction: either the tenant and every row that
    references it are gone, or nothing changed — never a half-deleted tenant.

    Pipeline:
    1. Anonymize AuditLog rows (``tenant_id`` there is a plain UUIDField, so
       audit rows survive the purge by design and must not carry PII).
    2. Delete the rows of every model with a FK/OneToOne to Tenant, in
       PROTECT-safe dependency order (see :func:`_deletion_order`).
    3. Delete the tenant row through the ORM — never raw SQL, so Django
       enforces the FK graph and sweeps owner-linked legacy rows via cascade.

    Returns the tenant name for logging.
    """
    logger.info("Starting hard deletion for tenant %s", tenant_id)

    try:
        tenant = Tenant.objects.get(id=tenant_id)
    except Tenant.DoesNotExist:
        logger.warning("Tenant %s already deleted, skipping", tenant_id)
        return ""

    # SEC: Cross-tenant guard -- only delete tenants with a scheduled deletion
    if require_scheduled_deletion and tenant.scheduled_deletion_at is None:
        logger.warning(
            "SECURITY: Hard-delete blocked for tenant %s -- no scheduled_deletion_at",
            tenant_id,
        )
        return ""

    tenant_name = tenant.name

    with transaction.atomic():
        # 1. Anonymize audit log entries so the immutable trail loses its PII.
        from apps.audit.models import AuditLog

        AuditLog.objects.filter(tenant_id=tenant.id).update(
            actor_email="[DELETED]",
            details={},
        )

        # 2. Exhaustive purge of every tenant-child table.
        child_fields = _tenant_child_fields()
        for model in _deletion_order(child_fields):
            for field_name in child_fields[model]:
                model.objects.filter(**{field_name: tenant}).delete()

        # 3. ORM delete of the tenant row itself (final cascade sweep).
        tenant.delete()

    logger.info("Hard deletion COMPLETE for tenant '%s' (%s)", tenant_name, tenant_id)
    return tenant_name


@shared_task(queue="default", bind=True, max_retries=settings.CELERY_MAX_RETRIES_LOW)
def delete_tenant_cascade(self, tenant_id: str):
    """
    LOPDP Art. 18: Hard-delete ALL tenant data.
    Runs 24 hours after owner requests deletion via POST /tenants/delete-account/.
    """
    logger.info("Starting cascade deletion for tenant %s", tenant_id)

    try:
        tenant = Tenant.objects.get(id=tenant_id)
    except Tenant.DoesNotExist:
        logger.warning("Tenant %s already deleted, skipping", tenant_id)
        return

    # SEC: Cross-tenant guard -- only proceed if deletion was scheduled by owner
    # This prevents arbitrary tenant deletion via task queue injection
    if tenant.scheduled_deletion_at is None:
        logger.warning(
            "SECURITY: Cascade delete blocked for tenant %s -- "
            "no scheduled_deletion_at (possible task queue injection)",
            tenant_id,
        )
        return

    tenant_name = hard_delete_tenant(tenant_id)

    # Final audit entry (owner not present in Celery context)
    with contextlib.suppress(Exception):
        from apps.audit.models import AuditAction, AuditLog

        AuditLog.objects.create(
            actor_id=uuid.UUID(int=0),
            actor_email="[SYSTEM]",
            actor_role="system",
            action=AuditAction.DELETE,
            resource_type="tenant",
            resource_id=tenant_id,
            tenant_id=None,
            ip_address="",
            details={
                "deletion_type": "lopdp_art18_cascade",
                "tenant_name": tenant_name,
            },
        )

    logger.info("Cascade deletion COMPLETE for tenant '%s' (%s)", tenant_name, tenant_id)

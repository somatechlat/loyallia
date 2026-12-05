"""
Loyallia Redemption Engine — API Router (Django Ninja)

Scanner endpoints that use the RedemptionGateway directly.
Mounted at /scanner/v2/ as the canonical scanner API.
"""

import logging
from decimal import Decimal
from typing import Any, Literal

from django.conf import settings
from django.http import HttpRequest
from ninja import Router
from ninja.errors import HttpError
from pydantic import BaseModel, Field

from apps.customers.models import CustomerPass
from apps.tenants.models import Tenant
from common.messages import get_message
from common.permissions import is_scanner_operator, jwt_auth
from common.rate_limit import rate_limit

from .command import MAX_TRANSACTION_AMOUNT, MAX_TRANSACTION_QUANTITY, RedemptionCommand

logger = logging.getLogger(__name__)

router = Router()

# ------------------------------------------------------------------
# Schemas
# ------------------------------------------------------------------


class ScanValidateIn(BaseModel):
    """Input schema for the QR validation endpoint."""

    qr_code: str


class ScanTransactIn(BaseModel):
    """Input schema for the transaction endpoint.

    Amount and quantity are bounded (finite, non-negative / positive) so
    untrusted scanner input can never poison aggregate stats or per-unit
    loops downstream.
    """

    qr_code: str
    amount: float = Field(default=0, ge=0, le=float(MAX_TRANSACTION_AMOUNT), allow_inf_nan=False)
    quantity: int = Field(default=1, ge=1, le=MAX_TRANSACTION_QUANTITY)
    notes: str = ""
    intent: Literal["earn", "redeem", "auto"] = "auto"
    idempotency_key: str = Field(default="", description="UUIDv4 for exactly-once semantics")


class RedemptionOut(BaseModel):
    """Output schema for redemption results.

    Mirrors :meth:`RedemptionResult.to_api_response` (the scanner UI
    contract) plus the ``new_state`` / ``field_keys`` mutation details and the
    optional ``notification_skipped`` diagnostics of the v2 endpoint.
    """

    success: bool
    transaction_id: str | None = None
    transaction_type: str = ""
    pass_updated: bool = False
    reward_earned: bool = False
    reward_description: str = ""
    intent_resolved: str = ""
    denial_reasons: list[str] = []
    rules_evaluated: list[dict] = []
    new_balance: str | None = None
    remaining_uses: int | None = None
    spent_amount: str | None = None
    total_count: str | None = None
    idempotent_replay: bool = False
    new_state: dict = {}
    field_keys: list[str] = []
    notification_skipped: list | None = None


# ------------------------------------------------------------------
# Endpoints
# ------------------------------------------------------------------


@router.post("/validate/", auth=jwt_auth, summary="Validar código QR (v2)")
@rate_limit(
    key_prefix="scanner_validate",
    max_requests=settings.SCANNER_VALIDATE_RATE_LIMIT_MAX,
    window_seconds=settings.SCANNER_VALIDATE_RATE_LIMIT_WINDOW,
)
def validate_qr_v2(request: HttpRequest, data: ScanValidateIn) -> dict[str, Any]:
    """Validate a QR code and return pass state (read-only, v2 engine).

    SEC: Tenant-scoped lookup prevents cross-tenant access.
    """
    if not is_scanner_operator(request):
        raise HttpError(403, get_message("AUTH_PERMISSION_DENIED"))
    if not data.qr_code:
        raise HttpError(400, get_message("PASS_QR_REQUIRED"))

    try:
        pass_obj = CustomerPass.objects.select_related("customer", "card").get(
            qr_code=data.qr_code, is_active=True, card__tenant=request.tenant
        )
    except CustomerPass.DoesNotExist:
        raise HttpError(404, get_message("PASS_NOT_FOUND_INACTIVE"))

    return {
        "pass_id": str(pass_obj.id),
        "customer": {
            "id": str(pass_obj.customer.id),
            "name": pass_obj.customer.full_name,
            "email": pass_obj.customer.email,
        },
        "card": {
            "id": str(pass_obj.card.id),
            "name": pass_obj.card.name,
            "type": pass_obj.card.card_type,
        },
        "pass_data": pass_obj.pass_data,
        "lifecycle_state": pass_obj.lifecycle_state,
        "is_valid": True,
    }


@router.post("/transact/", auth=jwt_auth, response=RedemptionOut, summary="Registrar transacción (v2)")
@rate_limit(
    key_prefix="scanner_transact",
    max_requests=settings.SCANNER_VALIDATE_RATE_LIMIT_MAX,
    window_seconds=settings.SCANNER_VALIDATE_RATE_LIMIT_WINDOW,
)
def transact_v2(request: HttpRequest, data: ScanTransactIn) -> dict[str, Any]:
    """Record a transaction via the new RedemptionGateway.

    This is the v2 scanner endpoint. It supports explicit intents
    (earn/redeem/auto) and idempotency keys for exactly-once semantics.

    SEC: Tenant-scoped. Any scanner operator (STAFF/MANAGER/OWNER/SUPER_ADMIN).
    """
    if not is_scanner_operator(request):
        raise HttpError(403, get_message("AUTH_PERMISSION_DENIED"))
    if not data.qr_code:
        raise HttpError(400, get_message("PASS_INVALID_QR"))

    tenant: Tenant = request.tenant
    staff_id = str(request.user.id) if hasattr(request, "user") and request.user else None
    location_id = getattr(request, "location_id", None)

    command = RedemptionCommand(
        tenant_id=str(tenant.id),
        qr_code=data.qr_code,
        intent=data.intent,
        amount=Decimal(str(data.amount)),
        quantity=data.quantity,
        staff_id=staff_id,
        location_id=location_id,
        notes=data.notes,
        idempotency_key=data.idempotency_key,
    )

    from .gateway import RedemptionGateway

    gateway = RedemptionGateway()
    result = gateway.process(command, tenant)

    try:
        from apps.audit.models import AuditAction, AuditStatus
        from apps.audit.service import log_action

        log_action(
            request=request,
            action=AuditAction.CREATE if result.success else AuditAction.UPDATE,
            resource_type="redemption",
            resource_id=result.transaction_id or "",
            tenant_id=str(tenant.id),
            details={
                "qr_code": data.qr_code,
                "intent": data.intent,
                "amount": data.amount,
                "success": result.success,
                "denial_reasons": result.denial_reasons if not result.success else [],
                "reward_earned": result.reward_earned,
            },
            status=AuditStatus.SUCCESS if result.success else AuditStatus.DENIED,
        )
    except Exception as e:
        logger.warning("Failed to audit redemption transaction: %s", e, exc_info=True)

    if not result.success:
        # Return 422 with denial details so the scanner UI can show reasons
        raise HttpError(
            422,
            {
                "success": False,
                "denial_reasons": result.denial_reasons,
                "rules_evaluated": result.rules_evaluated,
            },  # type: ignore[reportArgumentType]
        )

    # Single notify source of truth: one Apple wake (trigger_pass_update) plus
    # the per-type Google message. Skips idempotent replays. Never blocks the
    # scanner response on wallet HTTP (Celery via on_commit).
    from .side_effects import post_redemption_side_effects

    side_effects: dict = {"enqueued": False, "skipped": []}
    try:
        side_effects = post_redemption_side_effects(result, tenant=tenant, qr_code=data.qr_code)
    except Exception as exc:
        logger.warning(
            "Post-redemption side effects failed (transaction kept): %s",
            exc,
            exc_info=True,
        )
        side_effects = {"enqueued": False, "skipped": [{"error": str(exc)}]}

    # Single source of truth for the scanner contract: the canonical
    # RedemptionResult serialization (incl. spent_amount/total_count) plus the
    # mutation details the v2 UI consumes. A hand-built dict here used to
    # drift from RedemptionResult.to_api_response().
    response = result.to_api_response()
    response["new_state"] = result.new_state
    response["field_keys"] = result.field_keys
    if side_effects.get("skipped"):
        response["notification_skipped"] = side_effects["skipped"]
    return response

"""
Loyallia Plan Enforcement Module (common/plan_enforcement.py)

Decorators and utilities for enforcing subscription plan limits and features.
Prevents tenants from exceeding their plan quotas (customers, programs, etc.).

Architecture:
    Three decorator patterns:
    - @require_active_subscription: blocks if no subscription or expired.
    - @enforce_limit("customers"): blocks if resource count >= plan max.
    - @require_feature("ai_assistant"): blocks if feature not in plan.

    check_plan_limit() is the standalone gate. plan_limit_guard() is the
    TOCTOU-safe primitive: it holds the select_for_update() row lock across
    both the limit check and the caller's counted write, so concurrent
    requests cannot both pass the check and create resources beyond the plan
    limit. Creation endpoints wrap their create block in the guard;
    @enforce_limit wraps the whole view in it.

Performance (Rule 12):
    - get_tenant_limits(): 1 query (Subscription with plan FK).
    - get_current_usage(): 1 query per resource type.
    - check_plan_limit(): 2 queries total (1 select_for_update + 1 count).
    - Decorators add 1-2 queries per decorated endpoint call.

Security (SEC):
    - SEC: select_for_update prevents race condition on limit checks.
    - SEC: Trial tenants get generous but finite limits, not infinity.

Usage:
    @require_active_subscription
    @enforce_limit("customers")
    @require_feature("ai_assistant")
    def my_endpoint(request):
        pass  # Implementation goes here

Called by: Customer CRUD, Program CRUD, Notification endpoints, Location endpoints.
"""

import contextlib
import functools
import logging
import types
from collections.abc import Callable

from django.http import HttpRequest, JsonResponse
from django.utils import timezone
from ninja.errors import HttpError

from common.messages import get_message
from common.request import require_tenant

logger = logging.getLogger("loyallia.plan_enforcement")

# Threshold at which a plan limit is considered "unlimited".
# Plans with limits >= this value are treated as having no cap.
UNLIMITED_THRESHOLD = 999999


# UTILITY FUNCTIONS (extracted from billing/api.py and billing/service.py)


def resolve_limit(subscription, resource: str) -> int:
    """Return the plan limit for a resource, or 0 if no subscription."""
    if subscription:
        return subscription.get_limit(resource)
    return 0


def usage_pct(used: int, limit: int) -> float:
    """Return usage percentage capped at 100.0, or 0.0 for unlimited/invalid limits."""
    if limit <= 0 or limit >= UNLIMITED_THRESHOLD:
        return 0.0
    return min(round(used / limit * 100, 1), 100.0)


# TENANT LIMITS RESOLUTION


def get_tenant_limits(tenant) -> dict:
    """Get the effective resource limits for a tenant based on their subscription plan.

    Returns a dict of resource_name → max_count.
    PERF: Single query with FK follow to SubscriptionPlan.

    Every value is resolved through ``Subscription.get_limit()`` — the same
    path enforcement uses — so the limits shown here can never diverge from
    the limits ``check_plan_limit()`` enforces (audit MEDIUM-3: a trial
    subscription linked to a 999999-valued 'trial' plan row must report
    TRIAL_LIMITS, not the raw plan row).
    """
    from apps.billing.models import Subscription

    subscription = Subscription.objects.filter(tenant=tenant).first()
    if not subscription:
        return {}

    plan = subscription.subscription_plan
    if not plan:
        if not subscription.is_trial_active:
            return {}
        from apps.billing.constants import TRIAL_LIMITS

        return dict(TRIAL_LIMITS)

    return {resource: subscription.get_limit(resource) for resource in plan.limits}


def get_current_usage(tenant, resource: str) -> int:
    """Get current usage count for a specific resource.

    PERF: Uses lazy lambda dispatch to avoid importing/counting unused models.
    Each resource type executes a single COUNT query.
    """
    from apps.cards.models import Card
    from apps.customers.models import Customer

    now = timezone.now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    usage_map: dict[str, Callable] = {
        "customers": lambda: Customer.objects.filter(tenant=tenant).count(),
        "programs": lambda: Card.objects.filter(tenant=tenant).count(),
        "locations": lambda: tenant.locations.count(),
        "users": lambda: tenant.users.filter(is_active=True).count(),
        "notifications_month": lambda: _count_monthly("apps.notifications.models", "Notification", tenant, month_start),
        "transactions_month": lambda: _count_monthly("apps.transactions.models", "Transaction", tenant, month_start),
        "whatsapp_day": lambda: _get_whatsapp_today(tenant),
        "emails_month": lambda: _count_emails_month(tenant, month_start),
        "sms_day": lambda: _count_sms_today(tenant),
        "wallet_pushes_month": lambda: _count_wallet_pushes_month(tenant, month_start),
        "automations": lambda: _count_automations(tenant),
        "automation_executions_day": lambda: _count_automation_executions_today(tenant),
        "ai_queries_month": lambda: _count_monthly("apps.ai.models", "AIQueryLog", tenant, month_start),
        "api_calls_day": lambda: _count_api_calls_today(tenant),
        "exports_month": lambda: _count_exports_month(tenant, month_start),
        "wallet_templates": lambda: _count_wallet_templates(tenant),
        "wallet_pass_updates_month": lambda: _count_wallet_pass_updates_month(tenant),
    }

    counter = usage_map.get(resource)
    if counter is None:
        logger.warning("Unknown resource for usage check: %s", resource)
        return 0
    return counter()


def _count_monthly(module_path: str, model_name: str, tenant, month_start) -> int:
    """Dynamic import and COUNT for monthly-capped resources (notifications, transactions).

    Uses importlib to avoid circular imports between common/ and apps/.
    PERF: Single COUNT query with tenant + date filter.
    """
    import importlib

    module = importlib.import_module(module_path)
    model_class = getattr(module, model_name)
    return model_class.objects.filter(tenant=tenant, created_at__gte=month_start).count()


def _get_whatsapp_today(tenant) -> int:
    """Get today's WhatsApp message count across ALL linked sessions.

    PERF: Single aggregate query on WhatsAppSession (multi per tenant).
    Returns 0 if no session exists.
    """
    from django.db.models import Sum

    from apps.notifications.models import WhatsAppSession

    total = WhatsAppSession.objects.filter(tenant=tenant).aggregate(total=Sum("messages_sent_today"))["total"]
    return int(total or 0)


def _count_emails_month(tenant, month_start) -> int:
    """Count email campaign messages actually sent this month.

    Only rows that reached the provider (sent/delivered/read) consume the
    monthly quota. Quota-skipped and pre-send failures must not inflate usage.
    PERF: Single COUNT query on CampaignDeliveryLog filtered by channel + date.
    """
    from apps.notifications.models import CampaignDeliveryLog, DeliveryStatus

    return CampaignDeliveryLog.objects.filter(
        campaign_run__tenant=tenant,
        campaign_run__channel="email",
        created_at__gte=month_start,
        status__in=(
            DeliveryStatus.SENT,
            DeliveryStatus.DELIVERED,
            DeliveryStatus.READ,
        ),
    ).count()


def _count_sms_today(tenant) -> int:
    """Count today's SMS deliveries for a tenant.

    PERF: Single COUNT query on CampaignDeliveryLog filtered by sms channel + today.
    """
    from apps.notifications.models import CampaignDeliveryLog

    today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
    return CampaignDeliveryLog.objects.filter(
        campaign_run__tenant=tenant,
        campaign_run__channel="sms",
        created_at__gte=today_start,
    ).count()


def _count_wallet_pushes_month(tenant, month_start) -> int:
    """Count wallet push notifications this month.

    PERF: Single COUNT query on CampaignDeliveryLog filtered by wallet channel + date.
    """
    from apps.notifications.models import CampaignDeliveryLog

    return CampaignDeliveryLog.objects.filter(
        campaign_run__tenant=tenant,
        campaign_run__channel="wallet",
        created_at__gte=month_start,
    ).count()


def _count_automations(tenant) -> int:
    """Count total automation rules for a tenant.

    PERF: Single COUNT query on Automation model.
    """
    from apps.automation.models import Automation

    return Automation.objects.filter(tenant=tenant).count()


def _count_automation_executions_today(tenant) -> int:
    """Count today's automation executions across all rules for a tenant.

    PERF: Single COUNT query on AutomationExecution filtered by tenant + today.
    """
    from apps.automation.models import AutomationExecution

    today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
    return AutomationExecution.objects.filter(
        automation__tenant=tenant,
        executed_at__gte=today_start,
    ).count()


def _count_api_calls_today(tenant) -> int:
    """Count today's Agent API calls for a tenant.

    Uses AgentAPICallLog for accurate per-call counting.
    PERF: Single COUNT query on AgentAPICallLog filtered by tenant + today.
    """
    from django.db import ProgrammingError

    from apps.agent_api.models import AgentAPICallLog

    today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
    try:
        return AgentAPICallLog.objects.filter(
            tenant=tenant,
            created_at__gte=today_start,
        ).count()
    except ProgrammingError:
        logger.warning("Agent API call log table is unavailable; returning usage=0.")
        return 0


def _count_exports_month(tenant, month_start) -> int:
    """Count data exports this month.

    PERF: Single COUNT query on AuditLog filtered by action + date.
    """
    from apps.audit.models import AuditLog

    return AuditLog.objects.filter(
        tenant_id=str(tenant.id),
        action="EXPORT",
        created_at__gte=month_start,
    ).count()


def _count_wallet_templates(tenant) -> int:
    """Count wallet pass templates for a tenant.

    PERF: Single COUNT query on WalletTemplate.
    """
    from django.db import ProgrammingError

    try:
        from apps.wallet.models import WalletTemplate

        return WalletTemplate.objects.filter(tenant=tenant).count()
    except (ImportError, ProgrammingError):
        logger.warning("WalletTemplate model unavailable; returning usage=0.")
        return 0


def _count_wallet_pass_updates_month(tenant) -> int:
    """Count wallet pass updates this month.

    PERF: Single COUNT query on WalletPassOperationLog filtered by tenant + date.
    """
    from django.db import ProgrammingError

    now = timezone.now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    try:
        from apps.wallet.models import WalletPassOperationLog

        return WalletPassOperationLog.objects.filter(
            tenant=tenant,
            created_at__gte=month_start,
        ).count()
    except (ImportError, ProgrammingError):
        logger.warning("WalletPassOperationLog model unavailable; returning usage=0.")
        return 0


# CHECK FUNCTIONS


def _fetch_subscription(tenant, lock: bool = False):
    """Fetch the tenant's Subscription row, optionally under a row lock.

    Raises:
        HttpError 402: No subscription found (payment required).
    """
    from apps.billing.models import Subscription

    qs = Subscription.objects.select_for_update() if lock else Subscription.objects
    subscription = qs.filter(tenant=tenant).first()
    if not subscription:
        raise HttpError(402, get_message("BILLING_PLAN_REQUIRED"))
    return subscription


def _check_plan_limit_locked(tenant, subscription, resource: str) -> None:
    """Compare current usage against the limit of an already-fetched subscription.

    Shared by check_plan_limit() and plan_limit_guard() so both enforce the
    exact same rules with the same error contract.

    Raises:
        HttpError 403: Resource count >= plan limit (or limit <= 0).
    """
    limit = subscription.get_limit(resource)
    if limit <= 0:
        raise HttpError(403, get_message("PLAN_FEATURE_UNAVAILABLE"))

    current = get_current_usage(tenant, resource)
    if current >= limit:
        raise HttpError(
            403,
            get_message("PLAN_LIMIT_EXCEEDED", resource=resource, limit=limit),
        )


def check_plan_limit(tenant, resource: str, write: bool = False) -> None:
    """Check if tenant has exceeded their plan limit for a resource.

    Standalone gate: the row lock (when requested) is released when this
    function returns. When the caller then creates the counted resource,
    use plan_limit_guard() instead so the check and the write stay atomic.

    Args:
        write: When True, acquires a row lock (select_for_update) to prevent
               TOCTOU races on resource creation. Pass True for all write ops.

    Raises:
        HttpError 402: No subscription found (payment required).
        HttpError 403: Resource count >= plan limit (upgrade required).
    """
    from django.db import transaction

    with transaction.atomic():
        subscription = _fetch_subscription(tenant, lock=write)
        _check_plan_limit_locked(tenant, subscription, resource)


@contextlib.contextmanager
def plan_limit_guard(tenant, *resources: str):
    """Hold the Subscription row lock across a limit check and the guarded write.

    TOCTOU (audit MEDIUM-2): check_plan_limit() releases its row lock when it
    returns, so two concurrent requests could both pass the check and then
    both create resources beyond the plan limit. This guard opens one
    transaction, locks the tenant's Subscription row with select_for_update()
    and re-checks every given resource; the lock is held until the block
    exits (the outer transaction commits), so the counted write inside the
    block cannot interleave with a concurrent check that would pass.

    Usage — the block must contain the write that consumes the quota:

        with plan_limit_guard(tenant, "customers"):
            customer = create_customer(...)

    Locking note: the lock is on the tenant's single Subscription row, so
    concurrent quota consumers of the same tenant serialize while different
    tenants remain fully independent. Keep slow network calls out of the
    block when the counted write can be placed right after the check.

    Raises:
        HttpError 402: No subscription found (payment required).
        HttpError 403: Resource count >= plan limit (upgrade required).
    """
    from django.db import transaction

    with transaction.atomic():
        subscription = _fetch_subscription(tenant, lock=True)
        for resource in resources:
            _check_plan_limit_locked(tenant, subscription, resource)
        yield


def check_feature_access(tenant, feature: str) -> None:
    """Check if the tenant's plan includes a specific feature.

    SEC: Feature gating prevents tenants from accessing premium features
    without an appropriate subscription tier.

    Raises:
        HttpError 402: No subscription found.
        HttpError 403: Feature not included in current plan.
    """
    from apps.billing.models import Subscription

    subscription = Subscription.objects.filter(tenant=tenant).first()
    if not subscription:
        raise HttpError(402, get_message("BILLING_PLAN_REQUIRED"))

    if not subscription.has_feature(feature):
        raise HttpError(
            403,
            get_message("PLAN_FEATURE_UNAVAILABLE"),
        )


# DECORATORS


def _django_json_response_from_http_error(exc: HttpError):
    """Convert a Ninja HttpError to a Django JsonResponse.

    Used when decorators are applied to standard Django views (not Ninja routers).
    Ninja views handle HttpError natively via exception handlers.
    """
    return JsonResponse({"error": exc.message}, status=exc.status_code)


def _ninja_safe_wrap(func, wrapper):
    """Wrap a function preserving Ninja-compatible signature inspection.

    Django Ninja's get_typed_signature() uses inspect.signature() which follows
    __wrapped__, BUT it evaluates forward-ref annotations using the wrapper's
    __globals__. With `from __future__ import annotations`, all annotations are
    strings, so they fail to resolve in the wrapper's module namespace.

    Fix: keep the wrapper's own globals (so its code can access require_tenant,
    HttpError, etc.) but inject names from the original function's globals that
    may be needed for forward-reference resolution.
    """
    new_wrapper = types.FunctionType(
        wrapper.__code__,
        wrapper.__globals__,  # Keep wrapper's globals for code execution
        wrapper.__name__,
        wrapper.__defaults__,
        wrapper.__closure__,
    )
    functools.update_wrapper(new_wrapper, func)
    # Inject original function's globals into wrapper's globals so Ninja can
    # resolve forward references (TenantRequest, custom types, etc.)
    for name, value in func.__globals__.items():
        if name not in new_wrapper.__globals__:
            new_wrapper.__globals__[name] = value
    return new_wrapper


def require_active_subscription(func):
    """Decorator: block request if tenant has no active subscription.

    Returns HTTP 402 (Payment Required) if subscription is expired, suspended,
    or non-existent. PERF: Single query to check subscription status.
    """

    def wrapper(request: HttpRequest, *args, **kwargs):
        from apps.billing.models import Subscription

        tenant = require_tenant(request)
        subscription = Subscription.objects.filter(tenant=tenant).first()
        if not subscription or not subscription.is_access_allowed:
            return _django_json_response_from_http_error(HttpError(402, get_message("BILLING_PLAN_REQUIRED")))
        return func(request, *args, **kwargs)

    return _ninja_safe_wrap(func, wrapper)


def enforce_limit(resource: str):
    """Decorator factory: check plan limit for a specific resource before execution.

    Usage: @enforce_limit("customers")
    SEC: the view body runs inside plan_limit_guard(), i.e. under the
    Subscription row lock, so the limit check and the view's counted write
    are atomic (TOCTOU-safe). Only guard-entry failures are rendered as JSON
    error responses; HttpError raised by the view itself propagates unchanged.
    """

    def decorator(func):
        def wrapper(request: HttpRequest, *args, **kwargs):
            with contextlib.ExitStack() as stack:
                try:
                    stack.enter_context(plan_limit_guard(require_tenant(request), resource))
                except HttpError as exc:
                    return _django_json_response_from_http_error(exc)
                return func(request, *args, **kwargs)

        return _ninja_safe_wrap(func, wrapper)

    return decorator


def require_feature(feature: str):
    """Decorator factory: check if plan includes a specific feature.

    Usage: @require_feature("ai_assistant")
    SEC: Prevents unauthorized access to premium features.
    """

    def decorator(func):
        def wrapper(request: HttpRequest, *args, **kwargs):
            try:
                check_feature_access(require_tenant(request), feature)
            except HttpError as exc:
                return _django_json_response_from_http_error(exc)
            return func(request, *args, **kwargs)

        return _ninja_safe_wrap(func, wrapper)

    return decorator

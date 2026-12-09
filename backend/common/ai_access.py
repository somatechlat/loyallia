"""AI access resolution: plan ceiling x role mode x platform kill switch.

Single source of truth for "may this user use the AI assistant, and at which
level". Owner matrix (2026-12-08, docs/plans/2026-12-08-ai-plan-role-gating.md):

    AI works = platform kill switch ``ai_agent_enabled``
             AND the tenant's plan includes ``ai_assistant``
             AND the role's AI mode is granted (missing row == off)
             AND the effective mode never exceeds the plan's ``ai_level``
               (STAFF is additionally capped at ``restricted``)

Modes: ``off`` | ``restricted`` (chat assistant only) | ``full`` (chat +
generation tools + agent_api where the plan includes it).

SUPER_ADMIN has no RoleAISetting row: its mode is the platform setting
``ai_superadmin_mode`` (default ``off``). Tenant-scoped and own-chat-only
session rules are enforced separately by ``apps.ai.models.AIChatSession``.
"""

from __future__ import annotations

from ninja.errors import HttpError

from common.messages import get_message
from common.platform_config import get_platform_config, get_platform_config_bool

LEVELS: dict[str, int] = {"off": 0, "restricted": 1, "full": 2}
LEVEL_NAMES: dict[int, str] = {0: "off", 1: "restricted", 2: "full"}

#: Role-level caps applied on top of the plan ceiling.
ROLE_CAPS: dict[str, str] = {"STAFF": "restricted"}


def _level(mode: str | None) -> int:
    """Map a mode string to its level; unknown values count as off."""
    return LEVELS.get(mode or "off", 0)


def _plan_ai_level(subscription) -> int:
    """Numeric AI ceiling of the subscription's plan.

    Mirrors ``Subscription.has_feature`` for legacy trial rows (FK NULL with
    the legacy ``plan="trial"`` string): the ceiling comes from the trial
    catalog row, not from the missing FK.
    """
    plan = subscription.subscription_plan
    if plan is None and subscription.plan:
        from apps.billing.models import SubscriptionPlan

        plan = SubscriptionPlan.objects.filter(slug=subscription.plan).first()
    return _level(getattr(plan, "ai_level", "off"))


def plan_ai_level(tenant) -> str:
    """The tenant's plan AI ceiling as a mode string (UI payloads)."""
    from apps.billing.models import Subscription

    subscription = (
        Subscription.objects.filter(tenant=tenant)
        .select_related("subscription_plan")
        .first()
    )
    if subscription is None:
        return "off"
    return LEVEL_NAMES[_plan_ai_level(subscription)]


def resolve_ai_access(tenant, user) -> str:
    """Return the effective AI mode ("restricted" | "full") or raise HttpError.

    Raises:
        HttpError 503: platform kill switch is off (AI_ASSISTANT_UNAVAILABLE).
        HttpError 402: tenant has no subscription (BILLING_PLAN_REQUIRED).
        HttpError 403: plan lacks ``ai_assistant`` (PLAN_FEATURE_UNAVAILABLE),
            or no role mode survives the caps (AUTH_PERMISSION_DENIED) —
            every role defaults to off.
    """
    from apps.authentication.models import UserRole
    from apps.billing.models import Subscription
    from apps.tenants.models import RoleAISetting

    if not get_platform_config_bool("ai_agent_enabled", True):
        raise HttpError(503, get_message("AI_ASSISTANT_UNAVAILABLE"))

    subscription = (
        Subscription.objects.filter(tenant=tenant)
        .select_related("subscription_plan")
        .first()
    )
    if subscription is None:
        raise HttpError(402, get_message("BILLING_PLAN_REQUIRED"))
    if not subscription.has_feature("ai_assistant"):
        raise HttpError(403, get_message("PLAN_FEATURE_UNAVAILABLE"))

    plan_level = _plan_ai_level(subscription)

    if user.role == UserRole.SUPER_ADMIN:
        mode = get_platform_config("ai_superadmin_mode", "off")
    else:
        setting = RoleAISetting.objects.filter(tenant=tenant, role=user.role).first()
        mode = setting.ai_mode if setting else "off"

    cap = _level(ROLE_CAPS.get(user.role, "full"))
    effective = min(_level(mode), plan_level, cap)
    if effective == 0:
        raise HttpError(403, get_message("AUTH_PERMISSION_DENIED"))
    return LEVEL_NAMES[effective]


def effective_ai_mode(tenant, user) -> str:
    """Non-raising variant for UI payloads: "off" | "restricted" | "full"."""
    try:
        return resolve_ai_access(tenant, user)
    except HttpError:
        return "off"


def require_ai_mode(minimum: str = "restricted"):
    """Decorator factory for Django views: effective AI mode must reach `minimum`.

    Mirrors ``plan_enforcement.require_feature`` — HttpError becomes a JSON
    response instead of propagating. Usage: ``@require_ai_mode("full")`` for
    generation tools, ``@require_ai_mode("restricted")`` for chat surfaces.
    """
    from common.plan_enforcement import (
        _django_json_response_from_http_error,
        _ninja_safe_wrap,
    )
    from common.request import require_tenant

    def decorator(func):
        def wrapper(request, *args, **kwargs):
            try:
                mode = resolve_ai_access(require_tenant(request), request.user)
                if _level(mode) < _level(minimum):
                    raise HttpError(403, get_message("AUTH_PERMISSION_DENIED"))
            except HttpError as exc:
                return _django_json_response_from_http_error(exc)
            return func(request, *args, **kwargs)

        return _ninja_safe_wrap(func, wrapper)

    return decorator

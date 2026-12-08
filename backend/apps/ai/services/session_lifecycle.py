"""
Loyallia AI Chat Session Lifecycle (apps.ai.services.session_lifecycle)

The dashboard chatbot conversation mirrors the Loyallia login session:

  * kept open while the user stays logged in (no idle teardown — the context
    lifetime tracks the refresh-token window, see apps.tenants.api),
  * cleared the moment the login ends: explicit logout, password reset
    (all refresh tokens revoked), or the daily hygiene sweep (apps.ai.tasks)
    once the owner holds no valid refresh token anymore,
  * superseded (old conversation cleaned up) when the user starts a new one.

SEC: teardown is always scoped to (tenant, created_by_id) — one user's
conversation is never ended on behalf of a colleague.
"""

import logging

from django.utils import timezone

logger = logging.getLogger(__name__)


def end_session(session, *, reason: str, user_id=None) -> bool:
    """Terminate one session's agent context (best-effort) and deactivate it.

    The agent-side teardown (api_terminate_chat) never blocks the local
    teardown: an unreachable agent leaves its context to the agent's own
    lifetime expiry. ``user_id`` is forwarded as the X-User-ID header so the
    agent finds the context in the scope it was created in.

    Returns True when the agent-side context is gone (terminated now or
    already gone), False when the terminate failed (the binding is
    deactivated regardless).
    """
    from apps.tenants.services.ai_proxy import (
        AIProxyConfigError,
        AIProxyRequestError,
        terminate_context,
    )

    terminated = True
    try:
        terminate_context(
            context_id=session.context_id,
            tenant_id=session.tenant_id,
            user_id=user_id if user_id is not None else session.created_by_id,
        )
    except (AIProxyConfigError, AIProxyRequestError) as exc:
        terminated = False
        logger.warning(
            "AI chat %s: agent-side terminate failed for context '%s': %s",
            reason,
            session.context_id[:12],
            exc,
        )
    except Exception:
        terminated = False
        logger.exception(
            "AI chat %s: unexpected error terminating context '%s'",
            reason,
            session.context_id[:12],
        )

    from apps.ai.models import AIChatSession

    AIChatSession.objects.filter(pk=session.pk, is_active=True).update(
        is_active=False, updated_at=timezone.now()
    )
    return terminated


def clear_user_sessions(*, tenant, user_id, keep_context_id: str | None = None, reason: str) -> int:
    """End every active AI chat session owned by (tenant, user_id).

    ``keep_context_id`` spares the conversation that must survive (the
    just-bound context when starting a new conversation supersedes older
    ones). ``tenant=None`` clears across tenants — used when the logout
    request carries no tenant context.

    Returns the number of sessions cleared.
    """
    from apps.ai.models import AIChatSession

    qs = AIChatSession.objects.filter(created_by_id=user_id, is_active=True)
    if tenant is not None:
        qs = qs.filter(tenant=tenant)
    if keep_context_id:
        qs = qs.exclude(context_id=keep_context_id)

    cleared = 0
    for session in qs.iterator():
        end_session(session, reason=reason, user_id=user_id)
        cleared += 1

    if cleared:
        logger.info("AI chat %s: cleared %s session(s) for user %s.", reason, cleared, user_id)
    return cleared

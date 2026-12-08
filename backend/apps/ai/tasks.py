"""
Loyallia AI Chat Session Cleanup Tasks (apps.ai.tasks)

Agent-side hygiene for the dashboard AI chatbot: Agent Zero contexts whose
Loyallia binding is no longer legitimate must not linger on the agent.
Scheduled daily at 3 AM (single source of truth: apps.ai.schedule, seeded
into the django-celery-beat table by apps.ai.apps).

SEC: cleanup is driven exclusively by the AIChatSession table — a context
that was never tenant-bound is never addressed, keeping the task scoped to
the contexts this platform created.
"""

import logging

from celery import shared_task
from django.db.models import Q
from django.utils import timezone

from apps.ai.models import AIChatSession
from apps.ai.services.session_lifecycle import end_session
from apps.authentication.models import RefreshToken

logger = logging.getLogger(__name__)


@shared_task(queue="default")
def cleanup_expired_ai_chat_sessions() -> dict:
    """Sweep agent chat sessions whose binding is no longer legitimate.

    Two passes, both terminating the agent-side context (best-effort
    ``api_terminate_chat``) and deactivating the binding:

      1. ``expires_at < now`` — the context lifetime ran out.
      2. The owner holds no valid refresh token — the login session is gone
         (logout without this task's notice, password reset, revocation, or
         the session simply expired). The AI chatbot session mirrors the
         Loyallia login: it is kept open while the user stays logged in and
         cleared when the login ends. A session with no owner at all
         (``created_by_id`` NULL) is cleared too — a chatbot session must
         belong to a user logged in.

    Deterministic and idempotent: a cleared session is already unusable by
    contract (``resolve_for_tenant`` rejects it) and the agent expires its
    contexts through ``lifetime_hours`` regardless, so the binding is
    deactivated even when the agent is unreachable — a re-run finds nothing
    left to process. A failed terminate is logged for operators.
    """
    now = timezone.now()

    expired = AIChatSession.objects.filter(is_active=True, expires_at__lt=now).order_by("expires_at")

    processed = 0
    terminated = 0
    terminate_failed = 0

    def _sweep(session) -> None:
        nonlocal processed, terminated, terminate_failed
        processed += 1
        if end_session(session, reason="cleanup"):
            terminated += 1
        else:
            terminate_failed += 1

    for session in expired.iterator():
        _sweep(session)

    # Pass 2 — login binding: kept open while the owner stays logged in,
    # cleared once no valid refresh token remains ("cleared the session"
    # without an explicit logout is detected here within a day).
    logged_in = RefreshToken.objects.filter(revoked_at__isnull=True, expires_at__gt=now).values_list(
        "user_id", flat=True
    )
    logged_out = (
        AIChatSession.objects.filter(is_active=True)
        .filter(Q(created_by_id__isnull=True) | ~Q(created_by_id__in=logged_in))
        .order_by("expires_at")
    )
    for session in logged_out.iterator():
        _sweep(session)

    if processed:
        logger.info(
            "AI chat cleanup: %s session(s) swept, %s deactivated, %s terminate failure(s).",
            processed,
            terminated,
            terminate_failed,
        )
    return {
        "processed": processed,
        "terminated": terminated,
        "terminate_failed": terminate_failed,
    }

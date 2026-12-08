"""
Loyallia AI Chat Cleanup Schedule (apps.ai.schedule)

Single source of truth for the daily agent-hygiene sweep schedule. Two
consumers that must never drift:

  * ``backend/loyallia/celery.py`` — the Celery app's ``beat_schedule``, used
    by a plain celery-beat scheduler.
  * ``apps.ai.apps.ensure_cleanup_schedule`` — the django-celery-beat
    ``PeriodicTask`` row. This deployment runs the ``DatabaseScheduler``, for
    which the DB rows are authoritative: an entry that exists only in
    ``beat_schedule`` runs until the scheduler reloads its table and then
    silently disappears (verified 2026-12-08 — the sweep stopped after a
    data-only baseline restore dropped the row). The row is therefore
    re-seeded idempotently at process start and after every migrate.
"""

CLEANUP_TASK_NAME = "cleanup-expired-ai-chat-sessions"
CLEANUP_TASK_PATH = "apps.ai.tasks.cleanup_expired_ai_chat_sessions"
CLEANUP_HOUR = "3"
CLEANUP_MINUTE = "0"
CLEANUP_QUEUE = "default"


def beat_schedule_entry() -> dict:
    """Return the celery ``beat_schedule`` entry for the cleanup sweep."""
    from celery.schedules import crontab

    return {
        "task": CLEANUP_TASK_PATH,
        "schedule": crontab(hour=CLEANUP_HOUR, minute=CLEANUP_MINUTE),
        "options": {"queue": CLEANUP_QUEUE},
    }


def ensure_cleanup_schedule() -> bool:
    """Create or repair the PeriodicTask row for the cleanup sweep (idempotent).

    Returns True when the row exists and is enabled afterwards. Only writes
    when something actually differs, so routine process starts stay read-only.
    """
    from django_celery_beat.models import CrontabSchedule, PeriodicTask

    cron = CrontabSchedule.objects.filter(
        minute=CLEANUP_MINUTE,
        hour=CLEANUP_HOUR,
        day_of_week="*",
        day_of_month="*",
        month_of_year="*",
    ).first()
    if cron is None:
        cron = CrontabSchedule.objects.create(
            minute=CLEANUP_MINUTE,
            hour=CLEANUP_HOUR,
            day_of_week="*",
            day_of_month="*",
            month_of_year="*",
        )

    task = PeriodicTask.objects.filter(name=CLEANUP_TASK_NAME).first()
    needs_write = (
        task is None
        or task.task != CLEANUP_TASK_PATH
        or not task.enabled
        or task.crontab_id != cron.id
        or task.interval_id is not None
        or task.solar_id is not None
        or task.clocked_id is not None
    )
    if not needs_write:
        return True

    defaults = {
        "task": CLEANUP_TASK_PATH,
        "crontab": cron,
        "interval": None,
        "solar": None,
        "clocked": None,
        "enabled": True,
    }
    if task is None:
        PeriodicTask.objects.create(name=CLEANUP_TASK_NAME, **defaults)
    else:
        for field, value in defaults.items():
            setattr(task, field, value)
        task.save(update_fields=[*defaults.keys(), "date_changed"])
    return True

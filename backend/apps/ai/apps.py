"""
Loyallia AI App Configuration
"""

import logging

from django.apps import AppConfig
from django.db.backends.signals import connection_created
from django.db.models.signals import post_migrate

logger = logging.getLogger(__name__)


class AIConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.ai"
    verbose_name = "Inteligencia Artificial"

    def ready(self):
        """Keep the daily chat-cleanup sweep seeded in the beat schedule.

        The django-celery-beat PeriodicTask row is authoritative for this
        deployment (DatabaseScheduler) and data-only restores can drop it, so
        it is re-seeded idempotently after every migrate and on the first
        database use of every process (see apps.ai.schedule for why). Both
        hooks are change-detecting: routine runs stay read-only.
        """
        from apps.ai import schedule as ai_schedule

        def _ensure_schedule(**kwargs):
            try:
                ai_schedule.ensure_cleanup_schedule()
            except Exception:  # tables may not exist yet during bootstrap
                logger.debug("AI cleanup schedule not seeded yet", exc_info=True)

        def _ensure_on_connection(sender, connection, **kwargs):
            if getattr(connection, "_ai_cleanup_schedule_checked", False):
                return
            connection._ai_cleanup_schedule_checked = True
            _ensure_schedule()

        post_migrate.connect(_ensure_schedule, sender=self, dispatch_uid="ai_seed_cleanup_schedule")
        connection_created.connect(
            _ensure_on_connection,
            dispatch_uid="ai_seed_cleanup_schedule_on_connect",
        )

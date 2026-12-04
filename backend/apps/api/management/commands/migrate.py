"""Guarded `migrate` — refuse to run schema migrations outside the 'direct' alias.

Why this exists
---------------
`common.db_routers.PgBouncerRouter.allow_migrate` returns ``db == "direct"``.
When `manage.py migrate` runs against the default (PgBouncer) alias, every
schema operation is silently skipped -- ``sqlmigrate`` renders them as
``(no-op)`` -- but Django still records the migration as applied in
``django_migrations``. The result is poisoned state: the migration looks
applied, the DDL never ran, and every query touching the new columns raises
``UndefinedColumn``. This was observed live on 2026-12-04 with
``notifications.0011_campaignrun_whatsapp_session_and_more`` (the entire
Campaigns page returned 500).

The entrypoints migrate with ``--database=direct``; this command turns the
remaining foot-gun (a plain `manage.py migrate`) into a loud error instead of
silent database corruption.
"""

from django.conf import settings
from django.core.management.base import CommandError
from django.core.management.commands.migrate import Command as MigrateCommand


def _router_guard_active() -> bool:
    routers = getattr(settings, "DATABASE_ROUTERS", None) or []
    return any(str(r).endswith("PgBouncerRouter") for r in routers)


class Command(MigrateCommand):
    """Django's migrate command, refusing non-'direct' aliases under PgBouncerRouter."""

    def handle(self, *args, **options):
        db = options.get("database") or "default"
        if db != "direct" and _router_guard_active():
            raise CommandError(
                f"Refusing to migrate the '{db}' alias: "
                "common.db_routers.PgBouncerRouter silently skips schema changes "
                "outside 'direct' while still recording migrations as applied, "
                "which corrupts migration state (records without DDL).\n"
                "Run migrations with: python manage.py migrate --database=direct"
            )
        super().handle(*args, **options)

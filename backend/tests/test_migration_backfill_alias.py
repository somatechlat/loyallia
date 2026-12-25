"""Migration backfills must run on the migration's own connection.

The deployment entrypoint runs ``python manage.py migrate --database=direct``
while the ORM default alias routes through PgBouncer. A ``RunPython`` data
backfill that writes through the default alias therefore runs on a *second*
connection: its UPDATE blocks on the migration transaction's uncommitted DDL
lock and the migration deadlocks against itself (observed live: ``cards.0014``
hung indefinitely with ``ALTER TABLE ... DROP DEFAULT`` idle-in-transaction on
the direct connection while the backfill UPDATE waited on a relation lock via
PgBouncer).

Every ``RunPython`` that writes must pin
``.using(schema_editor.connection.alias)``. This test guards the known
backfill; when adding new backfills, follow the same pattern.
"""

import importlib

from django.test import SimpleTestCase


class _RecordingQuerySet:
    """Stands in for a model manager and records the alias it was bound to."""

    def __init__(self):
        self.aliases = []

    def using(self, alias):
        self.aliases.append(alias)
        return self

    def update(self, **kwargs):
        return 0


class _StubApps:
    def __init__(self, queryset):
        self._queryset = queryset

    def get_model(self, app_label, model_name):
        assert (app_label, model_name) == ("cards", "Card")
        return type("CardStub", (), {"objects": self._queryset})


class _StubConnection:
    alias = "direct"


class _StubSchemaEditor:
    connection = _StubConnection()


class MigrationBackfillAliasTests(SimpleTestCase):
    def test_cards_0014_backfill_runs_on_migration_connection(self):
        module = importlib.import_module(
            "apps.cards.migrations.0014_card_google_class_synced"
        )
        queryset = _RecordingQuerySet()
        module.mark_existing_card_classes_synced(
            _StubApps(queryset), _StubSchemaEditor()
        )
        self.assertEqual(queryset.aliases, ["direct"])
        self.assertEqual(queryset.aliases, ["direct"])

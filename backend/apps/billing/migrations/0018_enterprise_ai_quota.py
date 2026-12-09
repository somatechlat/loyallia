from django.db import migrations


def sync_enterprise_ai_quota(apps, schema_editor):
    """Converge the enterprise plan's AI quota to the canonical fixture.

    The AI plan matrix (owner decision 2026-12-08) fixes the enterprise AI
    quota at 2000/month (fixtures/subscription_plans.json). Production rows
    still carried a stale 500 from an older seed; migration 0017 synced the
    ai_level ceiling, the professional feature and the trial quota but not
    this value. Runs on the migration's own connection (``.using``) because
    the router sends everything through PgBouncer, whose session would block
    on the uncommitted DDL lock and deadlock the migration against itself.
    """
    SubscriptionPlan = apps.get_model("billing", "SubscriptionPlan")
    using = schema_editor.connection.alias
    SubscriptionPlan.objects.using(using).filter(slug="enterprise").update(
        max_ai_queries_month=2000
    )


def unsync_enterprise_ai_quota(apps, schema_editor):
    """Restore the pre-migration production value observed on 2026-12-08."""
    SubscriptionPlan = apps.get_model("billing", "SubscriptionPlan")
    using = schema_editor.connection.alias
    SubscriptionPlan.objects.using(using).filter(slug="enterprise").update(
        max_ai_queries_month=500
    )


class Migration(migrations.Migration):

    dependencies = [
        ("billing", "0017_subscriptionplan_ai_level"),
    ]

    operations = [
        migrations.RunPython(sync_enterprise_ai_quota, unsync_enterprise_ai_quota),
    ]

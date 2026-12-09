from django.db import migrations, models

AI_LEVELS = {
    "trial": "full",
    "starter": "off",
    "professional": "restricted",
    "enterprise": "full",
}


def sync_plan_ai_catalog(apps, schema_editor):
    """Sync existing plan rows to the approved AI matrix (owner decision 2026-12-08).

    Mirrors apps/billing/fixtures/subscription_plans.json so production rows
    converge without a manual seed step: ai_level per slug, the professional
    plan gains the previously-missing ``ai_assistant`` feature (its 500-query
    quota was dead config), and the trial AI quota stops being unlimited.
    """
    SubscriptionPlan = apps.get_model("billing", "SubscriptionPlan")
    # Pin the migration's own connection: without this the router sends the
    # writes to another alias whose session blocks on the uncommitted DDL
    # lock and the migration deadlocks against itself.
    using = schema_editor.connection.alias
    for slug, level in AI_LEVELS.items():
        SubscriptionPlan.objects.using(using).filter(slug=slug).update(ai_level=level)
    pro = SubscriptionPlan.objects.using(using).filter(slug="professional").first()
    if pro is not None and "ai_assistant" not in (pro.features or []):
        pro.features = list(pro.features or []) + ["ai_assistant"]
        pro.save(using=using, update_fields=["features"])
    SubscriptionPlan.objects.using(using).filter(slug="trial").update(max_ai_queries_month=200)


def unsync_plan_ai_catalog(apps, schema_editor):
    SubscriptionPlan = apps.get_model("billing", "SubscriptionPlan")
    using = schema_editor.connection.alias
    SubscriptionPlan.objects.using(using).update(ai_level="off")
    pro = SubscriptionPlan.objects.using(using).filter(slug="professional").first()
    if pro is not None:
        pro.features = [f for f in (pro.features or []) if f != "ai_assistant"]
        pro.save(using=using, update_fields=["features"])
    SubscriptionPlan.objects.using(using).filter(slug="trial").update(max_ai_queries_month=999999)


class Migration(migrations.Migration):

    dependencies = [
        ("billing", "0016_subscriptionplan_max_whatsapp_accounts_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="subscriptionplan",
            name="ai_level",
            field=models.CharField(
                choices=[
                    ("off", "Sin IA"),
                    ("restricted", "IA restringida"),
                    ("full", "IA completa"),
                ],
                default="off",
                help_text=(
                    "Ceiling for the per-role AI mode: no role may be granted a mode "
                    "above this level. 'restricted' = chat assistant only; 'full' = "
                    "chat + generation tools + agent_api (where included)."
                ),
                max_length=16,
                verbose_name="Nivel de IA del plan",
            ),
        ),
        migrations.RunPython(sync_plan_ai_catalog, unsync_plan_ai_catalog),
    ]

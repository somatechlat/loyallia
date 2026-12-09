import uuid

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tenants", "0014_seed_agent_platform_settings"),
    ]

    operations = [
        migrations.CreateModel(
            name="RoleAISetting",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("role", models.CharField(choices=[("SUPER_ADMIN", "Super Administrador"), ("OWNER", "Propietario"), ("MANAGER", "Gerente"), ("STAFF", "Personal")], max_length=20)),
                ("ai_mode", models.CharField(choices=[("off", "Sin IA"), ("restricted", "IA restringida"), ("full", "IA completa")], default="off", max_length=16)),
                ("tenant", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="role_ai_settings", to="tenants.tenant")),
            ],
        ),
        migrations.AddConstraint(
            model_name="roleaisetting",
            constraint=models.UniqueConstraint(fields=("tenant", "role"), name="uniq_role_ai_setting_per_tenant"),
        ),
    ]

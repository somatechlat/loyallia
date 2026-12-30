"""Bootstrap runtime-configurable platform settings.

Run with:
    docker compose exec api python manage.py seed_platform_settings
    docker compose exec api python manage.py seed_platform_settings --mode=development
    docker compose exec api python manage.py seed_platform_settings --mode=production
    docker compose exec api python manage.py seed_platform_settings --update-existing

Idempotent — safe to run multiple times; existing keys are skipped unless
--update-existing is passed. The run is atomic: either every missing key is
created or nothing is written.

SEC: seeds NON-SECRET settings only. Secrets (API keys, passwords, tokens)
live in Vault — any key matching SENSITIVE_PLATFORM_SETTING_TOKENS is refused
with CommandError, both on create and on --update-existing.

All values are resolved from Django settings (loyallia.settings.* load
environment/Vault configuration once at startup); this command never reads
os.environ directly. Seeded values mirror what the runtime already resolves,
so running it cannot silently change effective behaviour.

Keys below are consumed by the backend (PlatformSetting.get* /
get_platform_config) or surfaced in the SuperAdmin settings UI
(PlatformSettingsSection); the docstring previously overstated this.
"""

import json
import logging
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.tenants.models import PlatformSetting
from apps.tenants.super_admin_api.platform import SENSITIVE_PLATFORM_SETTING_TOKENS

logger = logging.getLogger(__name__)

FIXTURE_PATH = Path(__file__).parent.parent.parent / "fixtures" / "platform_settings.json"


def _require_non_secret(key: str) -> None:
    """Refuse secret-looking keys: secrets belong in Vault, never PlatformSetting."""
    if any(token in key.upper() for token in SENSITIVE_PLATFORM_SETTING_TOKENS):
        raise CommandError(
            f"Refusing to seed or update '{key}': secrets must live in Vault, "
            "never in PlatformSetting."
        )

# ── System mode ──────────────────────────────────────────────────────────────
_SYSTEM_MODE_SETTINGS = [
    {
        "key": "development_mode",
        "value": "false",
        "description": "Enable development mode for debugging and extra logging",
        "category": "system_mode",
    },
    {
        "key": "TRIAL_DAYS",
        # The seeded value is resolved from settings.TRIAL_DAYS in
        # _settings_overrides() so seeding can never change the effective
        # trial length; "14" below is documentation of the product default.
        "value": "14",
        "description": "Number of trial days for new tenants",
        "category": "system_mode",
    },
    {
        "key": "PLATFORM_MODE",
        "value": "development",
        "description": "Platform environment: development or production",
        "category": "system_mode",
    },
]

# ── Backup ───────────────────────────────────────────────────────────────────
_BACKUP_SETTINGS = [
    {
        "key": "backup_frequency",
        "value": "daily",
        "description": "Backup frequency: manual, hourly, 6h, 12h, daily, weekly",
        "category": "backup",
    },
    {
        "key": "backup_hour",
        "value": "3",
        "description": "Hour of day to run backups (0-23, UTC)",
        "category": "backup",
    },
    {
        "key": "backup_minute",
        "value": "0",
        "description": "Minute of hour to run backups (0-59, UTC)",
        "category": "backup",
    },
    {
        "key": "backup_retention_days",
        "value": "30",
        "description": "Number of days to retain backup files",
        "category": "backup",
    },
    {
        "key": "backup_encryption_enabled",
        "value": "true",
        "description": "Encrypt backup files before storage",
        "category": "backup",
    },
    {
        "key": "backup_compression_enabled",
        "value": "true",
        "description": "Compress backup files to reduce storage",
        "category": "backup",
    },
    {
        "key": "backup_include_media",
        "value": "true",
        "description": "Include uploaded media files in backups",
        "category": "backup",
    },
    {
        "key": "backup_include_vault",
        "value": "true",
        "description": "Include Vault data in backups",
        "category": "backup",
    },
    {
        "key": "backup_s3_bucket",
        "value": "loyallia-backups",
        "description": "S3 bucket name for backup storage",
        "category": "backup",
    },
    {
        "key": "backup_alert_email",
        "value": "admin@loyallia.com",
        "description": "Email address for backup failure alerts",
        "category": "backup",
    },
]

# ── URLs ─────────────────────────────────────────────────────────────────────
_URL_SETTINGS = [
    {
        "key": "public_base_url",
        "value": "",
        "description": "Public base URL for links, emails, and wallet passes (overrides env)",
        "category": "url",
    },
    {
        "key": "api_base_url",
        "value": "",
        "description": "Base URL for the Loyallia API",
        "category": "url",
    },
    {
        "key": "dashboard_url",
        "value": "",
        "description": "Main dashboard / frontend URL",
        "category": "url",
    },
    {
        "key": "webhook_base_url",
        "value": "",
        "description": "Base URL for incoming webhooks",
        "category": "url",
    },
    {
        "key": "wallet_web_service_url",
        "value": "",
        "description": "Apple/Google Wallet webServiceURL base",
        "category": "url",
    },
    {
        "key": "scanner_url",
        "value": "",
        "description": "QR code scanner web app URL",
        "category": "url",
    },
    {
        "key": "minio_public_endpoint",
        "value": "",
        "description": "Public MinIO/S3 endpoint for asset URLs (overrides env)",
        "category": "url",
    },
    {
        "key": "google_oauth_redirect_uri",
        "value": "",
        "description": "Google OAuth redirect URI",
        "category": "url",
    },
    {
        "key": "ENROLL_BASE_URL",
        "value": "",
        "description": "Wallet enrollment page base URL",
        "category": "url",
    },
    {
        "key": "BRAND_HOME_URL",
        "value": "",
        "description": "Brand homepage URL for email footers",
        "category": "url",
    },
]

# ── Notifications ────────────────────────────────────────────────────────────
_NOTIFICATION_SETTINGS = [
    {
        "key": "mailjet_sender_email",
        "value": "noreply@loyallia.com",
        "description": "Default sender email address for Mailjet",
        "category": "notification",
    },
    {
        "key": "mailjet_sender_name",
        "value": "Loyallia",
        "description": "Default sender display name for Mailjet",
        "category": "notification",
    },
    {
        "key": "transactional_email_from",
        "value": "info@loyallia.com",
        "description": "Sender address for system/transactional emails (dedicated SMTP leg)",
        "category": "notification",
    },
    {
        "key": "EMAIL_MESSAGE_ID_DOMAIN",
        "value": "loyallia.com",
        "description": "Domain for email Message-ID headers",
        "category": "notification",
    },
    {
        "key": "email_host",
        "value": "",
        "description": "SMTP server hostname (overrides env EMAIL_HOST)",
        "category": "notification",
    },
    {
        "key": "email_port",
        "value": "",
        "description": "SMTP server port (overrides env EMAIL_PORT)",
        "category": "notification",
    },
    {
        "key": "email_use_tls",
        "value": "",
        "description": "Use TLS for SMTP (true/false, overrides env EMAIL_USE_TLS)",
        "category": "notification",
    },
    {
        "key": "whatsapp_bridge_url",
        "value": "",
        "description": "WhatsApp Bridge base URL (overrides env)",
        "category": "notification",
    },
]

# ── Wallet defaults ──────────────────────────────────────────────────────────
_WALLET_SETTINGS = [
    {
        "key": "WALLET_FALLBACK_AVATAR_URL",
        "value": "",
        "description": "Fallback avatar image URL for wallet passes",
        "category": "wallet",
    },
    {
        "key": "WALLET_PLACEHOLDER_IMAGE",
        "value": "",
        "description": "Placeholder hero image for wallet passes",
        "category": "wallet",
    },
]

# ── Worker settings (all require restart) ────────────────────────────────────
_WORKER_SETTINGS = [
    {
        "key": "celery_worker_concurrency",
        "value": "8",
        "description": "Number of concurrent Celery worker processes",
        "category": "worker",
        "requires_restart": True,
    },
    {
        "key": "celery_task_soft_timeout",
        "value": "300",
        "description": "Celery task soft timeout in seconds (SIGTERM)",
        "category": "worker",
        "requires_restart": True,
    },
    {
        "key": "celery_task_hard_timeout",
        "value": "600",
        "description": "Celery task hard timeout in seconds (SIGKILL)",
        "category": "worker",
        "requires_restart": True,
    },
    {
        "key": "gunicorn_workers",
        "value": "8",
        "description": "Number of Gunicorn worker processes",
        "category": "worker",
        "requires_restart": True,
    },
    {
        "key": "gunicorn_threads",
        "value": "4",
        "description": "Number of threads per Gunicorn worker",
        "category": "worker",
        "requires_restart": True,
    },
    {
        "key": "gunicorn_timeout",
        "value": "120",
        "description": "Gunicorn worker timeout in seconds",
        "category": "worker",
        "requires_restart": True,
    },
]

ALL_DEFAULTS = (
    _SYSTEM_MODE_SETTINGS
    + _BACKUP_SETTINGS
    + _URL_SETTINGS
    + _NOTIFICATION_SETTINGS
    + _WALLET_SETTINGS
    + _WORKER_SETTINGS
)

def _settings_overrides() -> dict[str, str]:
    """Mode-independent values resolved from Django settings (never os.environ).

    Seeding the value the runtime already resolves keeps behaviour identical
    before and after a run (e.g. trial length stays as currently configured).
    """
    return {
        "TRIAL_DAYS": str(settings.TRIAL_DAYS),
        "email_host": settings.EMAIL_HOST,
        "email_port": str(settings.EMAIL_PORT),
        "email_use_tls": str(settings.EMAIL_USE_TLS).lower(),
        "whatsapp_bridge_url": settings.WHATSAPP_BRIDGE_URL,
    }


def _mode_overrides(mode: str) -> dict[str, str]:
    """Mode-specific mode/URL values resolved from Django settings.

    Empty settings values are seeded as "" — get_platform_config() treats an
    empty PlatformSetting as unset and falls back to Django settings at
    runtime, so an empty row can never shadow a configured value.
    """
    development = mode == "development"
    public = (settings.PUBLIC_BASE_URL or (settings.APP_URL if development else "")).rstrip("/")
    api_base = getattr(settings, "API_BASE_URL", "") or (f"{public}/api/v1/" if public else "")
    webhook_base = getattr(settings, "WEBHOOK_BASE_URL", "") or (
        f"{public}/api/v1/webhooks/" if public else ""
    )
    wallet_base = getattr(settings, "WALLET_WEB_SERVICE_URL", "") or (
        f"{public}/api/v1/pass/" if public else ""
    )
    # Seed the public MinIO endpoint only when explicitly configured; otherwise
    # mirror the public base URL (historical behaviour) instead of leaking the
    # internal MINIO_ENDPOINT value into the settings UI.
    minio_public = (
        settings.MINIO_PUBLIC_ENDPOINT
        if settings.MINIO_PUBLIC_ENDPOINT != settings.MINIO_ENDPOINT
        else public
    )
    oauth_redirect = getattr(settings, "GOOGLE_OAUTH_REDIRECT_URI", "")
    if not development and public and "localhost" in oauth_redirect:
        oauth_redirect = f"{public}/api/v1/auth/google/callback/"
    return {
        "development_mode": "true" if development else "false",
        "PLATFORM_MODE": mode,
        "public_base_url": public,
        "api_base_url": api_base,
        "dashboard_url": getattr(settings, "DASHBOARD_URL", "")
        or (settings.FRONTEND_URL if development else public),
        "webhook_base_url": webhook_base,
        "wallet_web_service_url": wallet_base,
        "scanner_url": getattr(settings, "SCANNER_URL", "")
        or (
            f"{settings.FRONTEND_URL}/scanner"
            if development
            else (f"{public}/scanner" if public else "")
        ),
        "minio_public_endpoint": minio_public,
        "google_oauth_redirect_uri": oauth_redirect,
    }


def _load_legacy_fixture():
    """Load legacy platform settings from canonical JSON fixture."""
    if not FIXTURE_PATH.exists():
        return []
    with open(FIXTURE_PATH) as f:
        data = json.load(f)
    return [
        {
            "key": item["fields"]["key"],
            "value": item["fields"]["value"],
            "description": item["fields"]["description"],
            "category": item["fields"]["category"],
            "requires_restart": item["fields"].get("requires_restart", False),
        }
        for item in data
    ]


class Command(BaseCommand):
    """Seed default platform settings (idempotent)."""

    help = "Seed default platform settings (idempotent)"

    def add_arguments(self, parser):
        parser.add_argument(
            "--mode",
            type=str,
            choices=["development", "production"],
            default="production",
            help="Platform mode: development or production (default: production)",
        )
        parser.add_argument(
            "--update-existing",
            action="store_true",
            help="Apply mode overrides to existing settings (default: skip existing)",
        )

    def handle(self, *args, **options):
        mode = options["mode"]
        update_existing = options["update_existing"]
        overrides = {**_settings_overrides(), **_mode_overrides(mode)}

        created_count = 0
        updated_count = 0
        skipped_count = 0

        # Legacy fixture first, then the maintained defaults: on duplicate
        # keys the canonical default wins so each key is seeded once with its
        # current metadata (the fixture previously shadowed TRIAL_DAYS).
        merged: dict[str, dict] = {}
        for item in _load_legacy_fixture() + list(ALL_DEFAULTS):
            merged[item["key"]] = item
        all_items = list(merged.values())

        # Atomic: a refused secret-looking key rolls back every earlier write,
        # so a failed run can never leave a half-seeded settings table.
        with transaction.atomic():
            for item in all_items:
                key = item["key"]
                _require_non_secret(key)
                value = overrides.get(key, item["value"])

                setting, created = PlatformSetting.objects.get_or_create(
                    key=key,
                    defaults={
                        "value": value,
                        "description": item.get("description", ""),
                        "category": item.get("category", "general"),
                        "requires_restart": item.get("requires_restart", False),
                    },
                )
                if created:
                    self.stdout.write(self.style.SUCCESS(f"Created {key} = {value}"))
                    created_count += 1
                else:
                    self.stdout.write(self.style.NOTICE(f"Skipped {key} (already exists)"))
                    skipped_count += 1

            if update_existing:
                for key, value in overrides.items():
                    _require_non_secret(key)
                    try:
                        setting = PlatformSetting.objects.get(key=key)
                    except PlatformSetting.DoesNotExist:
                        self.stdout.write(
                            self.style.WARNING(f"Override key {key} not found; skipping")
                        )
                        continue
                    if setting.value != value:
                        old = setting.value
                        setting.value = value
                        setting.save(update_fields=["value", "updated_at"])
                        # High-risk flow: every overwrite lands in the audit log.
                        logger.info(
                            "seed_platform_settings updated platform setting '%s' (%r -> %r)",
                            key,
                            old,
                            value,
                        )
                        self.stdout.write(
                            self.style.WARNING(f"Updated: {key} = {value} (was {old})")
                        )
                        updated_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"\nDone [{mode}]. {created_count} created, {updated_count} updated, {skipped_count} skipped."
            )
        )

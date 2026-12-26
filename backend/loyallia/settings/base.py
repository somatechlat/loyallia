"""
Loyallia Django Settings  BASE
All environments inherit from this.
Production-sensitive values are loaded from Vault. Non-secret routing values may
come from environment or compose configuration.
"""

import decimal
import os
from pathlib import Path

from decouple import Csv, config

from common.vault import get_secret

# Base directory of the Django project (backend/)
BASE_DIR = Path(__file__).resolve().parent.parent.parent

# SECURITY

SECRET_KEY = get_secret(
    "secret_key",
    default="",
)
# Fallback: read from Vault runtime file for resilient container startup
if not SECRET_KEY:
    _vault_sk_file = "/run/loyallia-vault/secret_key"
    if os.path.isfile(_vault_sk_file):
        with open(_vault_sk_file, encoding="utf-8") as _f:
            SECRET_KEY = _f.read().strip()
DEBUG = config("DEBUG", default=False, cast=bool)
ALLOWED_HOSTS = config("ALLOWED_HOSTS", default="localhost,127.0.0.1", cast=Csv())

# APPLICATIONS

DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "corsheaders",
    "django_celery_beat",
    "django_celery_results",
    "storages",
]

LOCAL_APPS = [
    "apps.tenants.apps.TenantsConfig",
    "apps.authentication.apps.AuthenticationConfig",
    "apps.cards.apps.CardsConfig",
    "apps.customers.apps.CustomersConfig",
    "apps.transactions.apps.TransactionsConfig",
    "apps.notifications.apps.NotificationsConfig",
    "apps.automation.apps.AutomationConfig",
    "apps.analytics.apps.AnalyticsConfig",
    "apps.billing.apps.BillingConfig",
    "apps.agent_api.apps.AgentApiConfig",
    "apps.audit.apps.AuditConfig",
    "apps.api.apps.ApiConfig",
    "apps.backup.apps.BackupConfig",
    "apps.redemption.apps.RedemptionConfig",
    "apps.ai.apps.AIConfig",
    "apps.wallet.apps.WalletConfig",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

# MIDDLEWARE

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "common.middleware.RequestIDMiddleware",  # B-011: Request tracing
    "common.middleware.CSPNonceMiddleware",  #
    "common.rate_limit.RateLimitMiddleware",  # Rate limiting (Redis-backed, fails open)
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.locale.LocaleMiddleware",  # i18n language detection
    "common.middleware.CSRFExemptAPIMiddleware",  #
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "apps.tenants.middleware.TenantMiddleware",  # Tenant resolution from JWT
    "apps.ai.middleware.AIRateLimitMiddleware",  # AI endpoint rate limiting (hourly/daily)
    "common.middleware.AuditUserMiddleware",  # Audit user tracking for created_by/updated_by
]

ROOT_URLCONF = "loyallia.urls"

# TEMPLATES

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "loyallia.wsgi.application"
ASGI_APPLICATION = "loyallia.asgi.application"

# DATABASE PostgreSQL via PgBouncer connection pool
# conn_max_age=0 is MANDATORY for PgBouncer transaction-mode pooling.
# Non-zero values cause "server connection was reset" under concurrent load.

import dj_database_url  # noqa: E402

DATABASES = {
    # Default: routed through PgBouncer (transaction pooling)
    "default": dj_database_url.config(
        env="PGBOUNCER_URL",
        default="postgres://loyallia@pgbouncer:6432/loyallia",
        conn_max_age=0,  # REQUIRED for PgBouncer transaction mode
        conn_health_checks=False,  # PgBouncer manages health; skip Django checks
    ),
    # Direct: bypasses PgBouncer for migrations and schema operations
    "direct": dj_database_url.config(
        env="DATABASE_DIRECT_URL",
        default="postgres://loyallia@postgres:5432/loyallia",
        conn_max_age=0,
    ),
}

_database_password = get_secret("postgres_password", default="")
# Fallback: read from Vault runtime file for resilient container startup
# (matches pattern used by postgres, pgbouncer, redis, minio containers)
if not _database_password:
    _vault_pw_file = "/run/loyallia-vault/postgres_password"
    if os.path.isfile(_vault_pw_file):
        with open(_vault_pw_file, encoding="utf-8") as _f:
            _database_password = _f.read().strip()
if _database_password:
    DATABASES["default"]["PASSWORD"] = _database_password
    DATABASES["direct"]["PASSWORD"] = _database_password

# Database router: send migrations to 'direct', everything else to 'default' (PgBouncer)
DATABASE_ROUTERS = ["common.db_routers.PgBouncerRouter"]

# CUSTOM USER MODEL

AUTH_USER_MODEL = "authentication.User"

# PASSWORD VALIDATION
# 12+ chars with complexity requirements.

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
    {
        "NAME": "common.validators.ComplexityValidator",
    },
]

# Argon2 password hasher (most secure)
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",  # fallback
]

# INTERNATIONALIZATION (REQ-I18N-001)

LANGUAGE_CODE = "es"
TIME_ZONE = "UTC"  # All timestamps stored in UTC; converted per-tenant in display
USE_I18N = True
USE_TZ = True

# Supported languages (ES=default for Ecuador, EN, FR, DE)
LANGUAGES = [
    ("es", "Español"),
    ("en", "English"),
    ("fr", "Français"),
    ("de", "Deutsch"),
]

# Path to .po/.mo translation files
LOCALE_PATHS = [
    BASE_DIR / "locale",
]

# STATIC & MEDIA FILES

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "mediafiles"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# CACHE Redis

_redis_url = get_secret("redis_url", default="redis://localhost:6379/0")
# Fallback: read from Vault runtime file for resilient container startup
if not _redis_url or _redis_url == "redis://localhost:6379/0":
    _vault_redis_file = "/run/loyallia-vault/redis_url"
    if os.path.isfile(_vault_redis_file):
        with open(_vault_redis_file, encoding="utf-8") as _f:
            _redis_url = _f.read().strip()

CACHES = {
    "default": {
        "BACKEND": "django_redis.cache.RedisCache",
        "LOCATION": _redis_url,
        "OPTIONS": {
            "CLIENT_CLASS": "django_redis.client.DefaultClient",
        },
        "KEY_PREFIX": "loyallia",
        "TIMEOUT": 300,  # 5 minutes default
    }
}

# CELERY CONFIGURATION Extracted to celery_config.py (Rule 245)

from loyallia.settings.celery_config import *  # noqa: F401,F403,E402
from loyallia.settings.constants import *  # noqa: F401,F403,E402

# FILE STORAGE MinIO (S3-compatible)

MINIO_ENDPOINT = config("MINIO_ENDPOINT", default="http://localhost:9000")
MINIO_PUBLIC_ENDPOINT = config("MINIO_PUBLIC_ENDPOINT", default=MINIO_ENDPOINT)
MINIO_ACCESS_KEY = get_secret("minio_access_key", default="")
MINIO_SECRET_KEY = get_secret("minio_secret_key", default="")
MINIO_BUCKET_PASSES = config("MINIO_BUCKET_PASSES", default="passes")
MINIO_BUCKET_ASSETS = config("MINIO_BUCKET_ASSETS", default="assets")
MINIO_USE_SSL = config("MINIO_USE_SSL", default=False, cast=bool)

# django-storages S3-compatible backend configuration
AWS_S3_ENDPOINT_URL = MINIO_ENDPOINT
AWS_ACCESS_KEY_ID = MINIO_ACCESS_KEY
AWS_SECRET_ACCESS_KEY = MINIO_SECRET_KEY
AWS_STORAGE_BUCKET_NAME = MINIO_BUCKET_ASSETS
AWS_S3_OBJECT_PARAMETERS = {"CacheControl": "max-age=86400"}
AWS_DEFAULT_ACL = None
AWS_S3_VERIFY = True  #

STORAGES = {
    "default": {
        "BACKEND": "storages.backends.s3boto3.S3Boto3Storage",
        "OPTIONS": {
            "bucket_name": MINIO_BUCKET_ASSETS,
            "endpoint_url": MINIO_ENDPOINT,
            "access_key": MINIO_ACCESS_KEY,
            "secret_key": MINIO_SECRET_KEY,
        },
    },
    "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
    },
}

# JWT / AUTH TOKENS

JWT_ACCESS_TOKEN_LIFETIME_MINUTES = 60  # 60 minutes (aligned with SRS LYL-FR-AUTH-011)
JWT_REFRESH_TOKEN_LIFETIME_DAYS = 30
#
# For RS256, set JWT_PRIVATE_KEY_PATH and JWT_PUBLIC_KEY_PATH (or use Vault).
JWT_ALGORITHM = config("JWT_ALGORITHM", default="HS256")
JWT_SECRET_KEY = get_secret("jwt_secret_key", default=SECRET_KEY)  # B-001: Separate from Django SECRET_KEY
# Fallback: read from Vault runtime file for resilient container startup
if JWT_SECRET_KEY == SECRET_KEY:
    _vault_jwt_file = "/run/loyallia-vault/jwt_secret_key"
    if os.path.isfile(_vault_jwt_file):
        with open(_vault_jwt_file, encoding="utf-8") as _f:
            JWT_SECRET_KEY = _f.read().strip()
JWT_PRIVATE_KEY_PATH = config("JWT_PRIVATE_KEY_PATH", default="")  # RS256 private key file
JWT_PUBLIC_KEY_PATH = config("JWT_PUBLIC_KEY_PATH", default="")  # RS256 public key file

# PASS SIGNING


def vault_bool(key: str, env_name: str = "", default: bool = False) -> bool:
    """Read a feature flag from Vault using explicit boolean strings."""
    value = get_secret(key, default=str(default).lower())
    return str(value).strip().lower() in {"1", "true", "yes", "on", "enabled"}


APPLE_WALLET_ENABLED = vault_bool("apple_wallet_enabled", "APPLE_WALLET_ENABLED", default=False)
GOOGLE_WALLET_ENABLED = vault_bool("google_wallet_enabled", "GOOGLE_WALLET_ENABLED", default=True)

APPLE_PASS_TYPE_IDENTIFIER = get_secret(
    "apple_pass_type_identifier",
    default="",
)
APPLE_TEAM_IDENTIFIER = get_secret("apple_team_identifier", default="")
# Apple Wallet certificates are loaded directly from Vault at runtime.
# Legacy filesystem paths removed  certs are never stored on disk in production.
PASS_HMAC_SECRET = get_secret("pass_hmac_secret", default="")
# Apple Wallet webServiceURL the base URL Apple Wallet calls for pass
# registration, update checking, and pass re-download. Must be HTTPS in production.
# Set in pass.json as "webServiceURL". Defaults to APP_URL + /wallet/apple
PASS_WEB_SERVICE_URL = config(
    "PASS_WEB_SERVICE_URL",
    default="",  # Computed in production.py from APP_URL
)

# APNs token-based auth (JWT) for push notifications to iOS
# Separate from the PassKit signing certificates above
APPLE_APNS_KEY_ID = config("APPLE_APNS_KEY_ID", default="")
APPLE_APNS_AUTH_KEY_PATH = config("APPLE_APNS_AUTH_KEY_PATH", default="/app/certs/apns_auth_key.p8")

# Google Wallet service account JSON is loaded directly from Vault at runtime.
# Legacy filesystem path removed  credentials are never stored on disk in production.
GOOGLE_WALLET_ISSUER_ID = get_secret("google_wallet_issuer_id", default="")

# PAYMENT GATEWAY (Pluggable Manual / Disabled)

PAYMENT_GATEWAY_ENABLED = vault_bool("payment_gateway_enabled", "PAYMENT_GATEWAY_ENABLED", default=False)
PAYMENT_GATEWAY_PROVIDER = get_secret(
    "payment_gateway_provider",
    default="manual",
)
PAYMENT_GATEWAY_BASE_URL = config("PAYMENT_GATEWAY_BASE_URL", default="")

# Public base URL for absolute link generation (wallet passes, emails, etc.)
# In production this should be https://rewards.loyallia.com (or your domain)
PUBLIC_BASE_URL = config("PUBLIC_BASE_URL", default="")
PAYMENT_GATEWAY_LOGIN = get_secret("payment_gateway_login", default="")
PAYMENT_GATEWAY_TRAN_KEY = get_secret("payment_gateway_tran_key", default="")
PAYMENT_GATEWAY_WEBHOOK_SECRET = get_secret(
    "payment_gateway_webhook_secret",
    default="",
)

# EMAIL

# PlatformSetting-aware backend: reads host/port/tls from DB at send time
EMAIL_BACKEND = "common.email_backend.PlatformSettingEmailBackend"
EMAIL_HOST = config("EMAIL_HOST", default="in-v3.mailjet.com")
EMAIL_PORT = config("EMAIL_PORT", default=587, cast=int)
EMAIL_USE_TLS = config("EMAIL_USE_TLS", default=True, cast=bool)
EMAIL_HOST_USER = get_secret("mailjet_api_key", default="")
EMAIL_HOST_PASSWORD = get_secret("mailjet_secret_key", default="")
# Default sender email fallback.
# Runtime code MUST use common.email_config.get_default_from_email() to read
# the live PlatformSetting value. This module-level constant is only a safe
# fallback for code paths that do not (yet) use the helper.
DEFAULT_FROM_EMAIL = config("DEFAULT_FROM_EMAIL", default="noreply@loyallia.com")

# Transactional SMTP (OTP, portal, auth, invites) — separate from campaign Mailjet.
# When empty, falls back to EMAIL_* so production still works until keys are set.
TRANSACTIONAL_EMAIL_HOST = get_secret("transactional_email_host", default="") or config(
    "TRANSACTIONAL_EMAIL_HOST", default=""
)
TRANSACTIONAL_EMAIL_PORT = get_secret("transactional_email_port", default="") or config(
    "TRANSACTIONAL_EMAIL_PORT", default="", cast=str
)
try:
    TRANSACTIONAL_EMAIL_PORT = int(TRANSACTIONAL_EMAIL_PORT or 0)
except ValueError:
    TRANSACTIONAL_EMAIL_PORT = 0
TRANSACTIONAL_EMAIL_USE_TLS = config("TRANSACTIONAL_EMAIL_USE_TLS", default=True, cast=bool)
TRANSACTIONAL_EMAIL_HOST_USER = get_secret("transactional_email_user", default="") or config(
    "TRANSACTIONAL_EMAIL_HOST_USER", default=""
)
TRANSACTIONAL_EMAIL_HOST_PASSWORD = get_secret("transactional_email_password", default="") or config(
    "TRANSACTIONAL_EMAIL_HOST_PASSWORD", default=""
)

# WHATSAPP BRIDGE

WHATSAPP_BRIDGE_URL = config("WHATSAPP_BRIDGE_URL", default="http://whatsapp-bridge:3001")
WHATSAPP_BRIDGE_API_KEY = get_secret(
    "whatsapp_bridge_api_key",
    default="",
)
WHATSAPP_MAX_PER_MINUTE = config("WHATSAPP_MAX_PER_MINUTE", default=8, cast=int)
WHATSAPP_MAX_PER_HOUR = config("WHATSAPP_MAX_PER_HOUR", default=200, cast=int)

# TWILIO SMS

TWILIO_ACCOUNT_SID = get_secret("twilio_account_sid", default="")
TWILIO_AUTH_TOKEN = get_secret("twilio_auth_token", default="")
TWILIO_FROM_NUMBER = get_secret("twilio_from_number", default="")
TWILIO_MAX_PER_DAY = config("TWILIO_MAX_PER_DAY", default=200, cast=int)

# TWILIO VERIFY v2 ()

TWILIO_TEST_ACCOUNT_SID = get_secret("twilio_test_account_sid", default="")
TWILIO_TEST_AUTH_TOKEN = get_secret("twilio_test_auth_token", default="")

# CORS

CORS_ALLOWED_ORIGINS = config(
    "CORS_ALLOWED_ORIGINS",
    default="http://localhost:3000",
    cast=Csv(),
)
CORS_ALLOW_CREDENTIALS = True
CORS_PREFLIGHT_MAX_AGE = 86400  # 24 hours reduce preflight overhead

# Trusted origins for CSRF (Django >=4 requires scheme). Set per environment:
# production trusts https://rewards.loyallia.com via its .env; development
# leaves it empty (same-origin requests are validated against the Host header).
_csrf_trusted = [o for o in config("CSRF_TRUSTED_ORIGINS", default="", cast=Csv()) if o]
if _csrf_trusted:
    CSRF_TRUSTED_ORIGINS = _csrf_trusted

# SECURITY HEADERS (enforced in production settings)

SECURE_BROWSER_XSS_FILTER = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "SAMEORIGIN"
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"


#
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"

# BUSINESS RULES CONFIGURATION
# Limits are DB-driven via SubscriptionPlan. These are fallback defaults.

TRIAL_DAYS = config("TRIAL_DAYS", default=5, cast=int)
GEO_PUSH_COOLDOWN_HOURS = config("GEO_PUSH_COOLDOWN_HOURS", default=4, cast=int)
GEO_FENCE_RADIUS_METERS = config("GEO_FENCE_RADIUS_METERS", default=100, cast=int)
TAX_RATE_ECUADOR = config("TAX_RATE_ECUADOR", default=0.15, cast=float)  # Ecuador IVA 15%

# GOOGLE OAUTH 2.0 (Social Login) Google Identity Services (GIS)

# Loyallia uses GIS (modern "Sign in with Google" button), NOT traditional
# OAuth 2.0 redirect flow. The frontend gets an ID token directly from Google
# and sends it to POST /api/v1/auth/google/login/ for verification.
#
# ENVIRONMENT SEPARATION:
# LOCAL DEV: Create a separate OAuth client for localhost:
# Authorized JS origins: http://localhost:3000
# Authorized redirect URIs: http://localhost:33905/api/v1/auth/google/callback/
# PRODUCTION: Use the live rewards.loyallia.com client:
# Authorized JS origins: https://rewards.loyallia.com
# Authorized redirect URIs: https://rewards.loyallia.com/api/v1/auth/google/callback/
#
# NEVER commit client_id/client_secret to any file. They live ONLY in Vault.
# Get credentials from: https://console.cloud.google.com/apis/credentials

GOOGLE_OAUTH_CLIENT_ID = get_secret("google_oauth_client_id", default="")
GOOGLE_OAUTH_CLIENT_SECRET = get_secret("google_oauth_client_secret", default="")
GOOGLE_OAUTH_REDIRECT_URI = config(
    "GOOGLE_OAUTH_REDIRECT_URI",
    default="http://localhost:33905/api/v1/auth/google/callback/",
)

APP_URL = config("APP_URL", default="http://localhost")
FRONTEND_URL = config("FRONTEND_URL", default="http://localhost:33906")

# AI CONFIGURATION (Wallet Pass Studio)
# Provider-agnostic settings loaded from Vault; editable via PlatformSetting.
#
# Loyallia Designer Engine transport (OpenAI-compatible provider, e.g. Xiaomi
# MiMo; models 'mimo-v2.6-flash' / 'mimo-v2.6-pro-ultraspeed'). Preferred over
# the legacy AI_* provider settings below, which stay as a working fallback
# until the Designer Engine credentials are provisioned in Vault. Missing
# configuration altogether degrades to the offline FallbackDesigner.

AI_DESIGNER_API_KEY = get_secret("ai_designer_api_key", default="")
AI_DESIGNER_BASE_URL = get_secret("ai_designer_base_url", default="")
AI_DESIGNER_MODEL = get_secret("ai_designer_model", default="mimo-v2.6-flash")

# Legacy AI provider transport (fallback while the Designer Engine
# credentials are not provisioned).
AI_API_KEY = get_secret("ai_api_key", default="")
AI_API_BASE_URL = get_secret("ai_api_base_url", default="https://api.groq.com/openai/v1")
AI_MODEL = get_secret("ai_model", default="openai/gpt-oss-120b")
_ai_max_tokens = get_secret("AI_MAX_TOKENS", default="4096")
AI_MAX_TOKENS = int(_ai_max_tokens) if _ai_max_tokens else 4096
AI_TEMPERATURE = config("AI_TEMPERATURE", default=0.7, cast=float)
_ai_timeout = get_secret("AI_TIMEOUT_SECONDS", default="30")
AI_TIMEOUT_SECONDS = int(_ai_timeout) if _ai_timeout else 30
_ai_cost = get_secret("ai_cost_per_1k_tokens", default="0.003")
AI_COST_PER_1K_TOKENS = decimal.Decimal(_ai_cost) if _ai_cost else decimal.Decimal("0.003")

# SENTRY Error Tracking (B-013)

SENTRY_DSN = str(config("SENTRY_DSN", default=""))
if SENTRY_DSN:
    import sentry_sdk
    from sentry_sdk.integrations.django import DjangoIntegration

    sentry_sdk.init(
        dsn=SENTRY_DSN,
        integrations=[DjangoIntegration()],
        traces_sample_rate=config("SENTRY_TRACES_SAMPLE_RATE", default=0.1, cast=float),
        send_default_pii=False,
        environment=str(config("SENTRY_ENVIRONMENT", default="production")),
    )

# LOGGING Structured JSON for production log aggregation (ELK / CloudWatch)

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": "{levelname} {asctime} {module} {process:d} {thread:d} {message}",
            "style": "{",
        },
        "json": {
            "()": "common.logging_utils.JsonFormatter",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "json" if not DEBUG else "verbose",
        },
    },
    "root": {
        "handlers": ["console"],
        "level": "INFO",
    },
    "loggers": {
        "django": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "django.db.backends": {
            "handlers": ["console"],
            "level": "WARNING",
            "propagate": False,
        },
        "celery": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "apps": {"handlers": ["console"], "level": "DEBUG", "propagate": False},
        "common.rate_limit": {
            "handlers": ["console"],
            "level": "WARNING",
            "propagate": False,
        },
    },
}

# ─── Rate limiting (common/rate_limit.py) ────────────────────────────────────
# All limits are settings, never inline magic numbers. Override via env.
RATE_LIMIT_WINDOW_SECONDS = config("RATE_LIMIT_WINDOW_SECONDS", default=60, cast=int)
RATE_LIMIT_LOGIN_MAX = config("RATE_LIMIT_LOGIN_MAX", default=60, cast=int)
RATE_LIMIT_REGISTER_MAX = config("RATE_LIMIT_REGISTER_MAX", default=10, cast=int)
RATE_LIMIT_PHONE_MAX = config("RATE_LIMIT_PHONE_MAX", default=30, cast=int)
RATE_LIMIT_WALLET_MAX = config("RATE_LIMIT_WALLET_MAX", default=120, cast=int)
RATE_LIMIT_GOOGLE_CONFIG_MAX = config("RATE_LIMIT_GOOGLE_CONFIG_MAX", default=200, cast=int)
RATE_LIMIT_GOOGLE_LOGIN_MAX = config("RATE_LIMIT_GOOGLE_LOGIN_MAX", default=60, cast=int)
RATE_LIMIT_SESSION_MAX = config("RATE_LIMIT_SESSION_MAX", default=200, cast=int)
RATE_LIMIT_AUTH_MAX = config("RATE_LIMIT_AUTH_MAX", default=60, cast=int)
RATE_LIMIT_ENROLL_MAX = config("RATE_LIMIT_ENROLL_MAX", default=60, cast=int)
RATE_LIMIT_SCANNER_MAX = config("RATE_LIMIT_SCANNER_MAX", default=120, cast=int)
RATE_LIMIT_ANALYTICS_MAX = config("RATE_LIMIT_ANALYTICS_MAX", default=60, cast=int)
RATE_LIMIT_NOTIFICATIONS_MAX = config("RATE_LIMIT_NOTIFICATIONS_MAX", default=30, cast=int)
RATE_LIMIT_ADMIN_MAX = config("RATE_LIMIT_ADMIN_MAX", default=60, cast=int)
RATE_LIMIT_UPLOAD_MAX = config("RATE_LIMIT_UPLOAD_MAX", default=20, cast=int)
RATE_LIMIT_WHATSAPP_MAX = config("RATE_LIMIT_WHATSAPP_MAX", default=30, cast=int)
RATE_LIMIT_AGENT_MAX = config("RATE_LIMIT_AGENT_MAX", default=30, cast=int)
RATE_LIMIT_AI_MAX = config("RATE_LIMIT_AI_MAX", default=10, cast=int)
RATE_LIMIT_WALLET_STUDIO_TEMPLATE_MAX = config("RATE_LIMIT_WALLET_STUDIO_TEMPLATE_MAX", default=30, cast=int)
RATE_LIMIT_WALLET_STUDIO_AI_MAX = config("RATE_LIMIT_WALLET_STUDIO_AI_MAX", default=10, cast=int)
RATE_LIMIT_WALLET_STUDIO_GENERATE_MAX = config("RATE_LIMIT_WALLET_STUDIO_GENERATE_MAX", default=5, cast=int)
RATE_LIMIT_API_MAX = config("RATE_LIMIT_API_MAX", default=400, cast=int)
RATE_LIMIT_CACHE_RETRY_SECONDS = config("RATE_LIMIT_CACHE_RETRY_SECONDS", default=5, cast=int)

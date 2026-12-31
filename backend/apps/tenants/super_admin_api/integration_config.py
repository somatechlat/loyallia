"""SuperAdmin integration metadata.

SEC: This module lists editable Vault keys and builds non-secret integration
status objects. It never returns raw secret values.
"""

import json
import os
import re
from datetime import UTC, datetime

from cryptography import x509
from cryptography.hazmat.primitives import serialization
from django.conf import settings
from ninja.errors import HttpError

from apps.tenants.super_admin_api.schemas import PlatformIntegrationOut
from common.vault import get_secret

ALLOWED_INTEGRATION_KEYS = {
    "google_wallet": [
        "google_wallet_enabled",
        "google_wallet_issuer_id",
        "google_service_account_json",
        "google_oauth_client_id",
        "google_oauth_client_secret",
    ],
    "apple_wallet": [
        "apple_wallet_enabled",
        "apple_pass_type_identifier",
        "apple_team_identifier",
        "apple_cert_pem",
        "apple_cert_key_pem",
        "apple_wwdr_cert_pem",
    ],
    "payment_gateway": [
        "payment_gateway_enabled",
        "payment_gateway_provider",
        "payment_gateway_login",
        "payment_gateway_tran_key",
        "payment_gateway_webhook_secret",
    ],
    "mailjet": [
        "mailjet_api_key",
        "mailjet_secret_key",
    ],
    "transactional_smtp": [
        "transactional_email_host",
        "transactional_email_port",
        "transactional_email_user",
        "transactional_email_password",
    ],
    "google_oauth": [
        "google_oauth_client_id",
        "google_oauth_client_secret",
    ],
    "whatsapp_bridge": [
        "whatsapp_bridge_url",
        "whatsapp_bridge_api_key",
    ],
    "twilio_sms": [
        "twilio_account_sid",
        "twilio_auth_token",
        "twilio_from_number",
    ],
    "twilio_verify": [
        "twilio_verify_enabled",
        "twilio_verify_service_sid",
        "twilio_verify_default_channel",
    ],
    "twilio_api_key": [
        "twilio_api_key_sid",
        "twilio_api_key_secret",
    ],
    "twilio_test": [
        "twilio_test_account_sid",
        "twilio_test_auth_token",
    ],
    "apple_nfc": [
        "apple_nfc_enabled",
        "apple_nfc_encryption_public_key",
    ],
    "ai_agent": [
        "ai_agent_base_url",
        "ai_agent_api_key",
        "ai_agent_data_base_url",
        "ai_agent_data_api_key",
    ],
    "backup_config": [
        "vault_thresholds",
        "backup_frequency",
        "backup_retention",
        "cron_hour",
        "system_mode",
    ],
    "odoo_crm": [
        "odoo_crm_enabled",
        "odoo_instance_url",
        "odoo_database",
        "odoo_api_username",
        "odoo_api_password",
        "odoo_webhook_secret",
    ],
}


def _truthy(value: str) -> bool:
    """Return True for common on/true values."""
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _present(key: str) -> bool:
    """Check Vault/env-backed presence without exposing the value."""
    return bool(get_secret(key, default="").strip())


def _normalize_pem(value: str) -> str:
    """Normalize PEM pasted with escaped newlines or as a single wrapped line."""
    normalized = value.strip().replace("\r\n", "\n").replace("\r", "\n")
    if "\\n" in normalized and "\n" not in normalized:
        normalized = normalized.replace("\\n", "\n")
    if "\n" in normalized:
        return normalized

    match = re.fullmatch(
        r"-----BEGIN ([A-Z0-9 ]+)-----\s+(.+?)\s+-----END \1-----",
        normalized,
    )
    if not match:
        return normalized

    label, body = match.groups()
    compact_body = re.sub(r"\s+", "", body)
    wrapped = "\n".join(compact_body[i : i + 64] for i in range(0, len(compact_body), 64))
    return f"-----BEGIN {label}-----\n{wrapped}\n-----END {label}-----"


def normalize_and_validate_vault_secret(key: str, value: str) -> str:
    """Validate high-risk wallet credentials before they are persisted."""
    normalized = value.strip()

    if key == "google_service_account_json":
        try:
            payload = json.loads(normalized)
        except json.JSONDecodeError as exc:
            raise HttpError(400, f"Invalid Google service account JSON: {exc}") from exc
        missing = [field for field in ("client_email", "private_key", "token_uri") if not payload.get(field)]
        if missing:
            raise HttpError(
                400,
                f"Google service account JSON missing field(s): {', '.join(missing)}",
            )
        return json.dumps(payload, separators=(",", ":"))

    if key in {"apple_cert_pem", "apple_cert_key_pem", "apple_wwdr_cert_pem"}:
        normalized = _normalize_pem(normalized)
        try:
            if key == "apple_cert_key_pem":
                serialization.load_pem_private_key(normalized.encode("utf-8"), password=None)
            else:
                x509.load_pem_x509_certificate(normalized.encode("utf-8"))
        except Exception as exc:
            raise HttpError(400, f"Invalid PEM value for {key}: {exc}") from exc
        return normalized

    if key in {
        "google_wallet_enabled",
        "apple_wallet_enabled",
        "payment_gateway_enabled",
        "apple_nfc_enabled",
        "twilio_verify_enabled",
    }:
        lowered = normalized.lower()
        if lowered not in {"true", "false"}:
            raise HttpError(400, f"{key} must be 'true' or 'false'")
        return lowered

    if key == "twilio_verify_service_sid":
        if not re.fullmatch(r"VA[a-fA-F0-9]{32}", normalized):
            raise HttpError(
                400,
                "Invalid Twilio Verify Service SID. Expected format: VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx (34 chars)",
            )
        return normalized

    if key == "twilio_verify_default_channel":
        valid_channels = {"sms", "whatsapp", "voice", "email", "push", "totp", "sna"}
        if normalized.lower() not in valid_channels:
            raise HttpError(
                400,
                f"Invalid Verify channel. Must be one of: {', '.join(sorted(valid_channels))}",
            )
        return normalized.lower()

    if key == "twilio_api_key_sid":
        if normalized and not re.fullmatch(r"SK[a-fA-F0-9]{32}", normalized):
            raise HttpError(
                400,
                "Invalid Twilio API Key SID. Expected format: SKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx (34 chars)",
            )
        return normalized

    if key == "twilio_test_account_sid":
        if normalized and not re.fullmatch(r"AC[a-fA-F0-9]{32}", normalized):
            raise HttpError(
                400,
                "Invalid Twilio Test Account SID. Expected format: ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx (34 chars)",
            )
        return normalized

    if key == "vault_thresholds":
        try:
            payload = json.loads(normalized)
        except json.JSONDecodeError as exc:
            raise HttpError(400, f"Invalid vault_thresholds JSON: {exc}") from exc
        if not isinstance(payload, dict):
            raise HttpError(400, "vault_thresholds must be a JSON object")
        return json.dumps(payload, separators=(",", ":"))

    if key == "backup_frequency":
        valid = {"daily", "15days", "weekly", "monthly"}
        if normalized.lower() not in valid:
            raise HttpError(400, f"backup_frequency must be one of: {', '.join(sorted(valid))}")
        return normalized.lower()

    if key == "backup_retention":
        try:
            val = int(normalized)
        except ValueError:
            raise HttpError(400, "backup_retention must be an integer (days)")
        if val < 1 or val > 365:
            raise HttpError(400, "backup_retention must be between 1 and 365")
        return str(val)

    if key == "cron_hour":
        try:
            val = int(normalized)
        except ValueError:
            raise HttpError(400, "cron_hour must be an integer (0-23)")
        if val < 0 or val > 23:
            raise HttpError(400, "cron_hour must be between 0 and 23")
        return str(val)

    if key == "system_mode":
        valid = {"production", "development"}
        if normalized.lower() not in valid:
            raise HttpError(400, f"system_mode must be one of: {', '.join(sorted(valid))}")
        return normalized.lower()

    if key == "odoo_crm_enabled":
        lowered = normalized.lower()
        if lowered not in {"true", "false"}:
            raise HttpError(400, "odoo_crm_enabled must be 'true' or 'false'")
        return lowered

    if key == "odoo_instance_url":
        if not re.match(r"^https://", normalized) and not re.match(r"^http://localhost", normalized):
            raise HttpError(
                400,
                "odoo_instance_url must use HTTPS (HTTP allowed only for localhost)",
            )
        return normalized.rstrip("/")

    if key == "odoo_database":
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9\-]{0,62}", normalized):
            raise HttpError(400, "odoo_database must be alphanumeric with hyphens, 1-63 characters")
        return normalized

    if key == "odoo_api_username":
        if "@" not in normalized:
            raise HttpError(400, "odoo_api_username must be a valid email address")
        return normalized.lower()

    if key == "odoo_api_password":
        if len(normalized) < 8:
            raise HttpError(400, "odoo_api_password must be at least 8 characters")
        return normalized

    if key == "odoo_webhook_secret":
        if len(normalized) < 32:
            raise HttpError(400, "odoo_webhook_secret must be at least 32 characters")
        return normalized

    if key == "ai_agent_base_url":
        # Base URL for the AI agent's HTTP API ({base}/api/api_message is
        # appended by the backend). Empty disables the integration.
        if not normalized:
            return ""
        if not re.fullmatch(r"https?://[A-Za-z0-9.\-]+(:\d{1,5})?/?", normalized):
            raise HttpError(
                400,
                "ai_agent_base_url must be an http(s) URL of the form http(s)://host[:port] (no path, no whitespace)",
            )
        return normalized.rstrip("/")

    if key == "ai_agent_api_key":
        # Empty clears the credential; otherwise opaque token charset only.
        if not normalized:
            return ""
        if not re.fullmatch(r"[A-Za-z0-9_.\-]{16,200}", normalized):
            raise HttpError(
                400,
                "ai_agent_api_key must be 16-200 characters of [A-Za-z0-9_.-] (no whitespace)",
            )
        return normalized

    if key == "ai_agent_data_base_url":
        # Base URL the agent's loyallia_data tool uses to call the Loyallia
        # Agent API (default inside the agent: http://api:8000). Empty lets
        # the runtime default apply.
        if not normalized:
            return ""
        if not re.fullmatch(r"https?://[A-Za-z0-9.\-]+(:\d{1,5})?/?", normalized):
            raise HttpError(
                400,
                "ai_agent_data_base_url must be an http(s) URL of the form http(s)://host[:port] (no path, no whitespace)",
            )
        return normalized.rstrip("/")

    if key == "ai_agent_data_api_key":
        # Tenant-scoped Loyallia Agent API key (lyl_...). Empty clears the
        # credential so the loyallia_data tool reports "not connected".
        if not normalized:
            return ""
        if not re.fullmatch(r"lyl_[A-Za-z0-9_\-]{16,196}", normalized):
            raise HttpError(
                400,
                "ai_agent_data_api_key must be a Loyallia Agent API key (lyl_ prefix, 20-200 characters of [A-Za-z0-9_-])",
            )
        return normalized

    if key == "transactional_email_host":
        # Dedicated system-SMTP host (e.g. smtp.gmail.com). Empty clears the
        # dedicated transport and falls back to the platform Mailjet pipe.
        if not normalized:
            return ""
        if not re.fullmatch(r"[A-Za-z0-9]([A-Za-z0-9.\-]*[A-Za-z0-9])?", normalized):
            raise HttpError(
                400,
                "transactional_email_host must be a bare hostname (e.g. smtp.gmail.com), no scheme or path",
            )
        return normalized.lower()

    if key == "transactional_email_port":
        if not normalized:
            return ""
        try:
            val = int(normalized)
        except ValueError:
            raise HttpError(400, "transactional_email_port must be an integer (1-65535)") from None
        if val < 1 or val > 65535:
            raise HttpError(400, "transactional_email_port must be between 1 and 65535")
        return str(val)

    if key == "transactional_email_user":
        # SMTP username — for Gmail it is the full address of the Google
        # account that owns the system sender.
        if not normalized:
            return ""
        if len(normalized) > 254 or any(c.isspace() for c in normalized):
            raise HttpError(400, "transactional_email_user must be at most 254 characters without whitespace")
        return normalized

    if key == "transactional_email_password":
        # Google App Passwords are shown grouped ("abcd efgh ijkl mnop");
        # strip the cosmetic spaces when the compacted value is exactly a
        # 16-char app password. Any other password is kept verbatim.
        if not normalized:
            return ""
        compact = re.sub(r"\s+", "", normalized)
        if re.fullmatch(r"[A-Za-z0-9]{16}", compact):
            return compact
        if len(compact) < 8:
            raise HttpError(400, "transactional_email_password must be at least 8 characters")
        return normalized

    return normalized


BACKUP_BASE = "/var/backups/loyallia"


def _latest_backup(subdir: str, pattern: str) -> dict:
    """Return diagnostics for the latest backup in a subdirectory."""
    path = os.path.join(BACKUP_BASE, subdir)
    if not os.path.isdir(path):
        return {"latest": None, "age_hours": None, "size_bytes": None}
    try:
        files = [f for f in os.listdir(path) if f.startswith(pattern)]
        if not files:
            return {"latest": None, "age_hours": None, "size_bytes": None}
        files.sort(reverse=True)
        latest = files[0]
        full = os.path.join(path, latest)
        mtime = os.path.getmtime(full)
        age = (datetime.now(UTC).timestamp() - mtime) / 3600
        return {
            "latest": latest,
            "age_hours": round(age, 1),
            "size_bytes": os.path.getsize(full),
        }
    except (OSError, PermissionError):
        return {"latest": None, "age_hours": None, "size_bytes": None}


def _get_backup_diagnostics() -> dict:
    """Scan backup directories and return a summary."""
    components = ["pg", "redis", "vault", "minio", "certs", "env"]
    patterns = {
        "pg": "loyallia_pg_",
        "redis": "loyallia_redis_",
        "vault": "loyallia_vault_secrets_",
        "minio": "loyallia_minio_",
        "certs": "loyallia_certs_",
        "env": "loyallia_env_",
    }
    result = {}
    for comp in components:
        result[comp] = _latest_backup(comp, patterns[comp])
    return result


def additional_integrations() -> list[PlatformIntegrationOut]:
    """Return non-secret status for integrations beyond wallet/payment/email."""
    from common.platform_config import get_platform_config

    whatsapp_url = get_platform_config(
        "whatsapp_bridge_url",
        getattr(settings, "WHATSAPP_BRIDGE_URL", ""),
    )
    ai_agent_base_url = get_secret(
        "ai_agent_base_url",
        default=getattr(settings, "AI_AGENT_BASE_URL", ""),
    )
    whatsapp_key_present = _present("whatsapp_bridge_api_key")
    twilio_test_mode = getattr(settings, "TWILIO_USE_TEST_MODE", False)
    # When test mode is ON, check test credentials. Otherwise check live credentials.
    if twilio_test_mode:
        twilio_sid_present = _present("twilio_test_account_sid")
        twilio_token_present = _present("twilio_test_auth_token")
        twilio_from_present = True  # Test mode doesn't require a from_number
    else:
        twilio_sid_present = _present("twilio_account_sid")
        twilio_token_present = _present("twilio_auth_token")
        twilio_from_present = _present("twilio_from_number")
    verify_enabled = _truthy(get_secret("twilio_verify_enabled", default="false"))
    verify_sid_present = _present("twilio_verify_service_sid")
    api_key_sid_present = _present("twilio_api_key_sid")
    api_key_secret_present = _present("twilio_api_key_secret")
    test_sid_present = _present("twilio_test_account_sid")
    test_token_present = _present("twilio_test_auth_token")
    apple_nfc_enabled = _truthy(get_secret("apple_nfc_enabled", default="false"))
    apple_nfc_key_present = _present("apple_nfc_encryption_public_key")
    ai_agent_key_present = _present("ai_agent_api_key")
    ai_agent_data_api_key_present = _present("ai_agent_data_api_key")
    ai_agent_data_base_url = get_secret("ai_agent_data_base_url", default="")

    backup_diagnostics = _get_backup_diagnostics()

    return [
        PlatformIntegrationOut(
            key="whatsapp_bridge",
            name="WhatsApp Bridge",
            enabled=bool(whatsapp_url),
            configured=whatsapp_key_present,
            status="configured" if whatsapp_key_present else "missing_credentials",
            detail=("Bridge endpoint configured" if whatsapp_url else "Bridge endpoint missing"),
            diagnostics={
                "endpoint_present": bool(whatsapp_url),
                "api_key_present": whatsapp_key_present,
            },
            preview_values={
                "whatsapp_bridge_url": whatsapp_url,
            },
        ),
        PlatformIntegrationOut(
            key="twilio_sms",
            name="Twilio SMS",
            enabled=twilio_sid_present or twilio_token_present or twilio_from_present,
            configured=twilio_sid_present and twilio_token_present and twilio_from_present,
            status=(
                "configured"
                if twilio_sid_present and twilio_token_present and twilio_from_present
                else "missing_credentials"
            ),
            detail="SMS campaign delivery via Twilio",
            diagnostics={
                "account_sid_present": twilio_sid_present,
                "auth_token_present": twilio_token_present,
                "from_number_present": twilio_from_present,
                "use_test_mode": twilio_test_mode,
            },
            preview_values={
                "twilio_account_sid": get_secret("twilio_account_sid", default=""),
                "twilio_from_number": get_secret("twilio_from_number", default=""),
                "twilio_use_test_mode": ("true" if getattr(settings, "TWILIO_USE_TEST_MODE", False) else "false"),
            },
        ),
        PlatformIntegrationOut(
            key="twilio_verify",
            name="Twilio Verify",
            enabled=verify_enabled,
            configured=verify_sid_present,
            status="configured" if verify_sid_present else "missing_credentials",
            detail="Multi-channel OTP verification via Twilio Verify v2",
            diagnostics={
                "verify_enabled": verify_enabled,
                "service_sid_present": verify_sid_present,
                "default_channel": get_secret("twilio_verify_default_channel", default="sms"),
            },
            preview_values={
                "twilio_verify_enabled": "true" if verify_enabled else "false",
                "twilio_verify_service_sid": get_secret("twilio_verify_service_sid", default=""),
                "twilio_verify_default_channel": get_secret("twilio_verify_default_channel", default="sms"),
            },
        ),
        PlatformIntegrationOut(
            key="twilio_api_key",
            name="Twilio API Key",
            enabled=api_key_sid_present,
            configured=api_key_sid_present and api_key_secret_present,
            status=("configured" if (api_key_sid_present and api_key_secret_present) else "missing_credentials"),
            detail="Alternative authentication for Twilio (API Key vs Auth Token)",
            diagnostics={
                "api_key_sid_present": api_key_sid_present,
                "api_key_secret_present": api_key_secret_present,
            },
            preview_values={
                "twilio_api_key_sid": get_secret("twilio_api_key_sid", default=""),
            },
        ),
        PlatformIntegrationOut(
            key="twilio_test",
            name="Twilio Test Credentials",
            enabled=test_sid_present,
            configured=test_sid_present and test_token_present,
            status=("configured" if (test_sid_present and test_token_present) else "missing_credentials"),
            detail="Test Account SID + Auth Token for safe sandbox testing",
            diagnostics={
                "test_account_sid_present": test_sid_present,
                "test_auth_token_present": test_token_present,
            },
            preview_values={
                "twilio_test_account_sid": get_secret("twilio_test_account_sid", default=""),
            },
        ),
        PlatformIntegrationOut(
            key="apple_nfc",
            name="Apple NFC",
            enabled=apple_nfc_enabled,
            configured=(not apple_nfc_enabled) or apple_nfc_key_present,
            status=("configured" if (not apple_nfc_enabled) or apple_nfc_key_present else "missing_credentials"),
            detail="Optional Apple Wallet NFC payload encryption",
            diagnostics={
                "enabled": apple_nfc_enabled,
                "public_key_present": apple_nfc_key_present,
            },
            preview_values={
                "apple_nfc_enabled": "true" if apple_nfc_enabled else "false",
            },
        ),
        PlatformIntegrationOut(
            key="ai_agent",
            name="AI Agent",
            enabled=bool(ai_agent_base_url),
            configured=ai_agent_key_present,
            status="configured" if ai_agent_key_present else "missing_credentials",
            detail=("AI Agent endpoint configured" if ai_agent_base_url else "AI Agent endpoint missing"),
            diagnostics={
                "endpoint_present": bool(ai_agent_base_url),
                "api_key_present": ai_agent_key_present,
                "data_api_key_present": ai_agent_data_api_key_present,
                "data_endpoint_present": bool(ai_agent_data_base_url),
            },
            preview_values={
                "ai_agent_base_url": ai_agent_base_url,
                "ai_agent_data_base_url": ai_agent_data_base_url,
            },
        ),
        PlatformIntegrationOut(
            key="backup_config",
            name="Backup & Disaster Recovery",
            enabled=True,
            configured=True,
            status="active",
            detail="Host-level encrypted backups via age",
            diagnostics=backup_diagnostics,
            preview_values={
                "system_mode": get_secret("system_mode", default="development"),
                "backup_frequency": get_secret("backup_frequency", default="15days"),
                "backup_retention": get_secret("backup_retention", default="31"),
                "cron_hour": get_secret("cron_hour", default="5"),
            },
        ),
        PlatformIntegrationOut(
            key="odoo_crm",
            name="Odoo CRM",
            enabled=_truthy(get_secret("odoo_crm_enabled", default="false")),
            configured=_present("odoo_instance_url") and _present("odoo_api_password"),
            status=(
                "configured"
                if _present("odoo_instance_url") and _present("odoo_api_password")
                else "missing_credentials"
            ),
            detail=(
                "CRM integration active"
                if _present("odoo_instance_url") and _present("odoo_api_password")
                else "Odoo instance credentials not configured"
            ),
            diagnostics={
                "enabled": _truthy(get_secret("odoo_crm_enabled", default="false")),
                "instance_url_present": _present("odoo_instance_url"),
                "database_present": _present("odoo_database"),
                "username_present": _present("odoo_api_username"),
                "password_present": _present("odoo_api_password"),
                "webhook_secret_present": _present("odoo_webhook_secret"),
            },
            preview_values={
                "odoo_crm_enabled": get_secret("odoo_crm_enabled", default="false"),
                "odoo_instance_url": get_secret("odoo_instance_url", default=""),
                "odoo_database": get_secret("odoo_database", default=""),
                "odoo_api_username": get_secret("odoo_api_username", default=""),
            },
        ),
    ]

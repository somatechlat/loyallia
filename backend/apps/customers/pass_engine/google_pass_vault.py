"""
Google Wallet credentials (Vault) loading and diagnostics.

Split from google_pass.py to keep modules within the 650-line rule. All
secrets stay in Vault — this module only reads and validates their shape.
"""

import json
import logging
from typing import Any

from common.messages import get_message

logger = logging.getLogger(__name__)


def _load_service_account() -> dict | None:
    """
    Load Google Service Account JSON from Vault.
    Returns None if secret is not found or is invalid.
    """
    from common.vault import get_secret

    try:
        # Fetching directly from Vault as a JSON string
        sa_json_str = get_secret("google_service_account_json", strict=True)
        if not sa_json_str:
            return None

        sa_data = json.loads(sa_json_str)
        if sa_data and "private_key" in sa_data and "client_email" in sa_data:
            return sa_data

        logger.warning("Google Service Account JSON in Vault is missing required fields")
        return None
    except Exception as exc:
        logger.error("Failed to load Google Service Account from Vault: %s", exc)
        return None


def get_google_wallet_diagnostics() -> dict:
    """Return diagnostic info about Google Wallet configuration (no secrets exposed)."""
    from common.vault import get_secret

    diagnostics: dict[str, Any] = {
        "enabled": False,
        "issuer_id_present": False,
        "service_account_present": False,
        "service_account_valid_json": False,
        "service_account_has_required_fields": False,
        "errors": [],
    }

    enabled = get_secret("google_wallet_enabled", default="false")
    diagnostics["enabled"] = enabled.strip().lower() in {"1", "true", "yes", "on"}

    issuer_id = get_secret("google_wallet_issuer_id", default="")
    diagnostics["issuer_id_present"] = bool(issuer_id and issuer_id not in ("", "n/a", "dummy_issuer_id"))
    if not diagnostics["issuer_id_present"]:
        diagnostics["errors"].append(get_message("WALLET_DIAG_MISSING_ISSUER_ID"))

    sa_json_str = get_secret("google_service_account_json", default="")
    diagnostics["service_account_present"] = bool(sa_json_str)
    if not diagnostics["service_account_present"]:
        diagnostics["errors"].append(get_message("WALLET_DIAG_MISSING_SERVICE_ACCOUNT"))
        return diagnostics

    try:
        sa_data = json.loads(sa_json_str)
        diagnostics["service_account_valid_json"] = True
    except json.JSONDecodeError as exc:
        diagnostics["errors"].append(get_message("WALLET_DIAG_INVALID_JSON", detail=str(exc)))
        return diagnostics

    has_private_key = "private_key" in sa_data and bool(sa_data["private_key"])
    has_client_email = "client_email" in sa_data and bool(sa_data["client_email"])
    diagnostics["service_account_has_required_fields"] = has_private_key and has_client_email
    if not diagnostics["service_account_has_required_fields"]:
        missing = []
        if not has_private_key:
            missing.append("private_key")
        if not has_client_email:
            missing.append("client_email")
        diagnostics["errors"].append(get_message("WALLET_DIAG_MISSING_FIELDS", fields=", ".join(missing)))

    return diagnostics

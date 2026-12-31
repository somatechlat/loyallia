"""Loyallia data tool — read-only tenant data from the Loyallia Agent API.

Configuration (never committed):
  Vault (source of truth, editable in Sys Admin -> AI Agent):
    ai_agent_data_api_key   tenant lyl_ key for /api/v1/agent/*
    ai_agent_data_base_url  Django API base URL
  Environment fallback (exported by loyallia-entrypoint.sh at boot):
    LOYALLIA_AGENT_API_KEY, LOYALLIA_API_BASE_URL

The Vault document is re-read at call time with a short cache, so a Sys Admin
change to the key or URL applies without restarting the agent.

The key is tenant-scoped by the Loyallia Agent API. When no key is present
the tool reports "not connected" and never returns fake data.
"""

import asyncio
import json
import os
import ssl
import time
from urllib import error, request

from helpers.tool import Response, Tool

ALLOWED_ACTIONS = {
    "context": "/api/v1/agent/context/",
    "customers_summary": "/api/v1/agent/customers/summary/",
    "programs": "/api/v1/agent/programs/",
    "analytics_overview": "/api/v1/agent/analytics/overview/",
    "transactions_recent": "/api/v1/agent/transactions/recent/",
}
DEFAULT_BASE_URL = "http://api:8000"
TIMEOUT_SECONDS = 20
MAX_RESPONSE_CHARS = 8000
VAULT_CACHE_TTL = 30

_vault_cache: dict = {}
_vault_fetched_at: float = 0.0


def _vault_field(name: str) -> str:
    """Read one field from the Vault KV v2 document (short cache).

    Returns "" when Vault is not configured or unreachable, so callers fall
    back to the boot-time environment values.
    """
    global _vault_cache, _vault_fetched_at
    now = time.monotonic()
    if _vault_cache and (now - _vault_fetched_at) < VAULT_CACHE_TTL:
        return str(_vault_cache.get(name) or "")

    addr = os.environ.get("VAULT_ADDR", "").rstrip("/")
    token_file = os.environ.get("VAULT_TOKEN_FILE", "")
    if not addr or not token_file:
        return ""
    try:
        with open(token_file, encoding="utf-8") as fh:
            token = fh.read().strip()
    except OSError:
        return ""
    if not token:
        return ""

    secret_path = os.environ.get("VAULT_SECRET_PATH", "secret/data/loyallia/development")
    ca_cert = os.environ.get("VAULT_CACERT", "/run/loyallia-vault/ca.crt")
    ctx = ssl.create_default_context()
    if os.path.isfile(ca_cert):
        ctx.load_verify_locations(ca_cert)

    req = request.Request(
        f"{addr}/v1/{secret_path}",
        headers={"X-Vault-Token": token},
    )
    try:
        with request.urlopen(req, timeout=5, context=ctx) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except Exception:
        return ""
    data = (payload.get("data") or {}).get("data") or {}
    if isinstance(data, dict):
        _vault_cache = data
        _vault_fetched_at = now
    return str(_vault_cache.get(name) or "")


def _resolve_config():
    """Return (api_key, base_url): Vault first, boot-time env as fallback."""
    api_key = _vault_field("ai_agent_data_api_key").strip() or os.environ.get(
        "LOYALLIA_AGENT_API_KEY", ""
    ).strip()
    base_url = _vault_field("ai_agent_data_base_url").strip().rstrip("/") or os.environ.get(
        "LOYALLIA_API_BASE_URL", DEFAULT_BASE_URL
    ).rstrip("/")
    return api_key, base_url


class LoyalliaData(Tool):
    async def execute(self, **kwargs):
        action = str(kwargs.get("action") or "").strip()
        if action not in ALLOWED_ACTIONS:
            return Response(
                message="Unknown action. Use one of: " + ", ".join(sorted(ALLOWED_ACTIONS)),
                break_loop=False,
            )

        api_key, base_url = await asyncio.to_thread(_resolve_config)
        if not api_key:
            return Response(
                message=(
                    "Loyallia data is not connected: the agent runtime has no Loyallia "
                    "API key. Tell the user the data tool is not configured. Do not "
                    "invent data."
                ),
                break_loop=False,
            )

        url = base_url + ALLOWED_ACTIONS[action]
        try:
            body = await asyncio.to_thread(self._get, url, api_key)
        except Exception as exc:
            return Response(
                message=f"Loyallia data request failed: {exc.__class__.__name__}",
                break_loop=False,
            )
        return Response(message=body[:MAX_RESPONSE_CHARS], break_loop=False)

    @staticmethod
    def _get(url: str, api_key: str) -> str:
        req = request.Request(
            url,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Accept": "application/json",
            },
        )
        try:
            with request.urlopen(req, timeout=TIMEOUT_SECONDS) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
        except error.HTTPError as exc:
            raise RuntimeError(f"HTTP {exc.code}") from exc
        except error.URLError as exc:
            raise RuntimeError("backend unreachable") from exc
        try:
            data = json.loads(raw)
        except ValueError:
            return raw
        return json.dumps(data, ensure_ascii=False, indent=2)

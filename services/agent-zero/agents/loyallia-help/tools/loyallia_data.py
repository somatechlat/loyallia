"""Loyallia data tool — read-only tenant data from the Loyallia Agent API.

Configuration (runtime environment, never committed):
  LOYALLIA_API_BASE_URL   Django API base URL (default http://api:8000)
  LOYALLIA_AGENT_API_KEY  Bearer key for /api/v1/agent/* (lyl_...)

The key is tenant-scoped by the Loyallia Agent API. When the key is absent
the tool reports "not connected" and never returns fake data.
"""

import asyncio
import json
import os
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


class LoyalliaData(Tool):
    async def execute(self, **kwargs):
        action = str(kwargs.get("action") or "").strip()
        if action not in ALLOWED_ACTIONS:
            return Response(
                message="Unknown action. Use one of: " + ", ".join(sorted(ALLOWED_ACTIONS)),
                break_loop=False,
            )

        base_url = os.environ.get("LOYALLIA_API_BASE_URL", DEFAULT_BASE_URL).rstrip("/")
        api_key = os.environ.get("LOYALLIA_AGENT_API_KEY", "").strip()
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

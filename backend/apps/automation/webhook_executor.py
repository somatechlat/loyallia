"""
Loyallia Automation Webhook Executor
Extracted from engine.py to keep files under 650 lines.

Security (audit MEDIUM-7):
  - The target URL is SSRF-validated (HTTPS only, public IPs) before dispatch.
  - Redirects are followed manually with a hop cap; every hop is re-validated
    so a public URL cannot bounce the request into a private network.
  - Tenant-supplied headers pass a denylist: framing/routing headers (Host,
    Content-Length, Transfer-Encoding, ...) cannot be set on outbound calls.
"""

import logging
from urllib.parse import urljoin

import requests
from django.conf import settings
from django.utils import timezone

from common.url_validator import SSRFError, validate_external_url

logger = logging.getLogger(__name__)

# Headers a tenant must never set on an outbound webhook. They control how the
# request is framed or routed (request smuggling, vhost rerouting, connection
# hijacking); requests/urllib3 own them.
BLOCKED_OUTBOUND_HEADERS = frozenset(
    {
        "host",
        "content-length",
        "transfer-encoding",
        "connection",
        "upgrade",
        "expect",
        "keep-alive",
        "te",
        "trailer",
        "proxy-authorization",
    }
)

# Redirect following is manual and capped: the default requests behaviour
# re-issues to whatever Location says, which is a classic SSRF bypass.
MAX_REDIRECT_HOPS = 3
REDIRECT_STATUS_CODES = (301, 302, 303, 307, 308)


def _safe_custom_headers(raw) -> dict:
    """Filter tenant-supplied headers through the outbound denylist."""
    headers: dict = {}
    if not isinstance(raw, dict):
        return headers
    for key, value in raw.items():
        name = str(key)
        if name.lower() in BLOCKED_OUTBOUND_HEADERS:
            logger.warning("Blocked unsafe webhook header %r (outbound denylist)", name)
            continue
        headers[name] = value
    return headers


def _post_with_safe_redirects(url: str, payload: dict, headers: dict, timeout: int) -> requests.Response:
    """POST to ``url`` following redirects manually, re-validating every hop.

    Each redirect target goes through the same SSRF validation as the initial
    URL and the hop count is capped; the request body is re-sent on each hop
    so the webhook payload is delivered to the final target. Raises
    ``SSRFError`` if a hop points at a blocked target and
    ``requests.RequestException`` if the hop cap is exceeded.
    """
    current_url = url
    for _hop in range(MAX_REDIRECT_HOPS + 1):
        response = requests.post(
            current_url,
            json=payload,
            headers=headers,
            timeout=timeout,
            allow_redirects=False,
        )
        if response.status_code not in REDIRECT_STATUS_CODES:
            return response
        location = response.headers.get("Location")
        if not location:
            return response
        response.close()
        # Re-validate every hop: a public URL must not be able to bounce the
        # request into loopback/RFC1918/metadata space.
        current_url = validate_external_url(urljoin(current_url, location), allow_http=False)
    raise requests.RequestException(f"Webhook exceeded {MAX_REDIRECT_HOPS} redirect hops: {url}")


def execute_trigger_webhook(automation, customer, context) -> bool:
    """Trigger a webhook with automation context.

    Sends tenant_id, rule_id, customer_id, trigger type and timestamp.
    """
    webhook_url = automation.action_config.get("webhook_url")
    if not webhook_url:
        logger.warning("No webhook URL configured for automation %s", automation.id)
        return False

    try:
        webhook_url = validate_external_url(webhook_url, allow_http=False)
    except SSRFError as e:
        logger.error(
            "Webhook URL blocked (SSRF): %s (automation=%s) - %s",
            webhook_url,
            automation.id,
            str(e),
        )
        return False

    payload = {
        "tenant_id": str(getattr(automation, "tenant_id", None)),
        "automation_id": str(automation.id),
        "automation_name": automation.name,
        "customer_id": str(customer.id),
        "customer_name": f"{customer.first_name} {customer.last_name}".strip(),
        "customer_email": getattr(customer, "email", None),
        "customer_phone": getattr(customer, "phone", None),
        "trigger": automation.trigger,
        "trigger_config": automation.trigger_config,
        "timestamp": timezone.now().isoformat(),
        "context": {k: v for k, v in (context or {}).items() if not str(k).startswith("_")},
    }

    try:
        headers = {"Content-Type": "application/json"}
        # Support custom headers from action_config (denylist-filtered).
        headers.update(_safe_custom_headers(automation.action_config.get("headers", {})))

        response = _post_with_safe_redirects(
            webhook_url,
            payload,
            headers,
            timeout=settings.HTTP_TIMEOUT_AUTOMATION_WEBHOOK,
        )
        response.raise_for_status()
        logger.info(
            "Webhook triggered successfully: %s (automation=%s, customer=%s, status=%d)",
            webhook_url,
            automation.id,
            customer.id,
            response.status_code,
        )
        return True
    except requests.exceptions.Timeout:
        logger.error(
            "Webhook timeout: %s (automation=%s, customer=%s)",
            webhook_url,
            automation.id,
            customer.id,
        )
        return False
    except SSRFError as e:
        logger.error(
            "Webhook redirect target blocked (SSRF): %s (automation=%s, customer=%s) - %s",
            webhook_url,
            automation.id,
            customer.id,
            str(e),
        )
        return False
    except requests.RequestException as e:
        logger.error(
            "Webhook trigger failed: %s (automation=%s, customer=%s) - %s",
            webhook_url,
            automation.id,
            customer.id,
            str(e),
        )
        return False

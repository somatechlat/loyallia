"""Mailjet webhook event processing for email campaign delivery tracking.

Inbound endpoint: POST /api/v1/webhooks/mailjet/ (mounted at API root by
``apps/api/router.py`` so the shared ``/api/v1/`` rate budget applies instead
of the much smaller ``/api/v1/notifications/`` one).

Mailjet's Event API authenticates callbacks with HTTP Basic credentials
embedded in the registered callback URL (their documented scheme: "a secure
(HTTPS) URL in combination with a basic authentication"). Mailjet does NOT
send an HMAC signature header — the official SDK states the Event API
"natively authenticates webhook callback URLs over HTTPS + HTTP Basic Auth".

Payload shapes (both accepted):
  * Version 1 — a single JSON event object
  * Version 2 — a JSON array of event objects (grouped, max once per second)
"""

import base64
import hmac
import json
import logging
from typing import Any

from django.http import HttpRequest
from django.utils import timezone
from ninja.errors import HttpError

from apps.notifications.models import CampaignDeliveryLog, CampaignRun, DeliveryStatus
from common.messages import get_message
from common.vault import get_secret

logger = logging.getLogger(__name__)

# Fixed username half of the Basic credentials in the callback URL
# (https://mailjet:<mailjet_webhook_secret>@rewards.loyallia.com/...).
# The password is a dedicated Vault secret — never the API key pair, which
# would grant full API access to anyone who sees the registered URL.
_MAILJET_WEBHOOK_USER = "mailjet"

# Lifecycle ranking so late/out-of-order webhook events never downgrade a log.
_STATUS_RANK = {
    DeliveryStatus.QUEUED: 0,
    DeliveryStatus.SENT: 1,
    DeliveryStatus.DELIVERED: 2,
    DeliveryStatus.READ: 3,
    DeliveryStatus.FAILED: 4,
    DeliveryStatus.BOUNCED: 4,
}


def _update_campaign_run_counters(campaign_run: CampaignRun) -> None:
    """Recalculate aggregate counters from delivery logs.

    Called after webhook events update individual logs.
    """
    logs = CampaignDeliveryLog.objects.filter(campaign_run=campaign_run)
    campaign_run.delivered_count = logs.filter(status__in=(DeliveryStatus.DELIVERED, DeliveryStatus.READ)).count()
    campaign_run.read_count = logs.filter(status=DeliveryStatus.READ).count()
    campaign_run.failed_count = logs.filter(status__in=(DeliveryStatus.FAILED, DeliveryStatus.BOUNCED)).count()
    campaign_run.save(update_fields=["delivered_count", "read_count", "failed_count", "updated_at"])


def _candidate_message_ids(event: dict[str, Any]) -> list[str]:
    """Extract every provider identifier that may map to external_message_id.

    Mailjet sends different identifiers depending on event type:
    - CustomID: value of the X-MJ-CustomID header we set at send time.
    - Message_GUID: the Message-ID header (usually without angle brackets).
    - MessageID: Mailjet's internal numeric id (fallback only).
    """
    candidates: list[str] = []

    custom_id = event.get("CustomID") or event.get("custom_id") or ""
    if custom_id:
        candidates.append(str(custom_id).strip().strip("<>"))

    message_guid = event.get("Message_GUID") or event.get("MessageIDHeader") or ""
    if message_guid:
        stripped = str(message_guid).strip().strip("<>")
        candidates.append(stripped)
        if "@" in stripped:
            candidates.append(stripped.split("@", 1)[0])

    mailjet_id = event.get("MessageID") or ""
    if mailjet_id:
        candidates.append(str(mailjet_id).strip())

    # Preserve order while removing duplicates.
    seen: set[str] = set()
    ordered: list[str] = []
    for item in candidates:
        if item and item not in seen:
            seen.add(item)
            ordered.append(item)
    return ordered


def _resolve_delivery_log(event: dict[str, Any]) -> CampaignDeliveryLog | None:
    """Find the CampaignDeliveryLog for a Mailjet event via any known id."""
    for candidate in _candidate_message_ids(event):
        log = CampaignDeliveryLog.objects.filter(external_message_id=candidate).select_related("campaign_run").first()
        if log:
            return log
    return None


def _apply_event(log: CampaignDeliveryLog, event_type: str, event: dict[str, Any]) -> bool:
    """Apply a single Mailjet event to a delivery log. Returns True if changed.

    Event → DeliveryStatus mapping:
      sent      → SENT      (+ sent_at)
      delivered → DELIVERED (+ delivered_at)
      open      → READ      (+ read_at)
      click     → READ      (+ read_at, implies open)
      bounce/*  → BOUNCED   (+ failed_at)
    """
    now = timezone.now()
    updated_fields: list[str] = []

    if event_type == "sent":
        if _STATUS_RANK.get(log.status, 0) <= _STATUS_RANK[DeliveryStatus.SENT]:
            log.status = DeliveryStatus.SENT
            updated_fields.append("status")
        if not log.sent_at:
            log.sent_at = now
            updated_fields.append("sent_at")

    elif event_type == "delivered":
        if _STATUS_RANK.get(log.status, 0) <= _STATUS_RANK[DeliveryStatus.DELIVERED]:
            log.status = DeliveryStatus.DELIVERED
            updated_fields.append("status")
        if not log.sent_at:
            log.sent_at = now
            updated_fields.append("sent_at")
        if not log.delivered_at:
            log.delivered_at = now
            updated_fields.append("delivered_at")

    elif event_type in ("open", "opened", "click"):
        log.status = DeliveryStatus.READ
        updated_fields.append("status")
        if not log.sent_at:
            log.sent_at = now
            updated_fields.append("sent_at")
        if not log.delivered_at:
            log.delivered_at = now
            updated_fields.append("delivered_at")
        if not log.read_at:
            log.read_at = now
            updated_fields.append("read_at")

    elif event_type in ("bounce", "blocked", "spam", "unsub"):
        log.status = DeliveryStatus.BOUNCED
        updated_fields.append("status")
        if not log.failed_at:
            log.failed_at = now
            updated_fields.append("failed_at")
        log.error_code = event_type
        updated_fields.append("error_code")
        log.error_message = (event.get("error", "") or event.get("error_related_to", "") or event_type)[:500]
        updated_fields.append("error_message")

    else:
        logger.debug("Unknown Mailjet event type: %s", event_type)
        return False

    if not updated_fields:
        return False

    log.save(update_fields=updated_fields)
    return True


def process_mailjet_event(event: dict[str, Any]) -> bool:
    """Process a single Mailjet event and update delivery log.

    Returns True if a matching log was found and updated.
    """
    event_type = str(event.get("event", "")).lower()
    log = _resolve_delivery_log(event)
    if not log:
        return False

    try:
        changed = _apply_event(log, event_type, event)
        if changed and log.campaign_run:
            _update_campaign_run_counters(log.campaign_run)
        return changed
    except Exception as e:
        logger.error("Error processing mailjet webhook for event %s: %s", event_type, e)
        return False


def _has_valid_basic_auth(request: HttpRequest, secret: str) -> bool:
    """Check ``Authorization: Basic <base64(mailjet:secret)>`` in constant time."""
    header = request.META.get("HTTP_AUTHORIZATION", "")
    if header[:6].lower() != "basic ":
        return False
    try:
        # binascii.Error (bad padding) and UnicodeDecodeError both subclass
        # ValueError, so one except clause covers every malformed credential.
        decoded = base64.b64decode(header[6:].strip()).decode("utf-8")
    except ValueError:
        return False
    expected = f"{_MAILJET_WEBHOOK_USER}:{secret}"
    return hmac.compare_digest(decoded.encode("utf-8"), expected.encode("utf-8"))


def mailjet_webhook(request: HttpRequest) -> dict[str, Any]:
    """Receive Mailjet Event API callbacks and update campaign delivery logs.

    Registered on the API root (``/api/v1/webhooks/mailjet/``) by
    ``apps/api/router.py``. Returns 200 for every authenticated, well-formed
    payload — including events with no matching delivery log — so Mailjet
    never enters its 30s/24h retry loop for data we deliberately ignore.
    """
    secret = get_secret("mailjet_webhook_secret", default="")
    if not secret:
        logger.error("Mailjet webhook rejected: mailjet_webhook_secret not configured in Vault")
        raise HttpError(503, get_message("WEBHOOK_NOT_CONFIGURED"))

    if not _has_valid_basic_auth(request, secret):
        logger.warning(
            "Mailjet webhook rejected: missing or invalid basic auth (ip=%s)",
            request.META.get("REMOTE_ADDR", "unknown"),
        )
        raise HttpError(401, get_message("WEBHOOK_UNAUTHORIZED"))

    try:
        payload = json.loads(request.body or b"")
    except ValueError:
        logger.warning("Mailjet webhook rejected: malformed JSON payload")
        raise HttpError(400, get_message("WEBHOOK_INVALID_PAYLOAD")) from None

    events = payload if isinstance(payload, list) else [payload]
    processed = 0
    for event in events:
        if isinstance(event, dict) and process_mailjet_event(event):
            processed += 1

    logger.info(
        "Mailjet webhook: %d event(s) received, %d matched a delivery log",
        len(events),
        processed,
    )
    return {"success": True, "processed": processed}

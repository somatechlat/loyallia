# Notifications

Multi-channel messaging: push (APNs), email (Mailjet SMTP), SMS (Twilio), WhatsApp (via the in-repo `whatsapp-bridge` sidecar), plus Twilio Verify, campaign orchestration, and per-recipient delivery logs.

## Models

- `Notification` — individual notification record (type, title/body, read/click state).
- `PushDevice` — registered device push tokens.
- `CampaignRun` — one campaign execution with aggregate counters (channel, title, `segment_id`, status, sent/delivered/failed/read counts).
- `CampaignDeliveryLog` — per-recipient delivery status.
- `WhatsAppSession` — linked WhatsApp number (bridge session state).
- `TenantEmailConfig` — per-tenant email configuration.
- Choice enums in `models/base.py`: `NotificationType`, `CampaignStatus`, `DeliveryStatus`, `NotificationChannel`.

There is no persistent `Campaign` definition model — a campaign is created and dispatched as a `CampaignRun` (audience from `apps.customers.segment_api` built-in segments).

## Channels

- `push/` — `apns_client.py` + `dispatcher.py`: APNs only (Apple Wallet pass updates); FCM is not used.
- Email: campaigns → Django SMTP → Mailjet relay (`tasks/email.py`); ALL system/transactional mail → `common/transactional_email.py` (dedicated SMTP leg when Vault `transactional_email_*` is configured, Mailjet fallback otherwise).
- `sms/` — `client.py` (Twilio SMS) + `tasks.py`.
- `whatsapp/` — `client.py` (httpx REST client for the `services/whatsapp-bridge` Node/Baileys sidecar), `api.py` (Django Ninja router), `tasks.py`.
- `twilio_verify/client.py` — phone verification (used by `apps.authentication`).

## API endpoints (Django Ninja)

Under `/api/v1/notifications/`: `GET /` and `GET /inbox/` (lists), `POST /notifications/{id}/read|click/`, `DELETE /notifications/{id}/`, `POST /send/`, `GET /stats/`, device management (`GET /devices/`, `POST /devices/register/`, `DELETE /devices/{device_id}/`), campaigns (`GET|POST /campaigns/`, `GET /campaigns/recommendations/`, `GET /campaigns/runs/`, `GET /campaigns/{run_id}/results|recipients|export/`).

Under `/api/v1/whatsapp/`: sessions (`GET|POST /sessions/`, `GET /sessions/{id}/`, `POST /sessions/{id}/disconnect/`, `DELETE /sessions/{id}/`, `GET /sessions/{id}/qr/`) and bridge webhooks (`POST /webhook/delivery/`, `POST /webhook/session/`).

Mailjet delivery webhooks are accepted at `POST /api/v1/webhooks/mailjet/` — handler `api/webhooks.py::mailjet_webhook`, mounted at API root by `apps/api/router.py`. Auth is HTTP Basic: username `mailjet`, password Vault `mailjet_webhook_secret` (the password half of the URL registered with Mailjet; never the API key pair). `process_mailjet_event` then maps `sent` / `delivered` / `open` / `click` / `bounce` / `blocked` / `spam` / `unsub` onto `CampaignDeliveryLog` and refreshes the parent `CampaignRun` counters. Registration of the Mailjet `eventcallbackurl` entries is an ops step — see `docs/03-guides/LOYALLIA-DOC-NOTIFICATIONS.md` §6/§8.

## Celery tasks

| Task | Queue | Trigger |
|------|-------|---------|
| `send_wallet_notification_campaign` | `default` | campaign launch |
| `send_email_campaign` | `email` | campaign launch |
| `send_sms_campaign` | `sms_delivery` | campaign launch |
| `send_whatsapp_campaign` | `whatsapp_delivery` | campaign launch |
| `send_birthday_notifications` | `push_delivery` | beat daily 10:00 |
| `send_inactive_reminders` | `push_delivery` | beat daily 09:00 |
| `reset_whatsapp_daily_counters` | `default` | beat daily 00:00 UTC |

## How it connects

- `apps.customers` (audience, pass push updates), `apps.automation` (actions dispatch through these channels), `apps.tenants` (plan limits per channel).
- `services/whatsapp-bridge` (BullMQ/Baileys sidecar, `whatsapp_bridge_api_key` shared secret).
- Plan limits enforced per channel (`max_notifications_month`, `max_whatsapp_day`, `max_emails_month`, `max_sms_day`, `max_wallet_pushes_month`).

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 2.0 | 2026-12-08 | Rewritten against current code. |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

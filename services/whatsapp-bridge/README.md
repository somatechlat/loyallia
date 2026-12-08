# Loyallia WhatsApp Bridge

> **Security notice** — this service runs on an internal Docker network only and must **never** be exposed to the public internet. All endpoints except `/health` require the shared API key.

Node.js sidecar that wraps WhatsApp Web (via [Baileys](https://github.com/WhiskeySockets/Baileys)) in a REST API so the Django backend (`apps.notifications`) can send WhatsApp campaign messages for tenants. Express REST API + BullMQ worker + Baileys sockets, with per-session rate limiting and delivery webhooks back to Django.

## Overview

- **Multi-session** — a tenant may link several WhatsApp numbers; each link is a `WhatsAppSession` (Django model) keyed by its UUID (`sessionId`). One `makeWASocket` per session; the in-memory map is keyed by `sessionId`, never `tenantId`.
- **QR pairing** — base64 PNG QR codes to link each number (WhatsApp → Linked Devices → Link a Device).
- **Message queue** — BullMQ with Gaussian jitter, per-session rate limits, and per-session "breathing" pauses to reduce ban risk.
- **Delivery tracking** — webhooks to Django for sent/delivered/read/failed events, always carrying `session_id` + `tenant_id`.
- **Media** — optional image attachment (`media_url`).

Auth state is persisted in Redis under `wa:auth:{tenantId}:{sessionId}:*` so sessions survive restarts; rate-limit counters live at `whatsapp:rate:{sessionId}:minute|hour|day`.

> **Breaking change (v2.0):** routes are keyed by `sessionId` (the `WhatsAppSession` primary key). There is no tenant-scoped fallback route.

## Message flow

1. **Enqueue** — Django calls `POST /send` with `session_id`, `phone`, `message`, optional `tenant_id`/`media_url`/`metadata`.
2. **Rate limit** — the worker checks per-session Redis counters (minute / hour / day). Over quota → the job is **re-queued with a delay** (the shared worker is never blocked; other sessions keep flowing).
3. **Jitter** — Gaussian delay (mean `AVG_DELAY_MS`, default 6000 ms).
4. **Breathing pause** — every 25 messages *per session*, re-queue after a 30–60 s pause.
5. **Send** — "typing…" presence, then the message via Baileys.
6. **Receipt** — Baileys `message-receipt.update` events are forwarded to Django.

## Prerequisites

Node.js >= 20 (`package.json` engines), Redis >= 6, the Django backend (for `DJANGO_WEBHOOK_URL`), outbound access to `web.whatsapp.com`, and WhatsApp multi-device enabled on the phone.

## Installation

```bash
cd services/whatsapp-bridge
npm install && npm run dev     # or: npm start
docker compose up whatsapp-bridge
```

Compose publishes `127.0.0.1:33914:3001` and mounts secrets from `vault_runtime` (`API_KEY_FILE=/run/loyallia-vault/whatsapp_bridge_api_key`, `REDIS_PASSWORD_FILE=/run/loyallia-vault/redis_password`), with `DJANGO_WEBHOOK_URL=http://api:8000`, `MAX_MESSAGES_PER_MINUTE=8`, `MAX_MESSAGES_PER_HOUR=200`, `AVG_DELAY_MS=6000`, `LOG_LEVEL=info`.

## Configuration (environment variables)

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `3001` | HTTP listen port. |
| `LOG_LEVEL` | No | `info` | Pino log level. |
| `API_KEY_FILE` | Yes* | — | File containing the shared API key. *Without it every authenticated endpoint returns `503`. |
| `REDIS_URL_FILE` | No | — | File with a full Redis URL. |
| `REDIS_PASSWORD_FILE` | No | — | File with the Redis password; builds `redis://:password@redis:6379/3`. Fallback without either file: `redis://localhost:6379/3`. |
| `DJANGO_WEBHOOK_URL` | No | — | Django base URL for delivery/session webhooks. |
| `MAX_MESSAGES_PER_MINUTE` | No | `8` | Per-session rate limit (alias `WHATSAPP_MAX_PER_MINUTE`). |
| `MAX_MESSAGES_PER_HOUR` | No | `40` | Per-session pacing window (alias `WHATSAPP_MAX_PER_HOUR`). Compose sets `200`. |
| `MAX_MESSAGES_PER_DAY` | No | `200` | Hard per-number anti-ban ceiling; **capped at 200 in code** — never raise it. |
| `AVG_DELAY_MS` | No | `6000` | Mean Gaussian jitter between sends. |
| `WORKER_CONCURRENCY` | No | `4` | BullMQ worker concurrency (rate limits remain per session). |
| `NODE_ENV` | No | — | `development` or `production`. |

## API endpoints

Base URL `http://whatsapp-bridge:3001`. All session paths take `:sessionId` — the `WhatsAppSession` UUID.

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | None | Health check + queue stats. |
| `GET` | `/qr/:sessionId?tenant_id=<uuid>` | API key | Base64 PNG QR for pairing; `tenant_id` required on first start. |
| `GET` | `/status/:sessionId` | API key | `connected`, `qr`, `phone`, `session_id`, `tenant_id`. |
| `POST` | `/disconnect/:sessionId` | API key | Logs out and clears the session + Redis auth state. |
| `POST` | `/send` | API key | Enqueue a message (recommended). |
| `POST` | `/send-direct` | API key | Send immediately, bypassing the queue (same per-session rate limits; `429` over quota). |
| `GET` | `/queue/stats` | API key | BullMQ queue statistics. |
| `GET` | `/sessions` | API key | In-memory session list (ops/monitoring). |

Authentication: `Authorization: Bearer <api-key>` or `X-API-Key: <api-key>`. Wrong key → `401`; key not configured → `503`.

`POST /send` body: `session_id` (required UUID), `phone` (E.164), `message`, optional `media_url`, `metadata`, optional `tenant_id` (must match the session's tenant, else `403`). Response: `{ success, job_id, queued, session_id }`.

## Webhooks (bridge → Django)

- `POST {DJANGO_WEBHOOK_URL}/api/v1/whatsapp/webhook/delivery/` — delivery receipts (sent/delivered/read/failed).
- `POST {DJANGO_WEBHOOK_URL}/api/v1/whatsapp/webhook/session/` — session lifecycle (connected/QR/logged out).

Both payloads carry `session_id` and `tenant_id`; handlers live in `backend/apps/notifications/whatsapp/api.py`.

## Monitoring and operations

- Docker `HEALTHCHECK` hits `/health` (wget, 30 s interval, 10 s start period). Pino JSON logs to stdout. There is no Prometheus endpoint; watch `/queue/stats`, the health check, and BullMQ Redis keys (`bull:whatsapp-messages:*`).
- **Reconnects**: disconnect code 515 keeps auth state and reconnects after 1 s; other transient closes retry up to 5 attempts; `loggedOut` does **not** auto-reconnect — the tenant must scan a new QR.
- **Ban prevention**: keep `MAX_MESSAGES_PER_MINUTE` at 8 and the daily ceiling at 200; don't bulk-send identical text and don't use `/send-direct` for bulk sends.
- **Troubleshooting**: no QR → outbound access to `web.whatsapp.com` or Redis auth init; messages stuck → check `GET /status/{session_id}`, `GET /queue/stats`, and rate-limit re-queue logs; `401` → key file missing/empty or header mismatch; Redis errors → check `REDIS_PASSWORD_FILE`/`REDIS_URL_FILE`.

## Related documentation

- [`backend/apps/notifications/README.md`](../../backend/apps/notifications/README.md) — channels, campaigns, delivery logs.
- [`backend/apps/notifications/whatsapp/client.py`](../../backend/apps/notifications/whatsapp/client.py) — Django HTTP client for this bridge.
- [`backend/apps/notifications/whatsapp/api.py`](../../backend/apps/notifications/whatsapp/api.py) — Django Ninja router for QR/status and webhooks.
- [`docker-compose.yml`](../../docker-compose.yml) — service definition and networking.

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 3.0 | 2026-12-08 | Rewritten against current code (rate-limit defaults and daily ceiling corrected). |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

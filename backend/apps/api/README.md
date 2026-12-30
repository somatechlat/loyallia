# API (root router)

Composition root of the **Django Ninja** API. `router.py` builds the `NinjaAPI` instance ("Loyallia API"), mounts every app router under `/api/v1/`, and defines shared health checks, the Mailjet webhook, legacy route aliases, and global error handlers. There is no DRF anywhere in the project.

## Router (`router.py`)

Mounted at `/api/v1/` by `loyallia/urls.py`. Sub-routers (all Django Ninja):

`/auth/`, `/auth/phone/`, `/auth/users/`, `/tenants/`, `/tenants/privacy/`, `/programs/`, `/customers/`, `/customers/export/`, `/customers/segments/`, `/scanner/`, `/scanner/v2/`, `/transactions/`, `/notifications/`, `/whatsapp/`, `/automation/`, `/analytics/`, `/billing/`, `/billing/payments/`, `/admin/`, `/admin/reset/`, `/admin/audit/`, `/admin/backups/`, `/portal/`, `/wallet/templates/`, `/upload/`, `/agent/`, and wallet pass routes at the root (e.g. `/api/v1/wallet/apple/{pass_id}/`).

Also defined here:

- `GET /api/v1/health/` — liveness probe.
- `GET /api/v1/health/ready/` — readiness (PostgreSQL + Redis), 503 when degraded.
- `GET /api/v1/health/celery/` — Celery worker ping.
- `POST /api/v1/webhooks/mailjet/` — Mailjet delivery events. The handler (`mailjet_webhook`) lives in `apps.notifications.api.webhooks` and is mounted at API root; it authenticates with HTTP Basic (`mailjet:<secret>` vs Vault `mailjet_webhook_secret` — Mailjet's native Event API scheme, which sends no signature header), accepts a single event object or a grouped array, and returns 200 for every authenticated, well-formed payload so Mailjet never retries events that match no delivery log.
- Legacy aliases `/api/v1/cards/…` mapping to the `apps.cards` handlers for old clients.
- Global error handlers mapping Ninja `ValidationError`, `HttpError`, `Http404`, and Django `ValidationError` to the JSON error shape (`422` / `404` / mapped status).

OpenAPI docs (`/api/v1/docs/`, `/api/v1/openapi.json`) are enabled only when `DEBUG` is on.

## Uploads (`upload_api.py`)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/upload/` | Upload to MinIO with MIME type validation and size limits |
| GET | `/api/v1/upload/assets/` | List uploaded assets |

## Management commands

- `check_apple_wallet_config`, `check_vault_config` — configuration diagnostics.
- `fix_card_image_urls`, `reset_rate_limits`, `migrate` (wrapper).

## How it connects

- Every app registers its router here; `loyallia/urls.py` mounts this module at `api/v1/`.
- Uploads depend on MinIO (S3-compatible storage) via `common/`.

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

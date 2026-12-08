# Agent API

Machine-to-machine REST API for **external AI agents**. Exposes read-only, aggregated tenant data and manages the API keys that agents authenticate with. All endpoints are Django Ninja routes mounted at `/api/v1/agent/` (see `apps/api/router.py`).

## Models

- `AgentAPIKey` — per-tenant API key (`lyl_` prefix; only the SHA-256 hash and a display prefix are stored), optional expiry, `last_used_at`.
- `AgentAPICallLog` — one row per admitted call (endpoint, method, status code); also the source of truth for daily quota accounting.

## API endpoints

Agent data (Bearer API key auth):

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/agent/context/` | Tenant context, plan, usage |
| GET | `/api/v1/agent/customers/summary/` | Aggregated customer data (no PII) |
| GET | `/api/v1/agent/programs/` | Programs with stats |
| GET | `/api/v1/agent/analytics/overview/` | Revenue and retention metrics |
| GET | `/api/v1/agent/transactions/recent/` | Last 50 anonymized transactions |

Key management (JWT, OWNER or SUPER_ADMIN):

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/agent/keys/` | List keys (prefix only) |
| POST | `/api/v1/agent/keys/` | Create key (raw value returned exactly once) |
| DELETE | `/api/v1/agent/keys/{key_id}/` | Revoke key |

## Authentication and quotas (`auth.py`)

- `AgentAPIKeyAuth` (Ninja `HttpBearer`): keys are looked up by SHA-256 hash; raw key material is never logged.
- `401` unknown/expired key · `403` plan lacks the `agent_api` feature or the `api_calls_day` quota is disabled · `429` daily quota exceeded or repeated auth failures (per-IP rate limit via `common.rate_limit`).
- The quota check and the `AgentAPICallLog` insert run in one transaction with `select_for_update` on the subscription row (no TOCTOU).
- Denials for known keys are audit-logged with `AuditStatus.DENIED` (`apps.audit`).

## How it connects

- `apps.tenants` (Tenant), `apps.billing` (Subscription: plan features + `api_calls_day` limit), `apps.audit` (audit logging).
- Consumed by external AI agent integrations over HTTP with a `Bearer lyl_…` key.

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

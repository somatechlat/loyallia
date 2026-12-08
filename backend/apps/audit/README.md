# Audit

Immutable audit logging for compliance, security forensics, and operational transparency, plus the read API used by the super admin audit screens.

## Models

- `AuditLog` — immutable record of a significant action (actor id/email/role, action, resource type/id, tenant, IP, user agent, justification, details JSON, status, timestamp).
- `AuditAction` — action-type constants (create, read, update, delete, export, login, impersonate, …).
- `AuditStatus` — `SUCCESS`, `FAILED`, `DENIED`/blocked outcomes.

## API endpoints (Django Ninja, mounted at `/api/v1/admin/audit/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/admin/audit/` | Query audit logs (filter by action, user, date) |
| GET | `/api/v1/admin/audit/stats/` | Aggregate statistics |
| GET | `/api/v1/admin/audit/{entry_id}/` | Single entry |

## Services (`service.py`)

- `log_action()` — the helper called across all apps to write entries.
- `safe_log_action()` — never raises into the caller (logging must not break business flows).
- `log_data_export()`, `log_impersonation()` — specialized helpers for GDPR exports and super admin impersonation.

There is no `@audit_log` decorator; apps call the service helpers directly (or their own thin wrappers).

## How it connects

- Written to from nearly every app (customers, cards, tenants/super admin, transactions, agent_api, ai, automation, backup, …).
- Actor identity for `created_by`/`updated_by` bookkeeping is supplied by `common.middleware.AuditUserMiddleware`.
- Tenant association uses the denormalized `tenant_id` UUID field.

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

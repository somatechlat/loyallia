# Wallet App Module (`backend/apps/wallet`)

## Purpose

CRUD for user-saved **Wallet Pass Studio templates** (design presets stored per tenant/owner), plus a lightweight operation log.

## API surface (Django Ninja, `/api/v1/wallet/templates/`)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/v1/wallet/templates/` | List templates (lite — no `design_state`) |
| POST | `/api/v1/wallet/templates/` | Create template |
| GET | `/api/v1/wallet/templates/{id}/` | Template detail (**includes** `design_state`) |
| PATCH | `/api/v1/wallet/templates/{id}/` | Update template |
| DELETE | `/api/v1/wallet/templates/{id}/` | Delete template |
| POST | `/api/v1/wallet/templates/{id}/use/` | Mark usage (increments `usage_count`, sets `last_used_at`) |

Feature gate: `wallet_pass_studio`. Plan limit: `wallet_templates`.

## Models

- `WalletTemplate` — tenant/owner scoped; `design_state` JSON holds full studio state; favorites, tags, `is_system`, usage tracking, preview image.
- `WalletPassOperationLog` — audit of template operations (`template_create`, `template_update`, `template_delete`, `template_use`, `ai_design`).

## Related code

- Frontend studio: `frontend/src/components/wallet/studio/`
- Design system: `frontend/src/components/wallet/design-system.ts`
- Pass generation: `backend/apps/customers/pass_engine/` (Apple pkpass / Google JWT)

Code is the source of truth. This README is the module map, not a full SRS.

## Change control

Deprecated documents are hard-deleted; git history is the audit trail.

# Tenants

Multi-tenancy core. Every tenant is an isolated business account (own users, programs, customers, data) with Ecuadorian legal-entity fields, branding, locations, and platform-wide settings. This app also hosts the super admin API, tenant middleware, and the AI chat proxy endpoint.

## Models

- `Tenant` — business account: slug, plan, `entity_type`, `cedula`, `ruc`, legal representative fields, trial window, branding (logo/colors), country/province/city, timezone, `scheduled_deletion_at`.
- `Location` — branch/office per tenant (address, lat/lng, `is_primary`).
- `PlatformSetting` — global SaaS key/value configuration (category, `requires_restart`, cached).
- `RoleAISetting` — per-role AI mode (`off`/`restricted`/`full`) per tenant; a missing row IS the default-off state. Capped by the plan's `ai_level` ceiling and, for `STAFF`, at `restricted` (resolution in `common/ai_access.py`).

## API endpoints (Django Ninja)

Tenant self-service (mounted at `/api/v1/tenants/`):

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/tenants/me/` | Current tenant profile |
| PATCH | `/api/v1/tenants/me/` | Update tenant |
| GET | `/api/v1/tenants/me/plan-features/` | Active plan features/limits/usage |
| POST | `/api/v1/tenants/me/ai-chat/` | AI chat turn (proxied to Agent Zero) |
| GET/PUT | `/api/v1/tenants/me/ai-settings/` | Per-role AI mode grants (OWNER/SUPER_ADMIN) |
| GET/PUT | `/api/v1/tenants/settings/` | Tenant settings |
| GET/POST | `/api/v1/tenants/locations/` | List/create locations |
| PATCH/DELETE | `/api/v1/tenants/locations/{location_id}/` | Update/delete location |
| GET/POST | `/api/v1/tenants/team/` | List/invite team members |
| PATCH/DELETE | `/api/v1/tenants/team/{user_id}/` | Update/remove team member |

Privacy (mounted at `/api/v1/tenants/privacy/`): `POST /security-pin/`, `GET /data-export/`, `POST /delete-account/`.

Super admin (mounted at `/api/v1/admin/`, plus `/api/v1/admin/reset/`): tenant CRUD (`/tenants/…` incl. suspend, reactivate, delete, extend-trial, `whatsapp-override`, reset-owner-password, per-tenant locations/invoices), impersonation (`POST /tenants/{id}/impersonate/`, `/impersonation/revoke`), platform (`/platform/mode|metrics|locations|integrations|settings/…`), plan management (`/plans/…` in `super_admin_api/platform_plans.py`), payment confirmation (`/billing/confirm-payment/{invoice_id}/`), and factory reset / demo seeding (`/platform/seed-demo-data/`, `/platform/factory-reset/request|confirm/`).

`CreateTenantOut.temp_password` is gated by PlatformSetting `super_admin_expose_temp_password` (default on); when disabled the password is only emailed.

## Middleware

- `middleware.py` → `TenantMiddleware` — resolves the tenant from the JWT claim and attaches it to the request (global middleware stack).

## Services and tasks

- `services/ai_proxy.py` — chat proxy to Agent Zero (Vault `ai_agent_api_key`/`ai_agent_base_url`, PII masking, retries). Chat session/endpoints live in `apps/ai/chat_api.py`.
- `services/email.py` — welcome emails with temporary credentials (owners and team members).
- `data_export_service.py` — GDPR/LOPDP data exports.
- Tasks: `export_tenant_data`, `delete_tenant_cascade` (Celery, `default` queue).
- Management commands: `seed_constants`, `seed_platform_settings`, `seed_development_data`, `seed_test_data`, `seed_ecuador_businesses`, `seed_production_operational_data`, `provision_development_rbac_test_users`, `provision_production_e2e_test_users`, `recover_admin_access`.

## How it connects

- `apps.billing` (subscription status/limits), `apps.authentication` (users/roles), every other app (tenant FK).
- Consumed by all dashboard pages (tenant context) and the super admin console.

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 2.1 | 2026-12-08 | Added `RoleAISetting` and the `/me/ai-settings/` endpoints (per-role AI mode grants, default off, validated against the plan ceiling and the STAFF cap). |
| 2.0 | 2026-12-08 | Rewritten against current code. |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

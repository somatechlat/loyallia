---
title: "Loyallia — Agent Onboarding Guide"
document_id: "LOYALLIA-DOC-AGENT_ONBOARDING.MD"
version: "1.1"
status: "approved"
last_updated: "2026-10-24"
author: "Engineering Lead"
owner: "Engineering Lead"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "N/A"
---

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-AGENT_ONBOARDING.MD |
| **Title** | Loyallia — Agent Onboarding Guide |
| **Version** | 1.1 |
| **Date** | 2026-10-24 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011|
| **Parent Document** | N/A |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/01-start-here/LOYALLIA-DOC-AGENT_ONBOARDING.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-10-24 | Engineering Lead | Aligned with code (commit 63baca05): consumer plan catalog returns published + active plans only (ordered by `sort_order`), single published trial-like plan enforced in `SubscriptionPlan.clean()`, `seed_subscription_plans --check` / `--archive-orphans` flags documented. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Engineering Lead | Author / Owner | Maintains document |
| Product Owner | Approver | Business validation |
| Security Officer | Reviewer | Security requirements validation |
| QA Lead | Reviewer | Quality assurance validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-RULES-001 | Loyallia Agent Rules And Coding Standards | Reference |
| LOYALLIA-AGENTS-001 | Loyallia Agent Instructions | Reference |
| LOYALLIA-DOC-ARCHITECTURE.MD | Loyallia Architecture, Sequence & Flowchart Diagrams | Reference |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents MUST be moved to `docs/09-archive/` with a deprecation notice.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Engineering Lead | — | — | 2026-09-16 | Approved |
| Product Owner | — | — | 2026-09-16 | Approved |
| Security Officer | — | — | — | Pending Review |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-09-16 | Engineering Lead | Initial ISO controls added |
| Approved | 2026-09-16 | Engineering Lead | Document approved for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

# Loyallia — Agent Onboarding Guide

> **Single source of truth for any coding agent joining this project.**
> Updated: 2026-08-28
> Status: Backend test suite runs inside Docker only. Frontend E2E: 46 spec files, ~233 tests, runs on LOCAL + PRODUCTION.

---

## ⚠️ CRITICAL: Tests Run Against Docker Cluster ONLY

**NEVER** attempt to run tests against a standalone PostgreSQL, SQLite, or local Python virtual environment. The entire Loyallia stack (PostgreSQL, Redis, Vault, MinIO, PgBouncer) is containerized and tests **MUST** execute inside the `loyallia-api` container or against the running Docker cluster.

| Test Suite | Correct Command | Wrong Approach |
|---|---|---|
| Backend | `docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q` | `cd backend && pytest` (env overrides pytest.ini) |
| Frontend E2E | `cd frontend && PLAYWRIGHT_BASE_URL=http://localhost:33906 npx playwright test` | Against remote production URLs without `E2E_ALLOW_HOSTS` |
| Integration | `docker exec loyallia-api pytest --ds=loyallia.settings.test_integration` | Host-side pytest without Docker env |

**Why:** Settings resolve hostnames like `postgres`, `redis`, `vault` via Docker network. These do not exist on the macOS/Windows host.

---

## 1. Project Status at a Glance

| System | Status | Notes |
|--------|--------|-------|
| Backend API | 🟢 Healthy | Django 5 + Ninja, all endpoints operational |
| Frontend | 🟢 Healthy | Next.js 14, SuperAdmin UI functional |
| PostgreSQL | 🟢 Healthy | Primary + replica, all Django migrations applied up to each app's latest migration |
| Redis | 🟢 Healthy | Cache + Celery broker |
| Vault | 🟢 Healthy | KV v2; seals on restart (manual unseal required) |
| Google Wallet | ⚠️ Placeholder | Service account and issuer have placeholder values in production Vault |
| Apple Wallet | ⚠️ Placeholder | Certificates and private keys have placeholder values in production Vault |
| Google OAuth | Verify locally | Client ID/secret live in Vault/local ignored files |
| Mailjet Email | Verify locally | Mailjet credentials live in Vault |
| Nginx | 🟢 Healthy | Reverse proxy active, SSL via Let's Encrypt |
| Production Server | 🟢 Healthy | `<prod-server-ip>` / `loyallia` — 31GB RAM, 4 CPU, 94GB disk |

**Test Credentials (Production E2E):**
- Owner: `e2e-owner@loyallia.com`
- Manager: `e2e-manager@loyallia.com`
- Staff: `e2e-staff@loyallia.com`
- SuperAdmin: `e2e-superadmin@loyallia.com`
- Password: generated by `provision_production_e2e_test_users --generate`

**Production Credentials:**
- SuperAdmin: `admin@loyallia.com` (see `docs/08-references/PRODUCTION_SERVER_STATE.md`)
- Owner: `owner@testloyallia.com` (see `docs/08-references/PRODUCTION_SERVER_STATE.md`)

---

## 2. Architecture Quick Reference

### Stack
| Layer | Technology | Port |
|-------|-----------|------|
| API | Django 5 + Django Ninja | 33905 |
| Frontend | Next.js 14 + React + Tailwind | 33906 |
| Database | PostgreSQL 17 | 33900 |
| Pooler | PgBouncer | 33901 |
| Cache/Queue | Redis 7 | 33902 |
| Storage | MinIO S3 | 33903/33904 |
| Secrets | HashiCorp Vault KV v2 | 33908 |
| Proxy | Nginx | 80 |
| Workers | Celery (default, push_delivery, pass_generation) | — |
| Monitor | Flower | 33907 |
| Metrics | Prometheus + Grafana | 33909/33910 |

### Key Directories
```
backend/           Django project
  apps/            All Django apps
    tenants/       Multi-tenant logic, SuperAdmin API
    authentication/  JWT auth, OAuth
    customers/     Wallet pass engine (pass_engine/apple_pass.py, pass_engine/google_pass.py)
    billing/       Subscription plans, rate limits
    agent_api/     Enterprise AI API, call logging
  common/          Shared utils (vault.py, plan_enforcement.py, messages/ package)
  loyallia/        Settings (base.py, development.py, production.py)
frontend/          Next.js 14 app
  src/app/(dashboard)/superadmin/  SuperAdmin pages
  src/components/superadmin/       SuperAdmin components
  src/lib/api.ts                    API client
docs/              All documentation
certs/             Certificate files (real + dev)
```

---

## 3. What Was Changed Recently (Agent Context)

### Backend Changes

| Change | File(s) | Why |
|--------|---------|-----|
| **Plan Status** | `apps/billing/models.py`, `migrations/0009_subscriptionplan_status` | `SubscriptionPlan` has `status` field: `draft`/`published`/`archived`. Consumer plan catalog (`BillingService.get_plans`, `SubscriptionPlan.published_catalog()`) returns `status='published'` **and** `is_active=True` only, ordered by `sort_order`. `SubscriptionPlan.clean()` enforces at most one published trial-like plan (`slug='trial'` or price 0). SuperAdmin archive on delete. |
| **Audit Logging** | `apps/audit/service.py`, `apps/audit/api.py` | `AuditLog` model records actor, action, resource, timestamp. Anonymous actors use nil UUID. OWNER can view tenant-scoped logs. |
| **Account Deletion** | `apps/tenants/security_privacy_api.py`, `apps/authentication/api.py` | `delete_account` sets `is_active=False`, revokes all refresh tokens, schedules cascade delete. Frontend clears cookies before redirect. |
| **MANAGER+ Enforcement** | `apps/customers/api.py`, `apps/cards/api.py`, `apps/automation/api.py`, `apps/api/upload_api.py` | Multiple endpoints now reject STAFF and require MANAGER or OWNER role. |
| **Plan Enforcement** | `common/plan_enforcement.py` | Decorators enforce limits; `_count_api_calls_day()` uses `AgentAPICallLog` |
| **Vault Write** | `common/vault.py` | `put_secret()` + `clear_cache()` for runtime secret updates |
| **Integration Diagnostics** | `apps/tenants/super_admin_api/platform.py` | `platform_integrations()` returns per-service diagnostics with `errors` array |
| **Vault Secret Endpoint** | `apps/tenants/super_admin_api/platform.py` | `PUT /api/v1/admin/platform/integrations/{key}/secret/` — writes single key to Vault, validates against `ALLOWED_KEYS` |
| **Migration & Seed Remediation** | `apps/*/migrations/`, `apps/billing/fixtures/subscription_plans.json`, `apps/tenants/fixtures/platform_settings.json`, `apps/*/management/commands/seed_*.py` | Data-creating migrations converted to no-ops; canonical JSON fixtures are the single source of truth. Seed commands read from fixtures. `--update-existing` flag supported. `seed_subscription_plans` also supports `--check` (report-only catalog audit: orphans, duplicate slugs, duplicate published trial-like plans) and `--archive-orphans` (sets `status='archived'` on non-fixture plans; never deletes). No hardcoded default passwords. Production startup no longer auto-runs seeds. |

### Frontend Changes

| Change | File | Why |
|--------|------|-----|
| **Audit Log Viewer** | `src/components/settings/AuditLogSection.tsx` | New settings section showing tenant-scoped audit events with status badges |
| **Data Privacy** | `src/components/settings/DataPrivacySection.tsx` | Account deletion UI with cookie clearing and ZIP export download |
| **Plan Status UI** | `src/app/(dashboard)/superadmin/plans/page.tsx`, `PlanModal.tsx` | 3-section layout (Published/Drafts/Archived) with status selector in modal |
| **Password Toggles** | `src/app/(auth)/register/page.tsx`, `src/app/(auth)/reset-password/page.tsx` | Visibility toggle for password fields |
| **Wallet Preview** | `src/components/programs/WalletCardPreview.tsx` | Black phone frames with rounded bezels and gradient styling |
| **Settings Page** | `src/app/(dashboard)/superadmin/settings/page.tsx` | Inline Vault editor for ALL integrations |
| **Plan Modal** | `src/components/superadmin/plans/PlanModal.tsx` | Full-screen modal, `is_active` toggle, reactivation flow |

### Infrastructure Changes

| Change | File | Why |
|--------|------|-----|
| **Configurable Ports** | `docker-compose.yml` | Only nginx and alertmanager honor `${DOCKER_BIND_HOST:-127.0.0.1}`; all other dev ports hardcode `127.0.0.1`. Set `DOCKER_BIND_HOST=0.0.0.0` for LAN/mobile testing of nginx/alertmanager only. |
| **SuperAdmin Hard Delete** | `apps/tenants/super_admin_api/tenants.py`, `apps/tenants/tasks.py` | `hard_delete_tenant()` is a synchronous helper in `apps/tenants/tasks.py` used by the SuperAdmin API. It requires a justification (min 10 chars) and writes an audit log. |
| **PgBouncer Test Path** | `common/test_runner.py`, `loyallia/settings/test.py`, `loyallia/settings/test_integration.py` | Unit/integration tests disable `DATABASE_ROUTERS = []` and bypass PgBouncer; integration tests otherwise exercise the full Docker cluster. |
| **E2E Modular Tests** | `frontend/tests/e2e/suite/*.spec.ts`, `playwright.config.ts` | 46 spec files tagged with module + role tags. Run any module in isolation (~1-2 min). |

---

## 4. Credentials — Where Everything Lives

**ALL secrets are in HashiCorp Vault at `secret/data/loyallia/<environment>` (development in local dev, production in production).**
**NO secrets in `.env`, NO secrets in code, NO secrets in Git.**

### Vault Access
```bash
# Load root token into a local shell variable only; do not echo or log it.
ROOT_TOKEN="$(docker exec loyallia-vault cat /vault/file/init.json | python3 -c "import sys,json; print(json.load(sys.stdin)['root_token'])")"

# Read a secret (use https; Vault runs with TLS)
curl -k -H "X-Vault-Token: <token>" https://localhost:33908/v1/secret/data/loyallia/development

# Write a secret (SUPER_ADMIN only)
curl -k -X POST -H "X-Vault-Token: <token>" -H "Content-Type: application/json" \
  https://localhost:33908/v1/secret/data/loyallia/development \
  -d '{"data": {"key": "value"}}'
```

### Selected Vault Keys

The table below highlights commonly referenced keys. For the canonical allowlist per integration, see `backend/apps/tenants/super_admin_api/integration_config.py`.

| Key | Value Source | Status |
|-----|--------------|--------|
| `google_wallet_issuer_id` | Vault/local ignored credentials | Required when Google Wallet is enabled |
| `google_service_account_json` | Vault/local ignored credentials | Required when Google Wallet is enabled |
| `google_wallet_enabled` | Vault/platform setting | Controls Google Wallet availability |
| `google_oauth_client_id` | Vault/local ignored credentials | Required for Google OAuth |
| `google_oauth_client_secret` | Vault/local ignored credentials | Required for Google OAuth |
| `apple_pass_type_identifier` | Vault/local ignored credentials | Required when Apple Wallet is enabled |
| `apple_team_identifier` | Vault/local ignored credentials | Required when Apple Wallet is enabled |
| `apple_cert_pem` | Vault/local ignored credentials | Required when Apple Wallet is enabled |
| `apple_cert_key_pem` | Vault/local ignored credentials | Required when Apple Wallet is enabled |
| `apple_wwdr_cert_pem` | Vault/local ignored credentials | Required when Apple Wallet is enabled |
| `apple_wallet_enabled` | Vault/platform setting | Controls Apple Wallet availability |
| `mailjet_api_key` | Vault | Required when Mailjet is enabled |
| `mailjet_secret_key` | Vault | Required when Mailjet is enabled |
| `jwt_secret_key` | Vault | Required for JWT signing |
| `secret_key` | Vault | Required for Django |

> `mailjet_sender_email` is a `PlatformSetting`, not a Vault key.

### Certificate Files in `certs/`
Files tracked in Git (only Vault TLS files):
```
certs/
  README.md                — Documentation
  vault.crt                Vault TLS certificate
  vault.key                Vault TLS key
```

Apple/Google Wallet credentials and service-account JSON files are **local ignored files** supplied by the operator; they are never committed. Typical local names include `passNew.cer`, `apple_pass_new.key`, `AppleWWDRCAG4.cer`, and Google service-account JSONs.

---

## 5. API Endpoints Every Agent Should Know

### Authentication
```
POST /api/v1/auth/login/          → JWT access + refresh tokens
POST /api/v1/auth/refresh/        → Refresh access token
POST /api/v1/auth/google/login/   → Google Identity Services login (ID token)
```

### SuperAdmin (requires SUPER_ADMIN role)
```
GET  /api/v1/admin/plans/                    → List all plans
POST /api/v1/admin/plans/                    → Create plan
PATCH /api/v1/admin/plans/{id}/              → Update plan
DELETE /api/v1/admin/plans/{id}/             → Deactivate (blocked if active subs)
GET  /api/v1/admin/platform/integrations/    → Integration status + diagnostics
PUT  /api/v1/admin/platform/integrations/{key}/secret/  → Write Vault secret
# POST /api/v1/admin/broadcast/              # Not currently implemented
```

### Public Billing
```
GET /api/v1/billing/plans/         → Public plan listing (published + active plans only, ordered by sort_order; all rate limits included)
```

### Health
```
GET /api/v1/health/                → {status: "ok", version: "1.0.0", platform: "Loyallia"}
```

---

## 6. How to Verify Integration Status

```bash
# 1. Get token
TOKEN=$(curl -s -X POST http://localhost:33905/api/v1/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"email":"<superadmin-email>","password":"<local-password-from-env-or-vault>"}' | \
  python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")

# 2. Check all integrations
curl -s http://localhost:33905/api/v1/admin/platform/integrations/ \
  -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
```

Expected output: all integrations show `configured` with empty `errors` arrays.

---

## 7. Common Issues & Fixes

### Issue: Env validation fails on startup
**Root cause:** `PRODUCTION_REQUIRED_VAULT_KEYS` too strict.
**Fix:** Already applied — email/apple wallet are now optional unless configured.

### Issue: Vault secret write fails (403)
**Root cause:** Vault policy missing `create`/`update`.
**Fix:**
```bash
docker exec loyallia-vault vault policy write loyallia-app - <<EOF
path "secret/data/loyallia/production" {
  capabilities = ["read", "create", "update"]
}
EOF
```

### Issue: Integration shows "missing_credentials"
**Diagnose:** Check diagnostics object — it lists exactly which Vault key is missing.
**Fix:** Use SuperAdmin settings UI or `scripts/inject_wallet_credentials.py`.

---

## 8. Development Workflow

```bash
# Start everything in correct dependency order
docker compose up -d postgres redis vault
sleep 10
docker compose up -d vault-init pgbouncer minio
sleep 5
docker compose up -d api celery-default celery-push celery-pass celery-beat
sleep 5
docker compose up -d web nginx

# If Vault shows 503 (sealed after restart), unseal it:
# docker exec loyallia-vault vault operator unseal -address=https://127.0.0.1:8200 -tls-skip-verify <key>

# Check all containers healthy
docker ps --format "table {{.Names}}\t{{.Status}}"

# Backend logs
docker logs -f loyallia-api

# Run migrations (use the direct DB to avoid PgBouncer transaction mode)
docker exec loyallia-api python manage.py migrate --database=direct

# Seed canonical data (run after migrations)
docker exec loyallia-api python manage.py seed_subscription_plans
docker exec loyallia-api python manage.py seed_platform_settings

# Update existing seed data (optional)
docker exec loyallia-api python manage.py seed_subscription_plans --update-existing
docker exec loyallia-api python manage.py seed_platform_settings --update-existing

# Audit the plan catalog (report only, never modifies the DB): reports orphan
# plans (DB slugs not in the fixture), duplicate slugs, and duplicate published
# trial-like plans
docker exec loyallia-api python manage.py seed_subscription_plans --check

# Archive orphan plans after a seed run (sets status='archived'; NEVER deletes;
# ignored when --check is given)
docker exec loyallia-api python manage.py seed_subscription_plans --archive-orphans

# Run backend tests (MUST use --ds because container env overrides pytest.ini)
docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q

# Run backend integration tests (through PgBouncer)
docker exec loyallia-api pytest --ds=loyallia.settings.test_integration --reuse-db -q

# Frontend dev server (hot reload)
cd frontend && npm run dev

# Lint backend
cd backend && python3 -m ruff check .

# Recover admin access (requires password; use --create to create missing admin)
docker exec loyallia-api python manage.py recover_admin_access --password <password> --create

# Provision E2E test users (required before Playwright)
docker compose exec api python manage.py provision_development_rbac_test_users --generate

# E2E tests by module (instead of full 20-minute suite)
cd frontend && export PLAYWRIGHT_BASE_URL=http://localhost:33906
cd frontend && npx playwright test --project=wallet
cd frontend && npm run test:e2e:smoke

# ─── PRODUCTION E2E TESTING ───────────────────────────────────────────────────
# Run Playwright against live production server
export PLAYWRIGHT_BASE_URL=https://rewards.loyallia.com
export E2E_ALLOW_HOSTS=rewards.loyallia.com

# Provision E2E users on production (first time only)
ssh root@<prod-server-ip>
docker exec loyallia-api python manage.py provision_production_e2e_test_users --generate

# Copy credentials to local machine
scp root@<prod-server-ip>:/opt/loyallia/frontend/.auth/e2e-credentials.json ./frontend/.auth/e2e-credentials.json

# Run smoke tests (safe, read-only)
cd frontend && npx playwright test --project=auth,role-isolation

# Run full suite (creates + deletes test data)
cd frontend && npx playwright test --project=full

# See docs/03-guides/LOYALLIA-DOC-PRODUCTION_E2E_TESTING.md for full guide
# See docs/04-runbooks/LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md for step-by-step runbook
```

### Host-side environment for local pytest (if needed)
When running pytest on the host against the Docker cluster, export these first:
```bash
export PGBOUNCER_URL="postgres://loyallia@localhost:33901/loyallia_dev"
export DATABASE_DIRECT_URL="postgres://loyallia@localhost:33900/loyallia_dev"
export VAULT_ADDR="https://localhost:33908"
export VAULT_TOKEN="<root-token-from-.agents/vault_init_rescue.json>"
export VAULT_SECRET_PATH="secret/data/loyallia/development"
export DEBUG="True"
export DJANGO_SETTINGS_MODULE="loyallia.settings.test"
```

### Demo Data
Ecuador business demo data runs **only** from the SysAdmin "Cargar Datos Demo" button or via API:
```bash
curl -s -X POST http://localhost:33905/api/v1/admin/platform/seed-demo-data/ \
  -H "Authorization: Bearer $TOKEN"
```
The endpoint auto-generates a demo password and includes it in the response. `seed_ecuador_businesses` requires `--password` and is for **demo purposes only**.

### Playwright mutating tests
Tests that create or delete data must use uniquely prefixed records and clean up only those records. There is no special environment variable to enable mutating tests.

---

## 9. Rules & Constraints

- **File size limit:** Keep `.py` files under 650 lines; keep `.tsx` files focused and under 650 lines
- **No FastAPI:** Django Ninja only
- **No SQLAlchemy:** Django ORM + migrations only
- **No hardcoded strings:** Use `common/messages/` (package, e.g. `common/messages/__init__.py`) + `get_message()`
- **No secrets in Git:** `.env`, `certs/*.pem`, `certs/*.key` are gitignored
- **Tenant isolation:** ALL queries must filter by `tenant_id`
- **Rate limits:** Enforced via `common/plan_enforcement.py` decorators
- **No placeholders:** Real implementations only (see `rules.md`)

---

## 10. References

| Document | Purpose |
|----------|---------|
| `rules.md` | Vibe Coding Rules — MUST READ before any code change |
| `docs/02-architecture/LOYALLIA-DOC-ARCHITECTURE.md` | Full system diagrams (Mermaid) |
| `docs/03-guides/LOYALLIA-DOC-PRODUCTION_E2E_TESTING.md` | Production E2E testing guide |
| `docs/04-runbooks/LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md` | Step-by-step E2E testing runbook |
| `docs/08-references/PRODUCTION_SERVER_STATE.md` | Production server status and credentials |
| `docs/08-references/WALLET_CREDENTIALS_STATUS.md` | Current credential audit |
| `docs/08-references/GOOGLE_SETUP_STEP_BY_STEP.md` | How to obtain Google credentials |
| `docs/09-archive/superseded-planning/SRS_Loyallia_COMPLETE.md` | Full requirements spec |
| `docs/05-compliance/COMPLIANCE_CHECKLIST.md` | LOPDP/GDPR compliance checklist |
| `docs/09-archive/superseded-planning/TODO_CURRENT_PRODUCTION_READINESS.md` | Remaining production tasks |

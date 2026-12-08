# Loyallia — Start Here (Developer Onboarding)

> Owner: Engineering Lead · Version: 1.0 · Review: 2026-12-08 · Classification: internal

Welcome to Loyallia. This is the entry point for developers joining the project: what the product is, what it runs on, how to run it locally, and where everything lives. If you are a coding agent, also read `AGENTS.md`, `rules.md`, and `docs/01-start-here/LOYALLIA-DOC-AGENT_ONBOARDING.md`.

---

## 1. What Is Loyallia?

Loyallia is a multi-tenant SaaS platform for customer loyalty programs. Businesses ("tenants") create digital loyalty cards — stamps, cashback, coupons, gift certificates, VIP memberships, and more (10 card types in total) — that customers keep in **Apple Wallet** or **Google Wallet**. No customer app install is required:

- **Customers** scan a QR poster, enroll from a web page (`/enroll/<program-slug>`), and save a wallet pass. They can view their pass and activity at `/pass/<id>` and manage their account in the customer portal (`/portal`).
- **Business staff** open the browser-based Scanner PWA (`/scanner/scan`) and scan customer pass QR codes to record purchases, earn stamps, and redeem rewards.
- **Business owners/managers** run everything from the Next.js dashboard: programs, customers, campaigns (SMS, email, WhatsApp, wallet push), automation, analytics, team, locations, and billing.
- **Platform operators (SUPER_ADMIN)** manage tenants, plans, and integrations from the SuperAdmin panel (`/superadmin`).

Core transactional flow: a scan goes through the **redemption engine** (`backend/apps/redemption/`), which validates QR codes, applies per-program redemption rules, mutates the pass (stamps, balances, uses), records an immutable `Transaction`, and triggers wallet update side effects (Apple APNs silent push, Google Wallet `addMessage`).

## 2. The Stack

| Layer | Technology |
|-------|-----------|
| Backend API | Django 5 + **Django Ninja** (not DRF), Python 3.13 |
| Database | PostgreSQL 17.4 (primary + replica), PgBouncer (transaction pooling) |
| Cache / Queue | Redis 7 (cache + Celery broker), Celery 5 + Celery Beat |
| Frontend | Next.js 14 (App Router), React 18, TypeScript, Tailwind |
| Secrets | HashiCorp Vault KV v2 (HTTPS) — all credentials, Apple/Google wallet certs |
| Object storage | MinIO (S3-compatible) — wallet passes and assets |
| Messaging | WhatsApp bridge (Baileys), Twilio (SMS/verify), Mailjet (email), Apple APNs |
| Proxy / TLS | Nginx (host-level) |
| Monitoring | Prometheus, Grafana, Loki, Alertmanager, Flower |
| Runtime | Docker Compose (22 services) |

Production runs Gunicorn (API) and standalone Next.js behind nginx on localhost-bound ports 33905/33906. The production domain is `rewards.loyallia.com`.

## 3. Run It Locally

Everything runs in Docker. Prerequisites: Docker + Docker Compose.

```bash
git clone <repo> loyallia && cd loyallia

# 1. Local bootstrap secrets (git-ignored, operator-provided) seed Vault at startup.
#    Never commit or document secret values.

# 2. Build and start the stack. The api container applies migrations on start;
#    vault-init initializes/unseals Vault and seeds it from ./.bootstrap_secrets.env
docker compose up -d --build

# 3. Seed canonical data (plans, platform settings)
docker exec loyallia-api python manage.py seed_subscription_plans
docker exec loyallia-api python manage.py seed_platform_settings

# 4. Open the dashboard and create/enable a SuperAdmin account
#    Dashboard:   http://localhost:33906
#    SuperAdmin:  http://localhost:33906/superadmin/settings
docker exec loyallia-api python manage.py recover_admin_access --password <password> --create
```

Other useful endpoints: API docs `http://localhost:33905/api/v1/docs/`, health `http://localhost:33905/api/v1/health/`, MinIO console `http://localhost:33904`, Flower `http://localhost:33907`, Vault UI `https://localhost:33908`, Grafana `http://localhost:33910`, Prometheus `http://localhost:33909`. All ports are in the 33900+ range and bind `127.0.0.1` by default (see `docs/08-references/LOYALLIA-DOC-PORT_AUTHORITY.md`).

Frontend dev with hot reload: `cd frontend && npm run dev`. Frontend environment variables (API URL, map/geocoding endpoints) are documented in `frontend/README.md`.

### Secrets rule

**Secrets live in HashiCorp Vault only** — never in `.env`, code, or Git. `.env` / compose overrides carry non-secret configuration (ports, hosts, feature flags). Manage integration credentials from the SuperAdmin settings UI (`/superadmin/settings`).

## 4. Run the Tests

| Suite | Command |
|-------|---------|
| Backend unit | `docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q` |
| Backend integration (PgBouncer) | `docker exec loyallia-api pytest --ds=loyallia.settings.test_integration --reuse-db -q` |
| Frontend unit (Vitest) | `cd frontend && npm run test:unit` |
| E2E by module (Playwright) | `cd frontend && npm run test:e2e:smoke` (also `:auth`, `:programs`, `:customers`, `:campaigns`, `:wallet`, `:scanner`, `:superadmin`, …) |
| E2E full (Playwright) | `cd frontend && npm run test:e2e` |
| Everything | `cd frontend && npm run test:all` |

Backend tests **must** run inside Docker — they resolve compose-network hostnames (`postgres`, `redis`, `vault`) that do not exist on the host. Provision E2E users first: `docker compose exec api python manage.py provision_development_rbac_test_users --generate`. Production E2E has its own safety rules: `docs/03-guides/LOYALLIA-DOC-PRODUCTION_E2E_TESTING.md`.

Quality gates before claiming work done: `python3 -m ruff check .` (backend), `npm run typecheck`, `npm run test:unit`, `npm run build` (frontend). Full rules in `rules.md`.

## 5. Where Things Live

```
loyallia/
├── README.md, AGENTS.md, rules.md     Project overview; agent instructions; coding standards
├── docker-compose.yml                 Local/staging stack (22 services, ports 33900+)
├── docker-compose.prod.yml            Production overrides
├── backend/                           Django project
│   ├── loyallia/settings/             base / development / production / test / test_integration
│   ├── common/                        Shared code: vault.py, rate_limit.py, plan_enforcement.py,
│   │                                  messages/ (user-facing strings via get_message())
│   └── apps/
│       ├── authentication/            Users, JWT, OAuth, phone verification
│       ├── tenants/                   Tenants, locations, SuperAdmin APIs, platform settings
│       ├── cards/                     Loyalty programs (10 CardType values)
│       ├── customers/                 Customers, CustomerPass, pass_engine/ (Apple + Google)
│       ├── redemption/                Scanner v2 redemption engine (rules, strategies, side effects)
│       ├── transactions/              Transactions, enrollments, scanner v1 wrapper
│       ├── notifications/             Notifications, campaigns (email/SMS/WhatsApp/wallet), APNs
│       ├── automation/                Automation rules engine
│       ├── billing/                   Plans, subscriptions, invoices, payment gateway
│       ├── analytics/                 Customer/program/daily analytics
│       ├── audit/                     AuditLog
│       ├── backup/                    BackupJob model + backup management commands
│       ├── ai/                        AI template/design assistants
│       └── agent_api/                 Enterprise agent API keys + call logs
├── frontend/                          Next.js 14 app
│   ├── src/app/                       App Router pages: (auth), (dashboard), enroll, pass,
│   │                                  portal, scanner/scan, legal, superadmin (under dashboard)
│   ├── src/components/                UI (wallet studio, superadmin, settings, programs, …)
│   ├── src/lib/                       api.ts, i18n/ (es default, en), constants.ts
│   └── tests/e2e/                     Playwright suites + helpers (e2e-safety.ts, auth.setup.ts)
├── deploy/                            Nginx, Vault, Postgres, backups, DR, monitoring configs
├── scripts/                           Operational helper scripts
├── certs/                             Local certificate files (git-ignored)
└── docs/
    ├── 01-start-here/                 This doc + agent onboarding
    ├── 02-architecture/               Architecture & diagrams
    ├── 03-guides/                     Subsystem guides (auth, billing, redemption, wallet, …)
    ├── 04-runbooks/                   Operational runbooks (deploy, vault, backup, E2E, …)
    ├── 05-compliance/                 ISO/LOPDP/GDPR compliance
    ├── 06-planning/                   SRS & planning
    ├── 07-reviews/                    Standing review standards
    └── 08-references/                 Port authority, credentials status, client record
```

## 6. Key Domain Concepts

- **Tenant** — a business on the platform. Everything is tenant-scoped; every query filters by `tenant_id`.
- **Card (program)** — a loyalty program of one `CardType` (`stamp`, `cashback`, `coupon`, `affiliate`, `discount`, `gift_certificate`, `vip_membership`, `corporate_discount`, `referral_pass`, `multipass`) with `redemption_rules` JSON and wallet design metadata.
- **CustomerPass** — one customer's instance of a program: stamp counts, balances, QR code, Apple/Google pass IDs, lifecycle state.
- **Redemption** — a scanner transaction resolved through intent (`earn` / `redeem` / `auto`) with rule validation and idempotency keys.
- **Wallet pass lifecycle** — enrollment issues a `.pkpass` / Google pass; updates push through APNs silent wake + PassKit web service (`/wallet/apple/`) and Google `addMessage`.
- **Plan enforcement** — per-tenant quotas (customers, messages, API calls, …) and feature flags (`geo_fencing`, `ai_assistant`, `agent_api`, …) enforced via `common/plan_enforcement.py`.
- **RBAC** — `OWNER`, `MANAGER`, `STAFF`, `SUPER_ADMIN`; backend enforces roles on every endpoint.

## 7. Where to Go Next

| Goal | Doc |
|------|-----|
| Agent rules & zero-tolerance standards | `AGENTS.md`, `rules.md` |
| Agent workflow, credentials, E2E provisioning | `docs/01-start-here/LOYALLIA-DOC-AGENT_ONBOARDING.md` |
| System architecture & diagrams | `docs/02-architecture/LOYALLIA-DOC-ARCHITECTURE.md` |
| Authentication subsystem | `docs/03-guides/LOYALLIA-DOC-AUTHENTICATION.md` |
| Redemption engine & scanner RBAC | `docs/03-guides/LOYALLIA-DOC-REDEMPTION-ENGINE.md`, `docs/03-guides/LOYALLIA-GUIDE-REDEEMRBAC-001.md` |
| Billing & payments | `docs/03-guides/LOYALLIA-DOC-BILLING-PAYMENTS.md` |
| Notifications & wallet push | `docs/03-guides/LOYALLIA-DOC-NOTIFICATIONS.md`, `docs/03-guides/LOYALLIA-GUIDE-NOTIFY-001.md` |
| Apple/Google wallet internals | `docs/03-guides/LOYALLIA-GUIDE-APPLEWS-001.md`, `docs/03-guides/LOYALLIA-GUIDE-TPL-001.md` |
| Production E2E testing | `docs/03-guides/LOYALLIA-DOC-PRODUCTION_E2E_TESTING.md` |
| Deployment, Vault, backups, DR | `docs/04-runbooks/` |
| Full documentation index | `docs/LOYALLIA-DOC-00-INDEX.md` |

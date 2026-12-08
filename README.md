# Loyallia — Digital Loyalty Platform

> Owner: Engineering Lead · Version: 1.0 · Review: 2026-12-08 · Classification: internal

> Plataforma inteligente de fidelización digital. Powered by SomaTech LAT.

---

## Platform Overview

Loyallia enables businesses to run digital loyalty programs delivered natively through **Apple Wallet** and **Google Wallet** — **zero customer app installation required**. It is a multi-tenant SaaS: each business (tenant) manages programs, customers, campaigns, and analytics from a Next.js dashboard, while staff redeem passes through a browser-based scanner PWA.

### Key Modules

| # | Module |
|---|--------|
| 1 | Authentication & Multi-Tenant Management (JWT, RBAC: OWNER / MANAGER / STAFF / SUPER_ADMIN) |
| 2 | Digital Card Engine — **10 Card Types** |
| 3 | Scanner PWA (staff — browser-based, no app store needed) |
| 4 | Business Dashboard (Next.js 14) |
| 5 | Push Notifications (Apple APNs + Google Wallet updates) and location features (plan-gated `geo_fencing`) |
| 6 | Intelligent Automation Engine |
| 7 | Customer Segmentation & Retargeting |
| 8 | Analytics & KPI Reporting |
| 9 | Referral Program Engine |
| 10 | Subscription & Billing (manual gateway verification + IVA) |
| 11 | Customer Wallet Experience (enrollment pages, customer portal, pass pages) |
| 12 | REST API & Integration Layer (Django Ninja) |
| 13 | Super-Admin Panel |
| 14 | Agent API (Enterprise — AI Assistant) |
| 15 | Audit & Compliance (LOPDP/GDPR) |
| 16 | i18n — Spanish (`es`, default fallback) and English (`en`) |

### 10 Loyalty Card Types

1. **Stamp Card** — buy N, get 1 free (e.g. buy 9, get 1 free)
2. **Cashback** — % credit on purchases
3. **Coupon** — single-use high-value discount
4. **Affiliate Card** — register for promotions
5. **Discount Card** — multi-tier discount levels
6. **Gift Certificate** — prepaid digital gift
7. **VIP Membership** — recurring revenue club
8. **Corporate Discount** — B2B wholesale pricing
9. **Referral Pass** — viral customer acquisition
10. **Multipass** — prepaid stamp bundles

---

## Scanner App — Important Architecture Note

> **The normal phone camera IS used for customer enrollment.**
> Customers scan the business QR poster → browser opens → enrollment page (`/enroll/<program-slug>`) → fill form → Wallet pass saved.
> No app download required for customers.

> **Business staff use the Loyallia Scanner PWA** (a web app opened in the phone browser at `/scanner/scan`).
> The PWA uses the browser camera API to scan customer Wallet pass QR codes and record transactions via the API.
> **No app store required for staff either.**

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Backend API | Django 5 + Django Ninja (Python 3.13) |
| ORM | Django ORM + PostgreSQL 17.4 (primary + replica) |
| Dashboard | Next.js 14 (React 18, TypeScript, Tailwind, Node 22) |
| Scanner | Progressive Web App (browser-based) |
| Task Queue | Celery 5 + Redis 7 |
| Scheduler | Celery Beat + django-celery-beat |
| Connection Pool | PgBouncer (transaction mode) |
| File Storage | MinIO (S3-compatible) |
| Reverse Proxy | Nginx (host-level, not in Docker) |
| Worker Monitor | Flower |
| Secret Management | HashiCorp Vault (KV v2) |
| Payment Gateway | Manual admin verification (pluggable gateway abstraction) |
| Containers | Docker + Docker Compose (22 services) |
| Monitoring | Prometheus + Grafana + Loki + Alertmanager |

---

## Quick Start (Docker)

```bash
# 1. Clone and enter repo
git clone <repo> loyallia && cd loyallia

# 2. Ensure local bootstrap secrets exist (git-ignored; operator-provided).
#    vault-init seeds Vault from ./.bootstrap_secrets.env at startup.
#    Never commit or document secret values.

# 3. Start all services (builds images; api applies migrations; vault-init
#    initializes/unseals Vault and seeds it from the bootstrap file)
docker compose up -d --build

# 4. Seed canonical data (plans + platform settings; run once after first start)
docker exec loyallia-api python manage.py seed_subscription_plans
docker exec loyallia-api python manage.py seed_platform_settings

# 5. Access points
# Dashboard:       http://localhost:33906
# SuperAdmin:      http://localhost:33906/superadmin/settings
# API Docs:        http://localhost:33905/api/v1/docs/
# API Health:      http://localhost:33905/api/v1/health/
# MinIO Console:   http://localhost:33904
# Flower:          http://localhost:33907
# Vault UI:        https://localhost:33908
# Grafana:         http://localhost:33910
# Prometheus:      http://localhost:33909
```

### Credential Setup (One-Time)

All secrets are stored in **HashiCorp Vault** (`secret/data/loyallia/<environment>` — `development` locally, `production` in production). There are **no secrets in `.env`, code, or Git**; `.env` carries non-secret configuration only.

Run the local readiness checks before claiming any integration is configured.

To update credentials via UI:
1. Log in with a local SuperAdmin account configured by the operator.
2. Go to `/superadmin/settings`
3. Click "Configure credentials in Vault →" on any integration card
4. Edit inline, click "Save to Vault"

---

## Service Ports (33900+ Range)

| Port  | Service           | Internal Port | Notes                       |
|-------|-------------------|---------------|-----------------------------|
| 33900 | PostgreSQL 17     | 5432          | Primary database            |
| 33901 | PgBouncer         | 6432          | Connection pooling          |
| 33902 | Redis 7           | 6379          | Cache + Celery              |
| 33903 | MinIO (API)       | 9000          | File storage                |
| 33904 | MinIO (Console)   | 9001          | Admin UI                    |
| 33905 | Django API        | 8000          | REST API                    |
| 33906 | Next.js Dashboard | 3000          | Frontend                    |
| 33907 | Flower            | 5555          | Celery monitor              |
| 33908 | HashiCorp Vault   | 8200          | Secrets (HTTPS/TLS)         |
| 33909 | Prometheus        | 9090          | Metrics                     |
| 33910 | Grafana           | 3000          | Dashboards                  |
| 33911 | PostgreSQL replica| 5432          | Read replica                |
| 33912 | Loki              | 3100          | Log aggregation             |
| 33914 | WhatsApp bridge   | 3001          | Baileys bridge              |
| 34200 | AI agent service  | 80            | AI assistant backend        |

> All dev ports bind `127.0.0.1` by default. Set `DOCKER_BIND_HOST=0.0.0.0` to expose nginx/alertmanager/redis-sentinel on all interfaces (LAN/mobile testing).

> **Memory Budget**: 12GB total cluster limit (~9.4GB allocated, headroom for OS/Docker). See `docker-compose.yml` header for per-service allocation.

---

## Subscription Plans

| Plan | Monthly | Annual | AI | Agent API | Geo |
|------|---------|--------|-----|-----------|-----|
| Trial (5 days) | Free | — | ✅ | ✅ | ✅ |
| Starter | $29 | $290 | ❌ | ❌ | ❌ |
| Professional | $75 | $750 | ❌ | ❌ | ✅ |
| Enterprise | $149 | $1,490 | ✅ | ✅ | ✅ |

Canonical source: `backend/apps/billing/fixtures/subscription_plans.json` (seeded by `seed_subscription_plans`).

---

## Documentation Index

| Document | Path | Description |
|----------|------|-------------|
| **Start Here** | `docs/01-start-here/LOYALLIA-DOC-START_HERE.md` | Developer onboarding: product, stack, local setup, repo map |
| **Agent Onboarding** | `docs/01-start-here/LOYALLIA-DOC-AGENT_ONBOARDING.md` | Coding-agent onboarding: rules, workflow, credentials, E2E |
| **Documentation Index** | `docs/LOYALLIA-DOC-00-INDEX.md` | Master index of all project documentation |
| **Architecture & Diagrams** | `docs/02-architecture/LOYALLIA-DOC-ARCHITECTURE.md` | System architecture, sequence diagrams, flowcharts, ERD (Mermaid) |
| **Port Authority** | `docs/08-references/LOYALLIA-DOC-PORT_AUTHORITY.md` | Port map |
| **Docker Compose** | `docker-compose.yml` | Full local/staging stack — all open source |

---

## Development

### Running Tests

Backend tests run **inside Docker only** (they resolve hostnames like `postgres`, `redis`, `vault` on the compose network).

#### Backend — Unit Tests
```bash
docker compose up -d
docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q
```

#### Backend — Integration Tests (PgBouncer path)
```bash
docker exec loyallia-api pytest --ds=loyallia.settings.test_integration
```

#### Frontend — Unit Tests
```bash
cd frontend && npm run test:unit
```

#### E2E — By Module (~1-2 min each)
```bash
cd frontend
npm run test:e2e:smoke         # Critical path only
npm run test:e2e:auth          # Login, registration, OAuth
npm run test:e2e:programs      # Program CRUD, wizard
npm run test:e2e:customers     # Customer list, import, search
npm run test:e2e:campaigns     # SMS, email, WhatsApp campaigns
npm run test:e2e:settings      # Settings, billing
npm run test:e2e:analytics     # Dashboard KPIs
npm run test:e2e:automation    # Automation rules
npm run test:e2e:scanner       # QR scanner (STAFF)
npm run test:e2e:wallet        # Wallet/pass lifecycle
npm run test:e2e:whatsapp      # WhatsApp bridge/campaigns
npm run test:e2e:security      # SRS hardening, rate limits
npm run test:e2e:superadmin    # Platform admin, tenant mgmt
```

#### E2E — Full Suite
```bash
cd frontend && npm run test:e2e
```

#### E2E — Against Production
```bash
cd frontend && npm run test:e2e:prod:smoke   # read-only smoke
cd frontend && npm run test:e2e:prod         # full suite (serial, 1 worker)
```
See `docs/03-guides/LOYALLIA-DOC-PRODUCTION_E2E_TESTING.md` for the full production E2E guide.

### Code Quality

```bash
cd backend
python3 -m ruff check .        # Linting
python3 -m ruff format --check .  # Formatting
find . -name '*.py' | xargs wc -l | awk '$1>650'  # File size check
```

### Environment Variables

Non-secret configuration is provided via environment variables in your `.env` file (or `docker-compose.override.yml`). **Secrets are never placed in `.env`** — they are managed exclusively through HashiCorp Vault. Set `DOCKER_BIND_HOST=0.0.0.0` to expose ports on all interfaces (LAN/mobile testing). Default is `127.0.0.1` (localhost-only).

**Frontend (Next.js) required variables** — set in `frontend/.env.local` (dev) or as
build args (production). `NEXT_PUBLIC_*` values are inlined at build time:

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_API_URL` | Public API base URL |
| `NEXT_PUBLIC_APP_URL` | Public app base URL |
| `NEXT_PUBLIC_NOMINATIM_URL` | Forward geocoding (address search) endpoint |
| `NEXT_PUBLIC_NOMINATIM_REVERSE_URL` | Reverse geocoding (coordinates → address) endpoint |
| `NEXT_PUBLIC_LEAFLET_ICON_URL` | Leaflet marker icon CDN prefix |

The three map variables are **required for map features** (LocationPicker / LocationMap).
If any is missing, `frontend/src/lib/constants.ts` detects it at load and the map
components show the Spanish error `Configuración de mapas incompleta...` instead of a map.
See `frontend/README.md` for the full frontend variable list.

---

*Platform: Loyallia by SomaTech LAT*

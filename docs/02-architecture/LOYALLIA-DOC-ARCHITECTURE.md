---
title: "LOYALLIA — SYSTEM ARCHITECTURE"
document_id: "LOYALLIA-DOC-ARCHITECTURE"
version: "2.1"
status: "approved"
last_updated: "2026-12-09"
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
| **Document ID** | LOYALLIA-DOC-ARCHITECTURE |
| **Title** | LOYALLIA — System Architecture |
| **Version** | 2.1 |
| **Date** | 2026-12-09 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011 |
| **Parent Document** | N/A |
| **Supersedes** | v1.0 (2026-09-16) — diagram set rewritten against code |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/02-architecture/LOYALLIA-DOC-ARCHITECTURE.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 2.0 | 2026-12-08 | Engineering Lead | Full rewrite against code truth: real stack (Django 5 + Django Ninja on Gunicorn, Next.js 14 standalone, PostgreSQL 17 + PgBouncer, Redis, Celery queues, Vault, MinIO, monitoring, host nginx TLS), accurate container/service map from docker-compose, request-flow diagrams, corrected domains and endpoints. Removed stale ERD (superseded by LOYALLIA-DOC-DATA-MODEL) and the dated change-log appendix (facts folded into body). |
| 2.1 | 2026-12-09 | Engineering Lead | Reconciled to single backup method; removed offsite/shell-toolkit references. |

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
| LOYALLIA-DOC-DATA-MODEL | Data Model (generated from code) | Subject (persistent model) |
| LOYALLIA-DOC-API-REFERENCE | API Reference (generated from OpenAPI) | Subject (HTTP surface) |
| LOYALLIA-DOC-PASS-ENGINE-ARCHITECTURE | Wallet Pass Engine Architecture | Subject (wallet issuance) |
| LOYALLIA-DOC-AGENT-V3-ARCH-001 | Agent V3 Architecture | Subject (AI agent layer) |
| LOYALLIA-DOC-BOOTSTRAP_ARCHITECTURE | Zero Trust Bootstrap Architecture | Reference (secrets bootstrap) |
| LOYALLIA-DOC-BACKUP_ARCHITECTURE | Backup & Disaster Recovery Architecture | Reference (recovery) |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Engineering Lead | — | — | 2026-12-08 | Approved |
| Product Owner | — | — | 2026-12-08 | Approved |
| Security Officer | — | — | — | Pending Review |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-12-08 | Engineering Lead | v2.0 rewritten from code |
| Approved | 2026-12-08 | Engineering Lead | Document approved for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

---

# LOYALLIA — SYSTEM ARCHITECTURE

Owner: backend · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## 1. Purpose & Scope

Loyallia is a multi-tenant digital loyalty SaaS: businesses design wallet
loyalty programs, customers enroll and carry passes in Apple/Google Wallet,
staff record transactions through a scanner PWA, and the platform runs
campaigns, automations, analytics and billing around that core.

This document describes the **real, as-built system**: the runtime stack, the
container/service map, the HTTP request flow, the asynchronous processing
model, and the security/secret boundaries. Detailed per-area documents are
listed in Related Documents; this is the parent architecture.

**Scope:** platform architecture and runtime topology.
**Out of scope:** API surface details (see LOYALLIA-DOC-API-REFERENCE),
persistent model details (see LOYALLIA-DOC-DATA-MODEL), bootstrap procedures
(LOYALLIA-DOC-BOOTSTRAP_ARCHITECTURE), backup/DR (LOYALLIA-DOC-BACKUP_ARCHITECTURE).

## 2. Runtime Stack (as-built)

| Layer | Technology | Evidence |
|-------|-----------|----------|
| HTTP API | **Django 5 + Django Ninja** (no DRF) | `backend/loyallia/urls.py`, `apps/api/router.py` |
| API server | **Gunicorn, 4 workers × gthread (4 threads)**, timeout 120s, max-requests 1000 | `docker-compose.serve.yml`, `backend/Dockerfile` CMD (dev compose runs `runserver`) |
| Web | **Next.js 14 (app router) standalone** — `output: 'standalone'`, served by `node server.js` | `frontend/next.config.js`, `docker-compose.serve.yml` |
| Database | **PostgreSQL 17.4** primary + streaming replica | `docker-compose.yml` (`postgres`, `postgres-replica`) |
| Connection pooling | **PgBouncer v1.25.1, transaction pooling** (`pool_mode = transaction`) | `deploy/pgbouncer/` |
| Cache / broker / rate limit | **Redis 7.4.3** (cache, Celery broker, Redis-backed rate limiting that fails open) + **Redis Sentinel** | `docker-compose.yml`, `backend/common/rate_limit.py` |
| Async | **Celery 5** — 3 workers (queues `pass_generation`, `push_delivery`, `default,email,billing,whatsapp_delivery,sms_delivery`) + **celery-beat** (`django_celery_beat` DatabaseScheduler) + **Flower** monitor | `docker-compose.yml`, `backend/loyallia/settings/celery_config.py` |
| Secrets | **HashiCorp Vault 1.19** — KV v2 (`secret/data/loyallia/{development,production}`), runtime file/token injection at `/run/loyallia-vault`, 5-minute read cache | `deploy/vault/init.sh`, `backend/common/vault.py` |
| Object storage | **MinIO** (S3-compatible) — QR images, logos, media, pass assets | `docker-compose.yml` (`minio`, `minio-init`) |
| Monitoring | **Prometheus 3.3, Grafana 12, Loki 3.5, Alertmanager 0.28** on `monitoring-net` | `docker-compose.yml`, `deploy/prometheus.yml`, `deploy/alerts/` |
| Edge | **nginx (host-level, not a container)** — TLS termination (Let's Encrypt, TLS 1.2/1.3, HTTP/2), routing, security headers | `deploy/rewards.loyallia.com.conf` |
| WhatsApp | **whatsapp-bridge** (Baileys-based, `services/whatsapp-bridge`) | `docker-compose.yml` |
| AI agent runtime | **Agent Zero** vendored at `services/agent-zero/` (MIT, pinned SHA), container `loyallia-agent`, internal :80 | `services/agent-zero/VENDOR.md` |
| Tests | pytest (Docker only), Vitest, Playwright (E2E) | `docker-compose.test.yml`, `frontend/` |

Production domain: `rewards.loyallia.com` (all infrastructure ports bind to
`127.0.0.1` on the host and are reachable only through nginx or SSH tunnel).
The production server IP is intentionally never documented; refer to it as
`<prod-server-ip>`.

## 3. Container / Service Map

Source of truth: `docker-compose.yml` (+ overrides). All host ports bind to
loopback (`127.0.0.1`). Container names are prefixed `loyallia-`.

| Compose service | Image / build | Host port (container) | Role |
|-----------------|---------------|----------------------|------|
| `postgres` | `postgres:17.4-alpine` | 33900 (5432) | Primary database |
| `postgres-replica` | `postgres:17.4-alpine` | 33911 (5432) | Streaming replica |
| `pgbouncer` | `edoburu/pgbouncer:v1.25.1-p0` | 33901 (6432) | Transaction-mode pooler |
| `redis` | `redis:7.4.3-alpine` | 33902 (6379) | Cache + Celery broker + rate-limit counters |
| `redis-sentinel` | `redis:7.4.3-alpine` | 26379 (26379) | Redis failover sentinel |
| `minio` | `minio/minio` | 33903 (9000), 33904 (9001) | S3 object storage + console |
| `minio-init` | `minio/mc` | — | One-shot bucket provisioning |
| `api` | build `backend/` | 33905 (8000) | Django + Django Ninja (dev: `runserver`; serve/prod: Gunicorn 4×gthread) |
| `web` | build `frontend/` | 33906 (3000) | Next.js 14 app (dashboard, scanner PWA, portal, enrollment; standalone `node server.js` in serve/prod) |
| `celery-pass` | build `backend/` | — | Worker: queue `pass_generation` (QR, pass builds/updates, wallet class/object sync), concurrency 2 |
| `celery-push` | build `backend/` | — | Worker: queue `push_delivery` (APNs/FCM campaign pushes), concurrency 2 |
| `celery-default` | build `backend/` | — | Worker: queues `default,email,billing,whatsapp_delivery,sms_delivery`, concurrency 2 |
| `celery-beat` | build `backend/` | — | Periodic scheduler (django-celery-beat DB scheduler) |
| `flower` | build `backend/` | 33907 (5555) | Celery monitor (basic auth credential from Vault `flower_basic_auth`) |
| `whatsapp-bridge` | build `services/whatsapp-bridge` | 33914 (3001) | WhatsApp Web bridge (Baileys) |
| `vault` | `hashicorp/vault:1.19.0` | 33908 (8200) | Secrets authority (KV v2) |
| `vault-init` | `hashicorp/vault:1.19.0` | — | One-shot Vault init + non-destructive secret seeding + runtime file creation |
| `prometheus` | `prom/prometheus:v3.3.0` | 33909 (9090) | Metrics |
| `grafana` | `grafana/grafana:12.0.0` | 33910 (3000) | Dashboards |
| `loki` | `grafana/loki:3.5.0` | 33912 (3100) | Log aggregation |
| `alertmanager` | `prom/alertmanager:v0.28.0` | 9093 (9093) | Alert routing |
| `ai-agent` | build `services/agent-zero/` | 34200 (80) | Agent Zero runtime (loopback UI only; internal DNS alias `ai-agent` on `backend-net`) |

Host-level (not in Compose): **nginx** terminating TLS for
`rewards.loyallia.com` and routing to `web` / `api` / `minio`.

Compose files: `docker-compose.yml` (base/dev), `docker-compose.serve.yml`
(surgical override: Gunicorn + standalone Next — same data, Vault path and
ports), `docker-compose.prod.yml` (production settings, no source mounts),
`docker-compose.test.yml` (one-off pytest runner), plus
`docker-compose.override.yml.example`.

### 3.1 Networks

| Network | Members | Purpose |
|---------|---------|---------|
| `frontend-net` | nginx (host) → `web`, `api` | Public-facing edge traffic |
| `backend-net` | `api`, all Celery services, `postgres*`, `pgbouncer`, `redis`, `minio`, `vault`, `flower`, `whatsapp-bridge`, `ai-agent` | Internal service traffic; no public egress for `ai-agent` |
| `monitoring-net` | `prometheus`, `grafana`, `loki`, `alertmanager` | Observability plane |

## 4. Request Flow

### 4.1 HTTP routing (nginx, TLS termination)

```mermaid
flowchart LR
  B[Browser / Phone<br/>rewards.loyallia.com] -->|HTTPS 443 TLS 1.2/1.3| N[nginx host-level]

  N -->|"/ and app pages"| W[web — Next.js 14<br/>standalone :3000]
  N -->|"exact-match /api/chat and /api/chat/ (AI chatbot edge proxy)"| W
  N -->|"/api/v1/auth/ , /api/v1/upload/ , /api/*"| A[api — Django 5 + Ninja<br/>Gunicorn 4×gthread :8000]
  N -->|"/assets/*"| M[(MinIO :9000<br/>assets bucket)]

  W -->|"/api/:path* rewrite (in-cluster)"| A
```

Text form: the client hits nginx on `rewards.loyallia.com:443`. nginx
terminates TLS (Let's Encrypt certificate, HTTP/2, HSTS/CSP headers) and
proxies: `/` to the Next.js server; `/api/chat` and `/api/chat/` (exact
matches, required by the app's trailing-slash redirects) to the Next.js route
handler `frontend/src/app/api/chat/route.ts`; `/api/` (including
`/api/v1/auth/` and `/api/v1/upload/`) to Django; `/assets/` to MinIO. The
Next.js server additionally rewrites `/api/:path*` to the in-cluster API
(`http://api:8000`).

### 4.2 Backend request lifecycle

```mermaid
flowchart TB
  subgraph Edge
    NX[nginx TLS]
  end
  subgraph App["api (Django 5 + Django Ninja, Gunicorn 4×gthread)"]
    MW["Middleware chain:<br/>RequestID → CSPNonce → RateLimit(Redis) →<br/>Sessions → Locale → CSRF → TenantMiddleware(JWT) →<br/>AIRateLimit → AuditUser"]
    RG["Ninja routers<br/>/api/v1/** + /api/v1/ai/** + /wallet/apple/**"]
    PE["Plan enforcement<br/>common/plan_enforcement.py"]
  end
  subgraph Data
    PGB[(PgBouncer<br/>transaction pooling)]
    PG[(PostgreSQL 17.4<br/>primary + replica)]
    RD[(Redis 7.4<br/>cache · broker · rate limits)]
    VLT[(Vault KV v2<br/>via /run/loyallia-vault<br/>5-min cache)]
    MIO[(MinIO<br/>assets)]
  end
  subgraph Async["Celery (Redis broker)"]
    CP[celery-pass<br/>pass_generation]
    CU[celery-push<br/>push_delivery]
    CD[celery-default<br/>default·email·billing·whatsapp·sms]
    CB[celery-beat]
  end

  NX --> MW --> RG
  RG --> PE
  RG --> PGB --> PG
  RG <--> RD
  RG --> MIO
  RG -->|"get_secret() runtime reads<br/>(wallet certs, API keys)"| VLT
  RG -->|".delay() enqueue"| RD
  CB -->|schedules| RD
  RD --> CP & CU & CD
  CP & CU & CD --> PGB
  CP --> MIO
  CP & CU --> VLT
```

Key middleware facts (from `backend/loyallia/settings/base.py`): request-ID
tracing, CSP nonce injection, **Redis-backed rate limiting that fails open**,
tenant resolution from the JWT (`apps.tenants.middleware.TenantMiddleware`),
AI-specific hourly/daily rate limiting, and audit user tracking for
`created_by`/`updated_by`.

Every tenant-scoped query filters by `tenant_id` (or proves SUPER_ADMIN /
platform auth). Cross-tenant access is rejected at the ORM and API layers.

### 4.3 Enrollment → wallet pass issuance (verified sequence)

1. Customer scans the business poster QR (normal camera) → browser opens
   `https://rewards.loyallia.com/enroll/{program_slug}`.
2. Page fetches public program data (`GET /api/v1/programs/{slug}/public/` /
   `GET /api/v1/cards/public/{card_id}/`) and renders the branded form.
3. Customer submits → `POST /api/v1/customers/enroll/?card_id={card_id}`
   (public, IP rate-limited 10/hour). Backend creates `Customer` +
   `CustomerPass` and enqueues QR generation.
4. Celery `pass_generation` worker (`generate_qr_for_pass`) creates the
   HMAC-SHA256-signed QR token (`{serial}:{timestamp}:{hmac}`, Vault key
   `pass_hmac_secret`) and stores the image in MinIO (`assets/qr/{pass_id}.png`).
5. Enrollment page polls `GET /api/v1/wallet/status/{pass_id}/`; when ready it
   offers `GET /api/v1/wallet/apple/{pass_id}/` (signed `.pkpass` built by the
   pass engine with Vault-held Apple certificates) and
   `GET /api/v1/wallet/google/{pass_id}/` (Google Wallet JWT save URL).
6. Pass updates later re-run through `trigger_pass_update` (same queue) and are
   pushed to installed passes via APNs background pushes / Google Wallet
   messages (see LOYALLIA-DOC-PASS-ENGINE-ARCHITECTURE).

### 4.4 Staff scanner transaction (verified sequence)

There are **two distinct QR flows** — this is critical:

| Actor | Scans | With | Purpose |
|-------|-------|------|---------|
| Customer | Business poster QR | Normal phone camera | Enrollment → browser → pass saved to Wallet |
| Staff | Customer's Wallet pass QR | **Loyallia Scanner PWA** (`rewards.loyallia.com/scanner/scan`) | Records stamp/cashback/redemption in the database |

The scanner is a **PWA** on the same Next.js app (no app store). The staff
member logs in (JWT), then per scan: `POST /api/v1/scanner/v2/validate/`
verifies the HMAC QR token and loads the pass; `POST /api/v1/scanner/v2/transact/`
records the `Transaction` and updates the `CustomerPass` balances
(idempotency keys + rule evaluation in `apps/redemption/`). The pass-update
pipeline then refreshes the wallet pass (≤ 30 s target).

## 5. Asynchronous Processing

| Queue | Worker service | Workloads |
|-------|---------------|-----------|
| `pass_generation` | `celery-pass` | QR generation, `.pkpass`/Google object rebuilds, wallet class/object sync, Apple/Google pass pushes, analytics rollups (`apps/customers/tasks.py`) |
| `push_delivery` | `celery-push` | Campaign wallet pushes (APNs/FCM) |
| `default`, `email`, `billing`, `whatsapp_delivery`, `sms_delivery` | `celery-default` | Email (Mailjet/SMTP), billing jobs, WhatsApp/SMS campaigns, automations |
| (scheduling) | `celery-beat` | Periodic automations, expiries, win-back, backup jobs (`apps/backup/tasks.py` — `run_full_backup` daily 03:00 writes the PostgreSQL/Redis/Vault/media `tar.gz` archive to MinIO) |

All workers read secrets from Vault at runtime (including Apple/Google wallet
certificates for pass generation and push auth). `celery-beat` persists its
schedule in the database (django-celery-beat), so schedules survive restarts.

## 6. Secrets & Runtime Configuration

- **Vault is the only secret store.** No secrets in `.env`, code, or Git.
- KV v2 path: `secret/data/loyallia/development` (dev/test) or
  `secret/data/loyallia/production`. Never test against the production path.
- `vault-init` seeds secrets **non-destructively** (existing keys are never
  reverted) and writes runtime files (`postgres_password`, `redis_password`,
  `minio_root_user`, `minio_root_password`, `app-token`, `loyallia-app.hcl`)
  into the `vault_runtime` volume, mounted read-only at `/run/loyallia-vault`
  in every container.
- Application reads go through `common.vault.get_secret()` with a **5-minute
  cache**; `clear_cache()` after writes. `put_secret()` is SUPER_ADMIN-only,
  audited, and allowlisted per integration
  (`backend/apps/tenants/super_admin_api/integration_config.py`, 14 groups:
  google_wallet, apple_wallet, payment_gateway, mailjet, google_oauth,
  whatsapp_bridge, twilio_sms, twilio_verify, twilio_api_key, twilio_test,
  apple_nfc, ai_agent, backup_config, odoo_crm).
- Wallet material lives in Vault and is read at runtime: Apple Pass Type
  certificate + key, WWDR certificate, team ID, pass type ID, NFC public key;
  Google service-account JSON, issuer ID, OAuth client credentials. See
  LOYALLIA-DOC-PASS-ENGINE-ARCHITECTURE and
  LOYALLIA-DOC-APPLE_WALLET_WEB_PKPASS_NFC.

## 7. Storage Layout

| Store | Contents |
|-------|----------|
| PostgreSQL 17.4 | All relational data (see LOYALLIA-DOC-DATA-MODEL). Replica available for read scaling/backups. |
| MinIO | Static assets and generated media: QR images (`assets/qr/`), logos, strip images, exported previews. nginx serves `/assets/` directly from MinIO. |
| Redis | Ephemeral: cache, Celery broker, rate-limit counters, sessions cache. Safe to flush except broker state. |
| Vault | Secrets only (never user passwords — those are Django password hashes in PostgreSQL). |

## 8. Monitoring & Observability

- **Prometheus** scrapes service metrics (config `deploy/prometheus.yml`),
  **Alertmanager** routes alerts (rules in `deploy/alerts/`),
  **Grafana** dashboards, **Loki** aggregates container logs.
- Health endpoints: `GET /api/v1/health/` (status/version) and
  `GET /api/v1/health/ready/` (database + cache readiness).
- Every HTTP request carries a request ID (middleware) for trace
  correlation across nginx → Django → Celery.
- Celery is monitored by Flower (loopback-only, basic auth from Vault).

## 9. Security Boundaries

| Boundary | Control |
|----------|---------|
| Internet → platform | nginx TLS 1.2/1.3, HSTS/CSP/security headers, only 443 exposed publicly |
| Host ports | All Compose ports bound to `127.0.0.1` — reachable only via nginx or SSH tunnel |
| API authentication | JWT (`apps.authentication`), refresh-token rotation, lockout on failed logins |
| Tenant isolation | `TenantMiddleware` + mandatory `tenant_id` filtering; cross-tenant tests in `backend/tests/security/` |
| Rate limiting | Redis-backed middleware (fails open) + per-endpoint rules (auth, wallet, scanner, AI, admin, uploads) + per-plan quotas via `common/plan_enforcement.py` |
| Secrets | Vault only; runtime file injection; no secret ever logged or returned (prefix-only logging for API keys) |
| AI agent zone | `ai-agent` has no public ingress; platform-only transport via `ai_proxy` with Vault-injected API key (see LOYALLIA-DOC-AGENT-V3-ARCH-001) |
| Container hardening | `no-new-privileges`, `cap_drop: ALL`, resource limits, healthchecks on all services |

## 10. AI Assistant Layer (summary)

The dashboard chatbot flows Browser → Next.js `/api/chat` route (per-IP rate
limit, size cap 8000 chars, JWT forwarded) → Django
`/api/v1/tenants/me/ai-chat/` (role, feature and quota gates, session
binding) → `ai_proxy` (Vault-injected key, server-side PII re-mask) → the
vendored Agent Zero runtime over its HTTP contract. Wallet-studio design
helpers use the separate `/api/v1/ai/*` endpoints. Full architecture,
lifecycle and isolation model: LOYALLIA-DOC-AGENT-V3-ARCH-001.

## 11. Environment Topology

| Concern | Development | Production |
|---------|-------------|------------|
| Compose files | `docker-compose.yml` | `docker-compose.yml` + `docker-compose.serve.yml` / `docker-compose.prod.yml` |
| API process | `runserver` | Gunicorn (4 × gthread) |
| Web process | `next dev` / standalone | standalone `node server.js` |
| Django settings | `loyallia.settings.development` | `loyallia.settings.production` |
| Database | `loyallia_dev` | `loyallia` (via PgBouncer; direct `--database=direct` for migrations) |
| Vault path | `secret/data/loyallia/development` | `secret/data/loyallia/production` |
| Bootstrap | `deploy/bootstrap/bootstrap-development.sh` | `deploy/bootstrap/bootstrap-production.sh` |

Dev and production bootstrap credentials are strictly separate: a dev
compromise must never grant access to production services.

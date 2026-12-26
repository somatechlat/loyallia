---
title: "Loyallia Deployment & Release Runbook"
document_id: "LOYALLIA-DOC-DEPLOYMENT_GUIDE.MD"
version: "1.0"
status: "approved"
last_updated: "2026-12-08"
author: "ops"
owner: "ops"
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
| **Document ID** | LOYALLIA-DOC-DEPLOYMENT_GUIDE.MD |
| **Title** | Loyallia Deployment & Release Runbook |
| **Version** | 1.0 |
| **Date** | 2026-12-08 |
| **Author** | ops |
| **Approver** | Product Owner |
| **Owner** | ops |
| **Classification** | Internal Use |
| **Status** | approved |
| **Location** | `docs/04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | ops | Rewritten by documentation audit. Aligned with live production state: `COMPOSE_FILE` serve-override model (`docker-compose.serve.yml`), Gunicorn/standalone-Next process managers, `loyallia_dev` database, serve-switch enable/rollback with `pre-serve01` image tags, real container and port inventory. Supersedes prior 1.x content (which described a `docker-compose.prod.yml`-only flow). |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| ops | Author / Owner | Maintains document |
| Product Owner | Approver | Business validation |
| Engineering Lead | Reviewer | Release approval |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-INCIDENT_ROLLBACK | Incident & Rollback Runbook | Rollback detail and incident response |
| LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK | Backup & Restore Runbook | Pre-release backup |
| LOYALLIA-DOC-VAULT | Vault & Secrets Runbook | Secret validation before release |
| LOYALLIA-DOC-E2E_TESTING_RUNBOOK | Test Battery & Baseline Restore Runbook | Post-release verification |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Major changes increment the major version; minor corrections increment the minor version.
4. Deprecated documents are hard-deleted; git history is the audit trail.
5. All dates use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| ops | — | — | 2026-12-08 | Approved |
| Product Owner | — | — | — | Pending Review |

# Loyallia Deployment & Release Runbook

> Owner: ops · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## 1. Purpose & Scope

How Loyallia runs in production and how to ship a release to it: the compose file
model (`COMPOSE_FILE` + the `docker-compose.serve.yml` switch), per-release
upgrades, and rollback. Initial server provisioning is summarized in §8 and lives
in `deploy/bootstrap/`.

## 2. Production Topology

- **Server:** Ubuntu, 4 vCPU / 31 GB RAM, Docker Compose v2. Host: `<prod-server-ip>`.
- **Stack root:** `/opt/loyallia` (git repository, `main` branch).
- **Public entry:** host **nginx** terminates TLS for `rewards.loyallia.com` and
  proxies to two upstreams: `django_api` → `127.0.0.1:33905` (API) and
  `nextjs_web` → `127.0.0.1:33906` (web). Nginx runs on the host, not in Docker.
- **Database:** PostgreSQL 17.4, database **`loyallia_dev`** (this is production
  data), user `loyallia`. Streaming replica on `postgres-replica`.
- **Secrets:** HashiCorp Vault (`loyallia-vault`), KV v2 path read by the app:
  `secret/data/loyallia/development` (historical name, set via `VAULT_SECRET_PATH`
  in `/opt/loyallia/.env`). See `LOYALLIA-DOC-VAULT.md`.

### Containers (`docker compose ps`)

| Container | Role | Host port |
|-----------|------|-----------|
| `loyallia-web` | Next.js web (pre-built standalone, `node server.js`) | 33906 |
| `loyallia-api` | Django API (Gunicorn 4 workers × 4 gthread, `0.0.0.0:8000`) | 33905 |
| `loyallia-ai-agent` | Agent Zero AI service | 34200 |
| `loyallia-postgres` | PostgreSQL 17.4 primary | 33900 |
| `loyallia-postgres-replica` | Streaming replica (hot standby) | 33911 |
| `loyallia-pgbouncer` | Connection pooler (transaction mode) | 33901 |
| `loyallia-redis` | Cache / Celery broker | 33902 |
| `loyallia-redis-sentinel` | Redis Sentinel | 26379 (via `DOCKER_BIND_HOST`, default 127.0.0.1) |
| `loyallia-celery-default` / `-push` / `-pass` | Celery workers (queues `default`, `push`, `pass`) | — |
| `loyallia-celery-beat` | Celery Beat scheduler | — |
| `loyallia-flower` | Celery monitoring UI | 33907 |
| `loyallia-whatsapp-bridge` | WhatsApp bridge (Baileys) | 33914 |
| `loyallia-minio` | S3-compatible storage (passes + assets) | 33903 (S3), 33904 (console) |
| `loyallia-vault` | HashiCorp Vault 1.19 | 33908 (in-network `8200`) |
| `loyallia-vault-init` | One-shot Vault init/unseal/seed | — |
| `loyallia-prometheus` | Metrics | 33909 |
| `loyallia-grafana` | Dashboards | 33910 |
| `loyallia-loki` | Logs | 33912 |
| `loyallia-alertmanager` | Alert routing | 9093 (via `DOCKER_BIND_HOST`, default 127.0.0.1) |
| `loyallia-searxng` | Search service | — |
| `loyallia-minio-init` | One-shot MinIO bucket init | — |

## 3. The `COMPOSE_FILE` Model and the Serve Override

`/opt/loyallia/.env` selects which compose files are active via `COMPOSE_FILE`.
Two layouts exist:

| Layout | `COMPOSE_FILE` | api process | web process |
|--------|----------------|-------------|-------------|
| Base (pre-serve / dev process managers) | `/opt/loyallia/docker-compose.yml` | `runserver` | `next dev` |
| SERVE-01 (current production) | `/opt/loyallia/docker-compose.yml:/opt/loyallia/docker-compose.serve.yml` | Gunicorn (4 × 4 gthread, `0.0.0.0:8000`) | pre-built standalone Next (`node server.js`) |

`docker-compose.serve.yml` changes **only** how HTTP is served. Data
(`loyallia_dev`), the Vault path and its Apple/Google wallet certificates,
PgBouncer, Celery, Redis, all ports (33905 / 33906) and host nginx stay the
same. The api command also runs `migrate --database=direct` and `collectstatic`
on every container start.

> **Note:** `docker-compose.prod.yml` also exists in the repository (used by
> `deploy/bootstrap/bootstrap-production.sh` and the backup/DR/factory-reset
> scripts, which pass their own `-f` flags). It is **not** the file set selected
> on the live server — the live selection is base + serve override, as above.

## 4. Enable the Serve Override (SERVE-01 switch)

```bash
# 1. Edit /opt/loyallia/.env — set:
#    COMPOSE_FILE=/opt/loyallia/docker-compose.yml:/opt/loyallia/docker-compose.serve.yml

# 2. Apply
cd /opt/loyallia
docker compose up -d

# 3. Verify process managers
docker compose exec api sh -c 'ps aux | grep -E "gunicorn|runserver" | grep -v grep'
docker compose exec web sh -c 'ps aux | grep -E "node server.js|next" | grep -v grep'

# 4. Health
curl -sf http://127.0.0.1:33905/api/v1/health/ && echo "API OK"
curl -sf http://127.0.0.1:33906/api/v1/health/ && echo "WEB OK"
curl -sfI https://rewards.loyallia.com/api/v1/health/ && echo "PUBLIC OK"
```

Note from `docker-compose.serve.yml`: keep the api `sh -c` command on a single
line — folded-YAML line breaks silently truncate it.

## 5. Per-Release Upgrade

```bash
cd /opt/loyallia

# 1. Take a backup first (see LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md)
docker exec loyallia-postgres pg_dump -U loyallia -d loyallia_dev \
  --format=custom --compress=9 -f /tmp/pre-release.dump
docker cp loyallia-postgres:/tmp/pre-release.dump /var/backups/loyallia/manual/

# 2. Fetch and check out the release (main or tag)
git fetch --all && git checkout <release-tag>

# 3. Rebuild and restart (build args NEXT_PUBLIC_* / NEXT_INTERNAL_API_URL are
#    provided by docker-compose.serve.yml for the web image)
docker compose build
docker compose up -d

# 4. Migrations run automatically on api start; to run them explicitly:
docker compose exec api python manage.py migrate --database=direct --noinput
docker compose exec api python manage.py collectstatic --noinput

# 5. Post-release audits (report-only)
docker compose exec api python manage.py seed_subscription_plans --check
docker compose exec api python manage.py check_vault_config
docker compose exec api python manage.py verify_schema --dry-run

# 6. Health verification
curl -sf http://127.0.0.1:33905/api/v1/health/ready/ && echo "API READY"
curl -sf http://127.0.0.1:33906/api/v1/health/ && echo "WEB OK"
curl -sfI https://rewards.loyallia.com/ && echo "PUBLIC OK"

# 7. Optional: smoke the test battery (see LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md)
```

### Seed / bootstrap commands (initial deployment or new environments only)

```bash
docker compose exec api python manage.py seed_subscription_plans
docker compose exec api python manage.py seed_platform_settings
docker compose exec api python manage.py recover_admin_access \
    --email "admin@loyallia.com" --password "$ADMIN_PASSWORD" --create --force
```

`recover_admin_access` is the only supported way to create/recover the admin
account. `seed_subscription_plans --archive-orphans` archives (never deletes)
orphan plan rows; use only after a normal seed run.

## 6. Rollback

Rollback of SERVE-01 = remove the serve override and go back to the base file
set. The pre-serve images are preserved as `loyallia-api:pre-serve01` and
`loyallia-web:pre-serve01`.

```bash
# 1. Edit /opt/loyallia/.env — set:
#    COMPOSE_FILE=/opt/loyallia/docker-compose.yml   (serve override removed)

# 2. Restore pre-serve images ONLY IF api/web images were rebuilt after SERVE-01
#    (compose runs the untagged `loyallia-api` / `loyallia-web` = `:latest`):
docker tag loyallia-api:pre-serve01 loyallia-api:latest
docker tag loyallia-web:pre-serve01 loyallia-web:latest

# 3. Apply
cd /opt/loyallia
docker compose up -d

# 4. Verify (web back on next dev / api back on runserver)
docker compose ps
curl -sf http://127.0.0.1:33905/api/v1/health/ && echo "API OK"
curl -sf http://127.0.0.1:33906/api/v1/health/ && echo "WEB OK"
```

For code-level rollback (a bad release, not a process-manager problem), check out
the previous tag/commit and re-run §5. Incident playbook:
`LOYALLIA-DOC-INCIDENT_ROLLBACK.md`.

## 7. Database Migrations

Schema changes always go through Django migrations against the **direct**
connection (bypasses PgBouncer):

```bash
docker compose exec api python manage.py migrate --database=direct --noinput
```

The api container runs this automatically at start (both base and serve layouts).
Post-migration schema audit: `python manage.py verify_schema --check`.

## 8. Initial Server Provisioning (reference)

```bash
# Host packages
apt update && apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx jq

# Stack
mkdir -p /opt/loyallia && cd /opt/loyallia
git clone <repo-url> .

# Host nginx + TLS (config: deploy/rewards.loyallia.com.conf)
cp deploy/rewards.loyallia.com.conf /etc/nginx/sites-available/rewards.loyallia.com
ln -sf /etc/nginx/sites-available/rewards.loyallia.com /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && nginx -s reload
certbot --nginx -d rewards.loyallia.com --agree-tos --no-eff-email -m admin@loyallia.com

# Bootstrap (Vault init + secret seeding + builds): orchestrated scripts
./deploy/bootstrap/bootstrap-production.sh    # core bootstrap
./deploy/bootstrap/full-deploy.sh             # full orchestrator (steps 00-14)
```

The bootstrap generates the secret seed file (`.bootstrap_secrets.production.env`,
see `deploy/bootstrap/generate_secrets.sh`) and the `vault-init` container
initializes Vault, seeds KV v2 and writes the app token to
`/vault/runtime/app-token`. Secrets management: `LOYALLIA-DOC-VAULT.md`.

## 9. Health Verification

```bash
# Liveness (API and web surfaces both expose it)
curl -s http://127.0.0.1:33905/api/v1/health/
curl -s http://127.0.0.1:33906/api/v1/health/
curl -s https://rewards.loyallia.com/api/v1/health/

# Readiness (checks PostgreSQL + Redis; 503 when a dependency is down)
curl -s http://127.0.0.1:33905/api/v1/health/ready/

# Containers
docker compose ps
```

## 10. Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `column ... does not exist` on login | Migrations applied to a different DB than the running one | `docker compose exec api python manage.py migrate --database=direct --noinput`, then `verify_schema --dry-run` |
| 503 on `/api/v1/auth/login/` after restart | Vault not ready / app token missing | `LOYALLIA-DOC-VAULT.md` § Unseal; restart `api` after Vault is healthy |
| Web 502 through nginx | Web container down or not on 33906 | `docker compose ps web`; `docker compose logs web` |
| Google OAuth "Client ID not found" | Vault key `google_oauth_client_id` still holds the bootstrap default value | Update the Vault key to the real OAuth client ID, restart `api` (see `LOYALLIA-DOC-VAULT.md`) |
| Map search shows "No se pudo buscar la dirección" | Geo proxy unreachable or upstream Nominatim down (502 `GEOCODING_UNAVAILABLE`). The browser must never call a geocoding host directly — CSP `connect-src` blocks it | `curl 'https://<host>/api/v1/geo/search/?q=Quito'` (expect 200 + `results`); `docker logs loyallia-api | grep -i geo`. Map icons env: `NEXT_PUBLIC_LEAFLET_ICON_URL` (inlined at web build) |
| Port bind conflicts | Another service on 33900–33914 | Check `docs/08-references/LOYALLIA-DOC-PORT_AUTHORITY.md` and `ss -ltnp` |

## 11. Monitoring & Backups

- Monitoring URLs and alert triage: `LOYALLIA-DOC-MONITORING_ALERTING.md`
  (Grafana 33910, Prometheus 33909, Flower 33907, Alertmanager 9093).
- Backups before every release: `LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md`.

## 12. Environment Model — production settings vs development settings (2026-12-26)

One codebase, two runtime profiles. The profile is selected **only** by
per-environment `.env` values (gitignored); the code never differs.

| Knob (`.env`) | Production | Development (local) |
|---|---|---|
| `DJANGO_SETTINGS_MODULE` | `loyallia.settings.production` | `loyallia.settings.development` |
| `VAULT_SECRET_PATH` | `secret/data/loyallia/production` | `secret/data/loyallia/development` |
| `VAULT_APP_SECRET_PATH` (vault-init) | `loyallia/production` | `loyallia/development` (default) |
| `POSTGRES_DB` | `loyallia` (guard `PRODUCTION_DB_NAME`) | `loyallia_dev` |
| `DATABASE_URL` / `DATABASE_DIRECT_URL` / `PGBOUNCER_URL` | `…/loyallia` | `…/loyallia_dev` |
| `CSRF_TRUSTED_ORIGINS` | `https://rewards.loyallia.com` | (empty) |
| `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` | explicit production hosts/origins | development defaults |

Both Vault paths hold the **same 60 business keys** (Mailjet, Apple, Google,
payments, …); only infrastructure/URL-owned values (offsite MinIO backup
target, `ai_designer_base_url`, DB/Redis/JWT/MinIO credentials) legitimately
differ. `common/environment_guard.py` enforces the split at boot and refuses
to start if production runs on the development Vault path or database.

**HTTPS enforcement architecture:** the host nginx vhost terminates TLS and
answers plain HTTP with `301 → https://rewards.loyallia.com` (plus its own
HSTS header); Django sends HSTS too. `SECURE_SSL_REDIRECT` is intentionally
`False` in `production.py`: internal consumers (Prometheus scrape, container
healthchecks, WhatsApp bridge webhooks, Next.js SSR rewrites) call
`http://api:8000` over the Docker network by design. Do not "fix" W008 from
`check --deploy` by turning it on — it breaks internal traffic (observed
2026-12-26). Edge redirect + HSTS + `Secure` cookies = the protection.

**Activation record (2026-12-26):** DB renamed `loyallia_dev → loyallia`
(pre-release dump `/var/backups/loyallia/manual/pre-prodsettings-20261226.dump.gz`,
rollback = rename back), Vault keys copied development → production path
(60/60 hash-verified), `.env` switched, api + celery restarted.
Verification: `check --deploy` clean except documented W008, health/login/
assets 200, HTTP→HTTPS 301 + HSTS live, campaign email accepted by Mailjet
SMTP (AUTH 235, 250 queued), Playwright production auth suite 18/18.

**Testing policy:** unit/integration tests run **locally in development**
(`docker exec -e DJANGO_SETTINGS_MODULE=loyallia.settings.test loyallia-api
pytest`); Playwright E2E runs **against production**
(`E2E_ALLOW_HOSTS=rewards.loyallia.com` + `playwright.production.config.ts`);
everything else is human-like manual testing.

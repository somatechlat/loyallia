---
title: "Loyallia Incident & Rollback Runbook"
document_id: "LOYALLIA-DOC-INCIDENT_ROLLBACK.MD"
version: "1.1"
status: "approved"
last_updated: "2026-12-09"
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
| **Document ID** | LOYALLIA-DOC-INCIDENT_ROLLBACK.MD |
| **Title** | Loyallia Incident & Rollback Runbook |
| **Version** | 1.1 |
| **Date** | 2026-12-09 |
| **Author** | ops |
| **Approver** | Product Owner |
| **Owner** | ops |
| **Classification** | Internal Use |
| **Status** | approved |
| **Location** | `docs/04-runbooks/LOYALLIA-DOC-INCIDENT_ROLLBACK.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | ops | Created by documentation audit: first-response triage, SERVE-01 rollback (serve override + `pre-serve01` images), per-service incident procedures, post-incident checklist. |
| 1.1 | 2026-12-09 | ops | Reconciled to single backup method; removed offsite/shell-toolkit references. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| ops | Author / Owner | Maintains document |
| Engineering Lead | Reviewer | Incident procedures |
| Product Owner | Approver | Business validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-ESCALATION | On-Call Escalation Matrix | Severity levels and contacts |
| LOYALLIA-DOC-DEPLOYMENT_GUIDE | Deployment & Release Runbook | Release and serve-switch mechanics |
| LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK | Backup & Restore Runbook | Data recovery |
| LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK | Disaster Recovery Playbook | Full-site loss |
| LOYALLIA-DOC-MONITORING_ALERTING | Monitoring & Alerting Runbook | Alert triage |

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

# Loyallia Incident & Rollback Runbook

> Owner: ops · Version: 1.1 · Review: 2026-12-09 · Classification: internal

## 1. Scope

What to do when production misbehaves: first-response triage, rollback of a bad
release (including the SERVE-01 serve-override rollback), and per-service
recovery procedures. Severity levels and escalation contacts:
`LOYALLIA-DOC-ESCALATION.md`. Whole-server loss:
`LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md`.

All commands run on the production host (`<prod-server-ip>`) in `/opt/loyallia`
unless stated otherwise.

## 2. First Response (any incident)

```bash
cd /opt/loyallia

# 1. Surface check — which layer is broken?
curl -s -o /dev/null -w "%{http_code}\n" https://rewards.loyallia.com/api/v1/health/
curl -s http://127.0.0.1:33905/api/v1/health/ ; echo
curl -s http://127.0.0.1:33906/api/v1/health/ ; echo
curl -s http://127.0.0.1:33905/api/v1/health/ready/ ; echo

# 2. Container state
docker compose ps

# 3. Logs (last 200 lines of the suspect service)
docker compose logs --tail=200 api
docker compose logs --tail=200 web
docker compose logs --tail=200 postgres

# 4. Host nginx (TLS + upstreams)
sudo nginx -t && systemctl status nginx
```

Decision guide:

| Observation | Go to |
|-------------|-------|
| Bad release deployed minutes ago; errors in `api`/`web` logs | §3 Rollback |
| One container restarting / exited | §5 per-service |
| 503 on login, Vault errors in api logs | §5 Vault |
| DB errors, `health/ready` 503 | §5 PostgreSQL (data loss → Backup runbook) |
| Everything healthy but slow / queue growing | §5 Celery |
| 429 lockouts after test runs | §5 Rate limiting |

## 3. Rollback

### 3.1 Code rollback (bad release)

```bash
cd /opt/loyallia
git fetch --all
git checkout <previous-release-tag>

docker compose build
docker compose up -d

# Verify
curl -sf http://127.0.0.1:33905/api/v1/health/ready/ && echo "API READY"
curl -sfI https://rewards.loyallia.com/ && echo "PUBLIC OK"
```

### 3.2 SERVE-01 rollback (revert to pre-serve process managers)

Rollback = remove the serve override from `COMPOSE_FILE` in
`/opt/loyallia/.env` and `docker compose up -d`. The pre-serve images are kept
as `loyallia-api:pre-serve01` / `loyallia-web:pre-serve01`.

```bash
# 1. Edit /opt/loyallia/.env — set:
#    COMPOSE_FILE=/opt/loyallia/docker-compose.yml   (serve override removed)

# 2. Restore pre-serve images ONLY IF api/web were rebuilt after SERVE-01
docker tag loyallia-api:pre-serve01 loyallia-api:latest
docker tag loyallia-web:pre-serve01 loyallia-web:latest

# 3. Apply and verify
cd /opt/loyallia
docker compose up -d
docker compose ps
curl -sf http://127.0.0.1:33905/api/v1/health/ && echo "API OK"
curl -sf http://127.0.0.1:33906/api/v1/health/ && echo "WEB OK"
```

Roll-forward again later by restoring
`COMPOSE_FILE=/opt/loyallia/docker-compose.yml:/opt/loyallia/docker-compose.serve.yml`
(see `LOYALLIA-DOC-DEPLOYMENT_GUIDE.md` §4).

### 3.3 Rollback vs fix-forward

- **Rollback** when: error rate rising, data integrity at risk, root cause unknown.
- **Fix-forward** when: root cause is understood, fix is small and testable,
  rollback would itself cause downtime (e.g., a migration already applied —
  note Django migrations are not automatically reversed; rolling back code with
  a newer schema is usually safe because additive migrations keep old code
  working, but verify with `python manage.py verify_schema --dry-run`).

## 4. Severity & Communication

| Severity | Definition | Response |
|----------|------------|----------|
| P1 | API down / data loss / security incident | Immediate action, escalate per `LOYALLIA-DOC-ESCALATION.md` |
| P2 | Major feature broken, workaround exists | Act within 30 min |
| P3 | Degraded performance, minor feature broken | Act within 4 h |
| P4 | Cosmetic / informational | Next business day |

Record a timeline while working; complete §7 after resolution.

## 5. Per-Service Procedures

### 5.1 API (`loyallia-api`) — 5xx, crash loop

```bash
docker compose logs --tail=200 api
docker compose restart api
curl -s http://127.0.0.1:33905/api/v1/health/ready/ ; echo
```

If the errors follow a release: §3. If they mention Vault/secrets:
§5.4. If `column ... does not exist`: run
`docker compose exec api python manage.py migrate --database=direct --noinput`
then `verify_schema --dry-run`.

### 5.2 Web (`loyallia-web`) — blank page, 502

```bash
docker compose logs --tail=200 web
docker compose restart web
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:33906/
```

Web runs pre-built standalone Next (`node server.js`) under SERVE-01. If the
runner image itself is broken, use §3.2.

### 5.3 PostgreSQL (`loyallia-postgres`)

```bash
docker compose logs --tail=200 postgres
docker exec loyallia-postgres pg_isready -U loyallia -d loyallia_dev
docker exec loyallia-postgres psql -U loyallia -d loyallia_dev -c "SELECT 1;"
```

Corruption / data loss: stop writers
(`docker compose stop api celery-default celery-push celery-pass celery-beat`)
and restore per `LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §5. Primary death
without corruption: consider replica promotion per `LOYALLIA-DOC-POSTGRES.md`,
remembering application URLs point at host `postgres` and PgBouncer routes to
`postgres:5432`.

### 5.4 Vault (`loyallia-vault`) — 503 login, missing secrets

```bash
docker compose exec vault vault status          # sealed? init?
docker compose logs --tail=100 vault
docker compose logs --tail=100 vault-init
```

Unseal and secret-path recovery: `LOYALLIA-DOC-VAULT.md`. After Vault is
healthy again, restart dependents so they re-read secrets:

```bash
docker compose restart api celery-default celery-push celery-pass celery-beat
```

### 5.5 Redis (`loyallia-redis`) — cache errors, rate limiter noise

```bash
docker compose logs --tail=100 redis
docker compose exec redis redis-cli PING
```

The rate limiter fails open; cache failures degrade performance but do not
drop requests. Broker loss stalls Celery: §5.6.

### 5.6 Celery workers / Beat / Flower

```bash
docker compose logs --tail=200 celery-default
docker compose logs --tail=200 celery-beat
docker compose restart celery-default celery-push celery-pass celery-beat
```

Inspect queues and workers in Flower: `http://127.0.0.1:33907` (basic auth).
Backlog alerts: `LOYALLIA-DOC-MONITORING_ALERTING.md`.

### 5.7 Rate limiting — users locked out (429)

```bash
docker exec loyallia-api python manage.py reset_rate_limits --dry-run   # count
docker exec loyallia-api python manage.py reset_rate_limits            # clear
```

(`--pattern <substring>` limits the deletion to matching keys.)

### 5.8 Wallet passes (Apple / Google) failing

```bash
docker exec loyallia-api python manage.py check_apple_wallet_config
docker exec loyallia-api python manage.py check_vault_config --include-apple
```

Certificate material lives only in Vault (seeded from the untracked `certs/`
directory) — `LOYALLIA-DOC-VAULT.md`. After fixing keys, restart `api` and
`celery-pass`.

### 5.9 WhatsApp bridge (`loyallia-whatsapp-bridge`)

```bash
docker compose logs --tail=200 whatsapp-bridge
curl -s http://127.0.0.1:33914/health
docker compose restart whatsapp-bridge
```

### 5.10 Host nginx — TLS or routing broken

```bash
sudo nginx -t
sudo systemctl reload nginx
curl -sfI https://rewards.loyallia.com
```

Config sources: `deploy/rewards.loyallia.com.conf` (site) and
`deploy/nginx.conf` (reference). If a reload broke routing, restore the last
known-good config and reload again; upstreams must remain
`127.0.0.1:33905` (API) and `127.0.0.1:33906` (web).

## 6. Data Incidents (accidental deletion / corruption)

1. Stop writers immediately (§5.3 first command group).
2. Preserve evidence: dump the affected tables before restoring.
3. Restore per `LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §4.
4. Verify against known counts (test baseline 8 programs / 21 customers /
   22 passes / 60 transactions — `LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md` §5).
5. Data exposure suspected: follow the security incident path in
   `LOYALLIA-DOC-ESCALATION.md` and the LOPDP/GDPR obligations in
   `docs/05-compliance/`.

## 7. Post-Incident Checklist

Within 1 hour of resolution:

- [ ] Service verified end-to-end (health endpoints + a real user flow)
- [ ] No further data loss (spot-check critical tables / baseline counts)
- [ ] Monitoring clean (no firing alerts: Alertmanager UI `http://127.0.0.1:9093`)
- [ ] Backups verified (backup API `GET /api/v1/admin/backups/status/` and per-job `POST /api/v1/admin/backups/{backup_id}/verify/`)

Within 24 hours:

- [ ] Post-mortem written (timeline, root cause, action items with owners)
- [ ] If credentials were rotated, `LOYALLIA-DOC-VAULT.md` rotation log updated
- [ ] If a rollback stayed in place, ticket filed for roll-forward

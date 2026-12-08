---
title: "Loyallia — Disaster Recovery Playbook"
document_id: "LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.MD"
version: "1.1"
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
| **Document ID** | LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.MD |
| **Title** | Loyallia — Disaster Recovery Playbook |
| **Version** | 1.1 |
| **Date** | 2026-12-08 |
| **Author** | ops |
| **Approver** | Product Owner |
| **Owner** | ops |
| **Classification** | Internal Use |
| **Status** | approved |
| **Location** | `docs/04-runbooks/LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-12-08 | ops | Corrected against code and live state: `loyallia_dev` database, real container names and health endpoints, `COMPOSE_FILE` reality, contact information now sourced from `LOYALLIA-DOC-ESCALATION.md`, offsite host documented as `<offsite-minio-host>` variable. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| ops | Author / Owner | Maintains document |
| Engineering Lead | Reviewer | DR procedures |
| Product Owner | Approver | Business validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK | Backup & Restore Runbook | Component backups and rescue creation |
| LOYALLIA-DOC-INCIDENT_ROLLBACK | Incident & Rollback Runbook | Single-incident response |
| LOYALLIA-DOC-ESCALATION | On-Call Escalation Matrix | Contacts and severity |
| LOYALLIA-DOC-VAULT | Vault & Secrets Runbook | Vault restore and unseal |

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

# Loyallia — Disaster Recovery Playbook

> Owner: ops · Version: 1.1 · Review: 2026-12-08 · Classification: internal

## 1. Scope & RTO/RPO

Whole-environment recovery: datacenter loss, server loss, or irrecoverable
corruption. Single-service incidents: `LOYALLIA-DOC-INCIDENT_ROLLBACK.md`.
Escalation and contacts: `LOYALLIA-DOC-ESCALATION.md`.

| Component | RTO | RPO | Recovery mechanism |
|-----------|-----|-----|--------------------|
| PostgreSQL (`loyallia_dev`) | 2 h | 1 h | Restore from dump (local or offsite) |
| Redis | 30 min | 6 h | Restore from RDB snapshot |
| Vault | 1 h | 0 | Rescue package: `init.json` + Raft snapshot + KV secrets |
| MinIO (passes/assets) | 1 h | 24 h | Restore from `minio` backup / offsite mirror |
| Total cluster loss | 4 h | 24 h | Rescue package recovery on new hardware |
| Configuration error | 30 min | 0 | Cluster snapshot restore |

## 2. Scenario Matrix

| Failure | Severity | Immediate action | Recovery | Est. time |
|---------|----------|------------------|----------|-----------|
| Single container crash | P3 | `docker compose restart <service>` | Restart policy covers most cases | < 5 min |
| PostgreSQL volume corruption | P1 | Stop api + Celery; assess | Restore dump (`BACKUP_RUNBOOK` §5) | 1–2 h |
| Redis volume corruption | P2 | Stop writes | Restore RDB (`deploy/backups/restore --redis`) | 15–30 min |
| Config error (nginx, `.env`) | P2 | Identify bad change | Restore config + reload (snapshot restore) | 15–30 min |
| Server hardware failure | P1 | Provision new VPS | §4 rescue recovery on new server | 2–4 h |
| Datacenter loss | P1 | Provision VPS elsewhere | §4 + offsite download | 3–4 h |
| Vault sealed after restart | P2 | Check seal status | Unseal with keys from `init.json` (`VAULT` runbook §5) | 10–15 min |
| Vault data corruption | P1 | Isolate `loyallia-vault` | Raft snapshot + secrets re-import from rescue | 45–60 min |
| Accidental deletion | P1 | Stop writes immediately | Point-in-time restore from latest dump | 1–2 h |

Decision tree: single container → restart; data corrupt → component restore;
config bad → snapshot restore; server gone → full rescue recovery.

## 3. Recovery Assets

- **Rescue packages** (weekly, `loyallia-rescue.timer`):
  production `/var/backups/loyallia/rescue/`, development `.agents/rescue/`.
  Contents: `vault_init_rescue.json.age`, `vault_secrets_rescue.json.age`,
  `vault_raft_snapshot.snap.age`, `postgres_rescue_*.dump.age`,
  `redis_rescue_*.rdb.age`, `certs_rescue_*.tar.gz.age`,
  `runtime_rescue_*.tar.gz.age`, `nginx_rescue_*.tar.gz.age` (production),
  `rescue_manifest.json`.
  Verify: `bash deploy/disaster_recovery/production/verify_rescue.sh`.
- **Offsite copies:** MinIO bucket `backups`, prefix `loyallia/production/…`,
  endpoint `<offsite-minio-host>` (configured in
  `deploy/backups/lib/minio-client.sh`). Download the `rescue/` prefix of the
  incident date.
- **Age private key:** stored offline (password manager / USB), path on server
  `~/.config/age/`. Without it nothing can be decrypted.
- **Untracked `certs/` directory:** the Vault TLS/wallet certificate seed —
  part of `certs_rescue_*.tar.gz.age`; never commit, never delete.

## 4. Full Recovery on New Hardware (production)

```bash
# 1. Provision: Ubuntu, 4 vCPU / 31 GB RAM class, Docker + Compose v2
apt-get update
apt-get install -y docker.io docker-compose-plugin age postgresql-client redis-tools jq

# 2. Clone the repository (branch main)
git clone <repo-url> /opt/loyallia && cd /opt/loyallia

# 3. Restore the age private key (offline storage)
mkdir -p /root/.config/age && cp <offline-key-file> /root/.config/age/

# 4. Restore /opt/loyallia/.env (kept in secure offline backup —
#    contains COMPOSE_FILE selection and VAULT_SECRET_PATH)
cp <secure-backup>/.env /opt/loyallia/.env

# 5. Download the rescue package from offsite
mkdir -p /var/backups/loyallia/rescue
DATE_PREFIX="loyallia/production/YYYY/MM/DD"
./deploy/backups/lib/minio-client.sh list "${DATE_PREFIX}/rescue/"
# Download every object listed there into /var/backups/loyallia/rescue/
./deploy/backups/lib/minio-client.sh download \
    "${DATE_PREFIX}/rescue/<object-key>" /var/backups/loyallia/rescue/<file-name>

# 6. Automated recovery
bash deploy/disaster_recovery/production/recover.sh
```

`recover.sh` performs: manifest verification + decryption → compose down →
volume destruction (type `RECOVER`, then `DESTROY`) → Vault restore (init.json,
Raft snapshot, unseal) → KV secrets re-import → PostgreSQL `pg_restore` →
Redis RDB replacement → certs/runtime/nginx restoration → start all services →
health checks (API 200, DB ready, Vault unsealed, Redis PING) and nginx reload
test.

> Note: `recover.sh` drives compose with its own `-f docker-compose.yml
> -f docker-compose.prod.yml` flags. The live server normally runs base +
> `docker-compose.serve.yml` (`LOYALLIA-DOC-DEPLOYMENT_GUIDE.md` §3) — after
> recovery, confirm `/opt/loyallia/.env` selects the intended layout and re-run
> `docker compose up -d` if the serve override should be active.

## 5. Component Restore (any environment)

```bash
cd /opt/loyallia
bash ./deploy/backups/restore --list
bash ./deploy/backups/restore --postgres    # latest local dump
bash ./deploy/backups/restore --redis
bash ./deploy/backups/restore --vault
bash ./deploy/backups/restore --minio
bash ./deploy/backups/restore --snapshot
```

Database-specific direct procedure (live DB is `loyallia_dev`):
`LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §5.1.

## 6. Post-Recovery Verification (production)

```bash
cd /opt/loyallia

# 1. Containers
docker compose ps

# 2. API liveness + readiness (readiness checks PostgreSQL and Redis)
curl -sf http://127.0.0.1:33905/api/v1/health/ && echo "API liveness: OK"
curl -sf http://127.0.0.1:33905/api/v1/health/ready/ && echo "API readiness: OK"
curl -sf http://127.0.0.1:33906/api/v1/health/ && echo "WEB: OK"

# 3. Database
docker compose exec -T postgres pg_isready -U loyallia -d loyallia_dev

# 4. Vault unsealed
docker compose exec -T vault vault status | grep -i sealed

# 5. Redis
docker compose exec -T redis sh -c \
  'redis-cli -a "$(cat /run/loyallia-vault/redis_password)" PING' | grep PONG

# 6. Public HTTPS
curl -sfI https://rewards.loyallia.com && echo "External HTTPS: OK"

# 7. Data sanity — compare with the known baseline
#    (8 programs / 21 customers / 22 passes / 60 transactions;
#     LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md §2)

# 8. Backup pipeline restored
sudo bash deploy/backups/production/systemd/install.sh
systemctl list-timers 'loyallia-*'
```

## 7. DR Drill (quarterly, non-production)

1. `bash deploy/disaster_recovery/development/create_rescue.sh` →
   `verify_rescue.sh` (expected: `Verification passed`).
2. Factory reset a **disposable** environment only
   (`LOYALLIA-DOC-FACTORY_RESET.md` — never production without explicit
   authorization):
   `bash deploy/factory_reset/development/factory_reset.sh` (type `DESTROY`).
3. `bash deploy/disaster_recovery/development/recover.sh`.
4. Verify health endpoints and baseline counts; record timings and issues.

## 8. Post-Disaster Checklist

Within 1 hour: service healthy end-to-end; monitoring functional; root cause
documented; rescue files valid (`verify_rescue.sh`).

Within 24 h: post-incident review scheduled; backup integrity confirmed
(`./deploy/backups/backup --verify`); offsite sync confirmed; rotated
credentials documented (`LOYALLIA-DOC-VAULT.md`); customer impact assessed;
regulatory notification if required (LOPDP Ecuador — `docs/05-compliance/`).

Within 1 week: post-mortem written with owners and deadlines; backup/DR gaps
found during recovery remediated; rescue files regenerated after infrastructure
changes; systemd timers healthy.

Within 1 month: DR drill scheduled to validate fixes; this playbook updated;
offsite restore tested end-to-end.

---
title: "Loyallia — Disaster Recovery Playbook"
document_id: "LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.MD"
version: "2.0"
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
| **Document ID** | LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.MD |
| **Title** | Loyallia — Disaster Recovery Playbook |
| **Version** | 2.0 |
| **Date** | 2026-12-09 |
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
| 1.1 | 2026-12-08 | ops | Corrected against code and live state: `loyallia_dev` database, real container names and health endpoints. |
| 2.0 | 2026-12-09 | Engineering Lead | Rewritten for the **single backup method**. Removed the weekly rescue-package system (`deploy/disaster_recovery/**`), the offsite download path, and the host restore toolkit — all deleted. Recovery is now: deploy from Git → restore `certs/` + `.env` from secure offline copies → unseal Vault from the provisioned `.agents/` rescue material → restore data from the one MinIO archive. Honest RPO set from nightly backups. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| ops | Author / Owner | Maintains document |
| Engineering Lead | Reviewer | DR procedures |
| Product Owner | Approver | Business validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK | Backup & Restore Runbook | The one backup/restore method |
| LOYALLIA-DOC-INCIDENT_ROLLBACK | Incident & Rollback Runbook | Single-incident response |
| LOYALLIA-DOC-ESCALATION | On-Call Escalation Matrix | Contacts and severity |
| LOYALLIA-DOC-VAULT | Vault & Secrets Runbook | Vault restore and unseal |
| LOYALLIA-DOC-DEPLOYMENT_GUIDE | Deployment & Release Runbook | Rebuilding the stack from Git |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Major changes increment the major version; minor corrections increment the minor version.
4. Deprecated documents are hard-deleted; git history is the audit trail.
5. All dates use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| ops | — | — | 2026-12-09 | Approved |
| Product Owner | — | — | — | Pending Review |

# Loyallia — Disaster Recovery Playbook

> Owner: ops · Version: 2.0 · Review: 2026-12-09 · Classification: internal

## 1. Scope & honesty about coverage

Whole-environment recovery: datacenter loss, server loss, or irrecoverable
corruption. Single-service incidents: `LOYALLIA-DOC-INCIDENT_ROLLBACK.md`.
Escalation and contacts: `LOYALLIA-DOC-ESCALATION.md`.

**The one backup method** stores PostgreSQL, Redis, Vault KV secrets and media in
a MinIO archive on the **same server** (`LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §1).
There is **no off-server copy**. Recovery from total host loss therefore depends
on the operator having copied the MinIO archive (and the `.agents/` rescue
material, `certs/`, and `.env`) to off-box storage **before** the disaster. That
manual off-box copy is the single most important — and currently the weakest —
link in this plan. Do not assume it exists; verify it.

RPO below assumes the default **nightly** backup (03:00). A planned change with
a manual pre-change dump (runbook §3.1) has RPO ≈ 0.

| Component | RTO (target) | RPO (honest) | Recovery mechanism |
|-----------|-----|-----|--------------------|
| PostgreSQL (`loyallia_dev`) | 2 h | ≤ 24 h | Restore from the MinIO archive (API or manual `pg_restore`) |
| Redis | 30 min | ≤ 24 h | Restore RDB from the archive |
| Vault (KV secrets) | 1 h | ≤ 24 h | Restore KV from the archive; **unseal** first with `.agents/` rescue material |
| MinIO (passes/assets) | 1 h | ≤ 24 h | Restore media from the archive |
| Total host loss | 4 h | ≤ 24 h | §4 full recovery (needs the off-box copies) |
| Config error | 30 min | 0 | Git + `certs/` / `.env` restore |

## 2. Scenario Matrix

| Failure | Severity | Immediate action | Recovery | Est. time |
|---------|----------|------------------|----------|-----------|
| Single container crash | P3 | `docker compose restart <service>` | Restart policy covers most cases | < 5 min |
| PostgreSQL volume corruption | P1 | Stop api + Celery; assess | Restore archive (runbook §4.1) | 1–2 h |
| Redis volume corruption | P2 | Stop writes | Restore RDB from the archive | 15–30 min |
| Config error (nginx, `.env`) | P2 | Identify bad change | Restore from Git + `certs/` / `.env` copies | 15–30 min |
| Server hardware failure | P1 | Provision new VPS | §4 full recovery on new server | 2–4 h |
| Datacenter loss | P1 | Provision VPS elsewhere | §4 (needs off-box copies) | 3–4 h |
| Vault sealed after restart | P2 | Check seal status | Unseal with keys from `.agents/` rescue (`VAULT` runbook §5) | 10–15 min |
| Vault data corruption | P1 | Isolate `loyallia-vault` | Re-key/unseal from rescue, re-import KV from archive | 45–60 min |
| Accidental deletion | P1 | Stop writes immediately | Restore latest verified archive | 1–2 h |

Decision tree: single container → restart; data corrupt → restore the archive;
config bad → Git + `certs/`/`.env`; server gone → full recovery (§4).

## 3. Recovery Assets (what must survive the disaster)

Because backups are on-server, these must be copied **off-box** regularly by the
operator (this is the documented gap — there is no automated off-site tier):

- **The MinIO archive** — bucket `loyallia-backups`, keys
  `backups/YYYY/MM/DD/loyallia_backup_*.tar.gz`. Download the latest `verified`
  object.
- **Vault rescue material** — `.agents/vault_init_rescue.json.age`,
  `.agents/vault_secrets_rescue.json.age` (captured **once** at provisioning by
  the bootstrap rescue-export). This is the only way to unseal Vault after a
  rebuild; without it the KV restore is unreadable. Age-encrypted.
- **`certs/` directory** — TLS/wallet certificate seed (git-ignored). Never
  commit, never lose.
- **`.env`** — COMPOSE_FILE selection and `VAULT_SECRET_PATH` (kept in a secure
  offline copy).
- **Age private key** — offline (password manager / USB). Without it nothing
  age-encrypted can be decrypted.

## 4. Full Recovery on New Hardware (production)

There is no automated `recover.sh` — recovery is a documented, manual sequence.
Do not improvise; follow these steps.

```bash
# 1. Provision: Ubuntu, Docker + Compose v2
apt-get update
apt-get install -y docker.io docker-compose-plugin age

# 2. Clone the repository (branch main) — brings code, compose, nginx config
git clone <repo-url> /opt/loyallia && cd /opt/loyallia

# 3. Restore the sensitive offline copies
mkdir -p /root/.config/age && cp <offline-age-key> /root/.config/age/   # age key
cp <secure-backup>/.env /opt/loyallia/.env                            # compose/vault env
cp -r <secure-backup>/certs /opt/loyallia/certs                        # TLS/wallet seed
mkdir -p /opt/loyallia/.agents
cp <secure-backup>/{vault_init_rescue.json.age,vault_secrets_rescue.json.age} \
   /opt/loyallia/.agents/                                              # Vault unseal material

# 4. Bring the stack up (Vault first), then UNSEAL Vault from the rescue material
#    (see LOYALLIA-DOC-VAULT.md §5). Vault must be unsealed before the KV restore.

# 5. Restore the DATA from the one MinIO archive — see
#    LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md §4.1 (API) or §4.2 (manual).
#    Point it at the latest `verified` archive object.
```

Order matters: **deploy → restore `certs/`/`.env` → unseal Vault → restore
data.** Restoring the Vault KV before unsealing/re-keying Vault is impossible.

## 5. Component Restore (any environment)

Component-by-component restore uses the one archive —
`LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §4. There is no per-component host
CLI; extract the relevant member (`loyallia_pg_*`, `loyallia_redis_*`,
`loyallia_vault_*`, `loyallia_media_*`) from the archive and restore it as
documented there.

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
#    (LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md §5)

# 8. Backup pipeline restored — trigger a backup and confirm it reaches `verified`
curl -s -X POST https://rewards.loyallia.com/api/v1/admin/backups/trigger/ \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{}'
```

## 7. DR Drill (quarterly, non-production)

Because recovery is manual, run it end-to-end on a **disposable** environment at
least quarterly so the steps are proven and the off-box copies are confirmed
readable:

1. Confirm the off-box copies exist and decrypt: the archive, the `.agents/`
   rescue material, `certs/`, `.env`, and the age key.
2. Factory reset a **disposable** environment only
   (`LOYALLIA-DOC-FACTORY_RESET.md` — never production without explicit
   authorization).
3. Perform §4 recovery from the off-box copies.
4. Verify health endpoints and baseline counts (runbook §3.3 / E2E runbook §5);
   record timings and issues.

A recovery path that has never been drilled is not proven.

## 8. Post-Disaster Checklist

Within 1 hour: service healthy end-to-end; monitoring functional; root cause
documented.

Within 24 h: post-incident review scheduled; backup integrity confirmed
(trigger a backup, reach `verified`); a fresh off-box copy taken; rotated
credentials documented (`LOYALLIA-DOC-VAULT.md`); customer impact assessed;
regulatory notification if required (LOPDP Ecuador — `docs/05-compliance/`).

Within 1 week: post-mortem written with owners and deadlines; the on-server-only
backup gap remediated or formally accepted; DR playbook updated with lessons.

Within 1 month: DR drill scheduled to validate fixes; off-box restore tested
end-to-end.

---
title: "Loyallia Backup & Restore Runbook"
document_id: "LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.MD"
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
| **Document ID** | LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.MD |
| **Title** | Loyallia Backup & Restore Runbook |
| **Version** | 2.0 |
| **Date** | 2026-12-09 |
| **Author** | ops |
| **Approver** | Product Owner |
| **Owner** | ops |
| **Classification** | Internal Use |
| **Status** | approved |
| **Location** | `docs/04-runbooks/LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | ops | Rewritten by documentation audit. Documents the in-app backup system (`backend/apps/backup`, Celery Beat, SUPER_ADMIN API) and the host-script layer. |
| 1.1 | 2026-12-08 | Engineering Lead | Offsite MinIO endpoint and credentials moved out of the shell client into Vault (`offsite_minio_*` keys). |
| 2.0 | 2026-12-09 | Engineering Lead | Collapsed backup to a **single method** (in-app Celery → MinIO archive). Hard-deleted the host shell toolkit (`deploy/backups/**`), the offsite/remote MinIO sync, the restore-shell CLI, and the DR rescue scripts (`deploy/disaster_recovery/**`). Removed the two-layer framing and every reference to the deleted tooling. Documented the on-server storage gap honestly. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| ops | Author / Owner | Maintains document |
| Product Owner | Approver | Business validation |
| Engineering Lead | Reviewer | DR procedure review |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK | Disaster Recovery Playbook | Server-loss recovery |
| LOYALLIA-DOC-BACKUP_ARCHITECTURE | Backup Architecture | How the one method works internally |
| LOYALLIA-DOC-DEPLOYMENT_GUIDE | Deployment & Release Runbook | Pre-release safety dumps |
| LOYALLIA-DOC-VAULT | Vault & Secrets Runbook | Vault unseal / rescue material |
| LOYALLIA-DOC-E2E_TESTING_RUNBOOK | Test Battery & Baseline Restore Runbook | Baseline counts for restore verification |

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

# Loyallia Backup & Restore Runbook

> Owner: ops · Version: 2.0 · Review: 2026-12-09 · Classification: internal

## 1. The One Backup Method

Loyallia has **exactly one** backup method. There is no second tier, no host
script layer, and no offsite/remote backup system.

| Phase | Mechanism |
|-------|-----------|
| **Backup** | Celery `run_full_backup` (Beat, daily 03:00) dumps PostgreSQL (`pg_dump`), Redis (RDB), Vault KV secrets (JSON) and MinIO media into ONE `tar.gz` archive, uploaded to the local MinIO bucket `loyallia-backups`. |
| **Verify** | `verify_backup` opens the **stored archive** and proves each component is structurally sound. A job is `verified` only if every component passes. `BackupJob.s3_key` is persisted. |
| **Restore** | SUPER_ADMIN API `POST /api/v1/admin/backups/{backup_id}/restore/` (verified jobs only) rebuilds the platform from the archive. Break-glass = documented manual `docker exec` restore (§5.2). |
| **Retention** | `cleanup_old_backups` (Beat, daily 04:00) deletes expired jobs and their MinIO objects past `backup_retention_days` (default 30). |

Everything recoverable about the platform lives in the archive: PostgreSQL,
Redis, Vault secrets, and media. The code is `backend/apps/backup/`; the design
is `docs/plans/2026-12-09-backup-single-method-design.md`.

### 1.1 The known gap — read this

Backups are stored on the **same server** (local MinIO, `http://minio:9000`).
There is **no off-server / off-site / geographically-redundant copy**. If the
host or its disk is lost, recovery depends entirely on an off-box copy that the
operator copies off manually. This is a documented, accepted risk — see
`LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md` and the ISO risk register. Do not
assume a separate offsite backup exists: it does not.

### 1.2 What "offsite" used to mean (now gone)

The word "offsite" previously referred to three things, all removed on
2026-12-09: (1) the misnamed local MinIO archive list, (2) a remote MinIO that
never existed (an address recorded only in git history, plus the
`offsite_minio_*` Vault keys, `offsite-sync.sh`)
`offsite-sync.sh`), and (3) a restore `--offsite` flag. None of these exist
anymore. The archive in §1 is the only store.

## 2. The In-App Backup System

### 2.1 Scheduling

Celery Beat (`backend/loyallia/celery.py`) registers:

| Beat entry | Task | Schedule |
|------------|------|----------|
| `run-backup-scheduled` | `apps.backup.tasks.run_full_backup` | PlatformSetting `backup_frequency` (default `daily`; `disabled` supported), `backup_hour` (default 3), `backup_minute` (default 0) |
| `cleanup-old-backups` | `apps.backup.tasks.cleanup_old_backups` | Daily 04:00 |

Each run creates a `BackupJob` row (status, timing, size, `s3_key`,
verification result) and executes the component services in
`backend/apps/backup/services/`: `postgres.py`, `redis.py`, `vault.py`,
`media.py`. Component inclusion and retention are PlatformSettings
(`backup_retention_days` default 30, `backup_include_media`,
`backup_include_vault`, `backup_encryption_enabled`,
`backup_compression_enabled`).

### 2.2 SUPER_ADMIN API (all under `/api/v1/admin/backups/`, JWT + SUPER_ADMIN role)

| Method & path | Purpose |
|---------------|---------|
| `GET /api/v1/admin/backups/` | List backup history (filter by `status`, `backup_type`) |
| `GET /api/v1/admin/backups/status/` | Latest backup status |
| `POST /api/v1/admin/backups/trigger/` | Trigger a manual backup |
| `GET /api/v1/admin/backups/{backup_id}/` | Job detail |
| `POST /api/v1/admin/backups/{backup_id}/verify/` | Verify one backup |
| `POST /api/v1/admin/backups/{backup_id}/restore/` | Restore from a specific backup |
| `POST /api/v1/admin/backups/cleanup/` | Run retention cleanup |
| `GET`/`PUT /api/v1/admin/backups/settings/` | Read/update backup settings |

These are the **only** backup endpoints. The former `restore/options/`,
`restore/status/`, `offsite/` and restore-shell endpoints were removed with the
shell toolkit.

Manual trigger example (replace `$TOKEN` with a SUPER_ADMIN access token):

```bash
curl -s -X POST https://rewards.loyallia.com/api/v1/admin/backups/trigger/ \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{}'
```

### 2.3 What `verified` means

`apps.backup.services.verification.verify_backup()` inspects the **stored
archive**, not the transient working files: `pack_and_upload_archive()` removes
each component's temp directory before verification runs, so only the uploaded
object survives. Verification downloads that archive and proves every component
inside it is structurally sound:

| Component | Check |
|-----------|-------|
| `postgresql` | decompresses; custom format (`PGDMP`) is non-trivial, plain format has a header, `COPY public.` data blocks and the completion marker |
| `redis` | `REDIS` magic at offset 0 |
| `vault` | parses as JSON (values are never logged) |
| `media` | readable `tar.gz` with at least one member |

A job is `verified` only when every component passes; otherwise it is
`corrupted` and `verification_details` lists the reasons. A component the
operator deliberately skipped (`skipped: true`, e.g. Vault off) is recorded as
`skipped` and does not fail the run.

`BackupJob.s3_key` is persisted as soon as the archive lands in MinIO, so
retention can delete the object and `restore_from_backup()` can find it.

### 2.4 History — defects fixed 2026-12-09 (kept as record)

Four defects had silently degraded confidence in the backups. They are recorded
here so the reasons for the design are not forgotten:

1. **Workers were writing to the wrong database.** The Celery workers and Flower
   were created 2026-10-24 and only restarted since, so they kept a stale baked
   environment: `DATABASE_URL` → `loyallia` (the legacy database) and
   `VAULT_SECRET_PATH` → `secret/data/loyallia/production`. Fixed by recreating
   the services (`docker compose up -d --no-deps --force-recreate`); a restart
   alone does **not** re-resolve the environment.
2. **Verification marked healthy backups `corrupted`.** It shelled out to a host
   script that needed host tooling the worker container lacks, so every run
   failed. Replaced by the artifact checks in §2.3.
3. **Retention crashed nightly with `InvalidCursorName`.** `cleanup_old_backups`
   streamed expired rows through `QuerySet.iterator()` (a server-side cursor)
   while making S3 calls inside the loop; PgBouncer re-assigned the pooled
   backend and the cursor vanished. Rows are now read up-front and deleted by id.
4. **`s3_key` was never persisted**, so retention deleted 0 S3 objects and
   restore could not locate archives.

## 3. Backup Procedures

### 3.1 Manual pre-change safety dump (not the backup system)

Before a risky migration or maintenance window, take a one-off safety dump. This
is a manual precaution, **not** a second backup method; it uses only `docker exec`
(no host tooling):

```bash
docker exec loyallia-postgres pg_dump -U loyallia -d loyallia_dev \
  --format=custom --compress=9 -f /tmp/loyallia_dev.dump
docker cp loyallia-postgres:/tmp/loyallia_dev.dump /var/backups/loyallia/manual/
docker exec loyallia-postgres rm /tmp/loyallia_dev.dump
```

(Inside the container the local socket uses `trust` auth — no password needed.)

### 3.2 Daily checks

```bash
# Job status via API (or Flower at 127.0.0.1:33907 for the task run)
curl -s https://rewards.loyallia.com/api/v1/admin/backups/status/ \
  -H "Authorization: Bearer $TOKEN"
```

Confirm the latest job is `verified` and its `s3_key` is present. **On failure:**
check Flower for the `run_full_backup` / `verify_backup` task error, fix, then
`POST /api/v1/admin/backups/trigger/`.

### 3.3 Quarterly restore-recovery test

Prove the archive is actually restorable (not merely readable):

1. Trigger a backup and confirm it reaches `verified`.
2. Download its object from MinIO (key = the job's `s3_key`).
3. Extract the archive and restore the `.sql.gz` into a scratch database
   (`docker exec loyallia-postgres createdb` / `pg_restore`).
4. Compare row counts to the known baseline
   (`LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md` §5).
5. Drop the scratch database.

Record the date and result. A backup that has never been restored is not proven.

## 4. Restore Procedures

> **Always stop writers first** when restoring the database:
> ```bash
> cd /opt/loyallia
> docker compose stop api celery-default celery-push celery-pass celery-beat
> ```

### 4.1 Restore via the in-app API (primary)

`POST /api/v1/admin/backups/{backup_id}/restore/` restores from a specific
**verified** job. It is SUPER_ADMIN-only and audit-logged. The task
`restore_from_backup_task` downloads the archive from MinIO and restores
PostgreSQL, Redis, Vault and media.

### 4.2 Manual break-glass restore (no host tooling)

If the API is unavailable, restore the database directly from the archive's
PostgreSQL dump:

```bash
# 1. Download the archive object from MinIO (key = BackupJob.s3_key) and extract
#    the member matching loyallia_pg_*.sql.gz.
# 2. Restore it into the live database:
docker cp /path/to/loyallia_pg_*.sql.gz loyallia-postgres:/tmp/restore.sql.gz
docker exec loyallia-postgres bash -c \
  'gunzip -c /tmp/restore.sql.gz | psql -U loyallia -d loyallia_dev'
docker exec loyallia-postgres rm /tmp/restore.sql.gz

# 3. Restart writers, then verify
cd /opt/loyallia && docker compose start api celery-default celery-push celery-pass celery-beat
curl -sf http://127.0.0.1:33905/api/v1/health/ready/ && echo "API READY"
docker exec loyallia-postgres pg_isready -U loyallia -d loyallia_dev
```

Then verify data against the known baseline (`LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md`
§5). For a custom-format dump substitute `pg_restore --clean --if-exists
--no-owner --no-privileges` for the `psql` step.

### 4.3 Full disaster recovery

Server loss / datacenter loss: rebuild from the deployment guide, unseal Vault
from the provisioned rescue material (§5), then restore the archive per §4.1/§4.2
— `LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md` (do not improvise here).

## 5. Vault unseal after a rebuild

The archive's `vault.json` holds the KV **secrets**, but **not** Vault's unseal
keys / root token (`init.json`). That material is captured **once at
provisioning** by the bootstrap rescue-export into `.agents/`
(`vault_init_rescue.json`, `vault_secrets_rescue.json`, age-encrypted). After a
host rebuild you must unseal / re-key Vault from this material **before** the KV
restore in §4 can be read. Treat `.agents/` as the most sensitive recovery
artefact you own.

## 6. Retention & Cleanup

- `cleanup-old-backups` runs daily at 04:00 and deletes jobs + their MinIO
  objects older than `backup_retention_days` (default 30). Adjust via
  `PUT /api/v1/admin/backups/settings/` (audited).
- Do not delete MinIO objects by hand; retention owns them.

## 7. Incident Response (short forms)

| Scenario | Severity | Steps |
|----------|----------|-------|
| PostgreSQL corrupted | P1 | Stop writers → restore per §4.1 (or §4.2) → verify baseline → resume |
| Accidental data deletion | P1 | Stop writers immediately → restore latest verified archive → diff against audit log |
| Backup job failing | P2 | Flower (`127.0.0.1:33907`) for the task error → fix → `POST /trigger/` |
| Verified backup missing from MinIO | P2 | Check the job's `s3_key` and MinIO bucket `loyallia-backups`; retention may have pruned it — trigger a fresh backup |

Full incident and rollback procedures: `LOYALLIA-DOC-INCIDENT_ROLLBACK.md`.

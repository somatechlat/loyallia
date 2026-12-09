---
title: "Loyallia Backup & Restore Runbook"
document_id: "LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.MD"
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
| **Document ID** | LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.MD |
| **Title** | Loyallia Backup & Restore Runbook |
| **Version** | 1.1 |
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
| 1.0 | 2026-12-08 | ops | Rewritten by documentation audit. Adds the in-app backup system (`backend/apps/backup`, Celery Beat, SUPER_ADMIN API), corrects the host-script layer (`deploy/backups/**`, systemd timers), removes the raw offsite IP, documents the live `loyallia_dev` database and the script/state inconsistencies that operators must check. Supersedes prior 1.x content. |
| 1.1 | 2026-12-08 | Engineering Lead | Offsite MinIO endpoint and credentials moved out of `deploy/backups/lib/minio-client.sh` into Vault (`offsite_minio_*` keys at `$VAULT_SECRET_PATH`); the client resolves them at runtime from Vault (or environment for callers that resolved them), and passes credentials to boto3 via the child environment instead of the command line. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| ops | Author / Owner | Maintains document |
| Product Owner | Approver | Business validation |
| Engineering Lead | Reviewer | DR procedure review |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK | Disaster Recovery Playbook | Full-DR and rescue packages |
| LOYALLIA-DOC-DEPLOYMENT_GUIDE | Deployment & Release Runbook | Pre-release backups |
| LOYALLIA-DOC-VAULT | Vault & Secrets Runbook | Vault secret backups |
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
| ops | — | — | 2026-12-08 | Approved |
| Product Owner | — | — | — | Pending Review |

# Loyallia Backup & Restore Runbook

> Owner: ops · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## 1. Two Backup Layers

| Layer | Code | Schedule | What it covers |
|-------|------|----------|----------------|
| **A — In-app** | `backend/apps/backup/` | Celery Beat (`loyallia-celery-beat`) | PostgreSQL, Redis, Vault, media — job-tracked, verified, SUPER_ADMIN-managed |
| **B — Host scripts** | `deploy/backups/**` | systemd timers (production) | PostgreSQL, Redis, Vault, MinIO, full cluster snapshots — age-encrypted, offsite sync |

Both layers run on the production host. Layer A is the operational source of
truth (job records, verification status); layer B additionally produces weekly
**rescue packages** used by the Disaster Recovery Playbook.

## 2. Layer A — In-App Backup System

### 2.1 Scheduling

Celery Beat (`backend/loyallia/celery.py`) registers:

| Beat entry | Task | Schedule |
|------------|------|----------|
| `run-backup-scheduled` | `apps.backup.tasks.run_full_backup` | PlatformSetting `backup_frequency` (default `daily`; `disabled` supported), `backup_hour` (default 3), `backup_minute` (default 0) |
| `cleanup-old-backups` | `apps.backup.tasks.cleanup_old_backups` | Daily 04:00 |

Each run creates a `BackupJob` row (status, timing, size, verification result)
and executes the component services in `backend/apps/backup/services/`:
`postgres.py`, `redis.py`, `vault.py`, `media.py`. Component inclusion and
retention are PlatformSettings (`backup_retention_days` default 30,
`backup_include_media`, `backup_include_vault`, `backup_encryption_enabled`,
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
| `POST /api/v1/admin/backups/restore/` | Restore from local or offsite backup (restore shell) |
| `GET /api/v1/admin/backups/restore/options/` | List available restore options |
| `GET /api/v1/admin/backups/restore/status/` | Current restore job status |
| `GET /api/v1/admin/backups/offsite/` | List offsite backups on MinIO |
| `GET`/`PUT /api/v1/admin/backups/settings/` | Read/update backup settings |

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

### 2.4 Corrections applied 2026-12-09

Four defects were found in production and fixed. They are recorded here because
each one silently degraded confidence in the backups:

1. **Workers were writing to the wrong database.** The four Celery workers and
   Flower were created 2026-10-24 and only restarted since, so they kept a
   stale baked environment: `DATABASE_URL` → `loyallia` (the legacy database)
   and `VAULT_SECRET_PATH` → `secret/data/loyallia/production`. All background
   work and every nightly backup therefore targeted the legacy database while
   the API served `loyallia_dev`. Fixed by recreating the services so they
   resolve the current compose configuration (`docker compose up -d --no-deps
   --force-recreate`); restart alone does **not** re-resolve the environment.
2. **Verification marked healthy backups `corrupted`.** It shelled out to
   `deploy/backups/backup --verify`, which needs host tooling and a repo-root
   `.env` that the worker container does not have, so every run failed with
   `.env file not found at //.env`. Replaced by the artifact checks in §2.3.
3. **Retention crashed nightly with `InvalidCursorName`.** `cleanup_old_backups`
   streamed expired rows through `QuerySet.iterator()` (a server-side cursor)
   while making S3 calls inside the loop; PgBouncer re-assigned the pooled
   backend and the cursor was gone at the next FETCH. The rows are now read
   up-front and deleted by id.
4. **`s3_key` was never persisted**, so retention deleted 0 S3 objects and
   restore could not locate archives.

Also removed: the legacy `/etc/cron.d/loyallia-backups` entries calling
`deploy/disaster_recovery/backup.sh` and `verify_backups.sh`, which were deleted
from the repository in `13875b5a` (2026-06-11) and had been failing nightly
since. Backup authority is the in-app system in §2; the host script layer (§3)
is retained for offsite copy, age encryption and disaster recovery.

## 3. Layer B — Host Script Backups

### 3.1 Unified CLIs

```bash
cd /opt/loyallia

# Backup
./deploy/backups/backup --full --offsite     # all components + offsite upload
./deploy/backups/backup --postgres           # single component
./deploy/backups/backup --snapshot --offsite # full cluster snapshot
./deploy/backups/backup --verify             # verify local backups (age, recency, size)
./deploy/backups/backup --full --dry-run

# Restore
bash ./deploy/backups/restore --list
bash ./deploy/backups/restore --postgres
bash ./deploy/backups/restore --full
bash ./deploy/backups/restore --full --dry-run
```

Component flags for both CLIs: `--full`, `--snapshot`, `--postgres`, `--redis`,
`--vault`, `--minio`, plus `--offsite` (upload/download via
`deploy/backups/lib/minio-client.sh`) and `--dry-run`. `restore` also accepts
`--list` and `--date=YYYY-MM-DD`. `--date` selects the newest artefact whose
name stamps that date (`loyallia_<component>_YYYYMMDD_HHMMSS…`) via
`select_backup()` in `deploy/backups/lib/common.sh`; a date that matches
nothing is a hard failure rather than a silent restore of a different point in
time. Without `--date` the newest artefact is used.

Paths (production `deploy/backups/production/env.sh`): local backups
`/var/backups/loyallia`, logs `/var/log/loyallia`, temp `/tmp/loyallia-backups`.
All backup files are age-encrypted (`deploy/backups/lib/encrypt.sh`) with the
key stored offline (`~/.config/age/`). Offsite target: MinIO bucket `backups`,
prefix `loyallia/production/…` (endpoint and credentials resolve from Vault keys
`offsite_minio_*` at `$VAULT_SECRET_PATH`; host is `<offsite-minio-host>`).

### 3.2 Scheduling (systemd, production)

Install units (copies to `/etc/systemd/system`, enables and starts timers):

```bash
sudo bash deploy/backups/production/systemd/install.sh
```

| Timer | Service | Schedule | Action |
|-------|---------|----------|--------|
| `loyallia-backup.timer` | `loyallia-backup.service` | Daily 02:00 | Full backup + offsite sync |
| `loyallia-verify.timer` | `loyallia-verify.service` | Daily 06:00 | Backup verification |
| `loyallia-rescue.timer` | `loyallia-rescue.service` | Sundays 03:00 | Encrypted rescue package |

```bash
systemctl list-timers 'loyallia-*'
journalctl -u loyallia-backup --since today
journalctl -u loyallia-verify --since today
journalctl -u loyallia-rescue --since "7 days ago"
systemctl start loyallia-backup    # manual trigger
```

> **Do not use** `deploy/bootstrap/cron_setup.sh`: it is a legacy wrapper that
> delegates to `deploy/backups/admin/backup-admin.sh`, which does not exist in
> the repository. Use the systemd installer above.

### 3.3 Known gaps on the live server — verify before relying

**Fixed 2026-12-09.** The host scripts no longer target the wrong database.
`deploy/backups/{production,development}/env.sh` now define `DB_NAME=loyallia_dev`
(the live database per `LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`), and every
`postgres.sh`, `restore-postgres.sh`, `recover.sh` and `create_rescue.sh` uses
`-d "$DB_NAME"`. Previously these hardcoded `-d loyallia` — the `POSTGRES_DB`
bootstrap default, not app data — so dumps and DR rebuilds captured a divergent
database and a recovered box came up empty. The legacy `loyallia` database was
dropped 2026-12-09 after an encrypted safety copy.

`production/env.sh` also now points `VAULT_SECRET_PATH` at
`secret/data/loyallia/development` — the only path carrying the `offsite_minio_*`
keys this CLI needs. (Historical naming: on this deployment the live production
secrets live under the `development` path. `secret/data/loyallia/production` is a
52-key subset with no offsite keys.)

Remaining gaps — the host CLI is **not yet runnable end to end** on this server:

1. **Host tooling is missing.** `pg_dump`, `pg_restore` and `redis-cli` are not
   installed on the host, and `boto3` is absent from the host Python. `age` 1.1.1
   is present. Until these are installed, `backup --postgres/--redis/--offsite`
   fail at `require_cmd`. This is why Layer A (§2) is the backup authority.
2. **`/run/loyallia-vault/` is empty** — the scripts read the Postgres password
   from `/run/loyallia-vault/postgres_password`, which is not populated on the
   host (it is a Vault runtime mount inside the containers).
3. **Offsite MinIO is unreachable.** The endpoint in Vault
   (`offsite_minio_endpoint`) resolves to a host that answers ICMP but drops all
   TCP from this server, so `--offsite` fails with a connect timeout. Credentials
   are well-formed (20/40-char keys); this is a firewall / security-group issue
   between this server and the offsite host — not a credential problem. Blocked
   on the owner to open the port or confirm the endpoint.
4. `deploy/backups/backup` auto-detects the environment from `/opt/loyallia/.env`
   (`COMPOSE_FILE` containing `prod`, or `DJANGO_SETTINGS_MODULE` containing
   `production`). With the serve-override `COMPOSE_FILE` the detection can fall
   back to `development` — check the `Detected environment:` line of the output
   and never run destructive restores based on a wrong detection.
5. The scripts' compose commands use `docker-compose.yml + docker-compose.prod.yml`
   flags; the live selection is base + `docker-compose.serve.yml`
   (`LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`). For container operations prefer plain
   `docker compose …` in `/opt/loyallia` (which honours `COMPOSE_FILE`).

Before trusting any dump from these scripts, confirm it contains production data:

```bash
ls -lh /var/backups/loyallia/postgres/
pg_restore --list "$(ls -t /var/backups/loyallia/postgres/*.dump | head -1)" | head -20
```

## 4. Backup Procedures

### 4.1 Before every release or maintenance window

```bash
# Guaranteed-consistent dump of the LIVE database:
docker exec loyallia-postgres pg_dump -U loyallia -d loyallia_dev \
  --format=custom --compress=9 -f /tmp/loyallia_dev.dump
docker cp loyallia-postgres:/tmp/loyallia_dev.dump /var/backups/loyallia/manual/
docker exec loyallia-postgres rm /tmp/loyallia_dev.dump
```

(Inside the container the local socket uses `trust` auth — no password needed.)

### 4.2 Daily checks

```bash
# Layer A: job status via API (or Flower for the task run)
curl -s https://rewards.loyallia.com/api/v1/admin/backups/status/ -H "Authorization: Bearer $TOKEN"

# Layer B: verification
cd /opt/loyallia && ./deploy/backups/backup --verify
```

**On failure:** `journalctl -u loyallia-backup --since today`, then re-run
`./deploy/backups/backup --full --offsite` or `POST /api/v1/admin/backups/trigger/`.

### 4.3 Weekly rescue packages (DR input)

```bash
ls -la /var/backups/loyallia/rescue/
bash deploy/disaster_recovery/production/verify_rescue.sh
```

Expected: `vault_init_rescue.json.age`, `vault_secrets_rescue.json.age`,
`vault_raft_snapshot.snap.age`, `postgres_rescue_*.dump.age`,
`redis_rescue_*.rdb.age`, `certs_rescue_*.tar.gz.age`,
`runtime_rescue_*.tar.gz.age`, `nginx_rescue_*.tar.gz.age`, `rescue_manifest.json`.
See `LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md` for their use.

### 4.4 Quarterly offsite restore test

```bash
cd /opt/loyallia
./deploy/backups/lib/minio-client.sh list loyallia/production/YYYY/MM/DD/
./deploy/backups/lib/minio-client.sh download \
  loyallia/production/YYYY/MM/DD/postgres/<object-key> /tmp/test_download.age
age -d -i ~/.config/age/loyallia_key.txt -o /tmp/test_download.dump /tmp/test_download.age
pg_restore --list /tmp/test_download.dump >/dev/null && echo "Offsite restore test: OK"
rm -f /tmp/test_download.age /tmp/test_download.dump
```

## 5. Restore Procedures

> **Always stop writers first** when restoring the database:
> ```bash
> cd /opt/loyallia
> docker compose stop api celery-default celery-push celery-pass celery-beat
> ```

### 5.1 Restore the live database from a custom-format dump

```bash
docker cp /var/backups/loyallia/manual/loyallia_dev.dump loyallia-postgres:/tmp/restore.dump
docker exec loyallia-postgres pg_restore -U loyallia -d loyallia_dev \
  --clean --if-exists --no-owner --no-privileges /tmp/restore.dump
docker exec loyallia-postgres rm /tmp/restore.dump

# Restart writers
docker compose start api celery-default celery-push celery-pass celery-beat

# Verify
curl -sf http://127.0.0.1:33905/api/v1/health/ready/ && echo "API READY"
docker exec loyallia-postgres pg_isready -U loyallia -d loyallia_dev
```

`pg_restore` may report privilege warnings — acceptable. Then verify data
against the known baseline (see `LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md` §5):
8 programs / 21 customers / 22 passes / 60 transactions for the test baseline.

### 5.2 Restore via the in-app API

`POST /api/v1/admin/backups/{backup_id}/restore/` restores from a specific job;
`POST /api/v1/admin/backups/restore/` restores the latest matching local/offsite
backup; `GET /api/v1/admin/backups/restore/options/` lists candidates first.
Progress: `GET /api/v1/admin/backups/restore/status/`. All endpoints are
SUPER_ADMIN-only and audit-logged.

### 5.3 Restore via host scripts

```bash
cd /opt/loyallia
bash ./deploy/backups/restore --list          # see what exists
bash ./deploy/backups/restore --postgres      # latest local postgres backup
bash ./deploy/backups/restore --redis
bash ./deploy/backups/restore --vault
bash ./deploy/backups/restore --minio
bash ./deploy/backups/restore --snapshot      # full cluster snapshot
```

**Remember §3.3:** the host scripts now target `loyallia_dev`, but they still need
host tooling (`pg_restore`) and the `/run/loyallia-vault` credential mount. For the
live database prefer §5.1.

### 5.4 Full disaster recovery

Server loss / datacenter loss: encrypted rescue packages + offsite backups —
`LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md` (do not improvise here).

## 6. Retention & Cleanup

- In-app: `cleanup-old-backups` daily at 04:00, retention
  `backup_retention_days` (default 30) — adjust via
  `PUT /api/v1/admin/backups/settings/` (audited).
- Scripts: files under `/var/backups/loyallia` — prune manually, e.g.
  `find /var/backups/loyallia/postgres -mtime +30 -delete` after confirming
  offsite copies exist.
- Secret snapshots written by `deploy/scripts/rotate_secrets.sh` contain rotated
  secret values: keep the directory `deploy/backups/secret-snapshots/` protected
  and delete snapshots older than 30 days.

## 7. Incident Response (short forms)

| Scenario | Severity | Steps |
|----------|----------|-------|
| PostgreSQL corrupted | P1 | Stop writers → restore per §5.1 (or §5.2/5.3) → verify → resume |
| Accidental data deletion | P1 | Stop writers immediately → restore latest dump → diff against audit log |
| Backup job failing | P2 | `journalctl -u loyallia-backup`, Flower (`127.0.0.1:33907`) for Layer A task errors → fix → manual trigger |
| Offsite sync failing | P2 | `./deploy/backups/lib/minio-client.sh check` (endpoint/credentials in Vault keys `offsite_minio_*`) |

Full incident and rollback procedures: `LOYALLIA-DOC-INCIDENT_ROLLBACK.md`.

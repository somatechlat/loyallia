# Backup — Single Method Design

**Date:** 2026-12-09
**Status:** Approved (owner directive: "leave only one method and hard delete the rest")

## Problem

Loyallia had **four overlapping backup/restore mechanisms**, most of them broken,
and the word "offsite" meant three different things. This ambiguity made agents
guess, and it hid the fact that nightly backups had been failing since June.

The four mechanisms:

1. **In-app Celery backup** (`run_full_backup` → MinIO). **Works.** Verified and
   proven restorable 2026-12-09.
2. **Host shell toolkit** (`deploy/backups/{backup,restore,*.sh}`). **Broken** —
   needs host `pg_dump`/`redis-cli`/`boto3` that are not installed; dumped the
   wrong database; `--date` was a no-op; verification marked good backups bad.
3. **Offsite sync** (`offsite-sync.sh`, `minio-client.sh`, `offsite_minio_*` Vault
   keys, remote MinIO at an address recorded only in git history). **Dead** — no offsite system exists; the
   endpoint drops all TCP.
4. **Disaster-recovery rescue** (`deploy/disaster_recovery/*`). Redundant with the
   in-app archive (which already captures Postgres + Redis + Vault + media) plus
   the deployment guide.

## Decision

**One method only. Hard-delete the rest.**

### The one method

| Phase | Mechanism |
|-------|-----------|
| **Backup** | Celery `run_full_backup` (Beat, daily 03:00) → dumps Postgres, Redis, Vault, media → one `tar.gz` archive → MinIO bucket `loyallia-backups` |
| **Verify** | `verify_backup` opens the **stored archive** and proves each component is structurally sound (Postgres dump header + `COPY public.` + completion marker, Redis `REDIS` magic, Vault JSON parse, media tar readable). Job becomes `verified` only if all pass. |
| **Record** | `BackupJob.s3_key` persisted so the archive is always findable. |
| **Restore** | SUPER_ADMIN API `restore_from_backup` (verified jobs only) → `restore_from_backup_task` downloads the archive from MinIO and restores each component. |
| **Break-glass** | Documented manual `docker exec` steps (no host tooling needed): pull the archive's `.sql.gz` out and `pg_restore` into the live DB. |
| **Retention** | `cleanup_old_backups` (Beat, daily 04:00, `backup_retention_days` = 30) deletes expired jobs + their MinIO objects. |

Everything about the platform's recoverable state lives in the MinIO archive:
Postgres, Redis, Vault secrets, and media. Rebuilding a server = deployment guide
+ restore this archive.

### Hard-deleted (no stubs, no disabled flags — files removed)

- `deploy/backups/` — entire tree (48 files: `backup`, `restore`, `lib/`,
  `production/`, `development/`, systemd timers).
- `deploy/disaster_recovery/` — entire tree (6 files).
- Backend: `api/offsite.py`, `api/restores.py`, `services/offsite.py`; and the
  shell-CLI restore path — `execute_restore`, `validate_restore_request`,
  `get_restore_options`, `run_restore_task`, `get_local_backup_list`,
  `get_offsite_backup_list`, and the `RestoreShellIn` / `RestoreOptionItem` /
  `RestoreOptionsOut` / `RestoreStatusOut` / `OffsiteBackupOut` /
  `OffsiteBackupListOut` schemas.
- The `offsite_minio_*` Vault keys become unreferenced (left in Vault, harmless).
- Any installed systemd timers / cron entries on prod that call the deleted
  scripts.

### Kept (the one method)

- `api/{core,jobs,settings}.py` — list/status/trigger/detail/verify/restore/
  cleanup/settings endpoints.
- `services/{config,postgres,redis,vault,media,verification,cleanup,restore}.py`
  — `restore.py` keeps only `restore_from_backup`.
- `tasks.py` — `run_full_backup`, `verify_backup`, `cleanup_old_backups`,
  `restore_from_backup_task`.
- Tests: `test_backup_verification.py`, `test_backup_cleanup.py` (plus existing).

## Consequences

- Backup authority is unambiguous: the Celery app. No host tooling, no systemd,
  no cron.
- The known gap is stated plainly: backups live on the same server (MinIO). There
  is **no off-server copy**. If the box is lost, recovery depends on whatever
  off-box copy the operator maintains. This is documented, not hidden.
- Restore is possible two ways (API + manual), both using the same archive.

## Documentation

- `LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` — the one operational source of
  truth (run, verify, restore, break-glass, retention, monitoring, recovery).
- `LOYALLIA-DOC-BACKUP_ARCHITECTURE.md` — how the one method works internally.
- `LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md` — server-loss recovery using the
  one method + deployment guide.
- Peripheral docs (API reference, testing plan, compliance) updated to drop the
  deleted systems and match reality.

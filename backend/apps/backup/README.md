# Backup

Automated backup and restore: PostgreSQL, Redis, Vault, and MinIO media captured
into a single archive, stored in MinIO, integrity-verified, retained, and
restorable. This is the platform's **only** backup method (see
`docs/04-runbooks/LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md`).

## How it works

1. Celery Beat schedules `run_full_backup` daily (03:00). It dumps PostgreSQL,
   Redis, Vault and media, packs them into one `tar.gz`, and uploads it to the
   MinIO bucket `loyallia-backups`.
2. `verify_backup` downloads the **stored archive** and proves each component is
   structurally sound. A job is `verified` only if all components pass.
3. `BackupJob.s3_key` is persisted so the archive is always findable.
4. `cleanup_old_backups` (daily 04:00) deletes expired jobs and their MinIO
   objects past `backup_retention_days`.
5. Restore: `restore_from_backup` (SUPER_ADMIN) rebuilds the platform from a
   `verified` archive.

Everything recoverable about the platform lives in the archive: PostgreSQL,
Redis, Vault secrets, and media.

## Models

- `BackupJob` — one job per backup run (status, type, flags for media/vault/
  encryption/compression, file path/size, `s3_key`, verification status, error,
  retries).
- `BackupJobStatus` / `BackupJobType` — status and type enums (`StrEnum`).

## API endpoints (Django Ninja, mounted at `/api/v1/admin/backups/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/admin/backups/` | List backup jobs |
| GET | `/api/v1/admin/backups/status/` | Current backup status |
| POST | `/api/v1/admin/backups/trigger/` | Start a backup |
| GET | `/api/v1/admin/backups/{backup_id}/` | Job detail |
| POST | `/api/v1/admin/backups/{backup_id}/verify/` | Verify integrity |
| POST | `/api/v1/admin/backups/{backup_id}/restore/` | Restore from a job |
| POST | `/api/v1/admin/backups/cleanup/` | Apply retention policy |
| GET/PUT | `/api/v1/admin/backups/settings/` | Backup settings |

## Services (`services/`)

- `postgres.py` — `pg_dump` · `redis.py` — RDB snapshot · `vault.py` — secrets
  export · `media.py` — MinIO asset sync · `verification.py` — archive integrity
  checks · `restore.py` — restore engine · `cleanup.py` — retention enforcement ·
  `config.py` — settings helpers.

## Celery tasks (`tasks.py`)

`run_full_backup`, `verify_backup`, `cleanup_old_backups`, `restore_from_backup_task`
(all on the `default` queue).

## How it connects

- PostgreSQL, Redis, HashiCorp Vault, MinIO (all via Docker network; platform
  settings `backup_frequency`, `backup_hour`, `backup_minute`,
  `backup_retention_days`).
- Consumed by the super admin backup panel (`/api/v1/admin/backups/`).

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 2.1 | 2026-12-09 | Single-method cleanup: removed the offsite copy, the shell-CLI restore path, and their endpoints/schemas. Backup authority is the in-app Celery archive only. |
| 2.0 | 2026-12-08 | Rewritten against current code. |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

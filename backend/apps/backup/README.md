# Backup

Automated disaster recovery: PostgreSQL, Redis, Vault, and MinIO media backups with encryption/compression, integrity verification, offsite copy, retention cleanup, and restore workflows.

## Models

- `BackupJob` — one job per backup run (status, type, flags for media/vault/encryption/compression, file path/size, verification status, error, retries).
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
| GET | `/api/v1/admin/backups/offsite/` | Offsite copy status |
| POST | `/api/v1/admin/backups/restore/` | Run a restore |
| GET | `/api/v1/admin/backups/restore/options/` | Restorable items |
| GET | `/api/v1/admin/backups/restore/status/` | Restore progress |
| GET/PUT | `/api/v1/admin/backups/settings/` | Backup settings |

## Services (`services/`)

- `postgres.py` — `pg_dump` / basebackup · `redis.py` — RDB snapshot · `vault.py` — secrets export · `media.py` — MinIO asset sync · `offsite.py` — offsite copy · `verification.py` — checksum/integrity checks · `restore.py` — restore engine · `cleanup.py` — retention enforcement · `config.py` — settings helpers.

## Celery tasks (`tasks.py`)

`run_full_backup`, `run_selective_backup_task`, `backup_postgresql`, `backup_redis`, `backup_vault`, `backup_media`, `verify_backup`, `cleanup_old_backups`, `restore_from_backup_task`, `run_restore_task`, `list_restore_options_task` (all on the `default` queue).

## How it connects

- PostgreSQL, Redis, HashiCorp Vault, MinIO (all via Docker network; Vault keys `backup_frequency`, `backup_retention`, `cron_hour`).
- Consumed by the super admin backup panel (`/api/v1/admin/backups/`).

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 2.0 | 2026-12-08 | Rewritten against current code. |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

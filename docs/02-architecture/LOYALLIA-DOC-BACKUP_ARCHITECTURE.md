---
title: "Loyallia — Backup & Disaster Recovery Architecture"
document_id: "LOYALLIA-DOC-BACKUP_ARCHITECTURE.MD"
version: "2.0"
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
| **Document ID** | LOYALLIA-DOC-BACKUP_ARCHITECTURE.MD |
| **Title** | Loyallia — Backup & Disaster Recovery Architecture |
| **Version** | 2.0 |
| **Date** | 2026-12-09 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011|
| **Parent Document** | N/A |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/02-architecture/LOYALLIA-DOC-BACKUP_ARCHITECTURE.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-12-08 | Engineering Lead | Documentation audit against code. |
| 1.2 | 2026-12-08 | Engineering Lead | Offsite credentials moved to Vault. |
| 1.3 | 2026-12-08 | Engineering Lead | Genericized offsite provider name. |
| 2.0 | 2026-12-09 | Engineering Lead | Rewritten for the **single backup method**. Removed the unified host CLI, offsite MinIO replication, cluster snapshots, rescue packages, and the 3-2-1 compliance claim (which was never true). Now documents the in-app Celery pipeline (`backend/apps/backup/`) and states the on-server storage gap honestly. |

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
| LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK | Backup & Restore Runbook | How to operate the one method |
| LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK | Disaster Recovery Playbook | Server-loss recovery |
| LOYALLIA-DOC-ARCHITECTURE.MD | Loyallia Architecture Diagrams | Reference |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections increment the minor version; major changes increment the major version.
5. Deprecated documents are hard-deleted; git history is the audit trail.
6. All dates use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Engineering Lead | — | — | 2026-12-09 | Approved |
| Product Owner | — | — | 2026-12-09 | Approved |
| Security Officer | — | — | — | Pending Review |

# Loyallia — Backup & Disaster Recovery Architecture

> Owner: Engineering Lead · Version: 2.0 · Review: 2026-12-09 · Classification: internal

## 1. System Overview

Loyallia has **one** backup and restore mechanism, implemented entirely in the
application (`backend/apps/backup/`) and scheduled by Celery Beat. There is no
host shell toolkit, no cluster snapshot system, and no offsite/remote backup
tier.

```
Celery Beat (03:00)
      │
      ▼
run_full_backup ───► services/{postgres,redis,vault,media}.py
      │                    │  pg_dump / RDB / KV-JSON / media tar
      │                    ▼
      │             pack_and_upload_archive ──► tar.gz ──► MinIO bucket loyallia-backups
      │                                                       (BackupJob.s3_key persisted)
      ▼
verify_backup ──► downloads the STORED archive, checks each component ──► verified | corrupted

Celery Beat (04:00)
      ▼
cleanup_old_backups ──► deletes expired BackupJob rows + their MinIO objects

Restore (SUPER_ADMIN, on demand)
      ▼
restore_from_backup ──► downloads the archive, restores pg/redis/vault/media
```

### Core Components

| Component | Code | Purpose |
|-----------|------|---------|
| Scheduler | `backend/loyallia/celery.py` | Beat entries `run-backup-scheduled` (03:00), `cleanup-old-backups` (04:00) |
| Orchestration | `tasks.py` | `run_full_backup`, `verify_backup`, `cleanup_old_backups`, `restore_from_backup_task` |
| Component dumps | `services/{postgres,redis,vault,media}.py` | `pg_dump`, RDB snapshot, Vault KV export, media tar |
| Packaging & upload | `services/verification.py:pack_and_upload_archive` | Build `tar.gz`, optional GPG, upload to MinIO, persist `s3_key` |
| Integrity check | `services/verification.py:verify_backup` | Structural check of every component in the stored archive |
| Restore engine | `services/restore.py:restore_from_backup` | Download archive, restore each component |
| Retention | `services/cleanup.py` | Delete expired jobs + MinIO objects |
| Config | `services/config.py` | Backup settings, job records, MinIO/DB/Redis config |

### Recovery Priority Order

```
Vault (unseal) → PostgreSQL → Redis → Media → Application
```

Vault must be **unsealed** first (from the provisioned `.agents/` rescue
material — see §6), then its KV data restored, because every other service reads
its secrets from Vault.

## 2. Coverage & the known gap (read this)

The archive captures **PostgreSQL, Redis, Vault KV secrets, and media** — all
application data. It does **not** capture the infrastructure around it. After a
total host loss you must also restore, from separate offline copies: TLS/wallet
`certs/`, `.env`, the nginx/compose configuration (from Git), and the Vault
unseal material (§6).

**We do not meet the 3-2-1 backup rule.** There is one copy, on one medium, on
the same server (MinIO `http://minio:9000`). There is **no off-site /
geographically-redundant copy**. This is a documented, accepted risk
(`LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md` §1). Closing it (an automated
off-server mirror) is the top-priority DR gap.

| Rule | Status | Note |
|------|--------|------|
| 3 copies | ✗ (1) | Primary data + one MinIO archive, same server |
| 2 media types | ✗ (1) | Local disk only |
| 1 off-site copy | ✗ (0) | No off-server tier exists |

## 3. Code Structure

```
backend/apps/backup/
├── api/
│   ├── core.py        # router + shared helpers (audit, job→schema)
│   ├── jobs.py        # list/status/trigger/detail/verify/restore/cleanup
│   └── settings.py    # GET/PUT backup settings
├── services/
│   ├── postgres.py    # pg_dump        ├── redis.py    # RDB snapshot
│   ├── vault.py       # KV export      ├── media.py    # media tar
│   ├── verification.py# pack+upload, archive integrity checks
│   ├── restore.py     # restore_from_backup
│   ├── cleanup.py     # retention
│   └── config.py      # settings, job records, service config
├── tasks.py           # Celery tasks
├── models.py          # BackupJob, BackupJobStatus, BackupJobType
└── schemas.py         # Ninja request/response schemas

deploy/backups/lib/
├── common.sh          # shell primitives (kept for the bootstrap rescue-export)
└── encrypt.sh         # age encrypt/decrypt (kept for the bootstrap rescue-export)
```

`deploy/backups/lib/` survives only because the **bootstrap** Vault rescue-export
uses it to age-encrypt the unseal material. It is not a backup method.

## 4. Storage Layout

One MinIO bucket: `loyallia-backups`. One object per backup run.

| Field | Value |
|-------|-------|
| Endpoint | `http://minio:9000` (Docker network) |
| Bucket | `loyallia-backups` (auto-created if absent) |
| Object key | `backups/YYYY/MM/DD/loyallia_backup_YYYYMMDD_HHMMSS_<jobid8>.tar.gz` |
| Members | `loyallia_pg_*.sql.gz`, `loyallia_redis_*.rdb`, `loyallia_vault_*.json`, `loyallia_media_*.tar.gz` |
| Client | Python `boto3`, AWS SigV4 |

`BackupJob.s3_key` stores the exact key so verify/restore/retention always find
the object.

## 5. Encryption & Integrity

- **Archive encryption (optional):** if `backup_encryption_enabled` is on and a
  `gpg_key_id` is configured, `pack_and_upload_archive` GPG-encrypts the archive
  to `<name>.tar.gz.gpg` (key ID validated as 16/40 hex). Restore decrypts with
  the matching private key. Otherwise the archive is a plain `tar.gz`.
- **Vault rescue material:** age-encrypted (`.age_keys/` public key; private key
  kept offline). This is separate from the archive — see §6.
- **Integrity:** `verify_backup` proves each component is structurally sound
  (Postgres dump header / `COPY public.` / completion marker; Redis `REDIS`
  magic; Vault JSON parse; media tar readable). `verified` requires all to pass.
  Secrets are never logged.

## 6. What lives outside the archive

| Artefact | Where | Why it matters |
|----------|-------|----------------|
| Vault unseal keys / root token (`init.json`) | `.agents/vault_*_rescue.json.age`, captured **once** at provisioning | Without it Vault cannot be unsealed after a rebuild, so the KV restore is unreadable |
| TLS/wallet certificates | `certs/` (git-ignored) | Needed for HTTPS and wallet signing |
| `.env` | secure offline copy | COMPOSE_FILE + `VAULT_SECRET_PATH` selection |
| nginx/compose config | Git (`docker-compose*.yml`, nginx) | Rebuilds the runtime |

Recovery order after a host rebuild: deploy from Git → restore `certs/` + `.env`
→ unseal Vault from `.agents/` → restore data from the archive
(`LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md` §4).

## 7. Environment Isolation

Development and production are separated by configuration, not by shared
scripts. The database name (`DATABASE_URL` → `loyallia_dev` in prod) and Vault
path (`VAULT_SECRET_PATH`) are resolved from the compose environment at runtime
(see `LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`). Backup settings and retention are
per-deployment PlatformSettings. There is no environment flag on a CLI because
there is no CLI.

## 8. Snapshot vs Backup vs DR (now)

The former three-mechanism split (snapshot / backup / rescue) is gone. There is
one data mechanism (the archive) plus documented manual recovery:

| Incident | Mechanism |
|----------|-----------|
| PostgreSQL table deleted / corruption | Restore the archive (API or manual `pg_restore`) |
| Redis corruption | Restore the RDB member from the archive |
| Vault KV loss | Restore the KV member (after unsealing) |
| Media loss | Restore the media member |
| Config broken | Git + `certs/` / `.env` restore |
| Server / datacenter loss | Full recovery (§6 + DR playbook) |
| Clean slate | `LOYALLIA-DOC-FACTORY_RESET.md` (data-only) |

---

*End of document*

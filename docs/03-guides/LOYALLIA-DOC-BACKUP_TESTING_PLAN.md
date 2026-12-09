---
title: "Backup System Testing Plan — Local Development Environment"
document_id: "LOYALLIA-DOC-BACKUP_TESTING_PLAN.MD"
version: "3.0"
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

# Backup System Testing Plan — Local Development Environment

> Owner: Engineering Lead · Version: 3.0 · Review: 2026-12-09 · Classification: internal

> **Purpose:** Validate the single backup method (in-app Celery → MinIO archive)
> — backup, verification, restore and retention — before it is trusted.
> **Scope:** `backend/apps/backup/` (the only backup system).
> **Environment:** the Docker Compose stack (`docker compose up -d`).
> **Estimated time:** 20–30 minutes (automated suite + one end-to-end restore).

---

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-BACKUP_TESTING_PLAN.MD |
| **Title** | Backup System Testing Plan — Local Development Environment |
| **Version** | 3.0 |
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
| **Supersedes** | 2.0 (2026-12-08) |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/03-guides/LOYALLIA-DOC-BACKUP_TESTING_PLAN.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 2.0 | 2026-12-08 | Engineering Lead | Rewritten against the `age`-encrypted shell scripts. |
| 3.0 | 2026-12-09 | Engineering Lead | Rewritten for the **single backup method**. The shell toolkit (`deploy/backups/**`, `deploy/disaster_recovery/**`) and offsite sync are gone. Testing is now: the pytest suite for `apps.backup` (verification + retention) inside the API container, plus one end-to-end archive restore drill. |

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
| LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK | Backup & Restore Runbook | The system under test |
| LOYALLIA-DOC-BACKUP_ARCHITECTURE | Backup Architecture | What is being validated |
| LOYALLIA-DOC-E2E_TESTING_RUNBOOK | Test Battery & Baseline Restore Runbook | Baseline counts for restore verification |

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
| Product Owner | — | — | — | Pending Review |

## 1. What is under test

The one backup method lives in `backend/apps/backup/`. Its behaviours are:

| Behaviour | Code | How it is tested |
|-----------|------|------------------|
| Archive integrity checks | `services/verification.py` | `backend/tests/test_backup_verification.py` |
| Retention cleanup | `services/cleanup.py` | `backend/tests/test_backup_cleanup.py` |
| End-to-end backup → verify → restore | `tasks.py`, `services/restore.py` | Manual drill (§4) |

There are no shell scripts to test. The former `test_backups.sh` / `test.sh` /
`verify_rescue.sh` harnesses were deleted with the toolkit they exercised.

## 2. Pre-flight

```bash
docker info >/dev/null 2>&1 && echo "Docker OK"
docker compose ps                      # stack up
until curl -sf http://localhost:33905/api/v1/health/ >/dev/null; do sleep 2; done
echo "API healthy"
```

## 3. Automated suite (run inside the API container)

```bash
# Backup-specific tests (verification + retention)
docker exec -e DJANGO_SETTINGS_MODULE=loyallia.settings.test loyallia-api \
  pytest --reuse-db -q tests/test_backup_verification.py tests/test_backup_cleanup.py

# Full backend suite (must stay green after any backup change)
docker exec -e DJANGO_SETTINGS_MODULE=loyallia.settings.test loyallia-api \
  pytest --reuse-db -q
```

Also run the static gates:

```bash
cd backend && python -m ruff check apps/backup/          # 0 errors
docker exec loyallia-api python manage.py makemigrations --check --dry-run   # no drift
```

**Expected:** all tests pass; ruff clean on `apps/backup/`; no pending
migrations. Tests never touch production data — they run against the test
database (`loyallia.settings.test`).

## 4. End-to-end restore drill (the test that actually matters)

A backup that has never been restored is not proven. On a **disposable**
environment:

1. **Trigger** a backup:
   `POST /api/v1/admin/backups/trigger/` (or `run_full_backup`).
2. **Confirm** the job reaches `verified` (§ runbook 2.3) and `s3_key` is set.
3. **Download** the object at `s3_key` from MinIO bucket `loyallia-backups`.
4. **Extract** the `tar.gz` and confirm the four members are present and
   non-empty: `loyallia_pg_*.sql.gz`, `loyallia_redis_*.rdb`,
   `loyallia_vault_*.json`, `loyallia_media_*.tar.gz`.
5. **Restore** the `.sql.gz` into a scratch database (`createdb` +
   `pg_restore`/`psql`).
6. **Compare** row counts to the known baseline
   (`LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md` §5).
7. **Drop** the scratch database.

## 5. Retention drill

1. Set `backup_retention_days` low via `PUT /api/v1/admin/backups/settings/`.
2. Run `POST /api/v1/admin/backups/cleanup/`.
3. **Confirm** expired `BackupJob` rows are gone **and** their MinIO objects are
   deleted (list the bucket). Neither should be left behind.

## 6. Acceptance Criteria

- [ ] `test_backup_verification.py` passes (good archives verify; corrupt/missing components are caught).
- [ ] `test_backup_cleanup.py` passes (expired jobs + MinIO objects both deleted).
- [ ] Full backend suite passes; ruff clean on `apps/backup/`; no migration drift.
- [ ] A triggered backup reaches `verified` with `s3_key` persisted.
- [ ] Restore drill (§4) round-trips the archive and matches the baseline.
- [ ] Retention drill (§5) deletes both the job row and the S3 object.
- [ ] No secret material is written to a file or log during any phase.

---

*Platform: Loyallia by SomaTech LAT*

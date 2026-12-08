---
title: "Backup System Testing Plan — Local Development Environment"
document_id: "LOYALLIA-DOC-BACKUP_TESTING_PLAN.MD"
version: "2.0"
status: "approved"
last_updated: "2026-12-08"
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

> Owner: Engineering Lead · Version: 2.0 · Review: 2026-12-08 · Classification: internal

> **Purpose:** Validate that all backup, verification, and disaster-recovery scripts work correctly on a developer's machine before they are trusted in production.
> **Scope:** `deploy/backups/` (development + production trees, `lib/`) and `deploy/disaster_recovery/`.
> **Environment:** macOS / Linux with the Docker Compose stack running (`docker compose up -d`).
> **Estimated time:** 20–30 minutes (full suite).

---

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-BACKUP_TESTING_PLAN.MD |
| **Title** | Backup System Testing Plan — Local Development Environment |
| **Version** | 2.0 |
| **Date** | 2026-12-08 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011|
| **Parent Document** | N/A |
| **Supersedes** | 1.0 (2026-09-16) |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/03-guides/LOYALLIA-DOC-BACKUP_TESTING_PLAN.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 2.0 | 2026-12-08 | Engineering Lead | Rewritten against the current `age`-encrypted backup implementation: real script names, CLIs, output layout, and the `test_backups.sh` / `test.sh` harnesses. Removed all commands referencing the retired `bak_*` / `backup_verify.sh` script set and `.enc` archives. |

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
| LOYALLIA-RULES-001 | Loyallia Agent Rules And Coding Standards | Reference |
| LOYALLIA-AGENTS-001 | Loyallia Agent Instructions | Reference |
| LOYALLIA-DOC-ARCHITECTURE.MD | Loyallia Architecture, Sequence & Flowchart Diagrams | Reference |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Engineering Lead | — | — | 2026-09-16 | Approved |
| Product Owner | — | — | 2026-09-16 | Approved |
| Security Officer | — | — | — | Pending Review |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-09-16 | Engineering Lead | Initial ISO controls added |
| Approved | 2026-09-16 | Engineering Lead | Document approved for use |
| Approved | 2026-12-08 | Engineering Lead | Version 2.0 — realigned with current scripts |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2027-12-08 | Annual review cycle |
| Major release | — | Triggered by major platform release |

---

## 1. Script Inventory (source of truth)

All scripts are plain Bash, run from the repository root, and require the Docker Compose stack to be up. Backups are **`age`-encrypted** (via `lib/encrypt.sh`); plaintext is removed immediately after encryption. The `age` key material is supplied by the operator (e.g. via `AGE_PUBLIC_KEY_FILE`) and is never committed.

| Script | Role |
|--------|------|
| `deploy/backups/backup` | **Unified CLI.** `--full`, `--snapshot`, `--postgres`, `--redis`, `--vault`, `--minio`, `--offsite`, `--verify`, `--dry-run` |
| `deploy/backups/development/postgres.sh` | `pg_dump` (custom format) via `docker compose exec`, `age`-encrypt |
| `deploy/backups/development/redis.sh` | `BGSAVE` inside Redis, wait, copy RDB out, `age`-encrypt |
| `deploy/backups/development/minio.sh` | Mirror `passes` + `assets` buckets to `tar.gz`, `age`-encrypt |
| `deploy/backups/development/vault.sh` | Export KV secrets recursively + `init.json`, archive, `age`-encrypt |
| `deploy/backups/development/snapshot.sh` | Full cluster snapshot (wraps `_snapshot_core` in `lib/common.sh`) |
| `deploy/backups/development/orchestrator.sh` | Sequential run of all component backups |
| `deploy/backups/development/verify.sh` | Freshness + non-empty `.age` checks, decrypt-at-least-one; exit 0/1 |
| `deploy/backups/development/test.sh` | Script sanity (exists/executable), dry-run each backup, encryption roundtrip, offsite connectivity; exit 0/1 |
| `deploy/backups/development/test_backups.sh` | **Full validation harness** (see §3); exit 0/1 |
| `deploy/backups/development/offsite-sync.sh` | Upload all local `.age` files to the configured offsite MinIO server; connectivity check + HEAD verification |
| `deploy/backups/development/restore-*.sh` | Restore postgres / redis / minio / vault / snapshot; interactive confirmation unless `--force` |
| `deploy/backups/development/pg_dump.sh` | Standalone logical dump helper (writes `.dump` to `.agents/backups/`) |
| `deploy/backups/production/*` | Production variants (same shape). **Must reject non-production environments.** |
| `deploy/disaster_recovery/development/{create_rescue,verify_rescue,recover}.sh` | Encrypted rescue package: Vault `init.json` + secrets export + Raft snapshot + PostgreSQL dump |
| `deploy/disaster_recovery/production/*` | Production rescue/restore |

Output layout: component scripts write `.age` files under `backups/<component>/` (see `deploy/backups/development/env.sh`: `BACKUP_DIR=$PROJECT_ROOT/backups`, with `logs/` and `.tmp/`). The `test_backups.sh` and `pg_dump.sh` helpers use `.agents/backups/`; `recover.sh` reads rescue files from `./.agents/rescue/`.

---

## 2. Pre-flight Checklist

Run these once before starting any test phase.

```bash
# 2.1 Docker daemon is responsive
docker info >/dev/null 2>&1 && echo "Docker OK" || echo "Docker not running"

# 2.2 Compose stack is up
docker compose ps

# 2.3 Health check — polls until `200 OK`
until curl -sf http://localhost:33905/api/v1/health/ >/dev/null; do sleep 2; done
echo "API healthy"

# 2.4 Vault initialized and unsealed (503 = sealed)
curl -sk https://localhost:33908/v1/sys/health | head -c 200

# 2.5 age is installed (required by lib/encrypt.sh)
age --version
```

Stop here and fix the environment if any check fails. Restore tests (Phase 5) are destructive to the local database — run them only against a disposable development stack.

---

## 3. Automated Suite (preferred first pass)

```bash
# Full validation harness: backup + verify + DR + content integrity
bash deploy/backups/development/test_backups.sh
# Covers: PostgreSQL logical backup, Redis BGSAVE, Vault secrets+init.json,
# orchestrator run, verify freshness, production --env=development rejection,
# DR rescue creation, and content integrity (pg_restore --list, JSON validity,
# RDB header). Exit 0 = all critical tests passed.

# Script sanity + encryption roundtrip + offsite connectivity
bash deploy/backups/development/test.sh
```

Requirements for `test_backups.sh`: compose stack running, Vault initialized and unsealed, `python3` on the host.

---

## 4. Manual Test Phases

Use the unified CLI where possible: `./deploy/backups/backup --<component>`.

### Phase 1 — PostgreSQL
```bash
./deploy/backups/backup --postgres
./deploy/backups/backup --verify
```
Expected: `.age` archive under `backups/postgres/`, non-empty, decryptable; `verify.sh` exits 0.

### Phase 2 — Redis
```bash
./deploy/backups/backup --redis
```
Expected: RDB copied out, `age`-encrypted, plaintext removed.

### Phase 3 — MinIO
```bash
./deploy/backups/backup --minio
```
Expected: `passes` and `assets` buckets mirrored to an encrypted `tar.gz` under `backups/minio/`.

### Phase 4 — Vault
```bash
./deploy/backups/backup --vault
```
Expected: encrypted archive under `backups/vault/` containing the recursive KV export and `init.json`.

### Phase 5 — Full snapshot + restore (destructive — disposable stack only)
```bash
./deploy/backups/backup --snapshot
./deploy/backups/development/restore-snapshot.sh    # interactive confirmation
# Component restores:
./deploy/backups/development/restore-postgres.sh    # or --force for non-interactive
```
Expected: restore completes; `docker compose ps` healthy; spot-check a known record after restore.

### Phase 6 — Verification behaviour
```bash
./deploy/backups/development/verify.sh
```
Expected: exit 0 with recent backups present. Negative check: move one component's `.age` files away and re-run — expect exit 1.

### Phase 7 — Offsite sync (optional; requires offsite credentials in Vault)
```bash
./deploy/backups/backup --full --offsite
# or connectivity only:
./deploy/backups/development/offsite-sync.sh
```
Expected: connectivity check passes, every upload HEAD-verified.

### Phase 8 — Disaster recovery
```bash
./deploy/disaster_recovery/development/create_rescue.sh
./deploy/disaster_recovery/development/verify_rescue.sh
# Full recovery — disposable environments only:
./deploy/disaster_recovery/development/recover.sh
```
Expected: encrypted rescue package created (Vault `init.json` + secrets export + Raft snapshot + PostgreSQL dump); `verify_rescue.sh` exits 0; `recover.sh` aborts on any failed step and cleans up temp files.

### Phase 9 — Production safety
```bash
# Production scripts must refuse to run against the development environment.
bash deploy/backups/development/test_backups.sh   # includes the rejection check
```
Expected: production scripts reject non-production invocations; `production/env.sh` paths never touch development compose files.

---

## 5. Acceptance Criteria

- [ ] All pre-flight checks green (including the API health poll returning `200 OK`).
- [ ] `test_backups.sh` exits 0.
- [ ] `test.sh` exits 0.
- [ ] Every component produces a recent, non-empty, decryptable `.age` archive.
- [ ] `verify.sh` passes on good backups and fails (exit 1) when an archive is missing.
- [ ] Restore round-trip succeeds on the disposable stack.
- [ ] `verify_rescue.sh` exits 0 on a fresh rescue package.
- [ ] Production scripts reject development-environment invocations.
- [ ] No plaintext secret material left on disk after any phase.

---

*Platform: Loyallia by SomaTech LAT*

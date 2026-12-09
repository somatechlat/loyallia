---
title: "Factory Reset"
document_id: "LOYALLIA-DOC-FACTORY_RESET.MD"
version: "1.2"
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
| **Document ID** | LOYALLIA-DOC-FACTORY_RESET.MD |
| **Title** | Factory Reset |
| **Version** | 1.2 |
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
| **Location** | `docs/04-runbooks/LOYALLIA-DOC-FACTORY_RESET.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-12-08 | ops | Documentation audit fixes: correct API routes (`/api/v1/admin/reset/platform/...`), real volume names (`loyallia_*`), compose flags of the production script, explicit never-on-production safety rule. |
| 1.1 | 2026-10-08 | Engineering Lead | Canonical factory-reset runbook. Duplicate procedure archived. |
| 1.2 | 2026-12-09 | ops | Reconciled to single backup method; removed offsite/shell-toolkit references. |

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

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

# Factory Reset

> Owner: ops · Version: 1.1 · Review: 2026-12-08 · Classification: internal

## Purpose

Safe, auditable way to destroy a Loyallia environment and return to clean slate.

> **SAFETY RULE:** never run any factory reset against production or
> production-like environments unless the user explicitly requested it for a
> disposable environment. Playwright/E2E tests must never trigger factory reset
> or seed-demo flows (`LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md` §6). Three mechanisms exist:

| Mechanism | Level | Destroys | Safety |
|---|---|---|---|
| Dev shell script | Docker infrastructure | Containers, volumes, networks | Type `DESTROY` |
| Prod shell script | Docker infrastructure | Same + 14 named volumes + 3 networks | CLI flag + domain + `DESTROY` |
| API (`platform_reset.py`) | Application data only | DB rows, Redis cache | OTP + `transaction.atomic()` |

## Files

| File | Description |
|---|---|
| `deploy/factory_reset/development/factory_reset.sh` | Dev Docker wipe. Type `DESTROY`. |
| `deploy/factory_reset/production/factory_reset.sh` | Prod Docker wipe. `--i-am-sure-production` + domain + `DESTROY`. |
| `backend/apps/tenants/super_admin_api/platform_reset.py` | API factory reset. SUPER_ADMIN + OTP. Blocks in production. |

## Shell Scripts

### Development

```bash
./deploy/factory_reset/development/factory_reset.sh
```

Destroys: all containers, all volumes (named + dangling with `loyallia`), all networks.

### Production

```bash
./deploy/factory_reset/production/factory_reset.sh --i-am-sure-production
```

Three confirmations:
1. CLI flag `--i-am-sure-production`
2. Type domain `rewards.loyallia.com`
3. Type `DESTROY`

Destroys 14 named volumes (compose project prefix `loyallia_`):
`loyallia_postgres_data`, `loyallia_postgres_replica_data`, `loyallia_redis_data`,
`loyallia_minio_data`, `loyallia_vault_data`, `loyallia_vault_runtime`,
`loyallia_static_files`, `loyallia_media_files`, `loyallia_next_cache`,
`loyallia_prometheus_data`, `loyallia_grafana_data`, `loyallia_loki_data`,
`loyallia_alertmanager-data`, `loyallia_sentinel-data`.

Destroys 3 networks: `loyallia_frontend-net`, `loyallia_backend-net`, `loyallia_monitoring-net`.

The script runs `docker compose -f docker-compose.yml -f docker-compose.prod.yml
down --volumes --remove-orphans` with its own file flags, then removes the named
volumes above explicitly. Optionally removes built Docker images.

## API Factory Reset (platform_reset.py)

Two-step process:

### Step 1: Request OTP

```
POST /api/v1/admin/reset/platform/factory-reset/request/
Authorization: Bearer <SUPER_ADMIN_JWT>
```

- Sends OTP via Twilio Verify (if enabled) or local OTP + SMS fallback
- Sends email notification with OTP
- Stores verification SID in Redis (5-min TTL)

### Step 2: Confirm with OTP

```
POST /api/v1/admin/reset/platform/factory-reset/confirm/
Authorization: Bearer <SUPER_ADMIN_JWT>
Body: { "otp": "123456" }
```

- Validates OTP via `check_otp()`
- **Blocks in production** (`PLATFORM_MODE=production` → HTTP 403)
- Writes audit log BEFORE wipe (`AuditAction.FACTORY_RESET`)
- Wipes in `transaction.atomic()` — deepest FK dependencies first:

```
Notification → CampaignDeliveryLog → CampaignRun → AutomationExecution →
Automation → CustomerPass → Enrollment → Transaction → Customer →
Card → Invoice → WebhookEvent → Subscription → RefreshToken →
Location → User (EXCEPT SUPER_ADMIN) → Tenant
```

- Re-seeds: `seed_subscription_plans`, `seed_platform_settings`
- Clears Redis cache

**Preserved:** SUPER_ADMIN users, Vault secrets, subscription plans, platform settings, audit log.

## Seed Demo Data

```
POST /api/v1/admin/reset/platform/seed-demo-data/
Authorization: Bearer <SUPER_ADMIN_JWT>
```

- Blocks in production
- Calls `seed_development_data` + `seed_ecuador_businesses` management commands
- Audit logged (`AuditAction.SEED_DEMO`)

## Safety

- `set -euo pipefail` on all shell scripts
- Production shell: CLI flag + domain + DESTROY
- API: SUPER_ADMIN + OTP + production block + atomic transaction
- All scripts idempotent

## Troubleshooting

| Issue | Fix |
|---|---|
| "DESTROY" not accepted | Type exactly `DESTROY` uppercase, no extra spaces |
| Script exits without destroying | No containers/volumes found. Check `docker compose ps` |
| Permission denied | Add user to `docker` group or use `sudo` |
| Volumes remain | `docker volume prune -f` |
| API reset blocked in production | Expected — `_is_production_environment()` returns True when `PLATFORM_MODE=production` |
| OTP expired | Request new OTP (5-min TTL) |

## Related Docs

- `deploy/bootstrap/` — Re-bootstrap after reset
- `.agents/vault_init_rescue.json.age` — Age-encrypted Vault unseal material (bootstrap rescue-export), required to unseal Vault after a rebuild
- `backend/apps/backup/` — The single backup system: take and verify a backup via `POST /api/v1/admin/backups/trigger/` before reset
- `docs/02-architecture/LOYALLIA-DOC-BACKUP_ARCHITECTURE.md` — Backup policies

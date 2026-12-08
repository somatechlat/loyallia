---
title: "Loyallia Test Battery & Baseline Restore Runbook"
document_id: "LOYALLIA-DOC-E2E_TESTING_RUNBOOK.MD"
version: "1.0"
status: "approved"
last_updated: "2026-12-08"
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
| **Document ID** | LOYALLIA-DOC-E2E_TESTING_RUNBOOK.MD |
| **Title** | Loyallia Test Battery & Baseline Restore Runbook |
| **Version** | 1.0 |
| **Date** | 2026-12-08 |
| **Author** | ops |
| **Approver** | Product Owner |
| **Owner** | ops |
| **Classification** | Internal Use |
| **Status** | approved |
| **Location** | `docs/04-runbooks/LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | ops | Rewritten by documentation audit. Test battery now documented as actually run: backend pytest inside `loyallia-api`, Playwright in the `mcr.microsoft.com/playwright` container against `http://localhost:33906`; adds the data baseline (8 programs / 21 customers / 22 passes / 60 transactions) with verification and restore procedure. Supersedes prior 1.x content (local-machine/sshpass flows, wrong container list). |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| ops | Author / Owner | Maintains document |
| QA Lead | Reviewer | Test procedures |
| Engineering Lead | Reviewer | Release verification |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-DEPLOYMENT_GUIDE | Deployment & Release Runbook | When to run the battery |
| LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK | Backup & Restore Runbook | Hard restore of the baseline |
| LOYALLIA-DOC-VAULT | Vault & Secrets Runbook | Test users and secrets hygiene |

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

# Loyallia Test Battery & Baseline Restore Runbook

> Owner: ops · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## 1. What the Test Battery Is

| Layer | Where it runs | Command |
|-------|---------------|---------|
| Backend tests | Inside the API container | `docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q` |
| Frontend unit tests | Host (frontend dir) | `cd frontend && npm run test:unit` |
| Frontend static checks | Host (frontend dir) | `cd frontend && npm run typecheck && npm run build` |
| E2E (Playwright) | `mcr.microsoft.com/playwright` container | `npx playwright test --workers=1` with `PLAYWRIGHT_BASE_URL=http://localhost:33906` |

The battery runs against the live stack on the production host
(`<prod-server-ip>`): API `127.0.0.1:33905`, web `127.0.0.1:33906`, database
`loyallia_dev`. Run backend tests **only** inside `loyallia-api` (never against
standalone PostgreSQL, SQLite or a host venv). Integration variants use
`--ds=loyallia.settings.test_integration` through PgBouncer.

## 2. Preconditions

```bash
cd /opt/loyallia

# Stack healthy
docker compose ps
curl -sf http://127.0.0.1:33905/api/v1/health/ready/ && echo "API READY"
curl -sf http://127.0.0.1:33906/api/v1/health/ && echo "WEB OK"

# Vault unsealed (auth and wallet flows depend on it)
docker compose exec vault vault status

# Record the data baseline BEFORE the run (see §5)
docker exec loyallia-api python manage.py shell -c "
from apps.cards.models import Card
from apps.customers.models import Customer, CustomerPass
from apps.transactions.models import Transaction
print('programs', Card.objects.count())
print('customers', Customer.objects.count())
print('passes', CustomerPass.objects.count())
print('transactions', Transaction.objects.count())
"
```

Known test baseline: **8 programs / 21 customers / 22 passes / 60 transactions**.

## 3. E2E Users and Credentials

Playwright authenticates through the real API using
`frontend/.auth/e2e-credentials.json` (git-ignored; produced by the provisioning
command; also mounted into `loyallia-api` at `/frontend/.auth`).

```bash
# First time / after expiry: provision the production E2E tenant + users
# (tenant slug e2e-production-tenant, Enterprise plan; requires
# seed_subscription_plans to have run)
docker exec loyallia-api python manage.py provision_production_e2e_test_users --generate

# Verify the credential file exists (do NOT print its contents)
docker exec loyallia-api sh -c 'test -s /frontend/.auth/e2e-credentials.json && echo "credentials present"'
```

Users created: `e2e-owner@`, `e2e-manager@`, `e2e-staff@`, `e2e-superadmin@loyallia.com`.
For local development stacks, use
`provision_development_rbac_test_users` instead.

## 4. Running the Battery

### 4.1 Backend

```bash
docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q
```

### 4.2 Frontend unit + static gates

```bash
cd frontend
npm run typecheck
npm run test:unit
npm run build
```

### 4.3 E2E — Playwright container

The battery runs in the official Playwright image so browser binaries always
match `@playwright/test` in `frontend/package.json` (currently `^1.59.1` —
keep the image tag in sync).

```bash
cd /opt/loyallia

docker run --rm --network host \
  -v "$PWD/frontend:/work" -w /work \
  -e PLAYWRIGHT_BASE_URL=http://localhost:33906 \
  mcr.microsoft.com/playwright:v1.59.1-noble \
  sh -lc 'npm install --legacy-peer-deps --no-audit --no-fund && npx playwright test --workers=1'
```

- `PLAYWRIGHT_BASE_URL=http://localhost:33906` targets the local web surface;
  the `E2E_ALLOW_HOSTS` guard is only needed when pointing at
  `https://rewards.loyallia.com`.
- Always `--workers=1` (serial; the config also defaults to 1 worker,
  `fullyParallel: false`, `retries: 0`).
- The auth project (`setup`) logs all roles in first and writes
  `.auth/{owner,manager,staff,superadmin}.json`.

Selected projects (full list in `frontend/playwright.config.ts`):
`setup`, `auth`, `programs`, `customers`, `team`, `locations`, `analytics`,
`automation`, `campaigns`, `settings-billing`, `scanner`, `superadmin`,
`role-isolation`, `wallet`, `designer`, `security`, `whatsapp`, `phone`,
`billing`, `portal`, `enrollment`, `pass-page`, `password-recovery`,
`full-journey`, `owner`, `visual-audit`, and `full` (all suites except `@auth`).

Smoke subset:

```bash
docker run --rm --network host \
  -v "$PWD/frontend:/work" -w /work \
  -e PLAYWRIGHT_BASE_URL=http://localhost:33906 \
  mcr.microsoft.com/playwright:v1.59.1-noble \
  sh -lc 'npm install --legacy-peer-deps --no-audit --no-fund && npx playwright test --project=auth --project=role-isolation'
```

Reports: `frontend/playwright-report/` (HTML, `npx playwright show-report`),
traces and videos on first retry / failure.

## 5. Baseline Verification & Restore

After the battery, counts must return to the baseline — mutating E2E tests use
uniquely prefixed records and clean up only their own records.

### 5.1 Verify

Re-run the count snippet from §2. Expected: 8 / 21 / 22 / 60.

### 5.2 Restore the baseline (in order of preference)

1. **Let cleanup finish.** Failed tests may have left prefixed records; re-run
   the failing spec (it deletes its own data), then re-check counts.
2. **Remove leftover test records** — inspect first, delete only records clearly
   created by the battery (unique prefixes / `e2e-*` emails):
   ```bash
   docker exec loyallia-api python manage.py shell -c "
   from apps.customers.models import Customer
   for c in Customer.objects.filter(email__contains='e2e'):
       print(c.id, c.email, c.created_at)
   "
   ```
   Delete only what you have identified as test residue.
3. **Hard restore** if the baseline is materially damaged: restore the last good
   dump (or in-app backup) per `LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §5,
   then re-verify counts.

### 5.3 Post-battery housekeeping

```bash
# Rate-limit budgets are consumed by the battery — clear them
docker exec loyallia-api python manage.py reset_rate_limits --dry-run
docker exec loyallia-api python manage.py reset_rate_limits

# Confirm no stray background jobs (Flower: http://127.0.0.1:33907)
```

## 6. Safety Rules

1. **NEVER** run factory reset or seed-demo flows against production
   (`LOYALLIA-DOC-FACTORY_RESET.md`).
2. **NEVER** mutate Vault secrets from tests.
3. Mutating tests must use uniquely prefixed records and clean up **only** those
   records.
4. Production E2E runs use `--workers=1` (serial).
5. Production E2E users live in the isolated `e2e-production-tenant`
   (Enterprise plan) — never test with real business tenants.
6. Verify stack health and Vault seal status before starting (§2).

## 7. Troubleshooting

| Issue | Fix |
|-------|-----|
| "Refusing to run E2E tests against production host" | Set `E2E_ALLOW_HOSTS=rewards.loyallia.com` when intentionally targeting the public URL |
| "No local E2E credential file exists" | Run `provision_production_e2e_test_users --generate` (§3) |
| Login returns 503 | Vault sealed or app token missing — `LOYALLIA-DOC-VAULT.md` |
| Playwright browser errors in container | Image tag mismatch — use the tag matching `@playwright/test` in `frontend/package.json` |
| 429 responses mid-run | Per-IP/user rate limits — see §5.3 |
| Timeouts on slow releases | `npx playwright test --timeout=120000` |

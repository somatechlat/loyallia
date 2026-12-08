---
title: "Secure Development Policy"
document_id: "LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY.MD"
version: "1.0"
status: "approved"
last_updated: "2026-12-08"
author: "compliance"
owner: "compliance"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "N/A"
---

Owner: compliance · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY.MD |
| **Title** | Secure Development Policy |
| **Version** | 1.0 |
| **Date** | 2026-12-08 |
| **Author** | compliance |
| **Approver** | Product Owner |
| **Owner** | compliance |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011|
| **Parent Document** | N/A |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/05-compliance/iso27001/LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | compliance | Initial release. Documents the secure SDLC as actually practiced: quality gates (ruff, pyright, pytest, Vitest, Playwright, tsc, build), security test suites, production E2E with baseline restore, change management, and vulnerability management. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Product Owner | Approver | Business validation |
| compliance | Owner | Maintains document |
| Engineering Lead | Reviewer | Technical accuracy |
| QA Lead | Reviewer | Test and quality-gate validation |
| Security Officer | Reviewer | Security requirements validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-02-RISK-ASSESSMENT | Risk Assessment and Risk Treatment Plan | Risks R-06, R-10 addressed by this policy |
| LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY | Statement of Applicability | Controls A.8.25–A.8.29, A.8.31–A.8.33 selected here |
| LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY | Access Control Policy | Source-code and environment access |
| LOYALLIA-DOC-09-LOGGING-MONITORING-POLICY | Logging and Monitoring Policy | Security logging requirements |
| LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT | Cryptography and Key Management Policy | Cryptographic requirements in development |
| LOYALLIA-DOC-PRODUCTION_E2E_TESTING | Production E2E Testing Guide | Production test safety and isolation |
| LOYALLIA-DOC-E2E_TESTING_RUNBOOK | Test Battery & Baseline Restore Runbook | Test execution and baseline restore |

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
| Product Owner | — | — | 2026-12-08 | Approved |
| compliance | — | — | 2026-12-08 | Approved |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-12-08 | compliance | Initial secure development policy |
| Approved | 2026-12-08 | Product Owner | Document approved for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

# Secure Development Policy

## ISO/IEC 27001:2022 — Secure Development Life Cycle (A.8.25–A.8.34)

---

## 1. Purpose and Scope

### 1.1 Purpose

This policy defines the secure software development life cycle (SDLC) for the Loyallia platform. It ensures that security requirements are integrated into design, implementation, testing, deployment, and change management, and that only reviewed, tested, and verified code reaches production.

### 1.2 Scope

This policy applies to all development and maintenance of the Loyallia platform:

- **Backend:** Django 5 + Django Ninja API, Django ORM + migrations, PostgreSQL 17.4, Celery 5, Python 3.13.
- **Frontend:** Next.js 14, React 18, TypeScript, Tailwind CSS, Node 22 (web dashboard, scanner PWA, customer portal).
- **Infrastructure:** Docker / Docker Compose service definitions, nginx configuration, deployment and backup scripts in `deploy/`.

It binds all engineers and contractors who commit to the `somatechlat/loyallia` repository.

---

## 2. Security by Design Principles (A.8.27)

The following principles are mandatory in design and implementation:

1. **Defense in depth** — security controls are layered (network, application, data, infrastructure).
2. **Least privilege** — every role, service account, and API key receives only the minimum required permissions.
3. **Tenant isolation by construction** — tenant context is derived from the authenticated user (never client input), and every tenant-scoped query filters by tenant. Cross-tenant access is prevented at the architecture level.
4. **Secure defaults** — `DEBUG=False` in production, deny-by-default for privileged operations, fail-closed for authentication controls.
5. **No secrets in code** — all secrets live in HashiCorp Vault and are injected at runtime (see `LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT.md`).
6. **Input validation** — all external input is validated via Pydantic schemas; output is safely encoded.
7. **No fakes** — no mocks, stubs, placeholders, shims, or bypasses as final implementations; no mocked routes as proof of production readiness.

---

## 3. Secure Coding Standards (A.8.28)

| Standard | Requirement | Enforcement |
|----------|-------------|-------------|
| Frameworks | Django + Django Ninja only (no FastAPI/SQLAlchemy/Alembic); Next.js + React + TypeScript only | Code review |
| Data access | Django ORM + migrations only; raw SQL only when performance-critical **and** documented | Code review, `ruff` |
| Authentication | Every endpoint enforces authentication and tenant isolation | Code review, security tests |
| User-facing strings | Use `common/messages/` + `get_message()` (localized, Spanish default) | Code review |
| Error handling | Centralized localized error messages; no stack traces or secrets leaked to clients | Code review, security tests |
| Logging | Structured logging; never log tokens, keys, passwords, or raw PII | `test_logging_security.py` |
| File size | Keep `.py` files under 650 lines | Code review |
| Dependency use | Pin and review new dependencies; no unmaintained or unknown packages | Code review |
| Data export | CSV/ZIP exports sanitize CSV injection; role-gated (OWNER/MANAGER) | Code review, security tests |

Secure coding is verified by `LOYALLIA-DOC-REVIEW_RULES_COMPLIANCE.md` (rules audit) and the mandatory test batteries (§5, §6).

---

## 4. Change and Release Management (A.8.32)

1. **Branching** — all work is done in feature branches; `main` is protected.
2. **Review** — changes are merged only via pull request with at least one peer review; reviewers verify security-relevant areas (auth, tenant filters, input validation, secrets, logging).
3. **Quality gates** — all mandatory gates (§5) must pass before merge.
4. **Deployment** — production deploys are performed via git from the private GitHub repository following `docs/04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`; infrastructure changes follow `LOYALLIA-DOC-06-BCP-DR-POLICY.md` change control.
5. **Audit** — significant/high-risk flows (SuperAdmin impersonation, Vault updates, platform settings, billing confirmation, factory reset, seed-demo) require explicit audit coverage and tests.

> **Current status:** Branch protection and PR review are enforced. Formal change records/CAB for infrastructure changes are a **Planned** treatment (SoA A.8.32).

---

## 5. Quality Gates (Mandatory before "ready")

All gates MUST pass before any change is claimed complete. Actual commands:

| # | Gate | Command | Pass Criteria |
|---|------|---------|---------------|
| 1 | Backend lint | `cd backend && python -m ruff check .` | 0 errors |
| 2 | Backend type check | `cd backend && pyright` (config `backend/pyrightconfig.json`) | 0 errors |
| 3 | Backend tests | `docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q` | All pass (run inside the `loyallia-api` container only) |
| 4 | Frontend type check | `cd frontend && npm run typecheck` (`tsc --noEmit`) | 0 errors |
| 5 | Frontend unit tests | `cd frontend && npm run test:unit` (Vitest) | All pass |
| 6 | Frontend build | `cd frontend && npm run build` | Exit 0 |

**Integration tests** run separately with `--ds=loyallia.settings.test_integration` through PgBouncer. Backend tests must NOT run against standalone PostgreSQL, SQLite, or a host virtualenv.

---

## 6. Security Testing (A.8.29)

### 6.1 Automated Security Test Suites

Security is verified by dedicated, mandatory test batteries that run as part of the standard test run:

| Suite | Location | Coverage |
|-------|----------|----------|
| API security | `backend/tests/security/test_api_security.py` | Endpoint authorization, input handling, response hardening |
| Auth security | `backend/tests/security/test_auth_security.py` | Authentication, lockout, token handling |
| Cross-tenant isolation | `backend/tests/security/test_cross_tenant_isolation.py` | Tenant boundary enforcement |
| Data security | `backend/tests/security/test_data_security.py` | Sensitive data handling and exposure |
| Environment guard | `backend/tests/security/test_environment_guard.py` | Dev/test/prod separation protections |
| Logging security | `backend/tests/security/test_logging_security.py` | No secrets/PII in logs |
| Webhook SSRF | `backend/tests/security/test_webhook_ssrf.py` | Outbound URL/SSRF protections on webhooks |
| Audit | `backend/tests/audit/` (`test_audit_api.py`, `test_audit_log.py`, `test_compliance.py`) | Audit-trail integrity and compliance behavior |

### 6.2 End-to-End (E2E) Testing

- **Local E2E:** Playwright against `http://localhost:33906` (`cd frontend && PLAYWRIGHT_BASE_URL=http://localhost:33906 npx playwright test`). The suite spans **53 spec files** under `frontend/tests/e2e/suite/`, including role-isolation and SRS-hardening specs.
- **Production E2E:** Playwright against the live domain using `playwright.production.config.ts`, **serial execution (`--workers=1`)**, project `full`:
  ```
  export PLAYWRIGHT_BASE_URL=https://rewards.loyallia.com
  export E2E_ALLOW_HOSTS=rewards.loyallia.com
  cd frontend && npx playwright test --config=playwright.production.config.ts --project=full
  ```
- **Isolation:** production E2E runs only against the isolated `e2e-production-tenant` (Enterprise plan); test users are provisioned via the `provision_production_e2e_test_users.py` management command.

### 6.3 Production E2E Safety and Baseline Restore

Production testing is guarded to prevent harm to live data:

- The harness **refuses to run** against a production host unless explicitly allowed (`E2E_ALLOW_HOSTS`).
- **Destructive tests are skipped on production** (factory reset, seed-demo flows are never run against production).
- Mutating tests use **uniquely prefixed records** and clean up **only their own records**.
- After a run, the data **baseline must be restored and verified** (known baseline: 8 programs / 21 customers / 22 passes / 60 transactions). Restore order (per `docs/04-runbooks/LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md` §5): let cleanup finish → re-run failed suites to clean up orphaned prefixed records → **hard restore** from the last good backup only if the baseline is materially damaged.
- Playwright tests must **never** mutate Vault secrets, factory reset, or seed demo data.

### 6.4 Known Testing Gap

Automated **dependency and image vulnerability scanning** (`pip-audit`, `npm audit`, container image scanning) and SAST/DAST tooling are **not yet integrated** into the pipeline. This is a tracked gap (SoA A.8.8 / A.8.29, checklist OWASP-06) with a planned treatment (target 2027-03-31). Interim compensating controls are static analysis (ruff, pyright, tsc) and the security test suites above.

---

## 7. Separation of Environments (A.8.31)

| Environment | Database | Vault Path | Settings Module | Purpose |
|-------------|----------|------------|-----------------|---------|
| Development | Local Compose PostgreSQL | `secret/data/loyallia/development` | `settings/development.py` | Local development |
| Test | Test database (Docker) | development path | `settings/test.py` | Automated unit/security tests |
| Integration | Through PgBouncer | development path | `settings/test_integration.py` | Integration tests |
| Production | PostgreSQL 17.4 (primary + replica) | `secret/data/loyallia/production` | `settings/production.py` | Live service |

- Development and production bootstrap secrets use **separate credentials**; a dev compromise must not grant access to production services.
- Production E2E is confined to the isolated `e2e-production-tenant`.
- Environment-separation behavior is enforced by `backend/tests/security/test_environment_guard.py`.

---

## 8. Test Data Management (A.8.33)

- Development/test seeds use **synthetic data** (`seed_test_data.py`, `seed_development_data.py`); production PII is not copied into non-production environments.
- Production-derived datasets, if ever needed, require anonymization before use (**Planned** control).
- Production E2E uses an isolated test tenant with uniquely prefixed records and scoped cleanup (§6.3).

---

## 9. Software Installation on Operational Systems (A.8.19)

Production runs containerized services built from version-controlled Dockerfiles. Ad-hoc package installation on the operational host is not part of the deployment procedure; changes to the runtime are made through reviewed infrastructure definitions in `deploy/` and deployed via the documented runbook.

---

## 10. Roles and Responsibilities

| Role | Responsibility |
|------|----------------|
| **Engineering Lead** | Owns this policy; enforces quality gates and review standards |
| **All Engineers** | Write secure code, run gates before claiming completion, never commit secrets |
| **QA Lead** | Maintains test batteries (unit, security, E2E) and baseline restore procedure |
| **Security Officer** | Defines security requirements, reviews high-risk changes, drives vulnerability remediation |
| **compliance** | Maintains the SoA mapping and gap tracking for development controls |

---

## 11. Related Documents

| Document | Location |
|---|---|
| Statement of Applicability | `docs/05-compliance/iso27001/LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.md` |
| Access Control Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY.md` |
| Logging and Monitoring Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-09-LOGGING-MONITORING-POLICY.md` |
| Cryptography and Key Management Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT.md` |
| Rules compliance audit | `docs/05-compliance/LOYALLIA-DOC-REVIEW_RULES_COMPLIANCE.md` |
| Production E2E Testing Guide | `docs/03-guides/LOYALLIA-DOC-PRODUCTION_E2E_TESTING.md` |
| Test Battery & Baseline Restore Runbook | `docs/04-runbooks/LOYALLIA-DOC-E2E_TESTING_RUNBOOK.md` |
| Deployment Guide | `docs/04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md` |

---

*End of Document*

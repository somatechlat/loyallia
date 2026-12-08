---
title: "Nonconformity & Corrective Action"
document_id: "LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION.MD"
version: "1.0"
status: "approved"
last_updated: "2026-12-08"
author: "Quality & Compliance Owner (quality)"
owner: "quality"
approver: "Top Management"
classification: "internal"
confidentiality: "Internal — restricted to the Loyallia team"
review_cycle: "Annual, or on major change (whichever occurs first)"
standard: "ISO 9001:2015"
parent_document: "LOYALLIA-DOC-02-QUALITY-MANUAL.MD"
---

# Nonconformity & Corrective Action

Owner: quality · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION.MD |
| **Title** | Nonconformity & Corrective Action |
| **Version** | 1.0 |
| **Date** | 2026-12-08 |
| **Author** | Quality & Compliance Owner (quality) |
| **Approver** | Top Management |
| **Owner** | quality (Quality & Compliance Owner) |
| **Classification** | internal |
| **Confidentiality** | Internal — restricted to the Loyallia team |
| **Review Cycle** | Annual, or on major change (whichever occurs first) |
| **Status** | approved |
| **Standard** | ISO 9001:2015 |
| **Parent Document** | LOYALLIA-DOC-02-QUALITY-MANUAL.MD |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/05-compliance/iso9001/LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | Quality & Compliance Owner (quality) | Initial release: CAPA process + register pre-filled with verified historical nonconformities |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| quality | Quality & Compliance Owner | Maintains the document and the register |
| Top Management | Approver | Reviews register status at management review |
| Product Owner | Reviewer | Confirms customer-facing NCs are addressed |
| Maintainer / Engineer | Reviewer | Raises nonconformities; executes corrective actions |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-02-QUALITY-MANUAL | Quality Manual | Defines the improvement processes |
| LOYALLIA-DOC-05-MANAGEMENT-REVIEW | Management Review | Reviews NC trends and effectiveness |
| LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE | Internal Audit Procedure | Audit findings enter this process |
| LOYALLIA-DOC-05-INCIDENT-MANAGEMENT | Incident Management (`../iso27001/LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md`) | Security incidents follow that procedure and may raise NCs here |
| LOYALLIA-DOC-DOCS-ISO-SYNC-DESIGN | Docs & ISO Sync Design (`../../plans/2026-12-08-docs-iso-sync-design.md`) | Source of the approved hard-delete / append-only document decisions |
| LOYALLIA-DOC-LEDGER | A2A LEDGER (`../../plans/a2a/LEDGER.md`) | Append-only work log; primary evidence for entries below |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Obsolete documents are hard-deleted from the repository; git history retains the audit trail (see LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.md).
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

**Register exception:** the REGISTER in §7 is a live record. New rows are
appended; existing rows are updated only in their status/effectiveness columns,
with the change dated. Rows are never deleted.

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Top Management | — (role-based sign-off) | committed in repository history | 2026-12-08 | Approved |
| Quality & Compliance Owner | — | — | 2026-12-08 | Approved |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-12-08 | Quality & Compliance Owner | Initial release |
| Approved | 2026-12-08 | Top Management | Process and register in force |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2027-12-08 | Reviewed at management review |
| Major change | — | Change to the CAPA process or register schema |

---

## 1. Purpose and Scope

This procedure defines how nonconformities in the Loyallia QMS are detected,
contained, root-caused, corrected, and effectiveness-reviewed (ISO 9001:2015
clauses 10.2 and 8.7). It covers the product, the engineering process, the
documentation, and the QMS itself.

A **nonconformity (NC)** is a failure to meet a requirement: a failing or
vacuous test, a broken release gate, a falsified or stale document, a process
not followed, a customer complaint substantiated, or an audit finding.

Relationship to security incidents: security events are handled under
`../iso27001/LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` (response, containment,
recovery). When the event reveals a quality-process failure — a defective
practice, a missing control, a document lie — it additionally raises an NC
here so the systemic fix and its effectiveness are tracked.

## 2. Detection Sources

| Source | Typical signal | Who raises |
|--------|----------------|------------|
| Test failure | Red pytest / vitest / Playwright run; flake; suite passing while asserting nothing | Maintainer / Engineer |
| Release gate violation | Deploy attempted or performed without green battery or change report | Maintainer / Engineer, quality |
| Incident | Service outage, alert, data issue | Maintainer / Engineer |
| Customer / client complaint | Requirement not met, defect reported in the client record | Product Owner |
| Internal audit | Checklist item non-conforming | quality |
| Management review | Objective persistently missed, trend adverse | Top Management |
| Document audit | Document contradicts code; overdue review; missing header | quality |

## 3. Process

| Step | Action | Timing | Owner |
|------|--------|--------|-------|
| **1. Detect & record** | Raise the NC and create a register row (`NC-YYYY-NNN`) with date, source, and description of the failure and the requirement breached | Within 1 business day of detection | Detector; quality maintains the register |
| **2. Contain** | Stop the immediate impact: revert, hotfix, quarantine a flaky suite (requires quality approval), rotate a credential, remove a falsified document. Containment is not the fix | Same day for production impact; 1 business day otherwise | Maintainer / Engineer |
| **3. Root-cause** | Determine why the requirement was not met using 5-why (§4) or fishbone (§5). Stop at a process cause ("no gate existed"), not at a person | Within 5 business days | Corrective-action owner + quality |
| **4. Corrective action** | Change the process, standard, tooling, or document so the cause cannot recur. Record the change (commit SHA, document version) | Within 30 days of detection unless justified otherwise | Corrective-action owner |
| **5. Effectiveness review** | Verify with evidence that the recurrence mechanism is gone: re-run the failed scenario, check the next releases, audit the touched documents. Record the verdict and date | Within 90 days of the corrective action | quality |
| **6. Close / escalate** | Close with evidence, or escalate to management review if the action failed or the NC recurs | At effectiveness review | quality |

## 4. Root-Cause Method — 5-Why

Ask "why" iteratively until a controllable process cause is reached. Example
pattern used in NC-2026-002 below: production served by dev servers → because
no production process manager was defined → because the release gate checked
tests but not the serve topology → because no requirement named the runtime →
because operations knowledge lived only in working memory, not in a controlled
document. The corrective action targets the last controllable cause.

Rules: evidence at every "why" (code, log, commit); stop at a process/system
cause; if two causes appear, split into two NCs or record both branches.

## 5. Root-Cause Method — Fishbone (Ishikawa)

For incidents with multiple plausible cause families, structure the analysis
as:

| Bone | Questions for this repository |
|------|-------------------------------|
| **Process** | Was there a gate, standard, or checklist? Was it followed? |
| **Tools / technology** | Did tooling permit the failure (no scanner, no health gate, dev defaults in prod)? |
| **Materials / inputs** | Was an input wrong (stale document, bad requirement, leaked credential)? |
| **Environment** | Load, restart timing, shared resources (parallel test runs saturating the API)? |
| **People / competence** | Was the rule known (`AGENTS.md`)? Was onboarding sufficient? |
| **Measurement** | Did a test claim success while asserting nothing? Was evidence stale? |

The dominant bone and its cause become the register entry's root cause.

## 6. Effectiveness Review Criteria

An NC may close only when all of the following hold:

1. The corrective action is landed (commit SHA or document version recorded).
2. The original failure scenario passes on evidence dated **after** the action.
3. No recurrence in subsequent releases up to the review date.
4. Any residual risk is recorded as an open action with an owner role and date.

Verdicts: **Effective** (close), **Partially effective** (keep open, extend
date, state the residual), **Not effective** (reopen root-cause analysis and
escalate to management review).

## 7. REGISTER (log)

Summary. Full records follow in §7.1–§7.3. Rows are append-only (see the
register exception in DOCUMENT CONTROL).

| ID | Detected | Source | Nonconformity (short) | Corrective action (short) | Effectiveness | Status |
|----|----------|--------|-----------------------|---------------------------|---------------|--------|
| NC-2026-001 | 2026-10-15 | E2E runs (flake check) | Intermittent E2E failures after service restarts: fixed-sleep restart waits raced service startup | Fixed-sleep waits replaced by health-polled readiness gates | Effective — verified 2026-12-08 | Closed 2026-12-08 |
| NC-2026-002 | 2026-12-07 | Operational review (SERVE-01) | Production box served traffic through development servers (Django `runserver`, `next dev`) | Production process managers: Gunicorn + pre-built standalone Next (SERVE-01, `2f4624c1`) | Effective — verified 2026-12-08 | Closed 2026-12-08 |
| NC-2026-003 | 2026-12-06 | Security sweep | Credential-injection helpers, embedded test signing keys, and the production server IP committed to git | History rewrite (git-filter-repo) + redaction; runtime-generated test keys; docs sanitized | Partially effective — rotation residual open | Open (review due 2027-03-06) |

### 7.1 NC-2026-001 — E2E restart flakes caused by fixed-sleep waits

| Field | Record |
|-------|--------|
| **Detected** | 2026-10-15, intermittent Playwright E2E failures following service restarts during test runs; flagged by the required "suites green twice consecutively" flake check (`../../06-planning/quality/LOYALLIA-DOC-AGENT-V3-TEST-001.md`) |
| **Requirement breached** | Exit gates require deterministic suites (flake = defect); test evidence must be reproducible |
| **Containment** | Flaky runs retried only on the documented transport-level allowance; affected runs re-executed before any release decision |
| **Root cause** | 5-why: suites failed intermittently after restarts → the restart gate waited a fixed number of seconds → a fixed sleep assumes a constant warm-up → warm-up varies with load (parallel test jobs saturating the API) → no readiness condition was polled. Process cause: restart waits were time-based instead of state-based |
| **Corrective action** | Fixed-sleep restart waits replaced by **health-polled readiness gates**: the gate polls the API health endpoint (`/api/v1/health/`) and proceeds only on a `200 OK` response. The same polling pattern is now the standard health check (e.g. `../../03-guides/LOYALLIA-DOC-BACKUP_TESTING_PLAN.md`, step "Health check — polls until `200 OK`") |
| **Effectiveness review** | 2026-12-08, quality: the full battery on the production stack passed with restart gates "health-settled at poll 4" — 285 passed / 8 skipped / 0 failed across 21 suites, no restart-related flakes (`../../plans/a2a/LEDGER.md`, 2026-12-08T02:35Z). Flaky behavior persists only at the network-transport level (documented socket-hang-up allowance), unrelated to restarts |
| **Status / dates** | Closed 2026-12-08. Owner: Maintainer / Engineer. Effectiveness verified by quality 2026-12-08 |

### 7.2 NC-2026-002 — Development servers running in production

| Field | Record |
|-------|--------|
| **Detected** | 2026-12-07, operational review of the production server during the SERVE-01 work: the API ran Django `runserver` and the web frontend ran `next dev` — both development entry points — serving real traffic (`../../plans/a2a/LEDGER.md`, SERVE-01 rows) |
| **Requirement breached** | Release and operation must use a production-grade serve topology; development servers are single-process, unmanaged, and not hardened for load |
| **Containment** | Before the change: rollback images tagged on the box (`loyallia-{api,web}:pre-serve01`); the change was applied as a surgical `COMPOSE_FILE` override (`docker-compose.serve.yml`) so rollback = dropping the override. Same data, same Vault path, same certificates throughout |
| **Root cause** | 5-why: production served via dev servers → no production process manager had been defined → the release gate verified tests but not the serve topology → no requirement named the runtime process → operations knowledge lived in working memory instead of a controlled runbook. Process cause: missing requirement + missing operational definition (clause 8.5.1) |
| **Corrective action** | SERVE-01 landed 2026-12-08 (commit `2f4624c1`, pushed to the canonical repository): API on Gunicorn (4 workers × 4 gthreads, 120 s timeout, max-requests recycling) and web on a pre-built standalone Next server (`node server.js`, `NODE_ENV=production`); `NEXT_INTERNAL_API_URL` promoted to a build input so the standalone build bakes the correct API rewrite. Deployment guidance updated (`../../04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`) |
| **Effectiveness review** | 2026-12-08, quality: proofs on production after the change — wallet smoke test PASS (real signed `.pkpass` produced and the Google save URL served from Vault-held certificates), full battery 285 passed / 8 skipped / 0 failed (21 suites) plus 44/44 backend epic tests, 0 tracebacks / 500s in logs, restart gates health-settled, E2E data baseline restored (suites 8/21/22/60) (`../../plans/a2a/LEDGER.md`, 2026-12-08T02:35Z). Monitoring stack (Prometheus / Grafana / Loki / Alertmanager) observing the new processes |
| **Status / dates** | Closed 2026-12-08. Owner: Maintainer / Engineer. Effectiveness verified by quality 2026-12-08; re-checked at the next management review |

### 7.3 NC-2026-003 — Credential material and sensitive data committed to git history

| Field | Record |
|-------|--------|
| **Detected** | 2026-12-06, security sweep of committed test helpers and documentation (`../../plans/a2a/LEDGER.md`, 2026-12-06 rows) |
| **Nonconformity** | Three credential-handling files were committed to the repository — `frontend/tests/e2e/helpers/vault-credentials.ts`, `scripts/inject_twilio_test_credentials.py`, `scripts/inject_wallet_credentials.py` — together with 13 embedded test signing-key blocks in test files, and the production server IP appearing 11 times across 5 documents. Requirement breached: secrets live in Vault only; never in code, never in git (`../../../AGENTS.md` absolute rules; `../iso27001/LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY.md`) |
| **Containment** | Working-tree removal of the helper files; embedded keys removed from tests; production IP replaced with a placeholder in all 5 documents (11 occurrences, commit `780b8bc8`); tests switched to generating Apple/Google pass signing keys at runtime (commit `c0656ccb`) |
| **Root cause** | Fishbone (tools / materials / process dominant): **materials** — test convenience scripts carried real credential-injection logic and tests carried key material; **tools** — no pre-commit secret scanning existed to block them; **process** — "never commit secrets" was stated but not mechanically enforced, and file deletion alone does not remove history. Controllable cause: no automated secret barrier + convenience tooling that made committing credentials easy |
| **Corrective action** | (1) Git history rewrite with `git-filter-repo` on 2026-12-06 (22:43Z): the three files purged from all history and the 13 embedded test signing-key blocks redacted; every SHA remapped and recorded in the append-only ledger. (2) Test key material now generated at runtime (`backend/tests/wallet_crypto_fixtures.py`), never committed. (3) Documentation sanitized. (4) The absolute rules remain binding for every session; the internal audit checklist now includes a secret-scan item |
| **Effectiveness review** | 2026-12-06, quality: **partially effective**. Working tree and rewritten history are clean per the sweep. Residuals: (a) rotating any real credential remains the authoritative fix — the padelApp Google API keys are pending owner action in the GCP console and cannot be rotated by the engineering role; (b) GitHub may still serve unreachable objects by direct SHA until its own garbage collection completes. Recorded as open action OA-2026-001 |
| **Status / dates** | **Open** (containment and correction complete; effectiveness review scheduled 2027-03-06, 90 days after the corrective action, or immediately upon completion of the key rotation). Owner: Product Owner (credential rotation in GCP) + quality (verification) |

## 8. Open Actions

| ID | Origin | Action | Owner role | Due | Status |
|----|--------|--------|------------|-----|--------|
| OA-2026-001 | NC-2026-003 | Rotate the padelApp Google API keys in the provider console; verify no other real credential ever resided in the purged files | Product Owner | Next management review (soonest feasible) | Open |
| OA-2026-002 | NC-2026-003 | Verify on a scheduled sweep that no unreachable pre-rewrite object is retrievable from the remote; if retrievable, request provider-side purge | quality | 2027-03-06 | Open |

## 9. Trend Analysis

At management review, quality presents: NCs opened/closed per period, time to
contain, time to corrective action, effectiveness verdicts, recurrence count,
and open actions. Two or more NCs sharing a root cause in one period trigger a
systemic (process-level) corrective action.

---

*End of Document*

---
title: "Management Review"
document_id: "LOYALLIA-DOC-05-MANAGEMENT-REVIEW.MD"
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

# Management Review

Owner: quality · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-05-MANAGEMENT-REVIEW.MD |
| **Title** | Management Review |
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
| **Location** | `docs/05-compliance/iso9001/LOYALLIA-DOC-05-MANAGEMENT-REVIEW.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | Quality & Compliance Owner (quality) | Initial release: review template + first record (MR-2026-001) |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| quality | Quality & Compliance Owner | Prepares reviews; maintains records |
| Top Management | Approver / Chair | Conducts the review; decides outputs |
| Product Owner | Attendee | Represents client and requirement status |
| Maintainer / Engineer | Attendee | Presents process and test performance |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-01-QUALITY-POLICY | Quality Policy | Objectives reviewed here |
| LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION | Nonconformity & Corrective Action | NC data and open actions reviewed here |
| LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE | Internal Audit Procedure | Audit results reviewed here |
| LOYALLIA-DOC-LEDGER | A2A LEDGER (`../../plans/a2a/LEDGER.md`) | Evidence source for release and test data |
| LOYALLIA-DOC-GAP-ANALYSIS-001 | Gap Analysis (`../../08-references/client-requests/LOYALLIA-DOC-GAP-ANALYSIS-001.md`) | Customer requirement status reviewed here |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Obsolete documents are hard-deleted from the repository; git history retains the audit trail (see LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.md).
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

**Records exception:** completed review records (§6 onward) are permanent QMS
records. Rows and records are appended, never deleted; corrections are
appended as dated notes.

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Top Management | — (role-based sign-off) | committed in repository history | 2026-12-08 | Approved |
| Quality & Compliance Owner | — | — | 2026-12-08 | Approved |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-12-08 | Quality & Compliance Owner | Initial release |
| Approved | 2026-12-08 | Top Management | Template and first record in force |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2027-12-08 | Procedure review; review records themselves are permanent |
| Major change | — | Change to review cadence, inputs, or template |

---

## 1. Purpose and Cadence

Management review (ISO 9001:2015 clause 9.3) evaluates the suitability,
adequacy, effectiveness, and performance of the QMS and decides improvements
and resources.

| Rule | Setting |
|------|---------|
| Minimum frequency | Annual |
| Working cadence | Quarterly (recommended; aligned to the internal audit cycle) |
| Triggered reviews | After a major release, a significant incident, or a systemic nonconformity |
| Chair | Top Management |
| Prepared by | quality (data collection, §2) |
| Attendees (roles) | Top Management, Product Owner, Maintainer / Engineer, quality |

## 2. Inputs (ISO 9001:2015 9.3.2)

| # | Input | Source | Prepared by |
|---|-------|--------|-------------|
| a | Status of actions from previous management review | §6 records in this document | quality |
| b | Changes in external/internal issues | Risk assessment (`../iso27001/LOYALLIA-DOC-02-RISK-ASSESSMENT.md`), client record, business context | quality |
| c | Customer feedback and satisfaction information | `../../08-references/client-requests/` records; complaint log; gap analysis status | Product Owner |
| d | Quality objectives performance (QO-1…QO-7) | Test runs, release records, `../../plans/a2a/LEDGER.md`, document audits | quality |
| e | Process performance and conformity of outputs | Release gate records; test results; static-analysis output | Maintainer / Engineer |
| f | Nonconformities, corrective actions, effectiveness | LOYALLIA-DOC-04 register + open actions | quality |
| g | Internal audit results | LOYALLIA-DOC-06 records | quality |
| h | External-provider performance (wallet platforms, payment gateway, messaging) | Incident and integration-test records | Maintainer / Engineer |
| i | Resources and adequacy (people, environments, tooling) | Working knowledge; key-person risk | Top Management |
| j | Effectiveness of actions to address risks and opportunities | Risk treatment status; NC trend | quality |
| k | Opportunities for improvement | All of the above | All |

## 3. Agenda Template

| Item | Topic | Lead | Time |
|------|-------|------|------|
| 1 | Previous review actions — status | quality | 10 min |
| 2 | Context and requirement changes (incl. customer feedback) | Product Owner | 15 min |
| 3 | Quality objectives performance (QO-1…QO-7) | quality | 20 min |
| 4 | Process performance: test results, release gate, operations | Maintainer / Engineer | 20 min |
| 5 | Nonconformities, corrective actions, open actions | quality | 15 min |
| 6 | Internal audit results and audit programme | quality | 15 min |
| 7 | Resources, competence, and risks | Top Management | 15 min |
| 8 | Improvement decisions and outputs (§4) | Top Management | 20 min |

## 4. Outputs (ISO 9001:2015 9.3.3)

Recorded as decisions with an owner role and a due date:

1. Improvement opportunities and decisions.
2. Changes needed for the QMS (documents, processes, objectives).
3. Resource needs (people, tooling, environments, training).

Outputs are tracked like open actions and their status is input (a) at the next
review.

## 5. Output / Record Template

```markdown
## MR-YYYY-NNN — <period covered> (date of review)

| Field | Value |
|-------|-------|
| Review ID | MR-YYYY-NNN |
| Date | YYYY-MM-DD |
| Chair | Top Management |
| Attendees (roles) | Top Management, Product Owner, Maintainer / Engineer, quality |
| Period covered | YYYY-MM-DD → YYYY-MM-DD |

### Input summary
| Input | Data presented | Verdict |
|-------|----------------|---------|
| Previous actions | ... | ... |
| Context / customer feedback | ... | ... |
| Objectives QO-1…QO-7 | ... | ... |
| Process performance | ... | ... |
| NC / corrective actions | ... | ... |
| Internal audit | ... | ... |
| Resources & risks | ... | ... |

### Decisions and outputs
| # | Decision / action | Owner role | Due | Status |
|---|-------------------|-----------|-----|--------|

### Conclusions
<adequacy and effectiveness statement, honest gaps, next review date>
```

## 6. Records

### MR-2026-001 — QMS establishment period (2026-12-08)

| Field | Value |
|-------|-------|
| Review ID | MR-2026-001 |
| Date | 2026-12-08 |
| Chair | Top Management |
| Attendees (roles) | Top Management, Product Owner, Maintainer / Engineer, quality |
| Period covered | Establishment of the ISO 9001 documentation set (this document set is issued on the review date; the period covers the preceding engineering history used as baseline) |

#### Input summary

| Input | Data presented | Verdict |
|-------|----------------|---------|
| Previous actions | None — this is the first management review of the QMS. (Pre-QMS engineering review practice exists: review reports under `../../07-reviews/`, and the December 2026 independent audit-fix wave is evidenced in `../../plans/a2a/LEDGER.md`, 2026-12-05 rows) | No backlog |
| Context / customer feedback | Client requirement record and gap analysis current (`../../08-references/client-requests/`). Gap rows closed in the period include §8 (internal name, draft save), §12 (coupon date validation), §14 (linked-card template), §17 (tier ladder), §18 (happy hours), §26/§27 (stamp config, image warnings). Honest residuals recorded by the client record itself: §16 points lifetime enforcement is config-only (no runtime expiry enforcement) and §29 (per-location add-on pricing) is a pending commercial decision | Acceptable; residuals tracked in the client record |
| Objectives QO-1…QO-7 | QO-1: releases in the period each carry a green battery + change record in `../../plans/a2a/LEDGER.md` — on target. QO-2: backend suite 1287 passed / 4 skipped / 0 failed (2026-12-06), frontend unit 1176/1176 in 98 files with typecheck 0 errors (2026-12-06); E2E battery against production 285 passed / 8 skipped / 0 failed across 21 suites with data-baseline restore for suites 8/21/22/60 (2026-12-08) — on target. QO-3: ruff clean and typecheck 0 errors; honest gap: pyright retains an accepted residual baseline (~94 errors, dominated by django-stubs enum interop and stub gaps, each verified runtime-safe) — baseline is tracked and must not grow. QO-4/QO-6: baselined with this document set (no prior register). QO-5: on target per the client record. QO-7: monitoring stack active (Prometheus / Grafana / Loki / Alertmanager); backup operations and verification runbooks in place | On target except QO-3 residual (accepted, tracked) |
| Process performance | Release gate enforced (full battery green + change report before deploy). Recent engineering waves landed as grouped commits on `main` pushed to the canonical repository, each with cited gate output. Static analysis: ruff + pyright (backend), typecheck + lint (frontend). One evidence-integrity correction occurred in the period (a "typecheck clean" claim cited a run preceding a rewrite; the claim was corrected and the gates re-run) — evidence discipline is now an explicit audit item | Effective; evidence discipline to be watched |
| NC / corrective actions | Register opened with 3 historical entries: NC-2026-001 (E2E restart flakes → health-polled gates) closed effective; NC-2026-002 (dev servers in production → Gunicorn + standalone Next) closed effective; NC-2026-003 (credentials/sensitive data in git history → history rewrite + runtime key generation) open, partially effective, with open actions OA-2026-001 (padelApp Google API key rotation — owner action in provider console) and OA-2026-002 (remote unreachable-object verification) | Acceptable; one residual open by design |
| Internal audit | Audit procedure and checklist issued with this set (`LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.md`). First internal audit **not yet executed** — scheduled (see decisions). Pre-existing evidence: the 2026-12-05 independent audit whose HIGH/MEDIUM/LOW findings were all remediated with tests and re-verified by E2E runs (recorded in `../../plans/a2a/LEDGER.md`, 2026-12-05 rows) | Programme established; first audit pending |
| Resources & risks | Key-person dependency: implementation, operations, and most knowledge concentrate in the maintainer role (also flagged in `../iso27001/LOYALLIA-DOC-01-ISMS-SCOPE.md`). Environment event in period: a locally sealed Vault during a test session returned 503s; resolved per runbook with no secrets exposed — shows runbooks work, but also single-person recovery dependency. Capacity: documentation/ISO sync effort runs alongside feature delivery | Risk accepted for now; documentation is the mitigation |

#### Decisions and outputs

| # | Decision / action | Owner role | Due | Status |
|---|-------------------|-----------|-----|--------|
| 1 | Adopt the ISO 9001:2015 document set (LOYALLIA-DOC-01…06) as the governing QMS of the Loyallia platform | Top Management | 2026-12-08 | Done |
| 2 | Baseline quality objectives QO-1…QO-7 as stated in LOYALLIA-DOC-01-QUALITY-POLICY.md §3; QO-3 static-analysis residual baseline must not grow | quality | 2026-12-08 | Done |
| 3 | Schedule and execute the first internal audit against the clause 4–10 checklist | quality | Next review (2027 Q1 recommended) | Open |
| 4 | Carry open actions OA-2026-001 (Google API key rotation) and OA-2026-002 (remote object verification) from the NC register into the next review as input (a) | Product Owner / quality | Next review | Open |
| 5 | Adopt a quarterly management review cadence while the QMS is young; minimum annual thereafter | Top Management | 2027-03-08 (next) | Open |
| 6 | Address key-person dependency: operations runbooks and this QMS set to remain the continuity mitigation; revisit at next review | Top Management | Next review | Open |

#### Conclusions

The QMS documentation set is newly established and matches the engineering
process as actually practiced (verified against code and the append-only work
log). Evidence discipline and release gating are strong; static analysis has a
known, accepted residual; one corrective action (NC-2026-003) remains open
pending a credential rotation that requires owner-level access at the
provider. The system is judged **adequate and effective for its current stage**,
with the first internal audit being the immediate next proof point. Next
review: 2027-03-08 (quarterly cadence), or earlier if triggered.

---

*End of Document*

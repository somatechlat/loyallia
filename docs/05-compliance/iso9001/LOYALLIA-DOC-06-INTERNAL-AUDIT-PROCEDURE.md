---
title: "Internal Audit Procedure"
document_id: "LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.MD"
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

# Internal Audit Procedure

Owner: quality · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.MD |
| **Title** | Internal Audit Procedure |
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
| **Location** | `docs/05-compliance/iso9001/LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | Quality & Compliance Owner (quality) | Initial release: audit programme + clause 4–10 checklist for this repository |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| quality | Quality & Compliance Owner | Runs the audit programme; maintains this procedure |
| Top Management | Approver | Approves the programme and audit results |
| Product Owner | Reviewee | Audited for requirement processes |
| Maintainer / Engineer | Reviewee | Audited for realization and support processes |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-02-QUALITY-MANUAL | Quality Manual | QMS being audited |
| LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL | Documented Information Control | Verified by checklist clause 7.5 items |
| LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION | Nonconformity & Corrective Action | Audit findings are raised as NCs here |
| LOYALLIA-DOC-05-MANAGEMENT-REVIEW | Management Review | Audit results are an input to review |
| LOYALLIA-DOC-COMPLIANCE_CHECKLIST | Compliance Checklist (`../LOYALLIA-DOC-COMPLIANCE_CHECKLIST.md`) | Broader compliance checklist maintained in the compliance tree |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Obsolete documents are hard-deleted from the repository; git history retains the audit trail (see LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.md).
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

**Audit-record exception:** completed audit records (§8) are permanent QMS
records and are appended, never deleted.

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Top Management | — (role-based sign-off) | committed in repository history | 2026-12-08 | Approved |
| Quality & Compliance Owner | — | — | 2026-12-08 | Approved |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-12-08 | Quality & Compliance Owner | Initial release |
| Approved | 2026-12-08 | Top Management | Programme and checklist in force |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2027-12-08 | Reviewed at management review |
| Major change | — | QMS scope change, clause revision, or repository reorganization |

---

## 1. Purpose and Scope

This procedure defines the internal audit programme for the Loyallia QMS
(ISO 9001:2015 clause 9.2). Audits verify that the QMS **conforms** to ISO
9001:2015 and to this document set, and is **effectively implemented** in the
real engineering process — not merely described on paper.

The audit covers the whole QMS scope (LOYALLIA-DOC-02-QUALITY-MANUAL.md §2):
product realization (requirement → design → implement → test → release →
operate → support), support processes (documented information, competence,
infrastructure, secrets), and management processes (policy, review, CAPA).

## 2. Audit Programme

| Setting | Rule |
|---------|------|
| Full-programme audit | At least annually, covering every clause 4–10 item in the checklist (§7) |
| Partial audits | Quarterly, rotating process groups (realization / support / management) |
| Triggered audits | After a systemic NC, a major release, or before a certification/external audit |
| Scheduling | quality maintains the schedule; each audit has a defined scope, criteria, and date range |
| Duration | Proportional to scope; a full audit is a working session over the evidence listed in §7 plus sampling of commits and documents |

## 3. Auditor Independence

1. **Auditors do not audit their own work.** The quality / compliance owner
   may audit processes owned by the Product Owner or Maintainer / Engineer and
   vice versa.
2. When a single person holds a process role, the audit of that process is
   performed by a different role, or by an independent reviewer engaged for
   the occasion (for example, the independent code/quality audit practice
   already used in `../../07-reviews/`). The independence method is recorded
   in the audit record.
3. Auditors understand the standard, the QMS documents, and the repository
   well enough to test claims against evidence.
4. Auditors remain objective: findings are evidence-based citations (file,
   commit SHA, command output), never opinions about people.

## 4. Checklist Approach

- The checklist in §7 is the standing instrument. Every item is a concrete,
  verifiable question with a defined evidence source.
- Per audit, the auditor copies the checklist into a working record, adds
  scope-specific items, and records for each item: **Conform / Nonconform /
  Not applicable / Not audited (with reason)** and the evidence examined.
- Sampling is acceptable where full inspection is disproportionate (for
  example: sample 3 recent releases out of the period's releases), but the
  sample and its selection are recorded.
- Any **Nonconform** item becomes a register entry in
  LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION.md within 1 business day.

## 5. Audit Execution Flow

```
plan (scope, criteria, dates) ──▶ opening (roles agree scope)
      ──▶ evidence collection (§7 checklist, sampling)
      ──▶ findings (C / NC / N/A) ──▶ closing meeting
      ──▶ report (record, §8) ──▶ NC register entries ──▶ follow-up verification
```

Findings must cite evidence. A claim in a document that the evidence disproves
is a nonconformity against both the claim's subject and document control.

## 6. Follow-up

1. Corrective actions from audit findings follow the CAPA process.
2. The auditor verifies (effectiveness review role stays with quality) that
   the action landed and the next audit re-tests the item.
3. Audit results and NC trends are management review input (g).

## 7. INTERNAL AUDIT CHECKLIST — ISO 9001:2015 clauses 4–10

Legend: **Q** = verification question · **Evidence** = where/how to verify.
Audit name: __________  Date: __________  Auditor (role): __________
Scoring per item: `C` conform · `NC` nonconform · `N/A` · `NOT AUDITED`.

### Clause 4 — Context of the organization

| # | Q | Evidence | Result | Notes |
|---|---|----------|--------|-------|
| 4.1-1 | Are internal and external issues relevant to the QMS identified and current? | `../iso27001/LOYALLIA-DOC-01-ISMS-SCOPE.md` context section; `LOYALLIA-DOC-02-QUALITY-MANUAL.md` §3; compare with current stack (does the docs' tech list match the repo — Django/Next/Postgres/Redis/Celery/Vault/MinIO/nginx/monitoring?) | | |
| 4.2-1 | Are interested parties and their requirements identified? | `LOYALLIA-DOC-02-QUALITY-MANUAL.md` §3 table; client requirements in `../../08-references/client-requests/` | | |
| 4.3-1 | Is the QMS scope stated, appropriate, and does it match what the organization actually does? | `LOYALLIA-DOC-02-QUALITY-MANUAL.md` §2 vs. the product actually shipped (sample a release) | | |
| 4.3-2 | Are non-applicability claims justified and still true? | Quality Manual §2.3 (8.5.4 claim) — verify no physical output exists and data preservation is covered by the ISMS docs | | |
| 4.4-1 | Are processes, their interactions, and their owners defined? | Quality Manual §4 process map; each process has an owner role and evidence source | | |
| 4.4-2 | Do the defined processes match reality? | Pick one planned feature: is it planned in `docs/plans/**` or `docs/06-planning/**`, implemented as commits, tested, and released per the map? | | |

### Clause 5 — Leadership

| # | Q | Evidence | Result | Notes |
|---|---|----------|--------|-------|
| 5.1-1 | Has top management signed the quality policy and does it remain approved? | `LOYALLIA-DOC-01-QUALITY-POLICY.md` DOCUMENT APPROVAL + sign-off §5 | | |
| 5.1-2 | Are quality objectives established and reviewed? | Policy §3 objectives vs. management review records (`LOYALLIA-DOC-05-MANAGEMENT-REVIEW.md`) — is each objective actually discussed with data? | | |
| 5.2-1 | Does the policy commit to satisfying applicable requirements and to continual improvement? | Policy §2 items 4–7 | | |
| 5.2-2 | Is the policy communicated and understood? | `AGENTS.md` (mandatory read every session) references the compliance framework; spot-question a role: what is the release gate? | | |
| 5.3-1 | Are QMS roles assigned and understood? | Quality Manual §5; header `Owner` field on each controlled doc matches a real accountable role | | |

### Clause 6 — Planning

| # | Q | Evidence | Result | Notes |
|---|---|----------|--------|-------|
| 6.1-1 | Are risks and opportunities for the QMS identified and treated? | `../iso27001/LOYALLIA-DOC-02-RISK-ASSESSMENT.md`; open residuals in the NC register (OA-2026-*) and management review risk notes | | |
| 6.2-1 | Are quality objectives measurable and measured? | Policy §3: for QO-2, can the last 2 releases' test output be produced on the spot? For QO-6, run the document-header check (7.5-1 below) | | |
| 6.3-1 | Are changes to the QMS/planned work controlled? | Feature work planned before implementation: sample 3 merged changes — do planning records exist (`docs/plans/**`, `docs/06-planning/**`) that predate the commits? | | |

### Clause 7 — Support

| # | Q | Evidence | Result | Notes |
|---|---|----------|--------|-------|
| 7.1-1 | Are environments (dev/test/prod) suitable and controlled? | Compose topologies in repo; containerized test execution rule in `AGENTS.md`; prod serve topology (Gunicorn + standalone Next) vs. `../../04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md` | | |
| 7.1-2 | Is monitoring infrastructure in place and used? | Prometheus/Grafana/Loki/Alertmanager definitions in repo (`docker-compose.prod.yml`); `../../04-runbooks/LOYALLIA-DOC-ALERTMANAGER.md` | | |
| 7.2-1 | Is personnel competence maintained for the roles that affect conformity? | Onboarding docs (`docs/01-start-here/`), `AGENTS.md`; can the maintainer role demonstrate running the backend test command correctly (in-container pytest)? | | |
| 7.3-1 | Is awareness of the policy, objectives, and consequences of nonconformity present? | Spot question: "What happens if you deploy without the green battery?" — expected: it is not allowed; it would be an NC | | |
| 7.4-1 | Is internal and external communication controlled? | Client communications recorded in `../../08-references/client-requests/`; multi-agent coordination append-only in `docs/plans/a2a/` | | |
| 7.5-1 | **Do controlled documents carry the required header (Owner · Version · Review date · Classification) and is it current?** | Sample 5 documents across `docs/` + the ISO sets: header present, review date within cadence (not overdue by >30 days), version matches Revision History | | |
| 7.5-2 | Do documents carry the 7 ISO controls (frontmatter, control table, revision history, distribution, related docs, change control, approval)? | `../../../rules.md` specification; sample check | | |
| 7.5-3 | Is obsolete information removed per the hard-delete rule, with git history as the audit trail? | Pick a known-deleted doc from git log: gone from tree, retrievable from history; no in-tree "deprecated" or archive copies anywhere (the hard-delete decision removed archival as an option — `../../plans/2026-12-08-docs-iso-sync-design.md` decision 3); `docs/plans/a2a/` untouched | | |
| 7.5-4 | Are cross-references valid (no links to non-existent documents)? | Grep references in the ISO sets; spot-check 5 relative paths resolve | | |
| 7.5-5 | Are QMS records retained (review records, NC register, audit records)? | `LOYALLIA-DOC-05-MANAGEMENT-REVIEW.md` §6, `LOYALLIA-DOC-04` §7, §8 of this doc — present and append-only respected | | |

### Clause 8 — Operation

| # | Q | Evidence | Result | Notes |
|---|---|----------|--------|-------|
| 8.1-1 | Is operational planning controlled (plan → implement → verify)? | Sample 2 recent features end-to-end: planning doc → commits on `main` → test evidence → release record | | |
| 8.2-1 | Are customer requirements determined and recorded? | `../../08-references/client-requests/LOYALLIA-DOC-CLIENT-REQUESTS-001.md` + gap analysis: is every request row dispositioned (open/closed/deferred)? | | |
| 8.2-2 | Are requirements reviewed before implementation? | Do planning docs address the requirement before code lands (commit dates vs. plan dates)? | | |
| 8.3-1 | Is design/development planned, reviewed, and verified? | Planning docs under `docs/plans/**` and `docs/06-planning/**`; design reviews under `docs/07-reviews/`; verification = test evidence cited with the change | | |
| 8.3-2 | Are design/development changes controlled? | Commits on `main` with messages explaining what/why; corrections to earlier work documented (sample the ledger for "fix/correction" entries) | | |
| 8.4-1 | Are externally provided processes (Apple/Google wallet, payment gateway, messaging) controlled? | Integration tests (`backend/tests/test_google_pass.py`, apple auth tests); incident handling path defined; provider configs via Vault | | |
| 8.4-2 | Is supplier/service information kept current? | `../iso27001/LOYALLIA-DOC-01-ISMS-SCOPE.md` external dependency table | | |
| 8.5-1 | Is service provision carried out under controlled conditions? | Deployment via git to the docker-compose server per `../../04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`; is the running prod topology the defined one (Gunicorn + standalone Next), not dev servers? | | |
| 8.5-2 | Is identification and traceability maintained? | Git SHA trail (every release maps to commits), `docs/plans/a2a/LEDGER.md` entries, application audit-log model (`apps.audit`) | | |
| 8.5-3 | Is customer property (tenant data, uploaded assets, credentials handled on their behalf) safeguarded? | Vault-only secret rule (`AGENTS.md`); no secrets in git (spot-run a secret scan); cross-tenant isolation tests (`backend/tests/security/`) | | |
| 8.6-1 | **Does the last release have a green test record and a change report before deploy?** | Latest release: full battery output cited (backend pytest counts, frontend unit counts, E2E counts) dated before the deploy; change description recorded | | |
| 8.6-2 | Is the release gate enforced consistently (not just once)? | Sample 3 releases: all have battery + report? Any deploy record without them is an NC | | |
| 8.7-1 | Are nonconforming outputs identified and controlled (not silently shipped)? | Vacuous/failed tests treated as defects: check that failed runs block release; suspect outputs quarantined or reverted | | |
| 8.7-2 | When a nonconforming output is detected after delivery, is it corrected and recorded? | NC register entries with containment; incident → NC linkage | | |

### Clause 9 — Performance evaluation

| # | Q | Evidence | Result | Notes |
|---|---|----------|--------|-------|
| 9.1-1 | Is performance monitored and measured? | Test result trends (suite counts per release), monitoring stack data, quality objective data in management review | | |
| 9.1-2 | Is customer satisfaction/feedback evaluated? | Client request record status; complaints recorded and dispositioned | | |
| 9.2-1 | Is the audit programme implemented on schedule? | This doc §8 records: is there at least one audit record per 12 months? (First audit due per MR-2026-001 decision 3) | | |
| 9.2-2 | Are auditors independent of the work audited? | Audit records state auditor role and independence method | | |
| 9.2-3 | Are audit findings raised as NCs and followed up? | Register entries traceable to audit items | | |
| 9.3-1 | Is management review performed at the planned cadence with all required inputs? | `LOYALLIA-DOC-05-MANAGEMENT-REVIEW.md` §6 records: dates on cadence; inputs (a)–(k) actually presented | | |
| 9.3-2 | Do review outputs include decisions on improvement and resources with owners and due dates? | Review record decision tables | | |

### Clause 10 — Improvement

| # | Q | Evidence | Result | Notes |
|---|---|----------|--------|-------|
| 10.1-1 | Is improvement actively pursued (not just claimed)? | Improvement decisions from reviews actually landed (trace decision → commit/doc) | | |
| 10.2-1 | **Is the corrective-action register maintained (every NC has containment, root cause, action, effectiveness verdict)?** | `LOYALLIA-DOC-04` §7: all rows complete; no row older than 90 days without an effectiveness verdict | | |
| 10.2-2 | Do root-cause analyses reach process causes (not "human error")? | Sample 2 register entries: 5-why/fishbone documented with a controllable cause | | |
| 10.2-3 | Are effectiveness reviews evidence-based and dated? | Verdicts cite post-action evidence (test output, later releases) | | |
| 10.3-1 | Is continual improvement demonstrated by trend data? | Suite growth/health across releases, NC trend section at review, objective attainment history | | |

## 8. Audit Records

Each completed audit appends a record here.

| Field | Value |
|-------|-------|
| Audit ID | IA-YYYY-NNN |
| Date(s) | |
| Scope & criteria | ISO 9001:2015 clauses 4–10; QMS documents LOYALLIA-DOC-01…06 |
| Auditor (role) + independence method | |
| Checklist results summary | C: __ · NC: __ · N/A: __ · NOT AUDITED: __ |
| Findings (NC IDs) | |
| Follow-up due | |

| Audit ID | Date | Scope | Auditor (role) | Result | NCs raised | Status |
|----------|------|-------|----------------|--------|------------|--------|
| — | — | First audit scheduled per MR-2026-001 decision 3 | — | — | — | Pending |

---

*End of Document*

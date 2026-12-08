---
title: "Quality Policy"
document_id: "LOYALLIA-DOC-01-QUALITY-POLICY.MD"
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

# Quality Policy

Owner: quality · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-01-QUALITY-POLICY.MD |
| **Title** | Quality Policy |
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
| **Location** | `docs/05-compliance/iso9001/LOYALLIA-DOC-01-QUALITY-POLICY.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | Quality & Compliance Owner (quality) | Initial release of the Loyallia quality policy |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| quality | Quality & Compliance Owner | Maintains the document |
| Top Management | Approver | Signs the policy and owns the QMS |
| Product Owner | Reviewer | Represents client requirements |
| Maintainer / Engineer | Reviewer | Applies the policy in engineering work |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-02-QUALITY-MANUAL | Quality Manual | Defines the QMS this policy governs |
| LOYALLIA-DOC-05-MANAGEMENT-REVIEW | Management Review | Reviews achievement of the quality objectives |
| LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION | Nonconformity & Corrective Action | Drives improvement against this policy |
| LOYALLIA-AGENTS-001 | Loyallia Agent Instructions (`AGENTS.md`) | Engineering rules this policy is realized through |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Obsolete documents are hard-deleted from the repository; git history retains the audit trail (see LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.md).
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Top Management | — (role-based sign-off) | committed in repository history | 2026-12-08 | Approved |
| Quality & Compliance Owner | — | — | 2026-12-08 | Approved |
| Product Owner | — | — | 2026-12-08 | Approved |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-12-08 | Quality & Compliance Owner | Initial release, aligned to the real engineering process |
| Approved | 2026-12-08 | Top Management | Signed for use across the QMS |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2027-12-08 | Reviewed at the management review nearest the date |
| Major change | — | Product scope change, platform re-architecture, or certification-stage change |

---

## 1. Purpose

This policy states the commitment of Loyallia's top management to quality for the
design, development, and operation of the Loyallia platform — a multi-tenant SaaS
product for customer loyalty programs with Apple Wallet and Google Wallet pass
issuance. It satisfies ISO 9001:2015 clause 5.2 and provides the framework for
setting and reviewing quality objectives (clause 6.2).

## 2. Quality Policy Statement

Top management commits that Loyallia shall:

1. **Deliver software that does what the client asked for, and proves it.**
   Client requirements are captured as written records, planned before
   implementation, and verified by tests and review evidence before release. We
   do not claim completion without evidence.

2. **Release only through a green gate.** No change reaches production without
   the full test battery passing (backend tests, frontend unit tests,
   end-to-end suites) and a written change report. The release gate is
   mandatory, not advisory.

3. **Prevent defects at the source.** Work is planned before it is coded
   (planning documents under `docs/plans/` and `docs/06-planning/`), changes
   land as reviewed commits on `main`, and static analysis (ruff, pyright,
   typecheck, lint) must be clean on every change.

4. **Treat every failure as information.** Test failures, incidents, audit
   findings, and customer complaints enter the nonconformity and corrective
   action process, are root-caused (not papered over), and are effectiveness-
   reviewed before closure.

5. **Keep documentation controlled and true.** Documented information carries
   its owner, version, review date, and classification; it is reviewed on
   cadence; and it is corrected or removed when it diverges from the code,
   which is the source of truth.

6. **Improve continuously.** Quality objectives are measured each cycle,
   management review decides improvements and resources, and internal audit
   confirms the QMS is conforming and effective.

7. **Satisfy applicable requirements** — customer and client requirements,
   ISO 9001:2015, applicable legal and regulatory requirements (including
   Ecuadorian data-protection law, LOPDP/GDPR obligations handled under the
   ISMS at `../iso27001/`), and the terms of external providers whose services
   we integrate (Apple, Google, payment gateway, messaging providers).

8. **Assign clear ownership.** Every process and every controlled document has
   a named owner role: the product owner / client owns requirements, the
   maintainer / engineer role owns implementation, and the quality /
   compliance owner (quality) owns the QMS and its records.

## 3. Measurable Intentions (Quality Objectives)

The policy is made measurable through the following objectives. Each is
reviewed at management review (see LOYALLIA-DOC-05-MANAGEMENT-REVIEW.md) and
adjusted when the evidence shows they are wrong or stale.

| # | Objective | Metric & target | Measurement method | Frequency | Owner role |
|---|-----------|-----------------|--------------------|-----------|------------|
| QO-1 | Release integrity | 100% of production deploys preceded by a green full test battery and a written change report | Release records and the append-only coordination log (`docs/plans/a2a/LEDGER.md`) are checked at each release | Per release | Maintainer / Engineer |
| QO-2 | Test suite health | 0 failing tests at any release; exit gates require suites green twice consecutively (flake check); backend suite maintained at its current scale (~1,200+ passing tests) and not shrinking | Test run output recorded per release; suite inventory under `backend/tests/` and `frontend/tests/` | Per release | Maintainer / Engineer |
| QO-3 | Static analysis cleanliness | ruff: 0 errors; frontend typecheck: 0 errors; lint: 0 errors in touched files; pyright residual baseline tracked, documented, and non-growing | Tool output recorded with each change; baseline notes in the coordination log | Per change | Maintainer / Engineer |
| QO-4 | Defect containment | 100% of nonconformities recorded in the register within 1 business day of detection; contained within 1 business day; effectiveness review within 90 days of corrective action | NC register (LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION.md) | Continuous; summarized at management review | quality |
| QO-5 | Customer requirement disposition | 100% of client requests recorded in `docs/08-references/client-requests/` and dispositioned (open / closed / deferred with reason) | Client request records and gap analysis rows | Monthly | Product Owner |
| QO-6 | Documentation currency | 100% of controlled documents carry the required header and are within their review date; overdue count = 0 | Document audit (LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.md checklist) | Quarterly | quality |
| QO-7 | Operational quality | Health monitoring active (Prometheus / Grafana / Loki / Alertmanager); backups executed and verified per the backup testing plan; incidents triaged the day they are detected | Monitoring stack, `../../03-guides/LOYALLIA-DOC-BACKUP_TESTING_PLAN.md`, incident records | Continuous; summarized at management review | Maintainer / Engineer |

## 4. Commitment and Framework

- Top management demonstrates leadership and commitment to the QMS
  (ISO 9001:2015 clause 5.1) by signing this policy, resourcing the processes
  it governs, and attending management review.
- This policy is communicated, understood, and applied within the organization
  through `AGENTS.md` (which every engineering session reads), the Quality
  Manual, and the compliance document tree.
- The policy and its objectives are reviewed at least annually at management
  review. Objectives that are persistently missed are treated as
  nonconformities and corrective-action candidates.
- The policy is available to interested parties (clients, auditors,
  certification bodies) on request through the quality / compliance owner.

## 5. Sign-off

Approved by top management on 2026-12-08. Sign-off is recorded by role; the
repository commit that introduced this document is the signature of record.

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Top Management | — (role-based sign-off) | committed in repository history | 2026-12-08 | Approved |

---

*End of Document*

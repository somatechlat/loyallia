---
title: "Documented Information Control"
document_id: "LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.MD"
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

# Documented Information Control

Owner: quality · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.MD |
| **Title** | Documented Information Control |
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
| **Location** | `docs/05-compliance/iso9001/LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | Quality & Compliance Owner (quality) | Initial release: naming, header, review cadence, approval flow, obsolete handling |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| quality | Quality & Compliance Owner | Maintains the document; enforces the controls |
| Top Management | Approver | Approves the control rules |
| Product Owner | Reviewer | Applies the rules to requirement records |
| Maintainer / Engineer | Reviewer | Applies the rules to planning and engineering documents |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-02-QUALITY-MANUAL | Quality Manual | Scope of controlled information |
| LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE | Internal Audit Procedure | Verifies conformance with this procedure |
| LOYALLIA-AGENTS-001 | Loyallia Agent Instructions (`../../../AGENTS.md`) | Mandates ISO-compliant document controls for all documentation files |
| LOYALLIA-RULES-001 | Loyallia Agent Rules And Coding Standards (`../../../rules.md`) | Document control specification (7 required controls) |
| LOYALLIA-DOC-DOCS-ISO-SYNC-DESIGN | Docs & ISO Sync Design (`../../plans/2026-12-08-docs-iso-sync-design.md`) | Current approved decisions on document lifecycle (hard delete, append-only exception) |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Obsolete documents are hard-deleted from the repository; git history retains the audit trail (this procedure, §7).
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Top Management | — (role-based sign-off) | committed in repository history | 2026-12-08 | Approved |
| Quality & Compliance Owner | — | — | 2026-12-08 | Approved |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-12-08 | Quality & Compliance Owner | Initial release |
| Approved | 2026-12-08 | Top Management | In force for the whole `docs/` tree |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2027-12-08 | Reviewed at management review |
| Major change | — | Repository reorganization, certification-stage change, or tooling change to version control |

---

## 1. Purpose and Scope

This procedure defines how documented information is controlled in the Loyallia
repository so that documents are identifiable, current, approved, available
where needed, and protected — satisfying ISO 9001:2015 clause 7.5.

It applies to **every documentation file in the repository**: root-level
governance files (`AGENTS.md`, `rules.md`, `README.md`) and everything under
`docs/`. Source code and test code are product artifacts under git control and
are not "documents" for this procedure, although their history is the audit
trail for change traceability (Quality Manual, clause 8.5.2 mapping).

The code is the source of truth. A document that contradicts the code is a
nonconformity: correct it or delete it (§7).

## 2. Naming Convention

Controlled documents use the naming convention:

```
LOYALLIA-DOC-<NN>-<NAME>.md
```

| Element | Rule | Example |
|---------|------|---------|
| `LOYALLIA-DOC` | Fixed prefix for controlled documents | `LOYALLIA-DOC` |
| `<NN>` | Two-digit sequence, unique within the folder set, assigned in creation order | `03` |
| `<NAME>` | Upper-case words separated by underscores, descriptive of content | `DOCUMENTED-INFORMATION-CONTROL` |
| Extension | Always `.md` (Markdown) | `.md` |

Additional rules:

1. The `<NN>` sequence is never reused. When a document is deleted, its number
   is retired, not reassigned.
2. Folders group document sets: `docs/05-compliance/iso27001/` (ISMS set),
   `docs/05-compliance/iso9001/` (QMS set). Each set numbers from `01`.
3. Historical naming families observed in the tree — `LOYALLIA-GUIDE-*`,
   `LOYALLIA-SRS-*`, `LOYALLIA-PLAN-*`, `LOYALLIA-QA-*` — remain valid in
   their trees but must carry the same header and document controls (§3, §4).
   New controlled documents use `LOYALLIA-DOC-<NN>-<NAME>.md`.
4. Records that are append-only logs (§8) keep their fixed functional names
   (`LEDGER.md`, `CLAIMS.md`, `INBOX.md`, `OUTBOX.md`) and are exempt from the
   numbering convention.

## 3. Required Header

Every controlled document carries this header line immediately below its H1
title:

```
Owner: quality · Version: 1.0 · Review: 2026-12-08 · Classification: internal
```

| Field | Meaning | Allowed values |
|-------|---------|----------------|
| **Owner** | Role accountable for content | `quality`, `product`, `engineering`, `security` (role identifiers, never personal names) |
| **Version** | Current document version | `MAJOR.MINOR` |
| **Review** | Date the document was last reviewed and approved | ISO 8601 date |
| **Classification** | Distribution class | `internal` (default), `public`, `restricted` |

In addition, every documentation file must carry the full ISO-compliant
document controls mandated by `../../../AGENTS.md` and specified in
`../../../rules.md`:

1. YAML frontmatter (title, document_id, version, status, dates, owner,
   approver, classification, review cycle, standard)
2. DOCUMENT CONTROL table
3. Revision History table
4. Distribution List
5. Related Documents
6. Change Control Process
7. Document Approval

Template block: §10.

## 4. Review Cadence

| Trigger | Action | Owner |
|---------|--------|-------|
| **Annual** (default) | Full content review against the code and current process; re-approve or update | Document owner + quality |
| **Major change** | Product scope change, architecture change, process change, tooling change, or correction of a claim falsified by evidence | Document owner + quality |
| **Audit finding or nonconformity** | Correct affected documents as part of the corrective action | Corrective-action owner |
| **Release gate** | Spot-check: documents touched by the release are current | Maintainer / Engineer |

Review outcome is recorded in the Revision History (version bump + note) or, if
no change is needed, by updating the `Review` header date and the
`last_updated` frontmatter field with a `reviewed — no change` Revision History
entry. Documents past their review date by more than 30 days are overdue and
count against quality objective QO-6.

## 5. Approval Flow

```
author (role) ──▶ draft ──▶ owner review ──▶ quality review ──▶ approver ──▶ active
                                    │                                  │
                                    └─── corrections loop ◀────────────┘
```

| Step | Who | What |
|------|-----|------|
| 1. Draft | Authoring role | Create from the template (§10), assign `<NN>`, fill all controls |
| 2. Owner review | Document owner (role in header) | Content accuracy, completeness, no placeholders |
| 3. Compliance review | quality | Header and controls present, cross-references valid, claims evidence-backed |
| 4. Approval | Top Management for policy/manual/procedures; document owner for records and working docs | Recorded in DOCUMENT APPROVAL table; the committing git SHA is the signature of record |
| 5. Active | — | Published in the tree; discovered via `docs/LOYALLIA-DOC-00-INDEX.md` |

Status transitions (recorded in frontmatter `status`):
`draft` → `review` → `approved` → `active` → `deprecated` → `archived`.

## 6. Versioning

- Minor version (1.0 → 1.1): corrections, clarifications, updated evidence
  links, refreshed review dates with content change.
- Major version (1.0 → 2.0): changed requirements, changed scope, changed
  process, or a rewrite that alters meaning.
- Every change is listed in the Revision History with date, author role, and a
  description. Silent edits are not permitted.

## 7. Obsolete Document Handling

Obsolete, stale, or falsified documents are **hard-deleted** from the working
tree. There is no archival copy inside the repository.

| Rule | Rationale |
|------|-----------|
| Delete the file with a normal git commit; do not keep a "deprecated" copy in-tree | Dead documents in the tree are the leading cause of stale guidance; approved decision in `../../plans/2026-12-08-docs-iso-sync-design.md` |
| **Git history keeps the audit trail** — every prior version, author, and date remains retrievable from the repository history | Satisfies retention and traceability needs without keeping dead files readable |
| The deletion commit message states why the document was removed | Makes the removal itself auditable |
| Cross-references to a deleted document are corrected in the same commit | Prevents orphan links (verified in the periodic link check, internal audit checklist item) |
| A deleted document's `<NN>` is retired | Prevents identity confusion |

Records required as evidence for the QMS (management review records, the NC
register, internal audit records, release records) are **never** deleted while
the QMS is in operation; they live inside controlled documents (§8).

## 8. Append-Only Exception: `docs/plans/a2a/`

The coordination directory `docs/plans/a2a/` contains shared, multi-agent
coordination state: `LEDGER.md` (commit/work log), `CLAIMS.md` (file claims),
`INBOX.md` / `OUTBOX.md` (messages).

| Rule | Detail |
|------|--------|
| **Append-only** | Entries are added; existing entries are never modified, reordered, or deleted — by any role or agent |
| **No review cadence** | Log files are not "reviewed"; their content is immutable history |
| **No version numbers** | Timestamps and git history provide ordering |
| **Header exemption** | These four files are exempt from §3/§4 header and review requirements; their table headers serve as identification |
| **Deletion prohibition** | §7 hard-delete does not apply here — ever. Even entries later shown to be wrong stay; a correcting entry is appended instead |
| **Audit use** | The LEDGER is primary evidence for release traceability (QO-1), test-gate evidence (QO-2), and corrective-action effectiveness checks |

The client record under `docs/08-references/client-requests/` is likewise
preserved (not hard-deleted) because it is the contractual requirement trail;
corrections are appended as new revisions.

## 9. Records Retention

| Record | Lives in | Retention |
|--------|----------|-----------|
| Management review records | LOYALLIA-DOC-05-MANAGEMENT-REVIEW.md | Permanent (git history) |
| NC register | LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION.md | Permanent (git history) |
| Internal audit records | LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.md + linked evidence | Permanent (git history) |
| Release / change evidence | `docs/plans/a2a/LEDGER.md` + commits | Permanent (append-only) |
| Test results | Command output cited in commits / ledger entries | Via git history and CI output |

## 10. Template Block

Copy this block into every new controlled document and fill every field.
Empty fields and "TBD" are not permitted.

```markdown
---
title: "<Document Title>"
document_id: "LOYALLIA-DOC-<NN>-<NAME>.MD"
version: "1.0"
status: "draft"
last_updated: "YYYY-MM-DD"
author: "<author role>"
owner: "quality"
approver: "<approver role>"
classification: "internal"
confidentiality: "Internal — restricted to the Loyallia team"
review_cycle: "Annual, or on major change (whichever occurs first)"
standard: "ISO 9001:2015"
parent_document: "LOYALLIA-DOC-02-QUALITY-MANUAL.MD"
---

# <Document Title>

Owner: quality · Version: 1.0 · Review: YYYY-MM-DD · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-<NN>-<NAME>.MD |
| **Title** | <Document Title> |
| **Version** | 1.0 |
| **Date** | YYYY-MM-DD |
| **Author** | <author role> |
| **Approver** | <approver role> |
| **Owner** | quality (Quality & Compliance Owner) |
| **Classification** | internal |
| **Confidentiality** | Internal — restricted to the Loyallia team |
| **Review Cycle** | Annual, or on major change (whichever occurs first) |
| **Status** | draft |
| **Standard** | ISO 9001:2015 |
| **Parent Document** | LOYALLIA-DOC-02-QUALITY-MANUAL.MD |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/<folder>/LOYALLIA-DOC-<NN>-<NAME>.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | YYYY-MM-DD | <author role> | Initial release |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| quality | Quality & Compliance Owner | Maintains the document |
| Top Management | Approver | Approves the document |
| Product Owner | Reviewer | Reviews the document |
| Maintainer / Engineer | Reviewer | Reviews the document |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-02-QUALITY-MANUAL | Quality Manual | Parent |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Obsolete documents are hard-deleted from the repository; git history retains the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| <approver role> | — (role-based sign-off) | committed in repository history | YYYY-MM-DD | Approved |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | YYYY-MM-DD | <author role> | Initial release |
| Approved | YYYY-MM-DD | <approver role> | Issued for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | YYYY-MM-DD | Reviewed at management review |
| Major change | — | <trigger> |
```

## 11. Compliance Verification

Conformance with this procedure is verified through the internal audit
checklist (LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.md, clause 7.5 items) and
quality objective QO-6 (zero overdue, zero uncontrolled documents).

---

*End of Document*

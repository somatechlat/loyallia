---
title: "Quality Manual"
document_id: "LOYALLIA-DOC-02-QUALITY-MANUAL.MD"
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
parent_document: "N/A"
---

# Quality Manual

Owner: quality · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-02-QUALITY-MANUAL.MD |
| **Title** | Quality Manual |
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
| **Parent Document** | N/A (top document of the ISO 9001 set) |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/05-compliance/iso9001/LOYALLIA-DOC-02-QUALITY-MANUAL.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | Quality & Compliance Owner (quality) | Initial release: QMS scope, process interactions, document map |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| quality | Quality & Compliance Owner | Maintains the document |
| Top Management | Approver | Owns the QMS described here |
| Product Owner | Reviewer | Confirms the scope matches client commitments |
| Maintainer / Engineer | Reviewer | Uses the process map in daily work |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-01-QUALITY-POLICY | Quality Policy | Policy governing this manual |
| LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL | Documented Information Control | Controls every document this manual references |
| LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION | Nonconformity & Corrective Action | Improvement process of the QMS |
| LOYALLIA-DOC-05-MANAGEMENT-REVIEW | Management Review | Review of QMS performance |
| LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE | Internal Audit Procedure | Verification that this manual is followed |
| LOYALLIA-DOC-01-ISMS-SCOPE | ISMS Scope Statement (`../iso27001/LOYALLIA-DOC-01-ISMS-SCOPE.md`) | Companion security management system scope |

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
| Draft | 2026-12-08 | Quality & Compliance Owner | Aligned to the verified engineering process |
| Approved | 2026-12-08 | Top Management | Issued as the QMS top-level document |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2027-12-08 | Reviewed at management review |
| Major change | — | New product line, scope change, or platform re-architecture |

---

## 1. Introduction

This manual defines the Quality Management System (QMS) of Loyallia in
accordance with ISO 9001:2015. The QMS governs the **design, development,
operation, and support of the Loyallia platform**: a multi-tenant SaaS product
for customer loyalty programs — enrollment, transactions, rewards, campaigns,
analytics, billing, and Apple Wallet / Google Wallet pass issuance.

The manual describes the scope, the processes and their interactions, the
documented information that makes them auditable, and the way each ISO
9001:2015 clause is satisfied. It does not restate engineering rules; those
live in `AGENTS.md` and `rules.md` at the repository root and are binding for
every engineering session.

The codebase is the source of truth for technical facts. Where documentation
and code disagree, the code wins and the document is corrected or removed
(see LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.md).

## 2. QMS Scope

### 2.1 Inclusions

The QMS covers all activities, roles, and environments involved in delivering
the Loyallia platform:

1. **Product realization (software lifecycle)** — capture of client
   requirements, design and planning, implementation, verification and
   validation, release, operation, and support.
2. **Platform operation** — the docker-compose production deployment
   (Django 5 + Django Ninja API, Next.js 14 frontend, PostgreSQL primary +
   replica through PgBouncer, Redis + Sentinel, Celery workers, MinIO object
   storage, HashiCorp Vault secret management, nginx reverse proxy),
   monitoring (Prometheus, Grafana, Loki, Alertmanager), backup and recovery.
3. **Quality assurance and control** — the test system (pytest backend suite,
   vitest frontend unit tests, Playwright end-to-end suites run against
   production with data-baseline restore), static analysis (ruff, pyright,
   typecheck, lint), code review, and the release gate.
4. **Configuration and documented information management** — git-based version
   control, the documentation tree under `docs/`, and the compliance document
   sets for ISO 27001 (`docs/05-compliance/iso27001/`) and ISO 9001
   (`docs/05-compliance/iso9001/`).
5. **Customer and client relationship processes** — client requirement records,
   gap analysis, incident handling, and corrective action.
6. **Support processes** — competence and onboarding, infrastructure and
   environments, secrets management, and cross-agent coordination records.

### 2.2 Organizational and Physical Boundaries (excluded from scope)

The following are outside the QMS scope. Each exclusion is justified:

| Exclusion | Justification |
|-----------|---------------|
| End-user devices (tenant staff phones, computers, customer phones) | Not owned or controlled by Loyallia. The platform is delivered as a service over HTTPS; device fitness is the device owner's responsibility. Pass rendering on devices is a wallet-provider capability (Apple / Google), verified through integration but not controlled by Loyallia. |
| Tenant business operations (in-store processes, staff training at tenant locations, physical premises) | Performed by client organizations. Loyallia provides the software, guidance, and records; the tenant's operational execution is outside our control and outside contractual scope. |
| Third-party provider infrastructure and platforms (payment gateway processing, Apple Wallet platform, Google Wallet platform, email/SMS/WhatsApp delivery providers, host data-center) | Conformity of these external platforms is managed by their owners. Loyallia manages them as externally provided processes (ISO 9001 clause 8.4): requirements are defined, integrations are verified by tests, and provider failures are handled as incidents. |
| Corporate functions not affecting product conformity (general accounting, facilities, HR administration) | These functions do not influence the conformity of the platform or its documentation. Competence management (clause 7.2) remains in scope because it directly affects product quality. |
| Development of products unrelated to the Loyallia platform | Out of the business scope defined by top management. |

### 2.3 Clause Non-applicability (ISO 9001:2015 clause 4.3)

| Clause | Claim | Justification |
|--------|-------|---------------|
| 8.5.4 Preservation | Not applicable | The product is software delivered as a service; there is no physical output to preserve, package, or handle during production and delivery. Data preservation, backup, and retention are information-security concerns governed by the ISMS (`../iso27001/LOYALLIA-DOC-06-BCP-DR-POLICY.md`, `../../04-runbooks/LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md`) and remain within the QMS scope as operational processes. |

No other clause is excluded. In particular, 8.3 (design and development) is
**fully applicable**: feature design and planning are core realization
activities evidenced by planning documents and design records.

## 3. Interested Parties and Their Requirements

| Interested party | Key requirements | Where captured |
|------------------|------------------|----------------|
| Product owner / client | Features match the agreed request; reliable service; honest status reporting | `docs/08-references/client-requests/`, gap analysis rows, planning docs |
| End customers of tenants | Working loyalty programs, accurate points/rewards, working wallet passes | Product requirements, test suites (wallet, redemption, scanner) |
| Top management | Predictable delivery, controlled risk, certification-ready evidence | Management review records, quality objectives |
| Auditors / certification body | Conformity evidence, controlled documents, maintained records | This document set |
| External providers (Apple, Google, payment gateway, messaging) | Contractual and technical compliance of integrations | Integration tests, incident records |

## 4. Process Approach — Process Map and Interactions

The QMS uses a process approach (ISO 9001:2015 clause 4.4). Processes fall into
three groups: management, realization, and support.

### 4.1 Overview

```
                    ┌────────────────────────────────────────────┐
                    │         MANAGEMENT PROCESSES               │
                    │ leadership · quality policy · planning      │
                    │ management review · internal audit · CAPA   │
                    └───────┬──────────────────────────┬─────────┘
                            │ objectives, resources    │ performance data
                            ▼                          ▲
 ┌─────────┐   ┌──────┐   ┌───────┐   ┌──────┐   ┌────────┐   ┌─────────┐
 │Require- │──▶│Design│──▶│Imple- │──▶│Test  │──▶│Release │──▶│Operate  │──▶ support
 │ment     │   │& plan│   │ment   │   │& veri│   │gate    │   │& monitor│
 └─────────┘   └──────┘   └───────┘   └──────┘   └────────┘   └─────────┘
      ▲            ▲           ▲          ▲            ▲             ▲
      └────────────┴───────────┴──────────┴────────────┴─────────────┘
                    SUPPORT PROCESSES
   documented information · competence · infrastructure & environments ·
   secrets management · coordination records
```

### 4.2 Realization Processes (clause 8)

| Process | Owner role | Inputs | Outputs | Key evidence / interaction |
|---------|-----------|--------|---------|----------------------------|
| **Requirement capture** | Product Owner | Client requests, business needs | Written requirement records | `docs/08-references/client-requests/LOYALLIA-DOC-CLIENT-REQUESTS-001.md`, `LOYALLIA-DOC-GAP-ANALYSIS-001.md`; feeds design |
| **Design & planning** | Maintainer / Engineer | Requirement records | Planning/design documents, task scope | `docs/plans/**`, `docs/06-planning/**`; plans drive implementation; changes to requirements return to this step |
| **Implementation** | Maintainer / Engineer | Approved plan | Commits on `main` | Git commits pushed to the GitHub repository (`somatechlat/loyallia`); engineering rules in `AGENTS.md`; coordination log `docs/plans/a2a/LEDGER.md` |
| **Test & verification** | Maintainer / Engineer | Implementation | Test results, static-analysis results | pytest (backend, run in the API container), vitest (frontend unit), Playwright E2E suites against production with data-baseline restore; ruff + pyright + typecheck + lint; test-quality standard `../../06-planning/quality/LOYALLIA-DOC-AGENT-V3-TEST-001.md` |
| **Release** | Maintainer / Engineer | Green test battery | Production deployment + change report | Release gate: full battery green + change report before deploy; deployment via git to the docker-compose server (`../../04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`); rollback images tagged |
| **Operate & monitor** | Maintainer / Engineer | Deployed system | Service availability, monitoring data, backups | Prometheus / Grafana / Loki / Alertmanager; backup jobs and verification (`../../04-runbooks/LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md`) |
| **Support & incident handling** | Maintainer / Engineer | Alerts, incidents, complaints | Restored service, incident records | `../iso27001/LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md`; nonconformities feed the CAPA process |

Feedback loops: test failures return to implementation; incidents and customer
complaints feed the nonconformity process; corrective actions feed back into
planning standards and this manual. Every release's evidence is recorded in
the append-only coordination log.

### 4.3 Support Processes

| Process | Owner role | Purpose | Key evidence |
|---------|-----------|---------|--------------|
| **Documented information control** | quality | Documents are named, headed, reviewed, approved, and removed when obsolete | LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.md; `docs/` tree |
| **Competence & onboarding** | Product Owner / Maintainer | Roles know the engineering rules and the QMS | `AGENTS.md` (mandatory read), `docs/01-start-here/`, role definitions |
| **Infrastructure & environments** | Maintainer / Engineer | Development, test, and production environments support conforming output | docker-compose topologies, containerized test execution, health checks |
| **Secrets management** | Maintainer / Engineer | Credentials are provisioned and rotated without entering code or git | HashiCorp Vault (KV v2), `../../04-runbooks/LOYALLIA-DOC-VAULT.md`, `../iso27001/LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY.md` |
| **Coordination records** | All roles | Parallel work does not destroy evidence or each other's work | `docs/plans/a2a/` (append-only: LEDGER, CLAIMS, INBOX, OUTBOX) |

### 4.4 Management Processes

| Process | Owner role | Purpose | Key evidence |
|---------|-----------|---------|--------------|
| **Quality policy & objectives** | Top Management | Direction and measurable intentions | LOYALLIA-DOC-01-QUALITY-POLICY.md |
| **Management review** | Top Management | Periodic evaluation and decisions | LOYALLIA-DOC-05-MANAGEMENT-REVIEW.md (records) |
| **Internal audit** | quality | Independent conformity checks | LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.md |
| **Nonconformity & corrective action** | quality | Root-cause improvement | LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION.md (register) |
| **Risk management (quality lens)** | quality | Risks to conformity identified and treated | `../iso27001/LOYALLIA-DOC-02-RISK-ASSESSMENT.md`; open residuals tracked in the NC register and management review |

## 5. Roles and Responsibilities

| Role | QMS responsibility |
|------|--------------------|
| **Top Management** | Owns the QMS; approves policy, manual, and management review outputs; provides resources |
| **Product Owner / Client** | States requirements; accepts results; owns the client requirement record |
| **Maintainer / Engineer** | Plans, implements, tests, releases, operates; records evidence; raises nonconformities |
| **Quality & Compliance Owner (quality)** | Maintains the QMS document set; runs internal audits; owns the NC register and management review records; enforces document control |

## 6. Clause-by-Clause Map (ISO 9001:2015 → Processes → Documents)

| Clause | Topic | Process (§4) | Documented information |
|--------|-------|--------------|------------------------|
| 4.1 / 4.2 | Context, interested parties | Management | This manual §3; `../iso27001/LOYALLIA-DOC-01-ISMS-SCOPE.md` (context) |
| 4.3 | QMS scope | Management | This manual §2 |
| 4.4 | QMS and processes | All | This manual §4 |
| 5.1 / 5.2 | Leadership, policy | Management | LOYALLIA-DOC-01-QUALITY-POLICY.md |
| 5.3 | Organizational roles | Management | This manual §5 |
| 6.1 | Actions to address risks | Management | `../iso27001/LOYALLIA-DOC-02-RISK-ASSESSMENT.md`; NC register |
| 6.2 | Quality objectives | Management | LOYALLIA-DOC-01-QUALITY-POLICY.md §3 |
| 6.3 | Planning of changes | Realization | `docs/plans/**` design/plan docs |
| 7.1 / 7.2 / 7.3 | Resources, environment, competence | Support | `AGENTS.md`, `docs/01-start-here/` |
| 7.4 | Communication | All | `docs/plans/a2a/` coordination records; client request records |
| 7.5 | Documented information | Support | LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.md |
| 8.1 / 8.2 | Operational planning, requirements | Realization | `docs/plans/**`, `docs/08-references/client-requests/` |
| 8.3 | Design and development | Realization | Planning docs under `docs/plans/` and `docs/06-planning/`; reviews under `docs/07-reviews/` |
| 8.4 | Externally provided processes | Realization / support | Integration tests; `../iso27001/LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` |
| 8.5 | Production and service provision | Realization | `../../04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`; release records |
| 8.5.2 | Identification and traceability | Realization | Git commits (immutable SHA history), audit log model (`apps.audit`), coordination log |
| 8.6 | Release of outputs | Realization | Release gate records (test battery output + change report) |
| 8.7 | Control of nonconforming outputs | Realization | NC register; incident management |
| 9.1 | Monitoring, measurement, analysis | Support | Test results, monitoring stack, analytics |
| 9.2 | Internal audit | Management | LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.md |
| 9.3 | Management review | Management | LOYALLIA-DOC-05-MANAGEMENT-REVIEW.md |
| 10.1 / 10.2 / 10.3 | Improvement, corrective action | Management | LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION.md |

## 7. The Document Set

| Document | Path |
|----------|------|
| Quality Policy | `LOYALLIA-DOC-01-QUALITY-POLICY.md` |
| Quality Manual (this document) | `LOYALLIA-DOC-02-QUALITY-MANUAL.md` |
| Documented Information Control | `LOYALLIA-DOC-03-DOCUMENTED-INFORMATION-CONTROL.md` |
| Nonconformity & Corrective Action (incl. register) | `LOYALLIA-DOC-04-NONCONFORMITY-CORRECTIVE-ACTION.md` |
| Management Review (incl. records) | `LOYALLIA-DOC-05-MANAGEMENT-REVIEW.md` |
| Internal Audit Procedure (incl. checklist) | `LOYALLIA-DOC-06-INTERNAL-AUDIT-PROCEDURE.md` |
| Companion ISMS set | `../iso27001/LOYALLIA-DOC-01-ISMS-SCOPE.md` … `../iso27001/LOYALLIA-DOC-06-BCP-DR-POLICY.md` |
| Compliance checklist & review rules | `../LOYALLIA-DOC-COMPLIANCE_CHECKLIST.md`, `../LOYALLIA-DOC-REVIEW_RULES_COMPLIANCE.md` |
| Engineering rules | `../../../AGENTS.md`, `../../../rules.md` |
| Documentation / ISO sync plan | `../../plans/2026-12-08-docs-iso-sync-design.md` |

---

*End of Document*

---
title: "Supplier and Service Management Policy"
document_id: "LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT.MD"
version: "1.1"
status: "approved"
last_updated: "2026-12-09"
author: "compliance"
owner: "compliance"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "N/A"
---

Owner: compliance · Version: 1.1 · Review: 2026-12-09 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT.MD |
| **Title** | Supplier and Service Management Policy |
| **Version** | 1.1 |
| **Date** | 2026-12-09 |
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
| **Location** | `docs/05-compliance/iso27001/LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | compliance | Initial release. Supplier register and security requirements for all third-party services in the Loyallia critical dependency chain (source control, hosting, Twilio, Mailjet, Apple/Google wallet platforms, payment service provider, offsite backup storage). (Historical: the offsite backup storage supplier no longer exists — removed 2026-12-09, see 1.1.) |
| 1.1 | 2026-12-09 | compliance | Aligned backup/DR statements with the single-method reality; recorded on-server-only backup as a documented risk. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Product Owner | Approver | Business validation |
| compliance | Owner | Maintains document |
| Engineering Lead | Reviewer | Technical accuracy |
| Operations Lead | Reviewer | Supplier operational requirements |
| Security Officer | Reviewer | Security requirements validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-01-ISMS-SCOPE | ISMS Scope Statement | Defines external dependencies in scope |
| LOYALLIA-DOC-02-RISK-ASSESSMENT | Risk Assessment and Risk Treatment Plan | Risks R-06, R-11 addressed by this policy |
| LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY | Statement of Applicability | Controls A.5.19–A.5.23 selected here |
| LOYALLIA-DOC-05-INCIDENT-MANAGEMENT | Incident Management Procedure | Third-party incident handling |
| LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT | Cryptography and Key Management Policy | Credential handling for supplier integrations |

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
| Draft | 2026-12-08 | compliance | Initial supplier policy |
| Approved | 2026-12-08 | Product Owner | Document approved for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| New critical supplier | — | Triggered by onboarding a supplier in the critical dependency chain |

# Supplier and Service Management Policy

## ISO/IEC 27001:2022 — Information Security in Supplier Relationships (A.5.19–A.5.23)

---

## 1. Purpose and Scope

### 1.1 Purpose

This policy defines how Loyallia identifies, assesses, engages, monitors, and reviews third-party suppliers and external services that affect the security of the Loyallia platform and the confidentiality, integrity, and availability of tenant and customer data. It implements ISO/IEC 27001:2022 controls **A.5.19** through **A.5.23**.

### 1.2 Scope

This policy applies to every external organization, cloud service, or platform that:

- Stores, processes, or transmits Loyallia or tenant/customer data; or
- Is required for the delivery, operation, or recovery of the Loyallia platform; or
- Holds credentials or signing material used by the platform.

All third-party credentials are handled exclusively through HashiCorp Vault (see `LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT.md`); no supplier credential is stored in code, configuration files, or Git.

---

## 2. Supplier Register and Risk Classification

Suppliers are classified by **criticality** based on the impact of their failure or compromise on the platform.

| Criticality | Definition | Review Cadence | Exit / Continuity Requirement |
|-------------|------------|----------------|-------------------------------|
| **Critical** | Failure or compromise causes a full or major outage, data breach, or loss of a core product function | Quarterly + on change | Documented exit plan and data-recovery path |
| **Important** | Failure degrades a significant function but does not halt core operations | Semi-annually | Documented fallback or workaround |
| **Standard** | Failure has limited operational impact | Annually | Re-evaluated at contract renewal |

### 2.1 Supplier Register

| Supplier / Service | Function | Criticality | Data Accessed | Security Responsibility Split |
|--------------------|----------|-------------|---------------|-------------------------------|
| **GitHub (`somatechlat/loyallia`)** | Private source repository; deployment source (deploys via git) | Critical | Source code, deployment configuration (no secrets) | GitHub: platform security. Loyallia: access control (SSH keys, 2FA), branch protection, no secrets in repo/history |
| **Hosting provider** | Rental of the production Ubuntu server (compute, network, storage) | Critical | All production data at rest/in transit on the host | Provider: physical, hypervisor, network security. Loyallia: OS hardening, containers, application, data security |
| **Apple Inc. (Apple Wallet / APNs)** | Apple Wallet PKPass issuance and pass update push | Important | Pass payload data; signing certificate held in Vault | Apple: wallet platform security. Loyallia: certificate/key protection, pass data accuracy |
| **Google LLC (Google Wallet / OAuth / FCM)** | Google Wallet passes, Google Sign-In, Android push | Important | Pass payload data; service-account key held in Vault | Google: platform security. Loyallia: service-account key protection, audience validation |
| **Twilio (SMS / Verify OTP)** | SMS delivery and phone-based OTP verification | Important | Customer phone numbers, OTP delivery | Twilio: messaging infrastructure security. Loyallia: API credential management, phone data minimization |
| **Mailjet (email)** | Transactional and marketing email delivery | Important | Recipient email addresses and message content | Mailjet: email infrastructure security. Loyallia: API credential management, recipient data protection |
| **Payment service provider** | Subscription billing and tokenized card payments; signed webhooks | Critical | Payment tokens and billing state (no raw card data) | Provider: cardholder data environment (out of Loyallia scope). Loyallia: secure API integration, token handling, webhook signature verification |
| **WhatsApp platform (self-hosted Baileys bridge)** | WhatsApp Business messaging | Standard | Message content, recipient identifiers | Meta/WhatsApp: platform security. Loyallia: bridge hardening, webhook config, message content protection |
| **Odoo (optional CRM)** | CRM synchronization (when enabled) | Standard | Tenant business contact data | Odoo: platform security. Loyallia: API credential management |
| **AI service provider (ai-agent)** | AI assistant backend | Standard | Prompt/context data (minimized) | Provider: model service security. Loyallia: API key management, prompt/data minimization |
| **Let's Encrypt (ISRG)** | TLS certificate issuance for the production domain | Important | Domain validation only | CA: certificate integrity/validation. Loyallia: key protection on host, renewal automation |

> **Note:** there is no separate backup-storage supplier. Backup archives are stored in the local MinIO bucket `loyallia-backups` **on the production host** supplied by the hosting provider above; there is no off-site copy. This on-server-only storage is a documented, accepted risk (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07).

---

## 3. Supplier Security Requirements

### 3.1 Pre-Engagement Due Diligence

Before onboarding a supplier that will access Loyallia data or be critical to operations, the following must be assessed and documented:

1. **Data classification** of what the supplier will access (Public / Internal / Confidential / Restricted).
2. **Security posture** — the supplier's certifications (e.g., ISO 27001, SOC 2) or equivalent security attestations where available.
3. **Data residency and transfer** — where data is stored/processed and any cross-border transfer implications under LOPDP/GDPR.
4. **Sub-processors** — identification of the supplier's own critical sub-processors where disclosed.
5. **Exit option** — the ability to retrieve/destroy data and transition to an alternative on termination.

### 3.2 Contractual Requirements (A.5.20)

Standard security and data-protection clauses must be present in supplier agreements for Critical and Important suppliers:

- Confidentiality and data-protection obligations (including a Data Processing Addendum where personal data is processed).
- Defined security measures and the right to request evidence of security posture.
- Breach notification obligations and timelines aligned with `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md`.
- Data return/deletion on termination.
- Compliance with applicable law (LOPDP, GDPR where applicable).

> **Current status:** Provider terms of service are accepted at onboarding. Standard security/DPA clauses for Critical suppliers are a **Planned** treatment (see `LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.md` A.5.20, target 2027-06-30).

### 3.3 Credential and Integration Security (A.5.21)

- All supplier credentials (API keys, service-account JSON, signing certificates, tokens) are stored **only in HashiCorp Vault** and injected at runtime.
- Vault writes are SUPER_ADMIN-only, allowlisted, and audited (`backend/apps/tenants/super_admin_api/integration_config.py`).
- Webhooks from suppliers (e.g., payment provider) are **signature-verified** before processing; SSRF protections apply to outbound webhook/URL fetches (see `backend/tests/security/test_webhook_ssrf.py`).
- Integration configuration is tenant- or platform-scoped and follows least privilege.

---

## 4. Ongoing Monitoring and Review (A.5.22)

| Activity | Frequency | Owner | Evidence |
|----------|-----------|-------|----------|
| Review supplier register and criticality | Annually + on change | Operations Lead | Updated register (this document §2.1) |
| Monitor vendor security advisories / status pages for Critical & Important suppliers | Continuous (informal) + on incident | Security Officer | Incident register entries |
| Review supplier access and credentials | Quarterly | Engineering Lead | Vault audit + access review (doc 04 §6) |
| Verify contractual security clauses in force | Annually | compliance | Contract register |
| Re-assess data residency and transfer implications | Annually | compliance | Legal requirements register |
| Validate exit/continuity plan for Critical suppliers | Annually | Operations Lead | Documented exit plan |

Supplier performance and security reviews are recorded and feed the risk register (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md`, risk R-11).

---

## 5. Cloud Services (A.5.23)

Loyallia consumes several cloud/SaaS services. The following rules govern their use:

1. **Data minimization** — only the minimum data necessary is shared with each cloud service.
2. **Credential isolation** — each service has its own credential in Vault; no shared/reused secrets across services.
3. **Separation of environments** — development and production use separate credentials and separate Vault paths (`secret/data/loyallia/development` vs `.../production`), so a dev compromise cannot reach production services.
4. **Continuous availability awareness** — Critical cloud dependencies are covered by supplier monitoring (§4) and continuity planning (`LOYALLIA-DOC-06-BCP-DR-POLICY.md`).
5. **Exit planning** — for each Critical cloud service, a documented exit or data-retrieval option is maintained and reviewed annually.

---

## 6. Supplier Incidents

A security incident at a supplier that affects or may affect Loyallia data or services is handled as a **Third-Party Incident** under `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md`:

1. Detect via vendor advisories, status pages, or monitoring anomalies.
2. Classify severity and assess Loyallia data/service impact.
3. Contain (e.g., rotate affected credentials, disable the integration).
4. Coordinate with the supplier for forensic status and containment.
5. Notify affected tenants/regulators per the incident communication plan if personal data is affected (LOPDP 72-hour rule).
6. Record lessons learned and update the supplier register/risk register.

---

## 7. Roles and Responsibilities

| Role | Responsibility |
|------|----------------|
| **compliance** | Owns this policy; maintains the supplier register and contractual security requirements |
| **Operations Lead** | Supplier operational monitoring, exit/continuity plans, incident coordination |
| **Engineering Lead** | Secure integration, credential handling, supplier access reviews |
| **Security Officer** | Threat/advisory monitoring, security posture assessment, incident security direction |
| **Product Owner** | Approves supplier engagements and policy exceptions |

---

## 8. Exceptions

Exceptions to this policy require a written business justification, a risk assessment, approval by the Product Owner or delegate, and a time-bound expiry. All exceptions are documented and reviewed quarterly.

---

## 9. Related Documents

| Document | Location |
|---|---|
| ISMS Scope Statement | `docs/05-compliance/iso27001/LOYALLIA-DOC-01-ISMS-SCOPE.md` |
| Risk Assessment | `docs/05-compliance/iso27001/LOYALLIA-DOC-02-RISK-ASSESSMENT.md` |
| Statement of Applicability | `docs/05-compliance/iso27001/LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.md` |
| Incident Management Procedure | `docs/05-compliance/iso27001/LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` |
| Cryptography and Key Management Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT.md` |
| Vault secret handling | `backend/common/vault.py` |

---

*End of Document*

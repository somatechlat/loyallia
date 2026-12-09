---
title: "ISMS Scope Statement"
document_id: "LOYALLIA-DOC-01-ISMS-SCOPE.MD"
version: "1.4"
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

Owner: compliance · Version: 1.4 · Review: 2026-12-09 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-01-ISMS-SCOPE.MD |
| **Title** | ISMS Scope Statement |
| **Version** | 1.4 |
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
| **Location** | `docs/05-compliance/iso27001/LOYALLIA-DOC-01-ISMS-SCOPE.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-09-30 | Engineering Lead | Removed marketing filler wording; tightened technical prose |
| 1.2 | 2026-12-08 | compliance | Synchronized technology, location, and dependency sections with the production system (Django Ninja API, PostgreSQL 17.4 + replica + PgBouncer, Redis 7.4 + Sentinel, Vault 1.19, MinIO, nginx TLS, Prometheus/Grafana/Loki/Alertmanager, Celery workers, WhatsApp bridge, single-server production host); corrected Annex A references to ISO/IEC 27001:2022 numbering |
| 1.3 | 2026-12-08 | Engineering Lead | Genericized the offsite backup storage provider name in the supplier register (owner directive: no third-party brand names in the repository). (Historical: the offsite backup tier this entry concerns no longer exists — removed 2026-12-09, see 1.4.) |
| 1.4 | 2026-12-09 | compliance | Aligned backup/DR statements with the single-method reality; recorded on-server-only backup as a documented risk. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Engineering Lead | Reviewer | Maintains technical accuracy |
| Product Owner | Approver | Business validation |
| Security Officer | Reviewer | Security requirements validation |
| QA Lead | Reviewer | Quality assurance validation |
| compliance | Owner | Maintains document |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-RULES-001 | Loyallia Agent Rules And Coding Standards | Reference |
| LOYALLIA-AGENTS-001 | Loyallia Agent Instructions | Reference |
| LOYALLIA-DOC-02-RISK-ASSESSMENT | Risk Assessment and Risk Treatment Plan | Derived from this scope |
| LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY | Statement of Applicability | Control selection for this scope |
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
| compliance | — | — | 2026-12-08 | Re-baseline approved |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-09-16 | Engineering Lead | Initial ISO controls added |
| Approved | 2026-09-16 | Engineering Lead | Document approved for use |
| Approved | 2026-12-08 | compliance | Re-baseline: scope synchronized to production system |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

# ISMS Scope Statement

## Information Security Management System (ISMS) — Loyallia

---

**Historical document ID:** LOY-ISMS-001 (superseded by the DOCUMENT CONTROL block above).

---

## Table of Contents

1. [Purpose](#1-purpose)
2. [Organization and Its Context](#2-organization-and-its-context)
3. [Internal and External Issues Relevant to ISMS](#3-internal-and-external-issues-relevant-to-isms)
4. [Needs and Expectations of Interested Parties](#4-needs-and-expectations-of-interested-parties)
5. [Scope Boundaries](#5-scope-boundaries)
   - 5.1 [Inclusions](#51-inclusions)
   - 5.2 [Exclusions](#52-exclusions)
6. [Technologies, Processes, and Locations in Scope](#6-technologies-processes-and-locations-in-scope)
   - 6.1 [Technologies](#61-technologies)
   - 6.2 [Processes](#62-processes)
   - 6.3 [Locations](#63-locations)
7. [Interfaces and Dependencies with Other Organizations](#7-interfaces-and-dependencies-with-other-organizations)
8. [Applicable Controls Reference](#8-applicable-controls-reference)
9. [Approval](#9-approval)

---

## 1. Purpose

This document defines the scope and boundaries of the Information Security Management System (ISMS) for **Loyallia**, in accordance with ISO/IEC 27001:2022, Clause 4.3. The ISMS scope statement establishes the foundation for identifying risks, implementing controls, and ensuring the confidentiality, integrity, and availability of information assets across all business operations, technology platforms, and interested-party interactions.

Loyallia operates as a Software-as-a-Service (SaaS) loyalty and rewards platform serving small and medium-sized businesses (SMBs), primarily in Ecuador, providing customer loyalty programs, digital customer engagement, transaction processing, and Apple Wallet / Google Wallet digital pass services.

---

## 2. Organization and Its Context

### 2.1 Organizational Overview

Loyallia is a technology company headquartered in Ecuador that delivers a cloud-native loyalty platform enabling SMBs to design, deploy, and manage customer loyalty programs. The platform supports multi-tenant architecture, allowing multiple business clients (tenants) to operate isolated loyalty environments under a shared infrastructure.

**Primary Business Activities:**
- Development, deployment, and maintenance of the Loyallia SaaS platform
- Customer enrollment and identity management for end consumers (including customer portal accounts)
- Transaction processing and reward allocation (stamps, cashback, multipass, gift balances, referrals)
- Digital wallet pass issuance and management (Apple Wallet PKPass, Google Wallet)
- Multi-channel customer notification services (email, SMS, push, WhatsApp)
- Subscription billing and payment gateway integration (tokenized card data only)
- Business intelligence and analytics for tenant organizations

### 2.2 Strategic Context

The organization operates in an environment where protection of personal data and customer transactional data is critical. Raw payment card data is never stored by Loyallia; card payments are handled exclusively through a payment service provider using tokenization. Loyallia's competitive position depends on maintaining trust with both business tenants and their end customers, requiring disciplined information security governance and operational practices.

**Regulatory and Legal Context:**
- Ecuadorian data protection regulations (Ley Orgánica de Protección de Datos Personales — LOPDP)
- GDPR obligations where EU-resident data subjects are served
- Payment card industry obligations flow to the payment service provider (Loyallia handles tokens only, not raw card data)
- International data transfer considerations for cloud-hosted services and third-party integrations

---

## 3. Internal and External Issues Relevant to ISMS

### 3.1 Internal Issues

| Issue | Description | ISMS Relevance |
|-------|-------------|----------------|
| **Multi-tenancy architecture** | Shared infrastructure serving multiple independent business tenants | Requires strict tenant isolation, access controls, and data segregation (A.5.15, A.8.3, A.8.22) |
| **Rapid feature development** | Agile development cycles with frequent deployments from the GitHub repository | Necessitates secure SDLC practices, automated testing, and change management (A.8.25, A.8.28, A.8.32) |
| **Remote development team** | Distributed workforce accessing source code and infrastructure | Requires secure remote access, endpoint protection, and identity verification (A.6.7, A.7.9, A.8.1) |
| **Key personnel dependency** | Concentration of security and infrastructure knowledge in limited roles | Demands knowledge documentation, cross-training, and succession planning (A.5.37, A.6.5) |
| **Technology stack complexity** | Heterogeneous environment: PostgreSQL, Redis, MinIO, Vault, Celery, monitoring stack | Requires asset inventory and vulnerability management (A.5.9, A.8.8) |
| **Customer data volume** | Large and growing repositories of personal and transactional data | Demands data classification, encryption, and lifecycle management (A.5.12, A.8.10, A.8.24) |
| **Single production host** | Production runs on one Ubuntu server (4 vCPU / 31 GB RAM) under Docker Compose | Concentration risk driving backup, redundancy, and DR requirements (A.5.29, A.5.30, A.8.13, A.8.14) |

### 3.2 External Issues

| Issue | Description | ISMS Relevance |
|-------|-------------|----------------|
| **Evolving threat landscape** | Increasing sophistication of cyber attacks targeting SaaS platforms | Requires continuous threat monitoring, incident response capability, and security awareness (A.5.7, A.5.24, A.8.16) |
| **Third-party dependencies** | Reliance on external providers (GitHub, hosting, Twilio, Mailjet, Apple, Google, payment gateway) | Demands supplier security management, contractual security requirements, and monitoring (A.5.19–A.5.22, A.5.23) |
| **Regulatory evolution** | Changing data protection and financial regulations in Ecuador and target markets | Requires regulatory monitoring, compliance assessments, and policy updates (A.5.31, A.5.36) |
| **Customer security expectations** | Business tenants and consumers expect enterprise-grade security | Necessitates transparency, security practices, and contractual commitments (A.5.34, A.5.37) |
| **Wallet platform requirements** | Apple and Google wallet platform programs impose certificate, identity, and API security mandates | Demands specialized credential management for pass signing (A.8.24, A.5.23) |
| **Hosting provider shared responsibility** | Production server is rented infrastructure; physical and hypervisor security are provider-managed | Requires clear delineation of security responsibilities and monitoring (A.5.23, A.7.1) |

---

## 4. Needs and Expectations of Interested Parties

### 4.1 Interested Parties Analysis

| Interested Party | Needs and Expectations | Relevant ISMS Considerations |
|------------------|------------------------|------------------------------|
| **Business Owners** | Secure platform for customer data; business continuity; compliance with regulations | Availability, integrity, confidentiality of tenant data (A.5.29, A.5.30, A.8.13) |
| **Business Managers (OWNER/MANAGER)** | Reliable access to analytics; secure user management; protection of customer lists and transaction histories | Access control, data segregation, audit logging (A.5.15, A.5.18, A.8.15) |
| **Business Staff (STAFF)** | Easy-to-use, secure tools; clear data handling procedures; protection against fraud | User training, secure configurations, role restrictions (A.6.3, A.8.3) |
| **End Customers** | Protection of personal data; secure transactions; privacy rights; transparent data usage | Privacy by design, consent management, data subject rights, encryption (A.5.34, A.8.24) |
| **Platform Super Administrators** | Security oversight; incident visibility; governance tools | Monitoring, reporting, privileged access management (A.8.2, A.8.16) |
| **Development Team** | Secure development environment; clear security requirements; vulnerability management | Secure SDLC, code review, security test suites (A.8.25, A.8.28, A.8.29) |
| **Operations Team** | Infrastructure monitoring; automated alerting; disaster recovery capabilities | System monitoring, backup, recovery procedures (A.8.13, A.8.15, A.8.16) |
| **Payment Service Provider** | Secure API integration; fraud prevention; tokenized payment flows | Encryption, access logs, webhook signature verification (A.8.20, A.8.24) |
| **Regulatory Bodies (LOPDP authority)** | Compliance with data protection laws; incident reporting; audit cooperation | Legal compliance, documentation, audit trails (A.5.31, A.5.33) |
| **Shareholders/Investors** | Risk management; business resilience; reputation protection | Governance, business continuity, risk treatment (A.5.35, A.5.29) |

---

## 5. Scope Boundaries

### 5.1 Inclusions

The ISMS covers all activities, processes, technologies, and personnel involved in the development, operation, and support of the Loyallia SaaS platform, including:

1. **Platform Development and Maintenance**
   - Source code development, testing, and deployment (GitHub repository `somatechlat/loyallia`, deploys via git)
   - Version control and configuration management
   - Security patching and vulnerability remediation

2. **Infrastructure and Operations**
   - Production environment (single Ubuntu server, Docker Compose service stack) and development environments
   - Container runtime security and configuration management
   - Database administration (PostgreSQL 17.4 primary + streaming replica, PgBouncer) and data storage (MinIO)
   - Network security and traffic management (nginx TLS termination)
   - Secrets management (HashiCorp Vault)
   - Backup, recovery, and disaster recovery operations

3. **Data Protection and Privacy**
   - Collection, processing, storage, and deletion of personal data
   - Customer enrollment data and profile management
   - Transaction and reward data handling
   - Digital wallet pass data and signing credentials
   - Analytics and reporting data

4. **Identity and Access Management**
   - Tenant administration and user provisioning (roles: superadmin, owner, staff; customer portal accounts)
   - Authentication and authorization mechanisms (JWT with refresh tokens, OTP, Google OAuth)
   - Privileged access management for infrastructure (Vault, production host)
   - Customer identity verification processes

5. **Third-Party Integration Management**
   - Payment gateway integration (tokenized payments)
   - Communication service providers (Twilio SMS/OTP, Mailjet email, WhatsApp bridge)
   - Digital wallet platforms (Apple Wallet, Google Wallet)
   - Source control and deployment source (GitHub), hosting provider

6. **Security Governance and Management**
   - Information security policies, procedures, and standards (`docs/05-compliance/`)
   - Risk assessment and treatment activities
   - Security awareness and training programs
   - Incident detection, response, and recovery
   - Internal audits and management reviews

### 5.2 Exclusions

The following are explicitly excluded from the ISMS scope:

1. **End-User Devices**
   - Personal computers, mobile devices, and tablets belonging to business staff or end customers used to access the platform. Security of these devices remains the responsibility of the respective owners.

2. **Tenant Business Processes**
   - Business processes and physical security measures implemented by Loyallia's tenants at their physical locations (e.g., in-store procedures, staff training, physical access controls).

3. **Third-Party Provider Infrastructure**
   - The underlying physical infrastructure of hosting and SaaS providers (data center physical security, hypervisor-level controls) managed entirely by the respective providers under their own security programs. Loyallia's responsibility is limited to secure configuration and use of provided services.

4. **Non-Platform Corporate Functions**
   - Administrative functions not directly related to the platform, such as general accounting and facilities management, unless they impact information security of the in-scope assets.

5. **Development of Unrelated Products**
   - Any software development or technology services not part of the Loyallia loyalty platform offering.

---

## 6. Technologies, Processes, and Locations in Scope

### 6.1 Technologies

| Category | Technologies in Scope |
|----------|----------------------|
| **Backend Application** | Django 5 + Django Ninja API (Python 3.13, Gunicorn), Django ORM, Celery 5 workers (queues: default, pass, push) and Celery beat scheduler |
| **Frontend Application** | Next.js 14 (React 18, TypeScript, Tailwind CSS, standalone output), scanner PWA, customer portal |
| **Database Systems** | PostgreSQL 17.4 (primary + asynchronous streaming replica), PgBouncer (transaction pooling), Redis 7.4 (cache, Celery broker, rate-limit counters) + Redis Sentinel |
| **Object Storage** | MinIO (S3-compatible: wallet passes, media assets, backup archives) |
| **Secrets Management** | HashiCorp Vault 1.19 (KV v2 — all secrets, including Apple pass signing certificates and Google service account) |
| **Containerization** | Docker, Docker Compose (service stack: postgres, postgres-replica, pgbouncer, redis, redis-sentinel, minio, api, web, celery workers, flower, whatsapp-bridge, vault, prometheus, grafana, loki, alertmanager, ai-agent, init containers) |
| **Reverse Proxy / TLS** | nginx (host-level, HTTPS only, TLS 1.2/1.3, Let's Encrypt certificates for the production domain) |
| **Monitoring & Logging** | Prometheus 3.3, Grafana 12, Loki 3.5, Alertmanager 0.28; optional Sentry error tracking (PII-safe configuration) |
| **Development Tools** | Git / GitHub (`somatechlat/loyallia`), ruff, pyright, pytest, Vitest, Playwright |
| **Communication APIs** | Mailjet API (email), Twilio API (SMS, Twilio Verify OTP), WhatsApp bridge (Baileys, self-hosted), Apple Push Notification service (APNs), Firebase Cloud Messaging (FCM) |
| **Payment & Billing** | Payment gateway integration (provider and API credentials configured via Vault; tokenized card data only) |
| **Wallet Platforms** | Apple Wallet (PKPass generation, PKCS#7 signing, optional NFC), Google Wallet API (service-account signed JWTs) |
| **Business Integrations** | Odoo CRM integration (optional; credentials via Vault), AI assistant service (ai-agent) |

### 6.2 Processes

| Process Category | Processes in Scope |
|------------------|-------------------|
| **Customer Enrollment** | Registration, identity verification, profile creation, consent management |
| **Transaction Processing** | Point/stamp accumulation, redemption, balance updates, transaction logging, idempotency handling |
| **Reward Management** | Campaign creation, reward allocation, coupon redemption, referral tracking |
| **Wallet Pass Lifecycle** | Pass generation, distribution, updates, revocation, Apple/Google push updates, NFC enablement |
| **Notification Delivery** | Email campaigns (Mailjet), SMS (Twilio), push notifications, WhatsApp messaging (bridge) |
| **Payment Processing** | Subscription billing, payment collection via tokenized gateway integration, webhook handling |
| **Tenant Onboarding** | Account provisioning, configuration, plan assignment, data segregation setup |
| **User Access Management** | Authentication, authorization, password management, OTP verification, lockout handling |
| **Data Management** | Backup, archival, retention, secure deletion, data subject request handling |
| **Security Operations** | Vulnerability management, patch management, security monitoring, incident response |
| **Change Management** | Software releases (git-based deploys), infrastructure changes, configuration updates |
| **Business Continuity** | Disaster recovery execution, failover procedures, data restoration |

### 6.3 Locations

| Location Type | Description | Scope Relevance |
|---------------|-------------|-----------------|
| **Production Environment** | Single Ubuntu server (4 vCPU / 31 GB RAM) rented from a hosting provider; entire service stack runs under Docker Compose behind host-level nginx | All production data processing and storage |
| **Backup Storage (on-server)** | Local MinIO bucket `loyallia-backups` on the production host holding the daily backup archives. No off-site / off-server / geographically separate copy exists — a documented, accepted risk (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07) | Business continuity and disaster recovery |
| **Development and Test Environments** | Docker Compose environments on engineers' local machines (separate Vault path and database) | Secure development lifecycle, pre-production validation |
| **Remote Workforce Locations** | Home offices and co-working spaces of development and operations personnel | Secure remote access, endpoint security |

---

## 7. Interfaces and Dependencies with Other Organizations

### 7.1 Critical External Dependencies

| Organization / Service | Interface Description | Dependency Type | Security Responsibility |
|------------------------|----------------------|-----------------|------------------------|
| **Hosting provider** | Rental of the production Ubuntu server (compute, network, storage) | Critical operational dependency | Provider: physical and hypervisor security. Loyallia: OS, containers, application, and data security |
| **GitHub (somatechlat/loyallia)** | Private source code repository; deployment source (deploys via git) | Critical operational dependency | GitHub: platform security. Loyallia: access control (SSH keys, 2FA), no secrets in repository |
| **Apple Inc.** | Apple Wallet pass generation, distribution, APNs push services | Product feature dependency | Apple: wallet platform security. Loyallia: secure certificate management (Vault), pass data accuracy |
| **Google LLC** | Google Wallet API, Google OAuth, FCM push services | Product feature dependency | Google: platform security. Loyallia: service-account credential management (Vault) |
| **Twilio** | SMS messaging and Twilio Verify OTP | Operational dependency | Twilio: messaging infrastructure security. Loyallia: API credential management, phone data protection |
| **Mailjet** | Transactional and marketing email delivery | Operational dependency | Mailjet: email infrastructure security. Loyallia: API credential management, recipient data protection |
| **WhatsApp platform (via self-hosted bridge)** | WhatsApp Business messaging via the Baileys bridge service | Communication channel dependency | Meta/WhatsApp: platform security. Loyallia: bridge hardening, webhook configuration, message content protection |
| **Payment service provider** | Subscription billing, tokenized card payments, signed webhooks | Critical business dependency | Provider: cardholder data environment. Loyallia: secure API integration, token handling, no raw card storage |
| **Let's Encrypt (ISRG)** | TLS certificate issuance for the production domain | Security dependency | CA: certificate integrity and validation. Loyallia: key protection on host, renewal automation |
| **Odoo S.A. (optional)** | CRM integration | Optional business dependency | Odoo: platform security. Loyallia: API credential management |
| **AI service provider** | AI assistant backend (ai-agent service) | Optional feature dependency | Provider: model service security. Loyallia: API key management, prompt/data minimization |

> **Note:** backup archives are stored in the local MinIO bucket `loyallia-backups` **on the production host itself**. There is no external backup storage provider and no off-site copy: loss of the host endangers the backups together with the data — a documented, accepted risk (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07).

### 7.2 Interface Management

All interfaces with external organizations are governed by:
- **Supplier register and risk classification** maintained in `docs/05-compliance/iso27001/LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT.md`
- **Credential isolation**: every third-party credential is stored exclusively in HashiCorp Vault (never in code, configuration files, or Git)
- **Monitoring of third-party security incidents** and vendor advisories with escalation per the Incident Management Procedure
- **Defined escalation paths** for security-related incidents or breaches
- **Review** of security requirements against evolving threats and standards

---

## 8. Applicable Controls Reference

The following ISO/IEC 27001:2022 Annex A control themes are applicable within the defined scope. The complete control-by-control register is maintained in `LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.md` (93/93 controls documented).

| Control Theme | Applicability to ISMS Scope |
|---------------|----------------------------|
| **A.5 Organizational Controls (37)** | Largely applicable — governance, risk management, supplier management, incident management, continuity, and compliance |
| **A.6 People Controls (8)** | Applicable — screening, terms of employment, awareness training, and termination procedures for all personnel with access to in-scope assets |
| **A.7 Physical Controls (14)** | Partially applicable — physical security of the rented infrastructure is provider-managed; controls apply to off-premises equipment and storage media held by personnel |
| **A.8 Technological Controls (34)** | Largely applicable — technical controls for information systems, networks, applications, and data protection within the scope |

### Key Applicable Controls (Selected)

| Control | Title | Relevance |
|---------|-------|-----------|
| A.5.1 | Policies for information security | Governance framework for the ISMS |
| A.5.7 | Threat intelligence | Monitoring external threats to SaaS platforms |
| A.5.9 | Inventory of information and other associated assets | Asset management for all platform components |
| A.5.15 | Access control | Multi-tenant access segregation |
| A.5.18 | Access rights | Provisioning and review of user permissions |
| A.5.19 | Information security in supplier relationships | Third-party supplier management (GitHub, hosting, Twilio, Mailjet, Apple, Google, payment gateway) |
| A.5.23 | Information security for use of cloud services | SaaS integrations (GitHub, Twilio, Mailjet, Apple, Google, payment gateway); self-hosted Vault and MinIO |
| A.5.24 | Information security incident management planning and preparation | Incident response readiness |
| A.5.29 | Information security during disruption | Security posture maintained during outages and recovery |
| A.5.30 | ICT readiness for business continuity | Disaster recovery capability |
| A.5.31 | Legal, statutory, regulatory and contractual requirements | Compliance with LOPDP and applicable regulations |
| A.5.33 | Protection of records | Audit logs and evidence preservation |
| A.5.34 | Privacy and protection of PII | Customer personal data protection |
| A.5.36 | Compliance with policies, rules and standards for information security | Internal compliance monitoring |
| A.5.37 | Documented operating procedures | Runbooks in `docs/04-runbooks/` |
| A.6.3 | Information security awareness, education and training | Security training for all personnel |
| A.8.5 | Secure authentication | JWT, OTP, password policy, account lockout |
| A.8.8 | Management of technical vulnerabilities | Vulnerability management and remediation |
| A.8.13 | Information backup | Backup and recovery procedures |
| A.8.14 | Redundancy of information processing facilities | Replica, Sentinel, and failover procedures |
| A.8.15 | Logging | Security event and audit logging |
| A.8.16 | Monitoring activities | Prometheus/Grafana/Loki/Alertmanager monitoring |
| A.8.24 | Use of cryptography | Encryption of data at rest and in transit, key management |
| A.8.25 | Secure development life cycle | Secure software development practices |
| A.8.28 | Secure coding | Code review and secure programming standards |

---

## 9. Approval

This ISMS Scope Statement has been reviewed and approved by the following authorized personnel:

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Author | compliance | _________________________ | 2026-12-08 |
| Approver | Product Owner | _________________________ | 2026-12-08 |

---

## Related Documents

| Document ID | Document Title | Relationship |
|-------------|---------------|--------------|
| LOYALLIA-DOC-02-RISK-ASSESSMENT | Risk Assessment and Risk Treatment Plan | Risk identification and treatment within scope |
| LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY | Statement of Applicability | Detailed control applicability and justification |
| LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY | Access Control Policy | Access management within scope |
| LOYALLIA-DOC-05-INCIDENT-MANAGEMENT | Incident Management Procedure | Incident handling within scope |
| LOYALLIA-DOC-06-BCP-DR-POLICY | Business Continuity and Disaster Recovery Policy | Continuity within scope |
| LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT | Supplier and Service Management Policy | External dependencies within scope |
| LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY | Secure Development Policy | Development processes within scope |
| LOYALLIA-DOC-09-LOGGING-MONITORING-POLICY | Logging and Monitoring Policy | Security operations within scope |
| LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT | Cryptography and Key Management Policy | Cryptographic controls within scope |

---

*End of Document*

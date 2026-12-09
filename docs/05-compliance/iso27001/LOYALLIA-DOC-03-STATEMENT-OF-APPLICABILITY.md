---
title: "Loyallia — Statement of Applicability (SoA)"
document_id: "LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.MD"
version: "1.3"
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

Owner: compliance · Version: 1.3 · Review: 2026-12-09 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.MD |
| **Title** | Loyallia — Statement of Applicability (SoA) |
| **Version** | 1.3 |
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
| **Location** | `docs/05-compliance/iso27001/LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-09-30 | Engineering Lead | Removed marketing filler wording; tightened technical prose |
| 1.2 | 2026-12-08 | compliance | Extended to the complete ISO/IEC 27001:2022 Annex A register (93/93 controls, correct 2022 numbering and titles); every control carries applicability, justification, implementation status, and an evidence pointer verified against the code base and documentation set |
| 1.3 | 2026-12-09 | compliance | Aligned backup/DR statements with the single-method reality; recorded on-server-only backup as a documented risk. |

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
| LOYALLIA-DOC-01-ISMS-SCOPE | ISMS Scope Statement | Scope for this SoA |
| LOYALLIA-DOC-02-RISK-ASSESSMENT | Risk Assessment and Risk Treatment Plan | Risks driving control selection |
| LOYALLIA-DOC-COMPLIANCE_CHECKLIST | Production Compliance Checklist | Evidence of compliance testing |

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
| compliance | — | — | 2026-12-08 | Re-baseline approved (93/93 controls) |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-09-16 | Engineering Lead | Initial ISO controls added |
| Approved | 2026-09-16 | Engineering Lead | Document approved for use |
| Approved | 2026-12-08 | compliance | Re-baseline: full 93-control register with verified evidence pointers |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

# Loyallia — Statement of Applicability (SoA)

**Clause Reference:** ISO/IEC 27001:2022, Clause 6.1.3 — Statement of Applicability

---

## 1. Document Purpose

This Statement of Applicability (SoA) defines which controls from ISO/IEC 27001:2022 Annex A are applicable to the Loyallia information security management system (ISMS), the justification for inclusion or exclusion, the implementation status of each control, and references to evidence.

**Status vocabulary:** `Implemented` (control in force with verifiable evidence) · `Partially` (control in force but incomplete or without automated/exercised evidence) · `Planned` (control selected; implementation scheduled) · `Not applicable` (control excluded with justification).

### Scope
- **Organization:** Loyallia (SaaS loyalty platform provider)
- **Systems:** Django Ninja API, Next.js web dashboard, PostgreSQL 17.4 (+ replica, PgBouncer), Redis 7.4 (+ Sentinel), MinIO, HashiCorp Vault 1.19, Docker Compose stack, nginx TLS, Prometheus/Grafana/Loki/Alertmanager
- **Data:** Customer PII, tenant business data, subscription billing data (tokenized payments), authentication credentials, digital wallet passes, audit logs
- **Locations:** Production host (hosting provider, Ubuntu server) — backup archives are stored on-server in the local MinIO bucket `loyallia-backups` (no off-site copy), development environments on local workstations
- **Personnel:** Engineering team, platform administrators, customer support, third-party suppliers

### Excluded from Scope
- Physical security of customer premises (tenant-owned retail locations)
- End-user mobile devices (customer phones, staff scanner devices)
- Third-party payment provider internal security (shared responsibility; tokens only on Loyallia side)

---

## 2. Risk Assessment Summary

Risk assessment detail is maintained in `LOYALLIA-DOC-02-RISK-ASSESSMENT.md`. The high-priority risks driving control selection are:

| Risk ID | Risk Description | Risk Level |
|---------|------------------|------------|
| R-01 | Vault compromise / secret exfiltration (all credentials, pass signing keys) | High |
| R-03 | JWT signing key compromise → account takeover | High |
| R-04 | Tenant isolation failure exposing cross-tenant data | High |
| R-05 | Production server compromise | High |
| R-07 | Data loss / corruption without verified recovery | High |
| R-08 | Extended outage of the single production host | High |
| R-02 | Wallet signing credential leakage → pass forgery | Medium |
| R-09 | Insider abuse of privileged access | Medium |
| R-10 | Supply chain / dependency vulnerability | Medium |
| R-12 / R-13 / R-14 | Retention and PII-handling compliance gaps | Medium |

---

## 3. Statement of Applicability — Control Register (93/93)

### A.5 Organizational Controls (37)

| Control | Title | Applicable | Justification | Status | Evidence / Reference |
|---------|-------|:----------:|---------------|:------:|----------------------|
| **5.1** | **Policies for information security** | Yes | Loyallia processes PII and operates a multi-tenant SaaS; formal policies establish management direction. | Implemented | `docs/05-compliance/iso27001/` (docs 01–10), `LOYALLIA-DOC-COMPLIANCE_CHECKLIST.md`, `rules.md` / `AGENTS.md` |
| **5.2** | **Information security roles and responsibilities** | Yes | Platform roles (superadmin/owner/staff, customer portal) and security responsibilities must be defined and enforced. | Implemented | `backend/common/permissions.py` (RBAC decorators), `backend/apps/authentication/models.py` (UserRole), `LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY.md` |
| **5.3** | **Segregation of duties** | Yes | Superadmin functions separated from tenant functions; deployment access separated from application runtime credentials; Vault writes are allowlisted and audited. | Partially | `apps/tenants/super_admin_api/` (separate namespace), `apps/tenants/super_admin_api/integration_config.py` (allowlisted Vault writes), factory reset OTP gate. **Planned:** formal segregation-of-duties matrix. |
| **5.4** | **Management responsibilities** | Yes | Management must ensure personnel apply security policies. | Planned | **Planned:** management responsibility statement and security awareness programme. |
| **5.5** | **Contact with authorities** | Yes | LOPDP breach notification obligations require a defined channel to the data protection authority. | Partially | `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` §8.3 (regulator notification within 72 h via DPO/Legal). **Planned:** standing contact registration with the authority. |
| **5.6** | **Contact with special interest groups** | No | Small SaaS provider; no ISAC or special-interest group membership is required by the current risk profile. | Not applicable | Exclusion justified in `LOYALLIA-DOC-03` §5; revisit as organization scales. |
| **5.7** | **Threat intelligence** | Yes | SaaS handling PII and payment tokens requires threat awareness. | Partially | Vendor advisories and CVE monitoring (informal), Prometheus/Loki anomaly monitoring (`deploy/alerts/`). **Planned:** dedicated threat intelligence feed subscription. |
| **5.8** | **Information security in project management** | Yes | Security must be integrated into the development lifecycle. | Partially | `LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY.md` (security requirements and gates per change), security test suites in the mandatory gate. **Planned:** per-feature security sign-off records. |
| **5.9** | **Inventory of information and other associated assets** | Yes | Asset management required for all platform components and data stores. | Partially | Asset register in `LOYALLIA-DOC-02-RISK-ASSESSMENT.md` §2 (AST-01–AST-10). **Planned:** standalone live asset register with owners. |
| **5.10** | **Acceptable use of information and other associated assets** | Yes | Personnel and tenant use of assets must be governed. | Partially | `AGENTS.md` / `rules.md` (engineering conduct, secrets handling), `frontend/src/app/legal/terms/` (tenant terms). **Planned:** internal staff acceptable-use policy covering devices and data. |
| **5.11** | **Return of assets** | Yes | Assets must be returned on termination or role change. | Planned | **Planned:** offboarding checklist with asset return verification (see A.6.5). |
| **5.12** | **Classification of information** | Yes | PII, secrets, wallet credentials, and tenant data require classification. | Planned | Handling requirements documented ad hoc per policy (e.g., doc 10 restricts key material). **Planned:** formal data classification scheme (Public/Internal/Confidential/Restricted). |
| **5.13** | **Labelling of information** | Yes | Classification requires labeling to drive handling. | Planned | **Planned:** labeling standard for repositories, exports, and documents. |
| **5.14** | **Information transfer** | Yes | Data transfer to tenants, customers, and third parties must be protected. | Implemented | nginx HTTPS-only (TLS 1.2/1.3) `deploy/rewards.loyallia.com.conf`; HMAC-signed QR tokens (`pass_engine/qr_generator.py`); payment webhook signature verification; OWNER-only CSV/ZIP exports with CSV-injection sanitization |
| **5.15** | **Access control** | Yes | Multi-tenant SaaS requires formal access control governing all logical access. | Implemented | `LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY.md`; `backend/common/permissions.py`; `backend/apps/tenants/middleware.py` (tenant resolution from JWT) |
| **5.16** | **Identity management** | Yes | Identity lifecycle for staff, superadmins, and customer portal accounts. | Implemented | `backend/apps/authentication/models.py` (User, invitations, email/phone verification, lockout), customer portal accounts (`customers/models.py` CustomerPortalAccount) |
| **5.17** | **Authentication information** | Yes | Passwords and credential secrets must be issued and handled securely. | Implemented | Argon2 hashing (`settings/base.py` PASSWORD_HASHERS), 12-char minimum enforced in schemas + Django validators (`test_password_policy.py`), hashed refresh tokens, Argon2-hashed security PINs, secrets in Vault |
| **5.18** | **Access rights** | Yes | Access must be granted, reviewed, and removed in line with policy. | Partially | RBAC role assignment on invitation (`docs 04` §3); `is_active` deactivation; refresh-token revocation. **Planned:** evidenced execution of quarterly access reviews (defined in doc 04 §6). |
| **5.19** | **Information security in supplier relationships** | Yes | Critical dependence on GitHub, hosting, Twilio, Mailjet, Apple, Google, payment gateway. | Partially | `LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT.md` (supplier register, criticality, security expectations). **Planned:** signed security addenda for critical suppliers. |
| **5.20** | **Addressing information security within supplier agreements** | Yes | Security requirements must be contractually defined with suppliers. | Planned | Provider terms of service accepted at onboarding. **Planned:** standard security/DPAs clauses in supplier agreements. |
| **5.21** | **Managing information security in the ICT supply chain** | Yes | Dependency and image supply chain affects the platform. | Planned | **Planned:** SBOM generation, dependency pinning policy, container image provenance controls (links to A.8.8 treatment). |
| **5.22** | **Monitoring, review and change management of supplier services** | Yes | Critical suppliers require ongoing security monitoring. | Partially | Vendor advisories/status pages monitored; third-party incident handling in `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` §8.3. **Planned:** quarterly supplier review cycle. |
| **5.23** | **Information security for use of cloud services** | Yes | GitHub and the SaaS integrations (Twilio, Mailjet, Apple, Google, payment gateway) are cloud services; Vault and MinIO are self-hosted on the production host. | Partially | `LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT.md` (usage rules per service); Vault-only secret handling (`common/vault.py`). **Planned:** documented exit/continuity plans per cloud service. |
| **5.24** | **Information security incident management planning and preparation** | Yes | Incident response required for security events and LOPDP breach notification. | Implemented | `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md`; alerting pipeline (`deploy/alerts/`, Alertmanager); on-call escalation (`docs/04-runbooks/LOYALLIA-DOC-ESCALATION.md`) |
| **5.25** | **Assessment and decision on information security events** | Yes | Events must be classified and decisions documented. | Implemented | `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` §4 (severity matrix, decision tree), §6.4 (triage) |
| **5.26** | **Response to information security incidents** | Yes | Incident response must be executed consistently. | Implemented | `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` §7 (containment/eradication/recovery), §11 (escalation matrix) |
| **5.27** | **Learning from information security incidents** | Yes | Post-incident analysis drives improvement. | Partially | Post-incident review defined in `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` §10 (CAPA with time-bound closure). **Planned:** lessons-learned repository and trend reporting. |
| **5.28** | **Collection of evidence** | Yes | Evidence must be admissible and preserved for investigation. | Partially | Immutable audit log (`apps/audit/models.py` blocks update/delete); evidence types and chain-of-custody procedure in `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` §9. **Planned:** provisioned encrypted forensic evidence store. |
| **5.29** | **Information security during disruption** | Yes | Security posture must be maintained during outages and recovery. | Implemented | `LOYALLIA-DOC-06-BCP-DR-POLICY.md` §4.3 (ransomware/cyber-attack posture: clean restores, credential rotation), §8 (return-to-normal security criteria) |
| **5.30** | **ICT readiness for business continuity** | Yes | RTO/RPO objectives require tested recovery capability. | Partially | `LOYALLIA-DOC-06-BCP-DR-POLICY.md` (RTO ≤ 4 h / RPO ≤ 24 h); single-method backup and restore automation (`backend/apps/backup/` — daily `run_full_backup` → local MinIO `loyallia-backups`, `verify_backup`, SUPER_ADMIN restore API `POST /api/v1/admin/backups/{id}/restore/`, documented manual break-glass restore); DR runbook (`docs/04-runbooks/LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md`). **Gap:** backups are stored on the same server — no off-site copy (accepted risk, `LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07). **Planned:** completed quarterly drill evidence. |
| **5.31** | **Legal, statutory, regulatory and contractual requirements** | Yes | LOPDP (Ecuador), GDPR where applicable, contractual SLAs. | Partially | `LOYALLIA-DOC-COMPLIANCE_CHECKLIST.md` (LOPDP/GDPR register); privacy policy and terms (`frontend/src/app/legal/`). **Planned:** formal legal requirements register with owners. |
| **5.32** | **Intellectual property rights** | Yes | Source code, branding, and wallet certificates are IP requiring protection. | Implemented | Private GitHub repository `somatechlat/loyallia`; wallet credentials held in Vault (`docs/08-references/LOYALLIA-DOC-WALLET_CREDENTIALS_SETUP.md`); copyright notices in source |
| **5.33** | **Protection of records** | Yes | Audit logs and business records must be retained and protected (7-year audit retention). | Partially | Immutable audit trail (`backend/apps/audit/models.py`); backup archives in MinIO (optional GPG archive encryption). **Gaps:** automated 7-year retention enforcement (archival/purge) not implemented (checklist DR-01); backups are on-server only (R-07). |
| **5.34** | **Privacy and protection of PII** | Yes | Core business requirement — customer PII under LOPDP/GDPR. | Partially | Privacy policy; data subject endpoints (export `tenants/privacy/data-export/`, deletion `DELETE /customers/{id}/`); tenant isolation. **Planned:** ROPA and DPIA (checklist G-03/G-07). |
| **5.35** | **Independent review of information security** | Yes | Periodic independent review validates control effectiveness. | Planned | **Planned:** annual external penetration test and internal audit programme. |
| **5.36** | **Compliance with policies, rules and standards for information security** | Yes | Regular compliance checks required. | Partially | `LOYALLIA-DOC-COMPLIANCE_CHECKLIST.md`; `LOYALLIA-DOC-REVIEW_RULES_COMPLIANCE.md` (rules audit, 98.5% score). **Planned:** recurring quarterly compliance review cycle. |
| **5.37** | **Documented operating procedures** | Yes | Operational procedures must be documented and available. | Implemented | `docs/04-runbooks/` (deployment, backup, DR, Vault, PostgreSQL, Redis, PgBouncer, Grafana, Alertmanager, alerts, factory reset, scripts, escalation, E2E runbooks) |

### A.6 People Controls (8)

| Control | Title | Applicable | Justification | Status | Evidence / Reference |
|---------|-------|:----------:|---------------|:------:|----------------------|
| **6.1** | **Screening** | Yes | Personnel with access to production and customer data require background verification. | Partially | Reference checks in hiring (informal). **Planned:** documented background-check policy for privileged roles. |
| **6.2** | **Terms and conditions of employment** | Yes | Security responsibilities must form part of employment contracts. | Partially | Standard employment/contractor agreements in place. **Planned:** explicit information security clauses (use `LOYALLIA-DOC-04`, `07`, `08`, `10` as annexes). |
| **6.3** | **Information security awareness, education and training** | Yes | All personnel require security awareness training (phishing, data handling, secrets). | Planned | **Planned:** annual security awareness programme with phishing simulation; onboarding security briefing. |
| **6.4** | **Disciplinary process** | Yes | Security policy violations require a defined process. | Planned | **Planned:** disciplinary policy with sanctions for security violations. |
| **6.5** | **Responsibilities after termination or change of employment** | Yes | Security responsibilities persist after employment ends; access must be revoked. | Partially | Access revocation procedure (`LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY.md` §9.3 — deactivation, token revocation, audited). **Planned:** exit checklist covering asset return (A.5.11) and NDA reaffirmation. |
| **6.6** | **Confidentiality or non-disclosure agreements** | Yes | NDAs required for personnel and contractors with data access. | Partially | Confidentiality obligations in employment agreements (informal). **Planned:** standardized NDA for all roles and suppliers with data access. |
| **6.7** | **Remote working** | Yes | Engineering team works remotely; remote access must be secured. | Partially | Key-based SSH to production; Vault token-file authentication; per-developer local environments. **Planned:** remote work security policy with endpoint requirements (disk encryption, screen lock). |
| **6.8** | **Information security event reporting** | Yes | Personnel must be able to report security events and weaknesses. | Partially | Reporting via escalation channels (`docs/04-runbooks/LOYALLIA-DOC-ESCALATION.md`), Alertmanager-driven on-call. **Planned:** dedicated security reporting channel with non-retaliation statement. |

### A.7 Physical Controls (14)

| Control | Title | Applicable | Justification | Status | Evidence / Reference |
|---------|-------|:----------:|---------------|:------:|----------------------|
| **7.1** | **Physical security perimeters** | No | Production runs on rented hosting infrastructure; physical perimeter security is the provider's responsibility. | Not applicable | Shared responsibility model documented in `LOYALLIA-DOC-01-ISMS-SCOPE.md` §7.1; covered via supplier management (A.5.19–A.5.23). |
| **7.2** | **Physical entry** | No | No company-owned data center or server rooms. | Not applicable | Infrastructure provider manages data center access. |
| **7.3** | **Securing offices, rooms and facilities** | No | Fully remote operation; no company offices in scope. | Not applicable | Exclusion justified: remote-first organization. |
| **7.4** | **Physical security monitoring** | No | No physical premises under Loyallia control to monitor. | Not applicable | Provider handles physical monitoring; Loyallia monitors logical access (A.8.16). |
| **7.5** | **Protecting against physical and environmental threats** | No | Fire, flood, and power protections are managed by the hosting provider. | Not applicable | Residual environmental risk is only partially mitigated: backups are stored on the same server (local MinIO) and do not protect against loss of the host or its site — documented, accepted risk (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07). |
| **7.6** | **Working in secure areas** | No | No secure areas under Loyallia control. | Not applicable | Remote work model. |
| **7.7** | **Clear desk and clear screen** | Yes | Remote workers must protect information visible on screens and desks. | Planned | **Planned:** remote work policy including clear-screen rules and screen-lock timeout on all devices with access. |
| **7.8** | **Equipment siting and protection** | No | No on-premise equipment under direct physical control. | Not applicable | All servers are provider-hosted; endpoints are personal devices (see A.8.1). |
| **7.9** | **Security of assets off-premises** | Yes | Laptops used by the team carry source code access and credentials. | Partially | Full-disk encryption and 2FA on critical accounts expected (informal); Vault-based secret handling keeps credentials off endpoints. **Planned:** documented endpoint/MDM baseline. |
| **7.10** | **Storage media** | Yes | Backup media and recovery material contain sensitive data and must be protected. | Partially | Backup archives held in the on-server MinIO bucket `loyallia-backups` with optional GPG archive encryption (PlatformSetting `backup_gpg_key_id`, `backend/apps/backup/`); Vault unseal/rescue material age-encrypted under `.agents/` (captured at provisioning). **Gap:** no off-site or separate media copy — archives share the production host's fate (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07); media sanitization procedure still planned (7.14). |
| **7.11** | **Supporting utilities** | No | Power and cooling are the hosting provider's responsibility. | Not applicable | Provider-managed infrastructure. |
| **7.12** | **Cabling security** | No | Network cabling managed by the hosting provider. | Not applicable | Provider-managed infrastructure. |
| **7.13** | **Equipment maintenance** | No | Server hardware maintenance is the provider's responsibility. | Not applicable | Provider-managed infrastructure. |
| **7.14** | **Secure disposal or re-use of equipment** | Yes | Devices and media with company data require secure disposal. | Planned | **Planned:** media sanitization procedure (NIST SP 800-88) with disposal records. |

### A.8 Technological Controls (34)

| Control | Title | Applicable | Justification | Status | Evidence / Reference |
|---------|-------|:----------:|---------------|:------:|----------------------|
| **8.1** | **User endpoint devices** | Yes | Staff devices accessing production and source code require protection. | Partially | SSH key auth, 2FA on critical accounts; secrets kept in Vault (not on endpoints). **Planned:** endpoint baseline (full-disk encryption, screen lock, AV) documented and enforced. |
| **8.2** | **Privileged access rights** | Yes | Superadmin and production access are highly privileged. | Implemented | Platform-scoped superadmin role (`common/permissions.py`); impersonation gated by owner PIN (3-attempt lockout) + justification + audit (`apps/tenants/super_admin_api/impersonation.py`); allowlisted audited Vault writes (`integration_config.py`); factory reset requires SUPER_ADMIN + OTP |
| **8.3** | **Information access restriction** | Yes | Multi-tenant SaaS requires strict information access restriction between tenants and roles. | Implemented | `TenantMiddleware` (tenant from JWT user FK), tenant-scoped queries, `@require_role()` decorators, customer portal isolation, agent API key scoping (`apps/agent_api/`) |
| **8.4** | **Access to source code** | Yes | Source code is a critical asset. | Implemented | Private GitHub repository `somatechlat/loyallia`; SSH key auth; PR review required before merge (doc 08 §5) |
| **8.5** | **Secure authentication** | Yes | All user and system authentication must be secure. | Implemented | Argon2 passwords (12-char minimum, complexity validator); JWT access 60 min / refresh 30 days with hashed, revocable refresh tokens (`RefreshToken`); account lockout (5 failures / 15 min); Twilio Verify OTP; Google OAuth with audience validation; security PIN for impersonation |
| **8.6** | **Capacity management** | Yes | Capacity must be monitored to sustain availability. | Implemented | Plan limits per subscription (`apps/billing/models.py` SubscriptionPlan); rate limiting (`common/rate_limit.py`); alerts `HighCpuUsage`, `HighMemoryUsage`, `CeleryQueueBacklog`, `DiskSpaceLow` (`deploy/alerts/loyallia.yml`); Grafana dashboards |
| **8.7** | **Protection against malware** | Yes | Systems processing customer data require malware protection. | Partially | Containerized workloads from version-controlled Dockerfiles; no arbitrary software installation on the host (A.8.19). **Planned:** container image vulnerability scanning and endpoint AV policy. |
| **8.8** | **Management of technical vulnerabilities** | Yes | Dependencies and infrastructure require vulnerability management. | Partially | Security test suites (doc 08 §6), ruff/pyright static analysis, hardening history (credential rotation after key leak). **Gap:** `pip-audit`/`npm audit` not yet automated in CI (checklist OWASP-06). |
| **8.9** | **Configuration management** | Yes | Secure baseline configurations required. | Implemented | Version-controlled compose/nginx/pgbouncer/redis configs (`deploy/`); security headers and TLS hardening (`deploy/rewards.loyallia.com.conf`); `DEBUG=False` in production; schema verification command (`apps/redemption/management/commands/verify_schema.py`); runbooks in `docs/04-runbooks/` |
| **8.10** | **Information deletion** | Yes | Information no longer required must be deleted. | Partially | Permanent customer deletion (`DELETE /api/v1/customers/{id}/`, audited); tenant deletion with 24-hour grace (`scheduled_deletion_at`); factory reset for full environments. **Gap:** automated retention/anonymization tasks not implemented (checklist DR-03, DR-06). |
| **8.11** | **Data masking** | Yes | PII must be masked in logs and non-production environments. | Partially | Structured `JsonFormatter` excludes raw PII from application logs by design; audit log retains `actor_email` as a compliance requirement; development seeds use synthetic data. **Gap:** email masking in ad-hoc log calls (checklist E-03). |
| **8.12** | **Data leakage prevention** | Yes | Unauthorized exfiltration of customer data must be prevented. | Partially | Tenant isolation; role-gated exports (OWNER/MANAGER); rate limits (`/api/v1/upload/`, export endpoints under API limits); CSV-injection sanitization; audit logging of exports. **Planned:** export anomaly detection (volume/off-hours alerts). |
| **8.13** | **Information backup** | Yes | Regular, verified backups required against data loss. | Partially | Single backup method: Celery `run_full_backup` (daily 03:00) → one `tar.gz` (PostgreSQL dump, Redis RDB, Vault KV export, MinIO media) → local MinIO bucket `loyallia-backups`; `verify_backup` proves the stored archive structurally sound (job `verified` only if all components pass; `BackupJob.s3_key` persisted); SUPER_ADMIN restore API `POST /api/v1/admin/backups/{id}/restore/` (verified jobs) plus documented manual break-glass restore; retention `cleanup_old_backups` (`backup_retention_days`, 30 days); runbook `docs/04-runbooks/LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md`. **Gap / accepted risk:** archives are stored on the same server — no off-site or geographically separate copy (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07). |
| **8.14** | **Redundancy of information processing facilities** | Yes | Critical facilities require redundancy proportionate to risk. | Partially | PostgreSQL streaming replica (`postgres-replica`); Redis Sentinel (`deploy/redis/sentinel.conf`, quorum 2); PgBouncer pooling. **Gap:** single application host; failover is manual (doc 06 §5.3). |
| **8.15** | **Logging** | Yes | Logging required for security monitoring and forensics. | Implemented | Structured JSON logging with request ID (`common/middleware.py` RequestIDMiddleware, `JsonFormatter`); immutable audit log (`apps/audit/`); operation logs (`WalletPassOperationLog`, `AgentAPICallLog`, `AIQueryLog`); policy `LOYALLIA-DOC-09-LOGGING-MONITORING-POLICY.md` |
| **8.16** | **Monitoring activities** | Yes | Security-relevant events must be monitored and acted upon. | Implemented | Prometheus 3.3 + Grafana 12 + Loki 3.5 + Alertmanager 0.28 (`docker-compose`, `deploy/prometheus.yml`, `deploy/loki-config.yml`); alert rules `deploy/alerts/loyallia.yml`, `deploy/alerts/loyallia-core.yml` (ContainerDown, PostgreSQLDown, RedisDown, BackupAgeStale, BackupFailed, HighApiErrorRate, etc.); runbook `docs/04-runbooks/LOYALLIA-DOC-MONITORING_ALERTING.md` |
| **8.17** | **Clock synchronization** | Yes | Accurate timestamps required for audit trails and forensics. | Implemented | NTP synchronization on the host; containers inherit host clock; DB timestamps via `auto_now_add` / `DateTimeField` with timezone (`USE_TZ`) |
| **8.18** | **Use of privileged utility programs** | Yes | Privileged utilities (restore, Vault CLI, factory reset) require strict control. | Partially | Factory reset: SUPER_ADMIN + OTP + audit + production guard (`platform_reset.py`); restore is SUPER_ADMIN-only, audit-logged, and restricted to `verified` backup jobs (`POST /api/v1/admin/backups/{id}/restore/`) with a documented manual break-glass procedure (`LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §4.2); two-person control for production recovery (doc 06 §5.2). **Planned:** privileged command logging. |
| **8.19** | **Installation of software on operational systems** | Yes | Unauthorized installation could compromise production. | Implemented | Docker-only deployment from version-controlled images; no direct package installs in the operational procedure (doc 08 §9, `docs/04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`) |
| **8.20** | **Networks security** | Yes | Network protection required for the service stack. | Implemented | nginx TLS 1.2/1.3 termination, modern cipher suites, OCSP stapling, HSTS (`deploy/rewards.loyallia.com.conf`); Docker internal network; all data-service ports bound to `127.0.0.1` on the host |
| **8.21** | **Security of network services** | Yes | Exposed services must be securely configured. | Implemented | Security headers (HSTS, CSP with nonce middleware `CSPNonceMiddleware`, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy); per-endpoint rate limiting (`common/rate_limit.py` — auth endpoints fail closed); payment webhook signature verification |
| **8.22** | **Segregation in networks** | Yes | Segregation required between tiers and tenants. | Implemented | nginx as the single entry point; internal Docker network; PostgreSQL/Redis/MinIO/Vault exposed on loopback only (ports 33900–33914 bound to `127.0.0.1`); tenant segregation enforced at the application layer (A.8.3) |
| **8.23** | **Web filtering** | No | ISMS scope covers the platform, not corporate endpoint browsing controls of a remote team. | Not applicable | Exclusion justified in `LOYALLIA-DOC-01-ISMS-SCOPE.md` §5.2; revisit if corporate-managed devices are introduced. |
| **8.24** | **Use of cryptography** | Yes | Cryptographic controls required for data protection, authentication, and integrity. | Implemented | Argon2 password/PIN hashing; JWT HS256 (RS256 optional) via Vault-held keys; HMAC-SHA256 signed QR tokens (`pass_engine/qr_generator.py`, `pass_hmac_secret`); PKCS#7 Apple pass signing and Google service-account JWTs; optional GPG backup archive encryption and `age` encryption of Vault rescue material (`.agents/`); TLS in transit. Policy: `LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT.md` |
| **8.25** | **Secure development life cycle** | Yes | Secure SDLC required for the platform. | Implemented | `LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY.md` (security requirements, review, testing gates); mandatory quality gates (ruff, pyright, pytest, Vitest, Playwright) before merge/deploy |
| **8.26** | **Application security requirements** | Yes | Security requirements must be defined for applications. | Partially | Security requirements in planning docs (`docs/06-planning/` SRS hardening), Pydantic schema validation on all inputs, security test coverage per feature area. **Planned:** per-feature security requirements checklist. |
| **8.27** | **Secure system architecture and engineering principles** | Yes | Security-by-design principles must be applied. | Implemented | Defense in depth: tenant isolation (JWT-bound tenant resolution), RBAC, immutable audit, Vault-only secrets, TLS everywhere, rate limiting, input validation, CSP nonce, idempotency keys on transactions |
| **8.28** | **Secure coding** | Yes | Secure coding practices required against common vulnerabilities. | Implemented | Django ORM (parameterized) only, Pydantic validation, CSV-injection sanitization, centralized localized error messages (`common/messages/`), no raw SQL, PR review; verified by `LOYALLIA-DOC-REVIEW_RULES_COMPLIANCE.md` |
| **8.29** | **Security testing in development and acceptance** | Yes | Security testing required before release. | Partially | Automated security suites (`backend/tests/security/` — auth, API, cross-tenant isolation, data security, logging, webhook SSRF, environment guard; `backend/tests/audit/`); E2E role-isolation and hardening suites (`frontend/tests/e2e/suite/12-role-isolation.spec.ts`, `16-srs-hardening.spec.ts`, `20-plan-rate-limits.spec.ts`); production E2E against the live domain in an isolated test tenant. **Planned:** SAST/DAST tooling in the pipeline. |
| **8.30** | **Outsourced development** | No | All development is performed in-house. | Not applicable | Exclusion justified: no third-party development contractors. |
| **8.31** | **Separation of development, test and production environments** | Yes | Strict separation required to protect production data and configuration. | Implemented | Separate compose files (`docker-compose.yml` vs `docker-compose.prod.yml` / `docker-compose.test.yml`); separate Vault paths (`secret/data/loyallia/production` vs `.../development`, `common/vault.py`); separate settings modules (`settings/development.py`, `test.py`, `test_integration.py`, `production.py`); production E2E confined to `e2e-production-tenant`; environment guard tests (`test_environment_guard.py`) |
| **8.32** | **Change management** | Yes | Production changes must be controlled. | Partially | Git-based version control with feature branches and PR review; deployment via documented runbook (`docs/04-runbooks/LOYALLIA-DOC-DEPLOYMENT_GUIDE.md`). **Planned:** formal change records/CAB for infrastructure changes. |
| **8.33** | **Test information** | Yes | Test data must be protected and must not expose production PII. | Partially | Synthetic seed data commands (`seed_test_data.py`, `seed_development_data.py`); production E2E uses isolated `e2e-production-tenant` with uniquely prefixed records and scoped cleanup (`docs/03-guides/LOYALLIA-DOC-PRODUCTION_E2E_TESTING.md`). **Planned:** automated anonymization for any production-derived datasets. |
| **8.34** | **Protection of information systems during audit testing** | Yes | Audit activity must not compromise operational systems. | Planned | **Planned:** read-only audit accounts and pre-approved audit windows for any internal/external audit activity. |

---

## 4. Summary Statistics

| Domain | Total | Applicable | Not Applicable | Implemented | Partially | Planned |
|--------|:-----:|:----------:|:--------------:|:-----------:|:---------:|:-------:|
| A.5 Organizational | 37 | 36 | 1 | 12 | 17 | 7 |
| A.6 People | 8 | 8 | 0 | 0 | 6 | 2 |
| A.7 Physical | 14 | 4 | 10 | 0 | 2 | 2 |
| A.8 Technological | 34 | 32 | 2 | 18 | 13 | 1 |
| **TOTAL** | **93** | **80** | **13** | **30** | **38** | **12** |

**Coverage: 93/93 controls documented (4 themes: Organizational 37, People 8, Physical 14, Technological 34).**

### Implementation Trend

```
Implemented:  ██████████████████████████████        30 / 93 (32%)
Partially:    ██████████████████████████████████████ 38 / 93 (41%)
Planned:      ████████████                          12 / 93 (13%)
Not applicable: █████████████                       13 / 93 (14%)
```

---

## 5. Excluded Controls — Detailed Justification

| Control | Title | Justification for Exclusion |
|---------|-------|---------------------------|
| 5.6 | Contact with special interest groups | Small SaaS provider with a focused product scope; no ISAC or special-interest group membership is warranted by the current risk profile. Revisited at each annual review. |
| 7.1 | Physical security perimeters | No physical premises under Loyallia control; rented hosting infrastructure. Physical security covered under supplier management (A.5.19–A.5.23). |
| 7.2 | Physical entry | No company-owned facilities; data center access is the provider's responsibility. |
| 7.3 | Securing offices, rooms and facilities | Fully remote operation; no offices or server rooms owned by Loyallia. |
| 7.4 | Physical security monitoring | No physical premises to monitor; logical monitoring is covered by A.8.16. |
| 7.5 | Protecting against physical and environmental threats | Environmental controls managed by the hosting provider. Note: backups are stored on the same server and do not protect against host/site loss — documented, accepted risk (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07). |
| 7.6 | Working in secure areas | No secure areas under Loyallia control. |
| 7.8 | Equipment siting and protection | No on-premise equipment; all servers are provider-hosted. |
| 7.11 | Supporting utilities | Power, HVAC, and utilities managed by the hosting provider. |
| 7.12 | Cabling security | Network cabling managed by the hosting provider. |
| 7.13 | Equipment maintenance | Server hardware maintenance is the provider's responsibility. |
| 8.23 | Web filtering | ISMS scope is platform security; corporate endpoint browsing controls of remote staff are out of scope at this time. |
| 8.30 | Outsourced development | All development is performed in-house; no third-party development contractors are engaged. |

---

## 6. Treatment Plan for Partially / Planned Controls

### P0 — Immediate (tracked in `LOYALLIA-DOC-COMPLIANCE_CHECKLIST.md`)

| Control | Gap | Treatment | Owner | Target Date |
|---------|-----|-----------|-------|-------------|
| 5.33 / 8.10 | No automated retention enforcement | Implement audit archival/purge and customer data retention tasks | Engineering | 2027-06-30 |
| 8.8 | No automated dependency scanning | Add `pip-audit`, `npm audit`, container image scan to CI | Engineering | 2027-03-31 |
| 5.34 | No ROPA / DPIA | Create Record of Processing Activities and DPIA template | compliance | 2027-06-30 |

### P1 — Pre-Certification

| Control | Gap | Treatment | Owner | Target Date |
|---------|-----|-----------|-------|-------------|
| 5.3 | No formal SoD matrix | Document segregation of duties matrix for critical roles | Security Officer | 2027-03-31 |
| 8.13 | Backups stored on-server only — no off-site copy | Establish an off-server copy of the backup archives (and keep the `.agents/` Vault rescue material off-box); until then treat as accepted risk (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07) | SRE Lead | 2027-03-31 |
| 5.19 / 5.20 | Supplier security addenda missing | Standard security clauses for critical suppliers (doc 07) | compliance | 2027-06-30 |
| 6.3 / 6.4 | No awareness training / disciplinary policy | Deploy annual awareness programme and disciplinary policy | Product Owner | 2027-06-30 |
| 5.18 | Access reviews not evidenced | Execute and archive first quarterly access review cycle | Security Officer | 2027-03-31 |
| 8.1 / 7.9 | No endpoint security baseline | Define and communicate endpoint requirements | Security Officer | 2027-03-31 |

### P2 — Post-Certification

| Control | Gap | Treatment | Owner | Target Date |
|---------|-----|-----------|-------|-------------|
| 5.7 | No dedicated threat intelligence | Subscribe to threat feed; integrate indicator review | Security Officer | 2027-06-30 |
| 5.35 | No independent security review | Schedule annual external penetration test | compliance | 2027-06-30 |
| 8.11 | PII masking incomplete in logs | Implement email masking in application logs | Engineering | 2027-03-31 |
| 8.12 | No export anomaly detection | Export volume/off-hours alerting | Engineering | 2027-06-30 |
| 8.34 | No audit-testing protections | Read-only audit accounts and audit windows | Engineering | 2027-06-30 |

---

## 7. Review and Approval

| Role | Name | Signature | Date |
|------|------|-----------|------|
| compliance | — | _________________ | 2026-12-08 |
| Product Owner | — | _________________ | 2026-12-08 |

**Review frequency:** every 6 months, or upon significant organizational/technical change.

---

*End of Statement of Applicability*

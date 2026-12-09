---
title: "Loyallia — Risk Assessment and Risk Treatment Plan"
document_id: "LOYALLIA-DOC-02-RISK-ASSESSMENT.MD"
version: "1.2"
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

Owner: compliance · Version: 1.2 · Review: 2026-12-09 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-02-RISK-ASSESSMENT.MD |
| **Title** | Loyallia — Risk Assessment and Risk Treatment Plan |
| **Version** | 1.2 |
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
| **Location** | `docs/05-compliance/iso27001/LOYALLIA-DOC-02-RISK-ASSESSMENT.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-12-08 | compliance | Rebuilt asset register and risk register against the production system (Vault and wallet signing credentials, PostgreSQL data, GitHub repository, production server, MinIO objects, JWT keys); corrected Annex A references to ISO/IEC 27001:2022 numbering; residual risk recalculated |
| 1.2 | 2026-12-09 | compliance | Aligned backup/DR statements with the single-method reality; recorded on-server-only backup as a documented risk. |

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
| LOYALLIA-DOC-01-ISMS-SCOPE | ISMS Scope Statement | Defines assessment scope |
| LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY | Statement of Applicability | Controls selected from this assessment |
| LOYALLIA-DOC-COMPLIANCE_CHECKLIST | Production Compliance Checklist | Findings feed risk identification |
| LOYALLIA-DOC-06-BCP-DR-POLICY | Business Continuity and Disaster Recovery Policy | Continuity treatment of availability risks |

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
| Approved | 2026-12-08 | compliance | Re-baseline: register rebuilt against production assets |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

# Loyallia — Risk Assessment and Risk Treatment Plan

**Reference:** ISO/IEC 27001:2022, Clause 6.1.2 (risk assessment) and 6.1.3 (risk treatment)

---

## Table of Contents

1. [Purpose and Scope](#1-purpose-and-scope)
2. [Asset Register](#2-asset-register)
3. [Risk Assessment Methodology](#3-risk-assessment-methodology)
4. [Risk Identification and Analysis](#4-risk-identification-and-analysis)
5. [Risk Treatment Plan](#5-risk-treatment-plan)
6. [Residual Risk Summary](#6-residual-risk-summary)
7. [Annexes](#7-annexes)

---

## 1. Purpose and Scope

This document defines the **information security risk assessment and risk treatment process** for Loyallia, a multi-tenant SaaS loyalty platform processing customer PII, reward transaction data, and digital wallet credentials.

### Scope of Assessment

| Domain | In Scope |
|--------|----------|
| **Assets** | Customer PII and transaction data (PostgreSQL), secrets and signing credentials (HashiCorp Vault), JWT signing keys, Apple/Google wallet signing credentials, application source code (GitHub), production server, MinIO objects (wallet passes, media, backup archives), audit logs |
| **Systems** | Django Ninja API (Gunicorn), Next.js frontend, PostgreSQL 17.4 (primary + streaming replica) with PgBouncer, Redis 7.4 + Sentinel, MinIO, HashiCorp Vault 1.19, Celery workers, nginx TLS proxy, Prometheus/Grafana/Loki/Alertmanager |
| **Processes** | Tenant onboarding, customer enrollment, campaign management, subscription billing, pass issuance, data export, backup/DR, incident response |
| **Locations** | Production host (hosting provider, Ubuntu server) — including on-server backup storage (local MinIO bucket `loyallia-backups`; no off-site copy), development environments on local machines |
| **Personnel** | Engineering team, operations, customer support, business tenants, end customers |
| **Legal Frameworks** | LOPDP (Ecuador), GDPR (where EU data subjects apply), ISO 27001:2022 |

### Out of Scope

- Physical security of tenant premises and of the hosting provider's data center (provider responsibility)
- Third-party payment provider internal security (shared responsibility boundary; Loyallia stores tokens only)
- End-user device security beyond wallet pass best-effort guidance

---

## 2. Asset Register

Assets are the basis of the risk register in Section 4. The inventory is maintained here and reviewed annually or upon significant change (A.5.9).

| ID | Asset | Description | Location / Custodian | Classification |
|----|-------|-------------|----------------------|----------------|
| **AST-01** | PostgreSQL data | Customer PII, loyalty balances, transactions, tenant configuration, billing state | PostgreSQL 17.4 primary + streaming replica on the production host (via PgBouncer) | Confidential |
| **AST-02** | HashiCorp Vault store | All platform secrets: database credentials, API keys, JWT keys, wallet signing certificates | Vault 1.19 container (KV v2, `secret/data/loyallia/*`), token mounted at runtime | Restricted |
| **AST-03** | JWT signing keys | `jwt_secret_key` (HS256) and optional `jwt_private_key`/`jwt_public_key` (RS256) | Vault | Restricted |
| **AST-04** | Source code repository | Platform source, infrastructure definitions, deployment scripts | GitHub private repository `somatechlat/loyallia` (deployment source) | Confidential |
| **AST-05** | Production server | Single Ubuntu host (4 vCPU / 31 GB RAM) running the Docker Compose stack behind nginx | Hosting provider (rented infrastructure) | Confidential |
| **AST-06** | MinIO objects | Wallet passes (PKPass), media assets, backup archives | MinIO node on production host (bucket `loyallia-backups` holds the backup archives) | Confidential |
| **AST-07** | Audit log | Immutable security event trail (`backend/apps/audit/`) | PostgreSQL (production) | Confidential |
| **AST-08** | Wallet signing credentials | Apple pass signing certificate chain (`apple_cert_pem`, `apple_cert_key_pem`, `apple_wwdr_cert_pem`), Google service account (`google_service_account_json`), pass QR HMAC secret (`pass_hmac_secret`) | Vault only | Restricted |
| **AST-09** | Application code and container images | Django/Next.js applications and service images | Built from AST-04; deployed via Docker Compose | Internal |
| **AST-10** | Backup archives and Vault rescue material | Daily `tar.gz` backup archives (PostgreSQL dump, Redis RDB, Vault KV export, MinIO media) plus age-encrypted Vault unseal/rescue material (`.agents/`, held outside the archive) | Backup archives: local MinIO bucket `loyallia-backups` on the production host (on-server only — no off-site copy); rescue material: `.agents/` | Confidential |

---

## 3. Risk Assessment Methodology

### 3.1 Risk Formula

Risk is calculated as:

```
Risk Level = Likelihood × Impact
```

Both Likelihood and Impact are scored on a **1–5 ordinal scale**. The product yields a risk score between **1 and 25**, mapped to four risk levels.

### 3.2 Likelihood Scale

| Score | Level | Description | Reference Frequency |
|-------|-------|-------------|---------------------|
| 1 | Rare | The event is conceivable but has not occurred in the industry or is extremely unlikely under current controls. | < Once in 5 years |
| 2 | Unlikely | The event has occurred in similar organizations but is not expected given Loyallia's control environment. | Once in 2–5 years |
| 3 | Possible | The event could reasonably occur; control gaps exist or threat actors actively target this vector. | Once per year |
| 4 | Likely | The event has a high probability of occurring; known vulnerabilities or missing controls increase exposure. | Several times per year |
| 5 | Almost Certain | The event is expected to occur in the near term without immediate remediation. | Monthly or more |

### 3.3 Impact Scale

| Score | Level | Financial / Operational | Legal / Compliance | Reputational |
|-------|-------|------------------------|--------------------|--------------|
| 1 | Negligible | <$1,000; no service disruption | No regulatory interest | No external awareness |
| 2 | Minor | $1,000–$10,000; <1 hr downtime | Informal regulator inquiry | Limited social mention |
| 3 | Moderate | $10,000–$100,000; 1–4 hrs downtime | Formal investigation possible | Local media coverage |
| 4 | Major | $100,000–$500,000; 4–24 hrs downtime | Regulatory fine likely; contractual breach | National media; tenant churn |
| 5 | Catastrophic | >$500,000; >24 hrs downtime | Criminal liability; data protection authority action | Severe brand damage; existential threat |

### 3.4 Risk Matrix and Levels

| Likelihood \ Impact | 1 Negligible | 2 Minor | 3 Moderate | 4 Major | 5 Catastrophic |
|---------------------|-------------|---------|------------|---------|----------------|
| **5 Almost Certain** | 5 Medium | 10 Medium | 15 High | 20 Critical | 25 Critical |
| **4 Likely** | 4 Low | 8 Medium | 12 High | 16 Critical | 20 Critical |
| **3 Possible** | 3 Low | 6 Medium | 9 Medium | 12 High | 15 High |
| **2 Unlikely** | 2 Low | 4 Low | 6 Medium | 8 Medium | 10 Medium |
| **1 Rare** | 1 Low | 2 Low | 3 Low | 4 Low | 5 Medium |

**Risk Level Thresholds**

| Level | Score Range | Action Required |
|-------|-------------|-----------------|
| **Critical** | 16–25 | Immediate executive attention. Treatment plan required within 48 hours. |
| **High** | 10–15 | Treatment plan required within 2 weeks. Risk owner assigned. |
| **Medium** | 5–9 | Treatment plan required within 30 days. Monitor quarterly. |
| **Low** | 1–4 | Accept or monitor. Document rationale if accepted. |

---

## 4. Risk Identification and Analysis

The following risks were identified through:
- Review of the production compliance checklist findings (`LOYALLIA-DOC-COMPLIANCE_CHECKLIST.md`)
- Architecture review of the actual production stack (single-host Docker Compose, PostgreSQL streaming replica, Redis + Sentinel, MinIO, Vault, nginx TLS)
- Threat modeling of the loyalty platform data flows (enrollment, redemption, pass issuance, exports)
- Analysis of third-party dependencies and the supply chain (GitHub, hosting, Twilio, Mailjet, Apple, Google, payment gateway)
- Review of the security hardening history (credential rotation and git history rewrite after leaked test keys)

### Risk Register

| ID | Category | Risk Description | Primary Asset(s) | L | I | Score | Level | Existing Controls |
|----|----------|------------------|-------------------|---|---|-------|-------|-------------------|
| **R-01** | Data Breach | Vault compromise or secret exfiltration (stolen Vault token, container escape, insider access) exposes every platform credential, enabling database access and pass forgery. | AST-02, AST-08 | 3 | 5 | **15** | **High** | Secrets exclusively in Vault KV v2 (never env/code/git); runtime token file mount (`/run/loyallia-vault/token`); 5-minute in-process cache; SUPER_ADMIN-only allowlisted, validated, audited writes (`integration_config.py`) |
| **R-02** | Fraud / Forgery | Leakage of Apple pass signing certificate key or Google service account enables forged wallet passes (stamps, cashback, gift balances). | AST-08 | 2 | 4 | **8** | **Medium** | Signing credentials only in Vault (`apple_cert_pem`, `apple_cert_key_pem`, `apple_wwdr_cert_pem`, `google_service_account_json`); config checks (`check_apple_wallet_config`, `check_vault_config`); QR tokens HMAC-SHA256-signed with `pass_hmac_secret`; past credential rotation performed |
| **R-03** | Data Breach | JWT signing key compromise allows forged access/refresh tokens and account takeover across tenants. | AST-03 | 2 | 5 | **10** | **High** | JWT keys in Vault, isolated from Django `SECRET_KEY`; 60-minute access lifetime; refresh tokens hashed (SHA-256) and revocable (`RefreshToken`); optional RS256; account lockout (5 failures / 15 min) |
| **R-04** | Data Breach | Tenant isolation failure (ORM filter omission, middleware bypass) exposes cross-tenant customer data. | AST-01 | 2 | 5 | **10** | **High** | `TenantMiddleware` resolves tenant from JWT user FK (never client input); tenant-scoped queries; `require_role` decorators; cross-tenant isolation test suites (`backend/tests/security/test_cross_tenant_isolation.py`, `test_api_security.py`) |
| **R-05** | Intrusion | Production server compromise (exploited service, weak SSH, container breakout) gives access to all data and secrets on the host. | AST-05, AST-01, AST-02 | 2 | 5 | **10** | **High** | All service ports bound to loopback; nginx as sole entry point (HTTPS only, TLS 1.2/1.3); key-based SSH; deploys via git from private repository; secret rotation + git history rewrite after past test-key leak; `DEBUG=False`; security headers |
| **R-06** | Supply Chain | Source code repository compromise (stolen maintainer credentials, malicious commit) injects backdoors or re-exposes secrets in history. | AST-04 | 2 | 4 | **8** | **Medium** | Private repository; SSH key auth; PR review required; no-secret-in-git policy + `.gitignore`; automated secret scans not yet in place (see treatment) |
| **R-07** | Data Loss | Data loss or corruption of PostgreSQL/MinIO (failed backup, buggy migration, ransomware, or loss of the production host) without a verified recovery path. Backups are stored only on the same server (local MinIO bucket `loyallia-backups`), so host/disk loss can destroy data and backups together. | AST-01, AST-06, AST-10 | 3 | 4 | **12** | **High** | Single backup method: Celery `run_full_backup` (daily 03:00) → one `tar.gz` (PostgreSQL dump, Redis RDB, Vault KV export, MinIO media) → local MinIO bucket `loyallia-backups`; `verify_backup` proves the stored archive structurally sound (job `verified` only if all components pass; `BackupJob.s3_key` persisted); SUPER_ADMIN restore API (`POST /api/v1/admin/backups/{id}/restore/`, verified jobs) plus documented manual break-glass restore; streaming replica. **Gap:** on-server-only storage — no off-site copy |
| **R-08** | Availability | Extended outage of the single production host (hardware failure, provider outage, regional event) stops all tenants. | AST-05 | 3 | 4 | **12** | **High** | BCP/DR policy with RTO ≤ 4 h / RPO ≤ 24 h; compose-based recovery; PostgreSQL replica; Redis Sentinel; daily backup archive on-server (local MinIO `loyallia-backups`; no off-site copy — see R-07); DR recovery runbook (`docs/04-runbooks/LOYALLIA-DOC-DISASTER_RECOVERY_PLAYBOOK.md`) |
| **R-09** | Insider Threat | Privileged user (superadmin or engineer) abuses production, Vault, or database access to exfiltrate tenant data or alter records. | AST-01, AST-02, AST-07 | 2 | 4 | **8** | **Medium** | RBAC with platform-scoped superadmin; impersonation gated by owner security PIN (3-attempt lockout) + written justification + audit logging; immutable audit log (`apps/audit`); Vault write allowlist and audit; quarterly access reviews defined |
| **R-10** | Supply Chain | Vulnerable or malicious dependency in Python/Node packages exploited in production; no automated dependency scanning in the pipeline. | AST-09 | 3 | 3 | **9** | **Medium** | ruff + pyright static analysis; broad automated test batteries (pytest, Vitest, Playwright incl. security suites); manual dependency updates; **Gap:** `pip-audit` / `npm audit` and container image scanning not yet automated (checklist OWASP-06) |
| **R-11** | Availability | Prolonged outage or security incident at a critical supplier (Twilio, Mailjet, Apple, Google, payment gateway, GitHub, hosting) degrades or halts product functions. | Third-party services | 3 | 3 | **9** | **Medium** | Supplier register and criticality classification (doc 07); retry/backoff in notification workers; multi-channel notification (email/SMS/WhatsApp); incident procedure covers third-party incidents |
| **R-12** | Compliance | Audit log retention (7 years) is documented but not enforced automatically; unbounded growth or premature loss of evidence. | AST-07 | 3 | 3 | **9** | **Medium** | Immutable audit model (`save()`/`delete()` blocked in `apps/audit/models.py`); retention stated (7 years); **Gap:** automated archival/purge task not implemented (checklist DR-01) |
| **R-13** | Privacy | Customer PII retained indefinitely after relationship ends, increasing breach surface and violating storage limitation. | AST-01 | 3 | 3 | **9** | **Medium** | Customer deletion endpoint (permanent delete, OWNER-gated, audited); tenant deletion cascade with 24-hour grace (`scheduled_deletion_at`); **Gap:** no automated retention/anonymization task (checklist DR-03) |
| **R-14** | Privacy | Sensitive data (emails, identifiers) leaks into application logs, increasing exposure via log aggregation. | Log streams (Loki) | 3 | 3 | **9** | **Medium** | Structured `JsonFormatter` designed to exclude raw PII; audit log stores `actor_email` by compliance requirement; **Gap:** some `logger.info()` calls include email addresses; masking planned (checklist E-03) |
| **R-15** | Availability | MinIO storage exhaustion (unbounded pass/media/backup growth) causes failed pass delivery or backup failures. | AST-06, AST-10 | 3 | 2 | **6** | **Medium** | Backup retention via `backup_retention_days` PlatformSetting (default 30 days) with automated cleanup; disk alerts (`DiskSpaceLow`, `DiskSpaceCritical`); Grafana monitoring |
| **R-16** | Fraud / Leakage | Bulk customer export by a legitimate user (OWNER/MANAGER) for unauthorized purposes (e.g., customer list theft). | AST-01 | 2 | 3 | **6** | **Medium** | OWNER/MANAGER-only export endpoints with tenant scoping; rate limiting (`/api/v1/upload/`, general API limits); audit logging of exports; CSV injection sanitization |

---

## 5. Risk Treatment Plan

### Treatment Options Legend

| Option | Symbol | Description |
|--------|--------|-------------|
| Reduce | 🔽 | Implement or enhance controls to lower likelihood and/or impact |
| Transfer | 🔀 | Shift risk to third party (insurance, contract, outsourcing) |
| Accept | ✅ | Consciously retain risk with documented management approval |
| Avoid | ❌ | Discontinue activity or architecture that creates the risk |

### Risk Treatment Register

| ID | Risk Owner | Option | Treatment Description | ISO 27001:2022 Annex A Reference | Target L | Target I | Target Score | Target Level | Target Date |
|----|-----------|--------|----------------------|-----------------------------------|----------|----------|--------------|--------------|-------------|
| **R-01** | Security Lead | 🔽 Reduce | Maintain Vault-only secret handling; add Vault audit-device monitoring and alerting on secret reads; enforce periodic rotation of high-value credentials (DB, JWT, wallet); document break-glass procedure for Vault recovery. | A.5.17, A.8.2, A.8.24, A.5.37 | 2 | 5 | 10 | High→Medium accepted at 2×4 with rotation | 2027-03-31 |
| **R-02** | Security Lead | 🔽 Reduce | Keep signing credentials exclusively in Vault; add certificate expiry monitoring (90/30/7-day alerts); annual rotation of Apple/Google signing credentials; restrict credential injection tooling to controlled operator use. | A.5.17, A.8.24, A.8.16, LOYALLIA-DOC-10 | 1 | 4 | 4 | Low | 2027-03-31 |
| **R-03** | Backend Lead | 🔽 Reduce | Keep JWT keys in Vault with separation from `SECRET_KEY`; rotate `jwt_secret_key` annually and on any suspected compromise; evaluate RS256 for asymmetric verification; retain refresh-token revocation on password reset/deactivation. | A.5.17, A.8.5, A.8.24 | 1 | 5 | 5 | Medium | 2027-06-30 |
| **R-04** | Backend Lead | 🔽 Reduce | Maintain tenant-scoped query discipline and `TenantMiddleware`; extend cross-tenant test coverage with every new endpoint (security test gate in doc 08); evaluate PostgreSQL row-level security as defense-in-depth. | A.5.15, A.8.3, A.8.29 | 1 | 5 | 5 | Medium | 2027-06-30 |
| **R-05** | SRE Lead | 🔽 Reduce | Keep all service ports loopback-bound and nginx as the single entry point; enforce SSH key-only access and OS patching cadence; add host-level intrusion detection review to monthly ops checklist; retain the lesson from the 2026 credential rotation: never reuse leaked keys, rewrite exposed history. | A.8.7, A.8.9, A.8.20, A.8.22 | 1 | 5 | 5 | Medium | 2027-03-31 |
| **R-06** | Engineering Lead | 🔽 Reduce | Enforce branch protection and mandatory PR review on `main`; add secret scanning to CI (gitleaks or equivalent); require 2FA for all GitHub accounts with repository access. | A.8.4, A.8.28, A.5.21 | 1 | 4 | 4 | Low | 2027-03-31 |
| **R-07** | SRE Lead | 🔽 Reduce | Operate the single backup method (Celery `run_full_backup` → local MinIO `loyallia-backups`): confirm every daily job reaches `verified`; run quarterly restore-recovery tests into an isolated environment (`LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §3.3); keep retention active (`backup_retention_days`). **Open gap / accepted risk:** there is no off-site copy — pursue an off-server copy of the archives and keep the `.agents/` Vault rescue material off-box until one exists. | A.8.13, A.5.30, A.5.37 | 2 | 4 | 8 | Medium | 2027-03-31 |
| **R-08** | SRE Lead | 🔽 Reduce | Maintain and exercise DR runbook (compose-based recovery on a replacement host); semi-annual full-environment recovery drill measuring RTO/RPO; monitor replication lag and Sentinel health; re-evaluate warm standby annually as tenant base grows. | A.5.29, A.5.30, A.8.14 | 2 | 4 | 8 | Medium | 2027-06-30 |
| **R-09** | Security Lead | 🔽 Reduce | Execute quarterly access reviews (doc 04 §6) with archived evidence; keep impersonation PIN + justification + audit trail; add alerting on anomalous bulk exports and superadmin actions; maintain two-person control for destructive operations (restore, factory reset). | A.5.3, A.5.18, A.8.2, A.8.12 | 1 | 4 | 4 | Low | 2027-03-31 |
| **R-10** | Engineering Lead | 🔽 Reduce | Add `pip-audit` / `npm audit` (and container image scanning) to the quality gate; enable automated dependency update PRs; keep security test suites in the mandatory gate (doc 08). | A.8.8, A.8.29, A.5.21 | 2 | 3 | 6 | Medium | 2027-03-31 |
| **R-11** | Operations Lead | 🔽 Reduce | Maintain supplier register with criticality and exit options (doc 07); monitor vendor advisories/status pages; keep notification retries and multi-channel fallback; pre-define tenant communication templates for supplier outages. | A.5.19–A.5.22, A.5.23 | 2 | 3 | 6 | Medium | 2027-06-30 |
| **R-12** | compliance | 🔽 Reduce | Implement audit-log retention automation: archival of entries approaching 7 years, compliance alert at 6.5 years, and controlled purge after the retention window; keep immutability guarantees. | A.5.33, A.5.34, A.8.10 | 2 | 3 | 6 | Medium | 2027-06-30 |
| **R-13** | Backend Lead / compliance | 🔽 Reduce | Implement configurable customer data retention with anonymization task for inactive customers; document retention periods per data category in the privacy documentation; expose deletion workflows to data subject requests. | A.5.34, A.8.10, A.5.33 | 2 | 3 | 6 | Medium | 2027-06-30 |
| **R-14** | Backend Lead | 🔽 Reduce | Mask email addresses and identifiers in application logs (audit log exempt by design); add lint/review rule blocking PII interpolation in log calls; verify via `test_logging_security.py` extended coverage. | A.8.11, A.8.15, A.5.34 | 2 | 2 | 4 | Low | 2027-03-31 |
| **R-15** | SRE Lead | 🔽 Reduce | Keep backup retention cleanup active; add storage-quota alerting at 80% on MinIO and backup volumes; review object growth quarterly. | A.8.6, A.8.13 | 2 | 2 | 4 | Low | 2027-06-30 |
| **R-16** | Backend Lead / compliance | 🔽 Reduce | Add export anomaly alerts (volume thresholds, off-hours exports); retain OWNER-only export gating and audit logging; consider export approval workflow for large extracts. | A.8.12, A.5.18, A.8.16 | 1 | 3 | 3 | Low | 2027-06-30 |

---

## 6. Residual Risk Summary

After application of the risk treatment plan, the residual risk profile is as follows:

### Residual Risk Distribution

| Risk Level | Pre-Treatment Count | Post-Treatment Count | Change |
|------------|---------------------|----------------------|--------|
| **Critical** | 0 | 0 | — |
| **High** | 4 | 0 | −4 |
| **Medium** | 11 | 8 | −3 |
| **Low** | 1 | 8 | +7 |
| **Total** | **16** | **16** | — |

### Residual Risk Matrix (Post-Treatment)

| Likelihood \ Impact | 1 Negligible | 2 Minor | 3 Moderate | 4 Major | 5 Catastrophic |
|---------------------|-------------|---------|------------|---------|----------------|
| **3 Possible** | — | — | — | — | — |
| **2 Unlikely** | — | R-14, R-15 | R-10, R-11, R-12, R-13 | R-07, R-08 | R-01, R-03, R-04, R-05 |
| **1 Rare** | — | — | R-16 | R-02, R-06, R-09 | — |

### Highest Residual Risks (Post-Treatment)

| ID | Residual Level | Justification for Acceptance |
|----|---------------|------------------------------|
| **R-01** | High (10) | Vault compromise remains high-impact by construction (it holds every secret). Likelihood is reduced by Vault-only handling, token-file auth, allowlisted writes, and rotation, but impact cannot be reduced below major without splitting secret domains across separate stores, which is not proportionate at current scale. Re-evaluated annually. |
| **R-07** | Medium (8) | Backups are a single daily archive stored on the production server itself (local MinIO `loyallia-backups`); there is **no off-site / off-server / geographically separate copy**, so host or site loss can destroy data and backups together. On-server-only storage is an accepted, documented risk and an open gap (treatment R-07); residual is accepted pending quarterly restore-recovery test evidence and a future off-server copy. |
| **R-08** | Medium (8) | Single-host architecture is a business decision at current scale; DR restores on replacement hardware within RTO ≤ 4 h. Warm standby re-evaluated as the tenant base grows. |

### Management Approval of Residual Risk

The residual risk profile above has been reviewed and is deemed acceptable for Loyallia's current business context, regulatory environment, and risk appetite. All High risks are subject to time-bound treatment with owners; no Critical risks exist.

| Role | Name | Date | Approval |
|------|------|------|----------|
| Product Owner | — | 2026-12-08 | ☒ |
| compliance | — | 2026-12-08 | ☒ |

---

## 7. Annexes

### Annex A: Mapping to Compliance Checklist Findings

| Risk ID | Checklist Finding | Finding Description |
|---------|-------------------|---------------------|
| R-01 | Vault handling rules (REVIEW_RULES_COMPLIANCE) | Secret handling compliance verified; rotation history informs likelihood |
| R-06 | OWASP-06 | No dependency/secret scanning automation in CI |
| R-10 | OWASP-06 | No dependency vulnerability scanning in CI |
| R-12 | DR-01, L-11 | Audit log retention not enforced automatically |
| R-13 | DR-03 | No customer data retention policy |
| R-14 | E-03 | PII in application logs |
| R-15 | DR-06 | No notification data retention |

### Annex B: ISO 27001:2022 Annex A Controls Referenced

| Control ID | Control Title | Risks Applied |
|-----------|---------------|---------------|
| A.5.3 | Segregation of duties | R-09 |
| A.5.15 | Access control | R-04, R-09, R-16 |
| A.5.17 | Authentication information | R-01, R-02, R-03 |
| A.5.18 | Access rights | R-09, R-16 |
| A.5.19–A.5.22 | Supplier security controls | R-06, R-11 |
| A.5.23 | Information security for use of cloud services | R-01, R-11 |
| A.5.29 | Information security during disruption | R-07, R-08 |
| A.5.30 | ICT readiness for business continuity | R-07, R-08 |
| A.5.33 | Protection of records | R-07, R-12, R-13 |
| A.5.34 | Privacy and protection of PII | R-13, R-14, R-16 |
| A.5.37 | Documented operating procedures | R-01, R-07, R-08 |
| A.8.2 | Privileged access rights | R-01, R-09 |
| A.8.3 | Information access restriction | R-04 |
| A.8.4 | Access to source code | R-06 |
| A.8.5 | Secure authentication | R-03 |
| A.8.6 | Capacity management | R-15 |
| A.8.8 | Management of technical vulnerabilities | R-10 |
| A.8.10 | Information deletion | R-12, R-13 |
| A.8.11 | Data masking | R-14 |
| A.8.12 | Data leakage prevention | R-09, R-16 |
| A.8.13 | Information backup | R-07, R-15 |
| A.8.14 | Redundancy of information processing facilities | R-08 |
| A.8.15 | Logging | R-12, R-14 |
| A.8.16 | Monitoring activities | R-02, R-09, R-15 |
| A.8.20 | Networks security | R-05 |
| A.8.22 | Segregation in networks | R-05 |
| A.8.24 | Use of cryptography | R-01, R-02, R-03 |
| A.8.28 | Secure coding | R-06, R-10 |
| A.8.29 | Security testing in development and acceptance | R-04, R-10 |

### Annex C: Review and Maintenance

| Trigger | Action | Owner |
|---------|--------|-------|
| Annual calendar review | Full reassessment of all assets, risks, scores, and treatments | compliance |
| New significant threat intelligence | Ad-hoc review of affected risks | Security Officer |
| Major infrastructure change | Review of architecture-dependent risks (R-05, R-07, R-08, R-15) | SRE Lead |
| New compliance requirement | Review of legal/regulatory risks (R-12, R-13, R-14) | compliance |
| Security incident | Post-incident review; update risk register if new risk identified | Security Officer |
| Completion of treatment | Re-score treated risks; update residual risk summary | compliance |

---

*End of Document*

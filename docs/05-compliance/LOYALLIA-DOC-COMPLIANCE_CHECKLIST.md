---
title: "Loyallia — Production Compliance Checklist"
document_id: "LOYALLIA-DOC-COMPLIANCE_CHECKLIST.MD"
version: "1.1"
status: "approved"
last_updated: "2026-12-08"
author: "compliance"
owner: "compliance"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "N/A"
---

Owner: compliance · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-COMPLIANCE_CHECKLIST.MD |
| **Title** | Loyallia — Production Compliance Checklist |
| **Version** | 1.1 |
| **Date** | 2026-12-08 |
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
| **Location** | `docs/05-compliance/LOYALLIA-DOC-COMPLIANCE_CHECKLIST.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-12-08 | compliance | Re-baselined to the completed ISO 27001:2022 documentation set (docs 01–10, SoA 93/93). Added the compliance documentation index; corrected verified-stale findings (password minima now 12 across all schemas; wallet rate limit; monitoring stack framing — Sentry is optional, primary stack is Prometheus/Grafana/Loki/Alertmanager). Open compliance gaps retained and cross-referenced to the SoA treatment plan. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Engineering Lead | Author / Owner | Maintains document |
| Product Owner | Approver | Business validation |
| Security Officer | Reviewer | Security requirements validation |
| QA Lead | Reviewer | Quality assurance validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-01-ISMS-SCOPE | ISMS Scope Statement | Compliance documentation set |
| LOYALLIA-DOC-02-RISK-ASSESSMENT | Risk Assessment and Risk Treatment Plan | Compliance documentation set |
| LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY | Statement of Applicability (93/93 controls) | Compliance documentation set |
| LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY | Access Control Policy | Compliance documentation set |
| LOYALLIA-DOC-05-INCIDENT-MANAGEMENT | Incident Management Procedure | Compliance documentation set |
| LOYALLIA-DOC-06-BCP-DR-POLICY | Business Continuity and Disaster Recovery Policy | Compliance documentation set |
| LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT | Supplier and Service Management Policy | Compliance documentation set |
| LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY | Secure Development Policy | Compliance documentation set |
| LOYALLIA-DOC-09-LOGGING-MONITORING-POLICY | Logging and Monitoring Policy | Compliance documentation set |
| LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT | Cryptography and Key Management Policy | Compliance documentation set |
| LOYALLIA-DOC-REVIEW_RULES_COMPLIANCE | Rules Compliance Audit | Compliance documentation set |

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
| Security Officer | — | — | — | Pending Review |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-09-16 | Engineering Lead | Initial ISO controls added |
| Approved | 2026-09-16 | Engineering Lead | Document approved for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

# Loyallia — Production Compliance Checklist

> **Owner:** compliance · **Version:** 1.0 · **Review:** 2026-12-08 · **Classification:** internal

## Compliance Documentation Set — COMPLETE

The ISO/IEC 27001:2022 documentation set for Loyallia is **complete and synchronized with the production system as of 2026-12-08**. All documents carry the controlled header and are maintained under `docs/05-compliance/`.

| # | Document | Path | Status |
|---|----------|------|--------|
| 01 | ISMS Scope Statement | `docs/05-compliance/iso27001/LOYALLIA-DOC-01-ISMS-SCOPE.md` | ✅ Complete / synced |
| 02 | Risk Assessment & Risk Treatment Plan | `docs/05-compliance/iso27001/LOYALLIA-DOC-02-RISK-ASSESSMENT.md` | ✅ Complete / synced |
| 03 | Statement of Applicability (93/93 controls) | `docs/05-compliance/iso27001/LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.md` | ✅ Complete / synced |
| 04 | Access Control Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-04-ACCESS-CONTROL-POLICY.md` | ✅ Complete / synced |
| 05 | Incident Management Procedure | `docs/05-compliance/iso27001/LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` | ✅ Complete / synced |
| 06 | Business Continuity & DR Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-06-BCP-DR-POLICY.md` | ✅ Complete / synced |
| 07 | Supplier and Service Management Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT.md` | ✅ Complete |
| 08 | Secure Development Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY.md` | ✅ Complete |
| 09 | Logging and Monitoring Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-09-LOGGING-MONITORING-POLICY.md` | ✅ Complete |
| 10 | Cryptography and Key Management Policy | `docs/05-compliance/iso27001/LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT.md` | ✅ Complete |
| — | Production Compliance Checklist (this document) | `docs/05-compliance/LOYALLIA-DOC-COMPLIANCE_CHECKLIST.md` | ✅ Complete |
| — | Rules Compliance Audit | `docs/05-compliance/LOYALLIA-DOC-REVIEW_RULES_COMPLIANCE.md` | ✅ Complete |

**Statement of Applicability coverage:** 93/93 Annex A controls (Organizational 37, People 8, Physical 14, Technological 34) — see `LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.md`.

> **Note:** Documentation completeness is distinct from control implementation. The assessment below records the current control-implementation status; **open compliance gaps remain and are tracked** in the SoA treatment plan (`LOYALLIA-DOC-03` §6) and the roadmap at the end of this document.

## Last Compliance Assessment

**Audit Date:** 2026-04-29 (findings re-verified against the code base 2026-12-08)
**Auditor:** Compliance & Data Protection Officer (Automated Review)
**Scope:** Full codebase review — backend API, frontend, infrastructure, legal pages
**Status:** 6 FAIL / 9 PARTIAL / 63 PASS (78 checks across 7 categories)

## Table of Contents

1. [LOPDP (Ecuador Data Protection)](#1-lopd-ecuador-data-protection)
2. [GDPR (EU Data Protection)](#2-gdpr-eu-data-protection)
3. [OWASP Top 10 Coverage](#3-owasp-top-10-coverage)
4. [Input Validation](#4-input-validation)
5. [Error Handling](#5-error-handling)
6. [Rate Limiting](#6-rate-limiting)
7. [Data Retention](#7-data-retention)

## 1. LOPDP (Ecuador Data Protection)

Ley Orgánica de Protección de Datos Personales (LOPDP) — effective since May 2021.

| # | Requirement | Status | Evidence | Remediation |
|---|------------|--------|----------|-------------|
| L-01 | **Consent mechanism for cookie collection** | PASS | `CookieConsent.tsx` — displays banner, stores consent in `localStorage`, references LOPDP explicitly, links to privacy policy and terms. | — |
| L-02 | **Consent mechanism for data import (tenant → customer)** | PASS | `privacy/page.tsx` §3 — tenant declares under oath they obtained express consent. `terms/page.tsx` §2 — same obligation restated. | — |
| L-03 | **Purpose limitation (finalidad)** | PASS | `privacy/page.tsx` §2 — "strictamente para el diseño, despliegue y análisis de campañas de fidelización". No secondary use in code. | — |
| L-04 | **Data minimization** | PASS | Customer schemas collect only: name, email, phone, DOB, gender. No SSN, no national ID, no unnecessary PII. Import validates columns, strips data. | — |
| L-05 | **Right to deletion (derecho de cancelación)** | PASS | `customers/api.py` — `DELETE /{customer_id}/` performs permanent delete. Requires OWNER role. Audit logged before deletion. | — |
| L-06 | **Right to access (derecho de acceso)** | PASS | `customers/api.py` — `GET /{customer_id}/` returns full customer profile. `GET /export/` enables data portability. | — |
| L-07 | **Right to rectification (derecho de rectificación)** | PASS | `customers/api.py` — `PATCH /{customer_id}/` allows updating all customer fields. Audit logged. | — |
| L-08 | **Data portability** | PASS | `GET /api/v1/customers/export/` exports customer data as CSV; `GET /api/v1/tenants/privacy/data-export/` exports a full tenant ZIP. `GET /api/v1/customers/segments/{id}/export/` exports segment data. All are OWNER-only; segment export is not currently audit-logged. | — |
| L-09 | **Audit trail completeness** | PASS | `AuditLog` model — immutable (`save()` rejects updates, `delete()` raises ValueError). Records WHO/WHAT/WHEN/WHERE/WHY. 7-year retention stated. Self-auditing on read operations. | — |
| L-10 | **Audit trail immutability** | PASS | `audit/models.py` — `save()` checks `if self.pk and exists()` → raises `ValueError`. `delete()` always raises `ValueError`. | — |
| L-11 | **Audit trail retention (7 years)** | PARTIAL | Retention period documented in model docstring and privacy policy, but **no automated purge/cleanup task** exists to enforce or verify the 7-year window. | **Remediation:** Create a Celery beat task that monitors audit log age and alerts when entries approach 7-year boundary. Consider archival strategy for entries beyond retention. |
| L-12 | **Encargado del Tratamiento declaration** | PASS | Privacy policy §1 explicitly declares Loyallia as "Encargado del Tratamiento" and tenant as "Responsable del Tratamiento". | — |
| L-13 | **Security measures documentation** | PASS | Privacy policy §4 references technical and organizational measures, forensic audit trail, 7-year retention. | — |
| L-14 | **Data breach notification process** | FAIL | **No automated breach-notification mechanism found.** No endpoint or automated customer/regulator alert for data breach scenarios. LOPDP Art. 44 requires notification to the Superintendencia de Control del Poder de Mercado within 72 hours. A manual incident procedure now exists (`LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` §8.3), but detection→notification is not automated. | **Remediation:** Implement: (1) Incident detection via the Prometheus/Alertmanager stack, (2) Automated email template for affected users, (3) Escalation playbook with 72-hour SLA (see `LOYALLIA-DOC-05`), (4) Registration with Superintendencia as data processor. |

## 2. GDPR (EU Data Protection)

If serving EU users (even one), GDPR applies.

| # | Requirement | Status | Evidence | Remediation |
|---|------------|--------|----------|-------------|
| G-01 | **Cookie consent (opt-in, not just notice)** | FAIL | `CookieConsent.tsx` only offers "Aceptar Todo" — **no Reject button, no granular consent categories** (essential vs. analytics vs. marketing). GDPR requires freely given, specific consent with reject option. | **Remediation:** Add "Rechazar No Esenciales" button. Implement granular consent categories. Store consent preferences with timestamp. Add "Gestionar Cookies" link in footer. |
| G-02 | **Cookie consent withdrawal** | FAIL | No mechanism to withdraw consent after accepting. No cookie settings panel accessible from the UI. | **Remediation:** Add cookie settings modal accessible from footer. Store granular preferences. Allow toggling categories. |
| G-03 | **Data Processing Records (Art. 30)** | PARTIAL | Audit trail covers data access/modification, but no formal Record of Processing Activities (ROPA) document exists listing: categories of data, purposes, recipients, retention periods, transfers. | **Remediation:** Create ROPA document. Map each data category to legal basis, purpose, retention, and recipients. |
| G-04 | **Breach notification (Art. 33-34)** | FAIL | Same as L-14. No automated breach detection, no 72-hour notification process, no DPA contact mechanism. | **Remediation:** Same as L-14. Additionally: appoint DPO or EU representative if serving EU users. |
| G-05 | **Right to erasure (Art. 17)** | PASS | `DELETE /{customer_id}/` — permanent deletion. Audit logged. | — |
| G-06 | **Right to data portability (Art. 20)** | PASS | CSV export endpoints with structured, machine-readable format. | — |
| G-07 | **Lawful basis for processing** | PARTIAL | Consent is documented for customers, but no explicit lawful basis selection per processing activity. For B2B SaaS, legitimate interest may apply, but should be documented. | **Remediation:** Document lawful basis per processing activity in ROPA. |
| G-08 | **Data minimization (Art. 5(1)(c))** | PASS | Only necessary fields collected. No excessive data gathering. | — |
| G-09 | **Storage limitation (Art. 5(1)(e))** | PARTIAL | 7-year audit retention documented, but no automated data retention enforcement for customer data, sessions, or other PII. | **Remediation:** Implement automated data retention policies with configurable TTL per data category. |
| G-10 | **International data transfers** | PARTIAL | Infrastructure appears to be Ecuador-based (`.ec` TLD, SRI references), but no explicit data transfer impact assessment or SCCs documented if EU data is processed. | **Remediation:** If serving EU users, document data location, implement SCCs or rely on adequacy decisions. |

## 3. OWASP Top 10 Coverage (2021)

| # | Category | Status | Evidence | Remediation |
|---|----------|--------|----------|-------------|
| OWASP-01 | **A01: Broken Access Control** | PASS | Tenant isolation via `TenantMiddleware` + `request.tenant` scoping on every query. Role-based access via `@require_role()` decorator. `is_owner()` / `is_manager_or_owner()` checks. JWT auth on all protected endpoints. | — |
| OWASP-02 | **A02: Cryptographic Failures** | PASS | Argon2 password hashing (strongest available). JWT with HS256 and separate secret key. HMAC-signed QR codes. TLS 1.2/1.3 enforced in Nginx. HTTPS-only in production. Vault for secrets management. | — |
| OWASP-03 | **A03: Injection** | PASS | Django ORM (parameterized queries) throughout. Pydantic schema validation on all inputs. No raw SQL observed. CSV injection prevention (`_sanitize_csv_cell`). | — |
| OWASP-04 | **A04: Insecure Design** | PASS | Multi-tenant architecture with strict isolation. Immutable audit trail. Refresh token rotation (B-002). Account lockout after failed attempts. Rate limiting middleware. | — |
| OWASP-05 | **A05: Security Misconfiguration** | PASS | `DEBUG=False` in production. `SECRET_KEY` from Vault. Security headers in production Nginx config (CSP, HSTS with `includeSubDomains`, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy). `preload` directive is not currently enabled. | — |
| OWASP-06 | **A06: Vulnerable and Outdated Components** | PARTIAL | No `pip-audit` or `npm audit` in CI pipeline observed. Dependency versions not pinned in reviewed files. | **Remediation:** Add `pip-audit` and `npm audit --production` to CI. Pin dependency versions. Enable Dependabot/Renovate. |
| OWASP-07 | **A07: Identification and Authentication Failures** | PASS | JWT with rotation. Refresh tokens are single-use (revoked after use). Account lockout after 5 failed attempts (15-min lockout). Password validation: Django validators **and** all REST schemas (`RegisterIn`, `ResetPasswordIn`, `ChangePasswordIn`) enforce a 12-character minimum with complexity. OTP-based email/phone verification. Google OAuth with audience validation. | — |
| OWASP-08 | **A08: Software and Data Integrity Failures** | PASS | HMAC-signed QR codes. Webhook signature verification (`X-Payment-Signature`). Celery task serialization via JSON only. | — |
| OWASP-09 | **A09: Security Logging and Monitoring Failures** | PASS | Structured JSON logging (`JsonFormatter`). Immutable audit trail. Request ID tracing (B-011). Rate limit violation logging. Monitoring/alerting via Prometheus, Grafana, Loki, Alertmanager (see `LOYALLIA-DOC-09-LOGGING-MONITORING-POLICY.md`); optional Sentry error tracking when `SENTRY_DSN` is configured (B-013). | — |
| OWASP-10 | **A10: Server-Side Request Forgery (SSRF)** | PASS | Google tokeninfo endpoint is hardcoded (`https://oauth2.googleapis.com/tokeninfo`). No user-controlled URLs used in server-side requests. MinIO endpoint from env config. | — |

## 4. Input Validation

### 4.1 API Endpoint Validation

| # | Endpoint | Status | Evidence | Remediation |
|---|----------|--------|----------|-------------|
| V-01 | `POST /auth/register/` | PASS | `RegisterIn` — `EmailStr` validation, password min 12 chars (schema-level `AUTH_PASSWORD_MIN_LENGTH_12`, matching Django validators), business_name required, field stripping. | — |
| V-02 | `POST /auth/login/` | PASS | `LoginIn` — `EmailStr` + password string. No injection vector. | — |
| V-03 | `POST /auth/refresh/` | PASS | `RefreshIn` — refresh_token string. Hashed before DB lookup. | — |
| V-04 | `POST /auth/password-reset/request/` | PASS | `PasswordResetRequestIn` — `EmailStr`. Rate limited (3/hour). | — |
| V-05 | `POST /auth/password-reset/confirm/` | PASS | `PasswordResetConfirmIn` — `EmailStr`, otp string, new_password min 12 chars (schema-level `AUTH_PASSWORD_MIN_LENGTH_12`, matching Django validators). | — |
| V-06 | `POST /auth/verify-email/` | PASS | `VerifyEmailIn` — `EmailStr` + otp string. | — |
| V-07 | `POST /auth/invite/` | PASS | `InviteIn` — `EmailStr`, role validated against allowed set (MANAGER, STAFF only). | — |
| V-08 | `POST /auth/google/login/` | PASS | `GoogleTokenIn` — credential string. Audience validation against client_id. Email verified check. | — |
| V-09 | `POST /api/v1/auth/phone/verify-phone/start/` | PASS | `PhoneVerifyRequestIn` — E.164 regex validation (`^\+[1-9]\d{7,14}$`). | — |
| V-10 | `POST /customers/import/` | PASS | File size limit (default 10MB via `IMPORT_MAX_FILE_SIZE_BYTES`). Format validation (.csv/.xlsx only). Column validation. Email regex. Duplicate detection. Row-level error handling. | — |
| V-11 | `POST /customers/enroll/` (public) | PASS | `CustomerCreateIn` — Pydantic validation, `EmailStr`, name validators, gender enum. Card ID validated against DB. | — |
| V-12 | `PATCH /customers/{id}/` | PASS | `CustomerUpdateIn` — all optional fields, name validators, gender enum. | — |
| V-13 | `POST /notifications/send/` | PASS | `SendNotificationSchema` — Pydantic model with required fields. Tenant scoping. | — |
| V-14 | `POST /billing/payment-methods/` | PASS | `AddPaymentMethodSchema` — tokenized card data only (no raw card numbers). | — |
| V-15 | `POST /billing/webhook/` | PASS | HMAC signature verification before processing. JSON parse error handling. | — |
| V-16 | Audit API filters | PASS | Query parameters typed (`int`, `str`). Django ORM filters (parameterized). | — |

### 4.2 File Upload Security

| # | Check | Status | Evidence | Remediation |
|---|-------|--------|----------|-------------|
| V-17 | File size limit | PASS | `IMPORT_MAX_FILE_SIZE_BYTES` defaults to 10MB (`CustomerImportService.MAX_FILE_SIZE`) and is enforced before pandas load. | — |
| V-18 | File type validation | PASS | Extension check (`.csv`, `.xlsx`, `.xls`). pandas parsing with error handling. | — |
| V-19 | CSV injection prevention | PASS | `_sanitize_csv_cell()` prefixes dangerous chars (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'`. | — |
| V-20 | Content-type validation | PARTIAL | Only extension-based check. No MIME type validation. | **Remediation:** Add `python-magic` or similar for MIME type verification alongside extension check. |

## 5. Error Handling

| # | Requirement | Status | Evidence | Remediation |
|---|------------|--------|----------|-------------|
| E-01 | **No stack traces in production** | PASS | `DEBUG=False` in production. `HttpError` for user-facing errors with localized messages. Generic "SERVER_ERROR" message for unexpected exceptions. | — |
| E-02 | **Structured error responses** | PASS | All errors return `{"success": false, "message": "..."}` format via `HttpError`. Rate limit returns structured JSON with `retry_after`. | — |
| E-03 | **Logging without PII** | PARTIAL | `JsonFormatter` includes `request_id`, `tenant_id`, `user_id` but not raw PII. However, audit log stores `actor_email` in plaintext, and some `logger.info()` calls include email addresses (e.g., `"Password reset requested for %s"`). | **Remediation:** Mask email addresses in application logs (show `u***@domain.com`). Audit log is exempt (compliance requirement), but application logs should not contain PII. |
| E-04 | **Exception tracking** | PASS | Optional Sentry error tracking (enabled when `SENTRY_DSN` is set) configured with `send_default_pii=False`. Primary observability is Prometheus/Grafana/Loki/Alertmanager. | — |
| E-05 | **Webhook error handling** | PASS | Payment webhook: signature verification, JSON parse error handling, 401/400 responses. | — |

## 6. Rate Limiting

| # | Endpoint Category | Status | Evidence | Remediation |
|---|------------------|--------|----------|-------------|
| R-01 | Login (`/auth/login`) | PASS | 60 req/min per IP (middleware). Redis-backed. | — |
| R-02 | Registration (`/auth/register`) | PASS | 10 req/min per IP. | — |
| R-03 | Phone verification (`/auth/phone/`) | PASS | 30 req/min per IP via middleware; additionally 5 starts per phone per 10 min and 5 check attempts per phone per 15 min (in-handler). | — |
| R-04 | Password reset | PASS | 5 req/hour per IP (`FORGOT_PASSWORD_RATE_LIMIT_MAX=5`, window=3600 s); in-handler via cache. | — |
| R-05 | General auth endpoints | PASS | 60 req/min per IP (catch-all `/api/v1/auth/`). | — |
| R-06 | Wallet/PKPass endpoints | PASS | 120 req/min per IP (`/api/v1/wallet/`); tighter per-user sub-limits on wallet-studio endpoints (templates 30, AI 10, generate 5). | — |
| R-07 | Scanner endpoints | PASS | 120 req/min per user. | — |
| R-08 | Analytics endpoints | PASS | 60 req/min per user. | — |
| R-09 | Notification endpoints | PASS | 30 req/min per user. | — |
| R-10 | General API | PASS | 200 req/min per IP (catch-all). | — |
| R-11 | Payment webhook | PASS | 100 req/min per IP (`STRIPE_WEBHOOK_RATE_LIMIT_MAX=100`, window=60 s) via `@rate_limit` decorator on `/api/v1/billing/payments/webhook/`. HMAC signature verification also enforced. | — |
| R-12 | Health check endpoint | PASS | Exempted from rate limiting (correct behavior). | — |
| R-13 | Rate limit fail behavior | PASS | Auth endpoints fail CLOSED (HTTP 503) when Redis/cache is unavailable; non-auth endpoints fail open. Prevents brute force during Redis outages while preserving availability for public reads. | — |

## 7. Data Retention

| # | Data Category | Status | Evidence | Remediation |
|---|--------------|--------|----------|-------------|
| DR-01 | **Audit log retention (7 years)** | PARTIAL | Retention period documented but no automated enforcement. No archival or purge mechanism. | **Remediation:** Implement: (1) Celery beat task to flag entries older than 7 years, (2) Archive to cold storage before deletion, (3) Alert compliance team at 6.5 years. |
| DR-02 | **Refresh token cleanup** | PASS | Celery beat task `cleanup-expired-refresh-tokens` runs daily at 3 AM. Tokens revoked on password reset, user deactivation, and logout. | — |
| DR-03 | **Customer data retention** | FAIL | **No automated retention policy.** Customer data persists indefinitely even after account closure. No configurable TTL. | **Remediation:** Implement configurable retention policy (e.g., 2 years after last activity). Add anonymization task for inactive customers. |
| DR-04 | **Session data retention** | PASS | JWT access tokens expire in 60 minutes. Refresh tokens expire in 30 days with rotation and are cleaned up daily at 3 AM by Celery beat. Django default session engine is database-backed; the 5-minute Redis TTL is the default cache timeout, not the session timeout. | — |
| DR-05 | **OTP data retention** | PASS | OTPs stored in Redis with 15-minute TTL. Verified OTPs are consumed (one-time use). | — |
| DR-06 | **Campaign/notification data** | FAIL | **No retention policy for sent notifications.** Marketing notifications accumulate indefinitely. | **Remediation:** Implement archival task for notifications older than 1 year. Keep aggregate stats, purge message bodies. |

## Open Compliance Gaps

The following findings remain **open** as of 2026-12-08. Each is cross-referenced to the Statement of Applicability treatment plan (`LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.md` §6) and the risk register (`LOYALLIA-DOC-02-RISK-ASSESSMENT.md`). These are the tracked compliance gaps; they are NOT resolved and must not be reported as complete.

| # | ID | Type | Severity | Category | Issue | Priority | SoA / Risk Ref |
|---|----|------|----------|----------|-------|----------|---------------|
| 1 | L-14 | FAIL | HIGH | LOPDP | No automated breach-notification mechanism | P0 | SoA 5.26, 5.34 |
| 2 | G-04 | FAIL | HIGH | GDPR | No breach notification (same as L-14) | P0 | SoA 5.26, 5.34 |
| 3 | G-01 | FAIL | HIGH | GDPR | Cookie consent missing reject option | P1 | SoA 5.34 |
| 4 | G-02 | FAIL | HIGH | GDPR | No cookie consent withdrawal mechanism | P1 | SoA 5.34 |
| 5 | DR-03 | FAIL | HIGH | Retention | No customer data retention policy | P1 | SoA 8.10, 5.34; Risk R-13 |
| 6 | DR-06 | FAIL | MED | Retention | No notification data retention | P2 | SoA 8.10; Risk R-15 |
| 7 | L-11 | PARTIAL | MED | LOPDP | Audit log retention not enforced automatically | P2 | SoA 5.33, 8.10; Risk R-12 |
| 8 | DR-01 | PARTIAL | MED | Retention | Audit log retention not enforced (same as L-11) | P2 | SoA 5.33, 8.10; Risk R-12 |
| 9 | G-03 | PARTIAL | MED | GDPR | No formal Record of Processing Activities (ROPA) | P2 | SoA 5.34 |
| 10 | G-07 | PARTIAL | MED | GDPR | Lawful basis per processing activity undocumented | P2 | SoA 5.34 |
| 11 | G-09 | PARTIAL | MED | GDPR | Storage limitation not enforced for customer PII | P2 | SoA 8.10, 5.34 |
| 12 | G-10 | PARTIAL | MED | GDPR | No international data-transfer assessment / SCCs | P2 | SoA 5.34 |
| 13 | OWASP-06 | PARTIAL | MED | OWASP | No dependency vulnerability scanning in CI | P2 | SoA 8.8; Risk R-10 |
| 14 | E-03 | PARTIAL | LOW | Error Handling | PII in application logs | P2 | SoA 8.11; Risk R-14 |
| 15 | V-20 | PARTIAL | LOW | Validation | No MIME type validation on uploads | P3 | SoA 8.28 |

> **Counts:** 6 FAIL + 9 PARTIAL = 15 open findings (of 78 checks). L-11/DR-01 are the same underlying issue (audit-log retention enforcement); L-14/G-04 are the same underlying issue (breach notification). The full evidence and remediation text for each finding is in the category sections above.

## Priority Remediation Roadmap

> These items are **open** and tracked in the SoA treatment plan (`LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY.md` §6). Checkboxes remain unchecked until the control is verifiably implemented.

### P0 — Immediate (Before Launch)
- [ ] Implement breach notification playbook and automated alerting
- [ ] Register as data processor with relevant authorities

### P1 — Pre-Production
- [ ] Add granular cookie consent with reject option
- [ ] Add cookie settings management panel
- [ ] Implement customer data retention policy with automated cleanup

### P2 — Post-Launch (30 days)
- [ ] Add `pip-audit` and `npm audit` to CI pipeline
- [ ] Create Record of Processing Activities (ROPA) with lawful basis per activity
- [ ] Document international data-transfer position (SCCs / adequacy) if serving EU users
- [ ] Implement audit log archival strategy (7-year enforcement)
- [ ] Implement configurable customer/notification data retention (storage limitation)
- [ ] Mask PII in application logs

### P3 — Nice to Have
- [ ] Add MIME type validation for file uploads
- [ ] Create Data Protection Impact Assessment (DPIA) template

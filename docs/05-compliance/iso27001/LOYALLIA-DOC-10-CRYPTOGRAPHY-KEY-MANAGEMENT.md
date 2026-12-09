---
title: "Cryptography and Key Management Policy"
document_id: "LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT.MD"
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
| **Document ID** | LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT.MD |
| **Title** | Cryptography and Key Management Policy |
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
| **Location** | `docs/05-compliance/iso27001/LOYALLIA-DOC-10-CRYPTOGRAPHY-KEY-MANAGEMENT.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | compliance | Initial release. Documents cryptographic use (A.8.24) and key/secret management via HashiCorp Vault. References Vault key names only — no secret material, key contents, or certificates are recorded in this document. |
| 1.1 | 2026-12-09 | compliance | Aligned backup/DR statements with the single-method reality; recorded on-server-only backup as a documented risk. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Product Owner | Approver | Business validation |
| compliance | Owner | Maintains document |
| Engineering Lead | Reviewer | Technical accuracy |
| Security Officer | Reviewer | Cryptographic requirements validation |
| Operations / SRE Lead | Reviewer | Key management operations |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-02-RISK-ASSESSMENT | Risk Assessment and Risk Treatment Plan | Risks R-01, R-02, R-03 addressed here |
| LOYALLIA-DOC-03-STATEMENT-OF-APPLICABILITY | Statement of Applicability | Control A.8.24 selected here |
| LOYALLIA-DOC-07-SUPPLIER-SERVICE-MANAGEMENT | Supplier and Service Management Policy | Supplier credential handling |
| LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY | Secure Development Policy | No secrets in code; crypto in development |
| LOYALLIA-DOC-06-BCP-DR-POLICY | Business Continuity and Disaster Recovery Policy | Backup/restore continuity and Vault rescue material handling |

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
| Draft | 2026-12-08 | compliance | Initial cryptography and key management policy |
| Approved | 2026-12-08 | Product Owner | Document approved for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Key rotation / suspected compromise | — | Triggered by rotation or security event |

# Cryptography and Key Management Policy

## ISO/IEC 27001:2022 — Use of Cryptography (A.8.24)

> **Classification note:** This document references secret and key **names** (Vault keys) only. It MUST NEVER contain secret values, private keys, certificate contents, passwords, or tokens. Actual material lives exclusively in HashiCorp Vault.

---

## 1. Purpose and Scope

### 1.1 Purpose

This policy defines how Loyallia uses cryptographic controls to protect the confidentiality, integrity, and authenticity of data and communications, and how cryptographic keys and secrets are generated, stored, distributed, rotated, and destroyed.

### 1.2 Scope

This policy covers all cryptography used by the Loyallia platform, including:

- Secret and key storage (HashiCorp Vault).
- Authentication tokens (JWT signing).
- Password and PIN hashing.
- Digital wallet pass signing (Apple PKPass, Google Wallet) and pass QR token signing (HMAC).
- Data-in-transit protection (TLS) and data-at-rest protection (backup encryption).

---

## 2. Cryptographic Use Inventory (A.8.24)

| Use | Algorithm / Method | Purpose | Key / Secret Reference |
|-----|--------------------|---------|------------------------|
| Data in transit | TLS 1.2 / 1.3 (nginx) | Encrypt client↔server traffic | Let's Encrypt certificates on the host |
| Password / PIN hashing | Argon2 (primary), PBKDF2 (fallback) | One-way credential storage | N/A (hashing, not reversible keys) |
| JWT signing | HS256 (default); RS256 optional | Access/refresh token authenticity | Vault: `jwt_secret_key` (HS256); `jwt_private_key` / `jwt_public_key` (RS256) |
| Apple Wallet pass signing | PKCS#7 signature over the pass | Pass authenticity for Apple Wallet | Vault: `apple_cert_pem`, `apple_cert_key_pem`, `apple_wwdr_cert_pem` |
| Google Wallet passes | Service-account-signed JWT | Pass authenticity for Google Wallet | Vault: `google_service_account_json`, `google_wallet_issuer_id` |
| Pass QR token signing | HMAC-SHA256 (truncated to 16 hex chars) | QR token integrity/authenticity | Vault: `pass_hmac_secret` |
| Vault rescue material encryption | `age` | Encrypt Vault unseal/rescue material captured at provisioning | `.agents/` (`vault_init_rescue.json`, `vault_secrets_rescue.json`, `.age`) |
| Backup archive encryption (in-app pipeline) | GPG (optional) | Encrypt the backup archive before upload to MinIO when a key is configured | PlatformSetting `backup_gpg_key_id` |
| Refresh token storage | SHA-256 hash | Store revocable refresh tokens | N/A (hash only; raw token not stored) |

---

## 3. Secrets Management — HashiCorp Vault

### 3.1 Vault as the Single Secret Store

- **All** secrets (database credentials, JWT keys, OAuth client secrets, wallet signing certificates, service-account keys, API keys) are stored in **HashiCorp Vault** KV v2.
- Vault path: `secret/data/loyallia/production` (or `secret/data/loyallia/development` in development).
- Secrets are **never** stored in code, configuration files, environment/`.env` files, or Git. The `certs/` directory may hold local credentials but is git-ignored (only `certs/README.md` is tracked) and must never be committed.
- Runtime secret retrieval is via `common.vault.get_secret(key)` (`backend/common/vault.py`).

### 3.2 Runtime Access and Injection

- Vault is authenticated with a token **mounted at `/run/loyallia-vault/token`** inside containers (not embedded in images or config).
- Secrets are read at runtime and cached in-process with a **5-minute (300 s) TTL**; `clear_cache()` is called after any Vault write.
- Development and production use **separate credentials and separate Vault paths**, so a development compromise cannot reach production services.

### 3.3 Controlled Writes

Vault writes (`put_secret`) are:

- **SUPER_ADMIN-only**;
- **Allowlisted and validated** (only known integration keys may be written — `backend/apps/tenants/super_admin_api/integration_config.py`);
- **Audited** (recorded in the audit log).

Root tokens are revoked after initial setup. Vault's unseal keys / root token (`init.json`) are **not** stored in backup archives: they are captured once at provisioning as age-encrypted rescue files under `.agents/` (`vault_init_rescue.json`, `vault_secrets_rescue.json`) and must be kept available off-box so Vault can be unsealed after a rebuild (`LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §5). Treat `.agents/` as the most sensitive recovery material in the estate.

---

## 4. Key and Secret Handling by Category

### 4.1 JWT Signing Keys (R-03)

- JWT signing keys are held in Vault, **isolated from the Django `SECRET_KEY`**.
- **HS256** is the default (symmetric `jwt_secret_key`). **RS256** (asymmetric `jwt_private_key`/`jwt_public_key`) is available and used when asymmetric keys are configured (`backend/apps/authentication/tokens.py`).
- Access tokens live **60 minutes**; refresh tokens live **30 days** and are stored **hashed (SHA-256)** and revocable (`RefreshToken` model).
- Rotation: keys are rotated periodically and immediately on any suspected compromise (see §6).

### 4.2 Wallet Signing Credentials (R-02)

- **Apple Wallet:** the pass-signing certificate and key (`apple_cert_pem`, `apple_cert_key_pem`) and the Apple WWDR certificate (`apple_wwdr_cert_pem`) are stored **only in Vault** and read at pass-signing time (`backend/apps/customers/pass_engine/apple_pass.py`). No certificate contents are exposed via API or logs.
- **Google Wallet:** the service-account JSON (`google_service_account_json`) and issuer ID (`google_wallet_issuer_id`) are stored only in Vault (`backend/apps/customers/pass_engine/google_pass.py`).
- Certificate expiry is monitored (see §6); annual rotation of wallet signing credentials is planned.

### 4.3 Pass QR Token Signing (HMAC)

- QR tokens carry the form `serial:timestamp:hex_hmac`.
- The HMAC is `HMAC-SHA256(serial:timestamp, pass_hmac_secret)`, truncated to 16 hex characters, and verified with a **constant-time comparison** (`hmac.compare_digest`) to prevent timing attacks (`backend/apps/customers/pass_engine/qr_generator.py`).
- `pass_hmac_secret` is stored only in Vault and rotated on suspicion of compromise.

### 4.4 Password and PIN Hashing (A.8.5 / 5.17)

- User passwords and security PINs are hashed with **Argon2** (primary) with **PBKDF2** as fallback (`PASSWORD_HASHERS`).
- Passwords have a **12-character minimum** enforced at both the Django validator and API-schema layers.
- Plain-text credential storage is prohibited.

---

## 5. Data Protection Summary

| State | Control |
|-------|---------|
| **In transit** | HTTPS only via nginx (TLS 1.2/1.3, modern cipher suites, OCSP stapling, HSTS); passwords/tokens never sent over plaintext |
| **At rest — application data** | PostgreSQL on the production host; MinIO for objects; secrets in Vault |
| **At rest — backups** | Backup archives in the local MinIO bucket `loyallia-backups` (optional GPG archive encryption via PlatformSetting `backup_gpg_key_id`); Vault unseal/rescue material under `.agents/` is age-encrypted. **No off-site copy exists** — archives are stored on the same server (documented, accepted risk, `LOYALLIA-DOC-02-RISK-ASSESSMENT.md` R-07) |

---

## 6. Key Lifecycle and Rotation

| Phase | Requirement |
|-------|-------------|
| **Generation** | Keys/secrets generated with sufficient entropy; no hard-coded or reused secrets |
| **Distribution** | Via Vault only; injected at runtime through the mounted token |
| **Storage** | Vault KV v2; never in code/config/Git |
| **Rotation** | Periodic rotation for high-value credentials (DB, JWT, wallet signing, HMAC); **immediate** rotation on suspected compromise. A credential rotation and Git-history rewrite were performed after a past test-key leak (lesson retained). |
| **Revocation / destruction** | Revoke on role change/termination; destroy retired keys in Vault; never reuse leaked keys |
| **Compromise response** | Rotate all affected secrets, invalidate sessions/tokens, and follow `LOYALLIA-DOC-05-INCIDENT-MANAGEMENT.md` |

> **Planned controls:** certificate-expiry monitoring (90/30/7-day alerts), documented periodic rotation schedule, and an automated secret-scanning gate in CI (see `LOYALLIA-DOC-08-SECURE-DEVELOPMENT-POLICY.md` §6.4).

---

## 7. Prohibited Practices

- Hard-coding secrets, keys, tokens, or passwords in source, configuration, or tests.
- Committing `.env` files, private keys, or certificate contents to Git.
- Printing, logging, or returning secrets in API responses.
- Reusing development credentials in production.
- Storing raw refresh tokens or plain-text passwords.
- Bypassing Vault (e.g., embedding secrets in Docker images).

---

## 8. Roles and Responsibilities

| Role | Responsibility |
|------|----------------|
| **Security Officer** | Defines cryptographic requirements; drives key rotation and compromise response |
| **Engineering Lead** | Enforces no-secret-in-code standards; correct cryptographic use in code |
| **Operations / SRE Lead** | Operates Vault, key injection, backup encryption, TLS certificates |
| **compliance** | Owns this policy; verifies cryptographic control coverage in the SoA |

---

## 9. Related Documents

| Document | Location |
|---|---|
| Vault secret handling | `backend/common/vault.py` |
| JWT token handling | `backend/apps/authentication/tokens.py` |
| Apple pass signing | `backend/apps/customers/pass_engine/apple_pass.py` |
| Pass QR HMAC | `backend/apps/customers/pass_engine/qr_generator.py` |
| Backup archive encryption | `backend/apps/backup/` |
| Vault rescue material (age) | `.agents/` (provisioning rescue-export; see `docs/04-runbooks/LOYALLIA-DOC-BACKUP_OPERATIONS_RUNBOOK.md` §5) |
| TLS / security headers | `deploy/rewards.loyallia.com.conf` |
| Vault runbook | `docs/04-runbooks/LOYALLIA-DOC-VAULT.md` |

---

*End of Document*

---
title: "LOYALLIA — Wallet Pass Engine Architecture (Apple PKPass & Google Wallet)"
document_id: "LOYALLIA-DOC-PASS-ENGINE-ARCHITECTURE"
version: "1.0"
status: "approved"
last_updated: "2026-12-08"
author: "Engineering Lead"
owner: "Engineering Lead"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "LOYALLIA-DOC-ARCHITECTURE"
---

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-PASS-ENGINE-ARCHITECTURE |
| **Title** | LOYALLIA — Wallet Pass Engine Architecture (Apple PKPass & Google Wallet) |
| **Version** | 1.0 |
| **Date** | 2026-12-08 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011 |
| **Parent Document** | LOYALLIA-DOC-ARCHITECTURE |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/02-architecture/LOYALLIA-DOC-PASS-ENGINE-ARCHITECTURE.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-08 | Engineering Lead | Initial release. Describes the wallet pass engine (`backend/apps/customers/pass_engine/**`) as built: Apple PKPass generation and signing, Apple PassKit web service, APNs pass-update pushes, Google Wallet class/object lifecycle, unified notifications, HMAC QR tokens, per-card-type field layouts, Vault-backed credentials, and the async task topology. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Engineering Lead | Author / Owner | Maintains document |
| Product Owner | Approver | Business validation |
| Security Officer | Reviewer | Secret handling and pass-auth validation |
| QA Lead | Reviewer | Test coverage validation |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-DOC-ARCHITECTURE | System Architecture | Parent |
| LOYALLIA-DOC-APPLE_WALLET_WEB_PKPASS_NFC | Apple Wallet Web PKPass and NFC Architecture | Reference (Apple product requirements, NFC gating, operator setup) |
| LOYALLIA-DOC-DATA-MODEL | Data Model (generated from code) | Subject (`CustomerPass`, `ApplePassRegistration`, `Card`) |
| LOYALLIA-DOC-API-REFERENCE | API Reference (generated from OpenAPI) | Subject (HTTP surface) |
| LOYALLIA-DOC-BOOTSTRAP_ARCHITECTURE | Zero Trust Bootstrap Architecture | Reference (certificate auto-discovery into Vault) |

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
| Engineering Lead | — | — | 2026-12-08 | Approved |
| Product Owner | — | — | 2026-12-08 | Approved |
| Security Officer | — | — | — | Pending Review |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-12-08 | Engineering Lead | Written from `backend/apps/customers/pass_engine/**` |
| Approved | 2026-12-08 | Engineering Lead | Document approved for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

---

# LOYALLIA — Wallet Pass Engine Architecture (Apple PKPass & Google Wallet)

Owner: backend · Version: 1.0 · Review: 2026-12-08 · Classification: internal

## 1. Purpose & Scope

The pass engine (`backend/apps/customers/pass_engine/`) turns a
`CustomerPass` into a wallet instrument: a **signed Apple `.pkpass`**, a
**Google Wallet save URL / wallet object**, and a **scannable HMAC QR token**,
and keeps installed passes up to date through Apple's PassKit web service and
Google's Wallet push messages.

This document describes that engine as built. Product/UX requirements and
NFC gating rules: LOYALLIA-DOC-APPLE_WALLET_WEB_PKPASS_NFC.

## 2. Module Map (`backend/apps/customers/pass_engine/`)

| Module | Responsibility |
|--------|----------------|
| `apple_pass.py` | Core Apple engine: config readiness + diagnostics, `pass.json` assembly (incl. optional `nfc` dictionary), manifest hashing, PKCS#7 signing, `.pkpass` ZIP assembly (`generate_pkpass`) |
| `apple_pass_builders.py`, `apple_field_builders.py`, `apple_field_layouts.py`, `apple_field_layouts_ext.py` | Per-card-type PassKit field layout system (internal to pass_engine; layouts extracted to stay under the project file-size limit) |
| `apple_v2_builders.py` | WalletStudio V2 metadata → Apple PassKit field groups (UnifiedField → Apple fields, incl. `changeMessage` mapping) |
| `apple_image_utils.py` | Pass image generation and colour conversion helpers |
| `apple_pass_web_service.py` | Apple PassKit **web service** (the 4 mandatory update endpoints) |
| `apple_push.py` | APNs pass-update pushes (background, empty payload) |
| `google_pass.py` | Google Wallet engine: service-account auth, loyalty class + wallet object lifecycle, save URLs, push messages |
| `notify.py` | Unified wallet notification engine across both platforms |
| `campaign_message.py` | Apple campaign-message writer (mutates `pass_data["last_message"]` so PassKit `changeMessage` fires) |
| `field_notifications.py` | Field-level notification semantics per platform (Apple `changeMessage`, Google `addMessage`) |
| `qr_generator.py` | HMAC-SHA256-signed QR token generation + QR image storage (MinIO) |
| `schema.py` | Backend mirror of the frontend pass schema (parity with the golden fixture `frontend/src/components/wallet/types/__tests__/golden/pass-schema.json`; the frontend owns the canonical schema) |
| `builders/` (`base.py`, `loyalty.py`, `giftcard.py`, `offer.py`, `card_info.py`, `images.py`) | Per-card-type pass builders feeding the Apple/Google generators |

The engine is driven by `backend/apps/customers/tasks.py` (Celery, queue
`pass_generation`) and served by `backend/apps/customers/wallet_api.py`
(HTTP) and `apple_pass_web_service.py` (Apple callbacks).

## 3. Credential Model — Vault-Backed, Runtime-Only

**All wallet credentials are read from Vault at runtime**
(`common.vault.get_secret()`, 5-minute cache). Nothing is read from `.env`,
hardcoded, or written to disk by the engine.

| Vault key | Used by | Purpose |
|-----------|---------|---------|
| `apple_wallet_enabled` | `apple_pass.py` | Operator gate for Apple readiness |
| `apple_pass_type_identifier` | `apple_pass.py`, `apple_push.py` | `pass.json` passTypeIdentifier; APNs `apns-topic` |
| `apple_team_identifier` | `apple_pass.py` | `pass.json` teamIdentifier |
| `apple_cert_pem` | `apple_pass.py`, `apple_push.py` | Pass Type ID signing certificate (manifest signing, APNs client cert auth) |
| `apple_cert_key_pem` | `apple_pass.py`, `apple_push.py` | Pass Type ID private key — loaded from the PEM string with `password=None`; **encrypted keys are unsupported** |
| `apple_wwdr_cert_pem` | `apple_pass.py` | Apple WWDR intermediate (signing chain) |
| `apple_nfc_enabled` | operator config | Gated NFC switch (see NFC doc) |
| `apple_nfc_encryption_public_key` | `apple_pass.py` | `pass.json` `nfc.encryptionPublicKey`; required when per-card `nfc_enabled` is set |
| `google_wallet_enabled` | `google_pass.py` | Operator gate |
| `google_wallet_issuer_id` | `google_pass.py` | Google Wallet issuer |
| `google_service_account_json` | `google_pass.py` | Service account (must contain `private_key`, `client_email`, `token_uri` — validated by diagnostics) |
| `google_oauth_client_id` / `google_oauth_client_secret` | OAuth flows | Google OAuth client credentials |
| `pass_hmac_secret` | `qr_generator.py` | HMAC key for QR tokens |

Diagnostics (`get_apple_wallet_diagnostics()`,
`get_google_wallet_diagnostics()`) expose **non-secret** readiness results
(presence, parseability, required fields) to the SuperAdmin integrations
page; secret values are never returned or logged.

## 4. Apple PKPass Pipeline

```mermaid
flowchart LR
  CP[CustomerPass + Card + Customer + Tenant] --> B[per-card-type field builders<br/>apple_field_builders / v2 builders]
  B --> PJ[pass.json assembly<br/>apple_pass.py<br/>barcode · strips · logos · locations · optional nfc]
  PJ --> M[manifest.json<br/>SHA-256 of every archive file]
  M --> S[PKCS#7 detached signature<br/>SHA256 · DER · detached+binary<br/>cert + key + WWDR from Vault]
  S --> Z[".pkpass (signed ZIP)"]
  Z --> HTTP["GET /api/v1/wallet/apple/{pass_id}/<br/>application/vnd.apple.pkpass"]
```

Facts:

- `generate_pkpass(customer_pass)` builds a real signed ZIP; the private key
  is loaded **from the Vault PEM string** and never touches disk.
- The signature is a PKCS#7 detached signature (SHA-256, DER,
  DetachedSignature + Binary) over `manifest.json`, embedding the WWDR
  intermediate.
- Pass updates **regenerate the `.pkpass` with the same pass type identifier
  and serial number**, so Apple Wallet treats it as the same pass instance.
- Per-pass web-service auth token: a stable `secrets.token_urlsafe(32)` kept
  in `CustomerPass.pass_data["apple_auth_token"]` (`_ensure_apple_auth_token`).
- NFC: when `Card.metadata.apple_wallet.nfc_enabled` is set and
  `apple_nfc_encryption_public_key` exists in Vault, `pass.json` gains the
  `nfc` dictionary (`message`, `encryptionPublicKey`, optional
  `requiresAuthentication`). Message ≤ 64 bytes; NFC remains a gated feature
  (see the NFC doc for Apple approval and hardware requirements).

### 4.1 Apple PassKit web service (`/wallet/apple/`, mounted at the site root)

`apple_pass_web_service.py` implements the four endpoints Apple requires for
pass updates (auth: `Authorization: ApplePass <token>` matched against the
pass's stored auth token):

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/v1/devices/{device_library_id}/registrations/{pass_type_id}/{serial_number}` | POST | Register device → creates `ApplePassRegistration` (`device_library_id`, `push_token`) |
| `/v1/devices/{device_library_id}/registrations/{pass_type_id}/{serial_number}` | DELETE | Unregister device |
| `/v1/devices/{device_library_id}/registrations/{pass_type_id}` | GET | List passes updated since `If-Modified-Since` |
| `/v1/passes/{pass_type_id}/{serial_number}` | GET | Download the updated `.pkpass` |

### 4.2 APNs pass-update pushes (`apple_push.py`)

- Payload is an **empty JSON dictionary `{}`**; `apns-push-type` is
  `background` (never `alert`); `apns-topic` is the Pass Type Identifier.
- Authentication uses the **Pass Type certificate + key from Vault** (client
  certificate auth) — not an APNs Auth Key (`.p8`).
- An empty push only wakes the device: the visible change comes from
  PassKit `changeMessage` on fields whose **value** changed between the old
  and new `pass.json`. `campaign_message.py` therefore mutates
  `pass_data["last_message"]` before the push, and `field_notifications.py`
  governs per-field notification semantics.

## 5. Google Wallet Pipeline (`google_pass.py`)

Google Wallet uses a **class + object** model: one loyalty class per `Card`
(`update_loyalty_class`, `delete_wallet_class`) and one wallet object per
`CustomerPass` (`update_wallet_object`, `delete_wallet_object`,
`deactivate_wallet_object`).

- Auth: service-account credentials from Vault
  (`google_service_account_json`), scoped JWT access tokens.
- Issuance: `generate_google_wallet_url(customer_pass, base_url)` returns the
  signed "Add to Google Wallet" save URL.
- Notifications: `send_push_notification` calls
  `walletobjects/v1/{resource}/addMessage` with `header` + `body`
  (`messageType: "TEXT_AND_NOTIFY"`) — a real user-visible notification API,
  unlike Apple's background wake. Class-level broadcasts:
  `send_push_notification_to_class`.
- Diagnostics validate the service account JSON has `private_key`,
  `client_email`, `token_uri`.

## 6. Unified Notifications (`notify.py`)

One engine, two platform contracts:

| Platform | Mechanism | User-visible effect |
|----------|-----------|---------------------|
| Apple | Empty APNs background push → device re-fetches via web service | `changeMessage` on changed fields only |
| Google | `addMessage` push (`TEXT_AND_NOTIFY`) | Lock-screen message with header/body |

## 7. QR Token & Scanner Contract (`qr_generator.py`)

- Token format (URL-safe): `{serial}:{timestamp}:{hex_hmac}` where
  `hex_hmac = HMAC-SHA256({serial}:{timestamp}, pass_hmac_secret)[:16]`
  (first 8 bytes, hex). `serial` is `CustomerPass.qr_code` (unique 12-char).
- Validation (scanner v2, `apps/redemption/`): recompute HMAC, enforce
  timestamp age ≤ 24 h by default.
- The QR image is uploaded to MinIO at `assets/qr/{pass_id}.png` and served
  through `/assets/`.

## 8. Provider Selection & Card Configuration

- `Card.metadata.wallet_provider` selects the enrollment exposure: `apple`,
  `google`, or missing/`both` (legacy: both providers when configured).
- Apple-only options live under `Card.metadata.apple_wallet`:
  `nfc_enabled`, `nfc_requires_authentication`, `nfc_message` (payload
  override; falls back to the pass QR/barcode value).
- Ten supported card types (`Card.card_type`): stamp, cashback, coupon,
  affiliate, discount, gift_certificate, vip_membership, corporate_discount,
  referral_pass, multipass. Their PassKit field layouts are produced by the
  `builders/` + `apple_field_layouts*` system. Supported barcode types
  (`BarcodeType`): qr_code, aztec, code_128, pdf417, data_matrix.

## 9. HTTP Surface (served by `wallet_api.py`)

| Endpoint | Purpose |
|----------|---------|
| `GET /api/v1/wallet/apple/{pass_id}/` | Download signed `.pkpass` (Apple readiness required) |
| `GET /api/v1/wallet/google/{pass_id}/` | Google Wallet save URL (Google readiness required) |
| `GET /api/v1/wallet/status/{pass_id}/` | Wallet availability per provider + URLs (enrollment polling) |
| `GET /api/v1/cards/public/{card_id}/` | Public card info for the enrollment page |
| `POST /api/v1/wallet/preview/` | Design-time pass preview |
| `GET /api/v1/wallet/preview/download/apple/{pass_id}/` | Preview `.pkpass` download |

Provider exposure on each response honours `wallet_provider` mode and the
per-provider readiness flags.

## 10. Async Topology

All engine work is Celery on the **`pass_generation`** queue
(`backend/apps/customers/tasks.py`), isolating CPU-heavy QR/pass generation:

| Task | Work |
|------|------|
| `generate_qr_for_pass` | HMAC QR token + MinIO image (post-enrollment) |
| `trigger_pass_update` | Rebuild `.pkpass` / Google object and wake installed passes |
| `update_loyalty_class_async` / `delete_wallet_class_async` | Google class lifecycle per `Card` |
| `update_wallet_object_async` | Google wallet object sync |
| `send_google_push_notification_async` | Google `addMessage` push |
| `update_customer_analytics` | Analytics rollup side effect |

Pass-update campaigns that mutate Apple state first write
`pass_data["last_message"]` (`campaign_message.py`) and then push (§4.2).

## 11. Security Notes

- Signing material exists only in Vault; the engine holds it in memory for
  the signing call. Keys are never logged (diagnostics report presence and
  parseability only).
- The Apple web service authenticates every device callback with the
  per-pass auth token; unknown serials and bad tokens are rejected and
  logged without PII.
- QR tokens are HMAC-signed and time-boxed (≤ 24 h); the scanner recomputes
  the HMAC server-side. `pass_hmac_secret` is a Vault-only secret.
- Pass downloads and web-service endpoints are rate-limited at the edge and
  subject to the platform's tenant-isolation rules.

## 12. Acceptance Criteria

1. A generated `.pkpass` opens the native Add to Apple Wallet sheet on a real
   iPhone and shows the configured brand, fields, barcode and locations.
2. Updating a pass preserves the pass type identifier and serial number and
   the installed pass reflects the new values after the APNs wake.
3. Google save URLs install the pass and object/class updates are reflected
   in Google Wallet; `addMessage` pushes are received.
4. NFC remains disabled unless the per-card flag, the Vault NFC key and
   Apple's approval are all present; payload ≤ 64 bytes.
5. QR tokens validate in scanner v2 (HMAC + age) and are unique per pass.
6. No wallet credential is ever present in code, `.env`, Git, logs, or API
   responses.

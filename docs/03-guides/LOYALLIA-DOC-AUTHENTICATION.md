---
title: "Authentication Subsystem Guide"
document_id: "LOYALLIA-DOC-AUTHENTICATION.MD"
version: "1.2"
status: "approved"
last_updated: "2026-12-08"
author: "Engineering Lead"
owner: "Engineering Lead"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "N/A"
---

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-DOC-AUTHENTICATION.MD |
| **Title** | Authentication Subsystem Guide |
| **Version** | 1.2 |
| **Date** | 2026-12-08 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011|
| **Parent Document** | N/A |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/03-guides/LOYALLIA-DOC-AUTHENTICATION.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-10-24 | Engineering Lead | Aligned with code (commit 63baca05): team welcome email is best-effort via `common/transactional_email.py` (dedicated SMTP or `EMAIL_BACKEND` fallback) and never raises; `add_team_member` response includes `email_sent`. |
| 1.2 | 2026-12-08 | Engineering Lead | Audit alignment: refresh flow documented as single-use (`POST /auth/refresh/` returns a new `access_token` only, no refresh rotation); Docker-only test commands. |
| 1.3 | 2026-12-15 | Engineering Lead | Docs-vs-code alignment: temporary-credential lifecycle and the forced password-change gate documented (`TEMP_PASSWORD_MAX_AGE` 72h, `403 code: TEMP_PASSWORD_EXPIRED` at login, `403 code: MUST_CHANGE_PASSWORD` gate over every endpoint except `/users/me/`, `/change-password/`, `/logout/`, `TokenOut.must_change_password`, completion clears the flag and revokes refresh tokens); `PASSWORD_RESET_TIMEOUT = 86_400` named in the security table. |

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
| LOYALLIA-RULES-001 | Loyallia Agent Rules And Coding Standards | Reference |
| LOYALLIA-AGENTS-001 | Loyallia Agent Instructions | Reference |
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

# Authentication Subsystem Guide

## 1. Overview

The Authentication subsystem manages the complete identity lifecycle for the Loyallia platform: registration, login, token management, password reset, email verification, Google OAuth 2.0 social login, phone verification, and team invitation.

It enforces per-tenant Role-Based Access Control (RBAC) with four roles: `SUPER_ADMIN` (platform-level), `OWNER` (business owner), `MANAGER`, and `STAFF`. The subsystem is security-hardened with brute-force protection, rate limiting, token rotation, and audit logging.

**Key design principles:**
- Custom `User` model extending `AbstractBaseUser` for full control.
- JWT access tokens (60 min) + refresh tokens (30 days) with one-time-use rotation.
- Tenant-scoped: every non-superuser belongs to exactly one `Tenant`.
- Privacy-safe responses (e.g., registration returns success for duplicate emails to prevent enumeration).

---

## 2. Architecture

### 2.1 Component Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend / Mobile                       │
└─────────────┬───────────────────────────────────────────────┘
              │
              ▼
┌────────────────────────────┐    ┌─────────────────────────┐
│   Django Ninja API Router  │    │   Google OAuth 2.0      │
│   (apps.authentication)    │◄──►│   (tokeninfo endpoint)  │
└─────────────┬──────────────┘    └─────────────────────────┘
              │
    ┌─────────┴──────────┐
    ▼                    ▼
┌──────────┐      ┌──────────────┐      ┌─────────────┐
│  JWTAuth │      │  User Model  │◄────►│   Tenant    │
│(common/  │      │(RBAC + PIN)  │      │  (tenant)   │
│permissions│     └──────────────┘      └─────────────┘
└────┬─────┘
     │
     ▼
┌──────────────┐    ┌──────────────┐    ┌─────────────┐
│ RefreshToken │    │  OTP Cache   │    │   Audit     │
│   (DB)       │    │  (Redis)     │    │  (apps.audit)│
└──────────────┘    └──────────────┘    └─────────────┘
```

### 2.2 Data Flow

**Login Flow:**
1. Frontend sends `POST /api/v1/auth/login/` with email + password.
2. Backend loads `User` via `select_related("tenant")` (single query).
3. If account is locked (5 failed attempts), return `423 Locked`.
4. Password verified with Argon2 hasher.
5. Temporary-credential expiry check: a user still flagged
   `must_change_password` whose `temp_password_created_at` is older than
   `TEMP_PASSWORD_MAX_AGE` (72h) is refused with `403` and
   `code: TEMP_PASSWORD_EXPIRED` — the aged credential is never replaced by a
   normal session.
6. On success: failed-login counter reset, access + refresh tokens issued,
   refresh token hash persisted to DB. The `TokenOut` response carries
   `must_change_password` so the client knows a forced change is pending.
7. Audit log recorded (`AuditAction.LOGIN`).

**Refresh Flow:**
1. Frontend sends `POST /api/v1/auth/refresh/` with refresh token.
2. Backend hashes token, looks up `RefreshToken` row with `select_for_update(of=("self",))`.
3. If valid, revokes old token (`revoked_at = now()`) and issues a new `access_token` (the existing refresh token is not rotated).
4. Stolen tokens become single-use.

**Google OAuth Flow:**
1. Frontend uses Google Identity Services (GIS) to obtain an ID token.
2. Sends credential to `POST /api/v1/auth/google/login/`.
3. Backend verifies token with Google's `tokeninfo` endpoint and checks `aud` matches `GOOGLE_OAUTH_CLIENT_ID`.
4. Existing user → login; new user → atomic tenant + OWNER creation.

### Temporary credentials and the forced password-change gate

Team provisioning issues a temporary password
(`services.mark_temp_password_issued`): the user row is flagged
`must_change_password = True` with `temp_password_created_at = now()`, which
starts the 72-hour window (`User.TEMP_PASSWORD_MAX_AGE`). Until the credential
is replaced the following contract holds (backend `common/permissions.py`,
`apps/authentication/api.py`, `apps/authentication/services.py`):

- **Expiry** — logging in after the 72h window returns `403` with
  `code: TEMP_PASSWORD_EXPIRED` and the message `AUTH_TEMP_PASSWORD_EXPIRED`
  (Spanish text, in both `message` and `detail`): it states what happened and
  the recovery action — create a new password via «¿Olvidaste tu contraseña?».
  The aged credential can never open a session.
- **The gate** — while `must_change_password` is pending, `JWTAuth` refuses
  **every** endpoint except the password-change plumbing —
  `/users/me/`, `/change-password/`, `/logout/`
  (`FORCED_CHANGE_ALLOWED_PATH_SUFFIXES`) — with `403`,
  `code: MUST_CHANGE_PASSWORD` and the message `AUTH_MUST_CHANGE_PASSWORD`.
  The frontend routes to the forced-change screen keyed on `code` (a single
  screen, never an error-toast storm).
- **Completion** — `POST /auth/users/change-password/` (and
  `/auth/users/reset-password/`) sets the real password, clears
  `must_change_password` and `temp_password_created_at`, and revokes all
  refresh tokens. After that the gate is gone.
- **Message rule** — every auth message states exactly what happened and what
  to do next (`common/messages/auth.py`); `message` and `detail` carry the
  same user-facing Spanish text so consumers reading either key surface it,
  and `code` is the machine-readable contract.

---

## 3. Key Models

### `apps.authentication.models.User`

Custom user with per-tenant RBAC.

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | Primary key |
| `tenant` | FK → `tenants.Tenant` | Nullable for SUPER_ADMIN |
| `email` | EmailField | Unique; `USERNAME_FIELD` |
| `first_name` / `last_name` | CharField | |
| `role` | CharField | Choices: `SUPER_ADMIN`, `OWNER`, `MANAGER`, `STAFF` |
| `is_active` | BooleanField | Deactivation blocks auth |
| `is_email_verified` | BooleanField | |
| `phone_number` | CharField | E.164 format |
| `is_phone_verified` | BooleanField | |
| `failed_login_count` | SmallIntegerField | Resets on success |
| `locked_until` | DateTimeField | 15-minute lockout |
| `security_pin_hash` | CharField | Argon2-hashed 6-digit PIN |
| `invited_by` | FK → self | Invitation tracking |
| `preferred_language` | CharField | ISO 639-1 (es, en, fr, de) |

**Table:** `loyallia_users`

### `apps.authentication.models.RefreshToken`

Stores issued refresh tokens for revocation support.

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | Primary key |
| `user` | FK → `User` | |
| `token_hash` | CharField | SHA-256 of the raw token |
| `device_name` | CharField | Optional |
| `expires_at` | DateTimeField | |
| `revoked_at` | DateTimeField | Null until revoked |

**Table:** `loyallia_refresh_tokens`

---

## 4. API Overview

All endpoints are mounted under `/api/v1/auth/` via `apps.authentication.api` and `apps.authentication.users_api`.

### Public Endpoints (no auth)

| Endpoint | Method | Summary |
|----------|--------|---------|
| `/register/` | POST | Register new business + OWNER user atomically |
| `/login/` | POST | Email + password login → JWT pair |
| `/refresh/` | POST | Refresh access token → new `access_token` only |
| `/verify-email/` | POST | Validate email OTP |
| `/forgot-password/` | POST | Request password reset email |
| `/reset-password/` | POST | Confirm reset with uid + token |
| `/google/config/` | GET | Return Google OAuth client_id config |
| `/google/login/` | POST | Verify Google ID token and login/register |

### Authenticated Endpoints (`jwt_auth`, mounted at `/auth/users/`)

| Endpoint | Method | Summary | Role Guard |
|----------|--------|---------|------------|
| `/auth/users/logout/` | POST | Revoke refresh token | Any |
| `/auth/users/me/` | GET | Current user profile | Any |
| `/auth/users/profile/` | PUT | Update profile (name) | Any |
| `/auth/users/change-password/` | POST | Change password | Any |
| `/auth/users/invite/` | POST | Invite MANAGER or STAFF (legacy endpoint) | OWNER only |
| `/auth/users/users/` | GET | List tenant users | OWNER only |
| `/auth/users/users/{id}/` | DELETE | Deactivate user + revoke tokens | OWNER only |
| `/auth/users/phone/verify/request/` | POST | Request Twilio Verify OTP | Any |
| `/auth/users/phone/verify/confirm/` | POST | Confirm OTP | Any |

> **Team provisioning:** The owner dashboard uses `POST /api/v1/tenants/team/` to create team members. The backend creates the user with a generated `temp_password` and (when `send_email` is enabled) sends a welcome email with the temporary credentials. The welcome email is sent through `common/transactional_email.py` — dedicated transactional SMTP when `TRANSACTIONAL_EMAIL_HOST` + `TRANSACTIONAL_EMAIL_HOST_USER` are configured, otherwise Django's configured `EMAIL_BACKEND` — and never raises on transport failure (failures are logged as errors without credentials). The endpoint response is `{success, message, user_id, email_sent}`; `email_sent` is `false` when the email was disabled by the caller or the transport failed. The `/auth/users/invite/` endpoint exists but is not the path used by the owner dashboard.

### Pydantic Schemas (apps.authentication.schemas)

- `RegisterIn` / `RegisterOut`
- `LoginIn` / `TokenOut`
- `RefreshIn` / `RefreshOut` (returns `access_token`, `token_type` only — no new `refresh_token`)
- `LogoutIn`
- `VerifyEmailIn`
- `ForgotPasswordIn` / `ResetPasswordIn`
- `GoogleTokenIn` (fields: `credential`, optional `business_name`, optional `is_login_only`)
- `InviteIn`
- `UserOut`
- `PhoneVerifyRequestIn` / `PhoneVerifyConfirmIn` (authenticated endpoints under `/auth/users/phone/verify/`)
- `PhoneVerifyStartIn` / `PhoneVerifyStartOut` (public endpoints under `/auth/phone/verify-phone/start/`)
- `PhoneVerifyCheckIn` / `PhoneVerifyCheckOut` (public endpoints under `/auth/phone/verify-phone/check/`)

---

## 5. Integration Points

| App | Integration | Details |
|-----|-------------|---------|
| `tenants` | `Tenant` FK on `User`; tenant created atomically on registration | `TenantMiddleware` resolves `request.tenant` from `user.tenant` |
| `audit` | `log_action()` on login, logout, password change | Records `AuditAction.LOGIN`, `LOGOUT`, `UPDATE` |
| `notifications` | Lockout emails sent via `send_mail()` | Also Twilio Verify for phone verification |
| `billing` | Trial activation via `tenant.activate_trial()` | Subscription lifecycle starts on registration |
| `cards` / `customers` | Customer-facing endpoints use `optional_jwt_auth` | Customer identity separate from staff User model |

---

## 6. Configuration

### Environment Variables / Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `JWT_ACCESS_TOKEN_LIFETIME_MINUTES` | `60` | Access token TTL |
| `JWT_REFRESH_TOKEN_LIFETIME_DAYS` | `30` | Refresh token TTL |
| `JWT_ALGORITHM` | `HS256` | `HS256` or `RS256` |
| `JWT_SECRET_KEY` | Vault fallback | Symmetric key for HS256 |
| `JWT_PRIVATE_KEY_PATH` | `""` | RS256 private key file |
| `JWT_PUBLIC_KEY_PATH` | `""` | RS256 public key file |
| `GOOGLE_OAUTH_CLIENT_ID` | Vault | Google Identity Services client ID |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Vault | Loaded but not used by the current GSI tokeninfo flow |
| `TRIAL_DAYS` | `5` | Default trial duration |
| `FRONTEND_URL` | `http://localhost:33906` | Used in password reset links |

### Vault Secrets

- `secret_key` → Django `SECRET_KEY`
- `jwt_secret_key` → Separate from Django secret (B-001)
- `google_oauth_client_id` / `google_oauth_client_secret`
- `twilio_verify_service_sid` / `twilio_verify_enabled`

### Redis Cache Keys

- `otp:{purpose}:{email}` — Hashed OTP storage (900s TTL)
- `otp_attempts:{purpose}:{email}` — OTP attempt counter
- `pwd_reset_rate:{email}` — Password reset rate limit (3600s TTL)
- `gauth_rate:{client_ip}` — Google OAuth rate limit
- `phone_verify_sid:{phone}` — Twilio Verify SID

---

## 7. Testing

### Test Location

- `backend/tests/test_api.py` — Integration tests for auth endpoints
- `backend/tests/test_security.py` — Security-focused tests
- `backend/apps/authentication/` has no dedicated `tests/` folder; tests live in the central `tests/` directory per project convention.

### Running Auth Tests

```bash
docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q tests/test_api.py -k Auth -v
docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q tests/test_security.py -v
```

### Key Test Patterns

```python
from tests.factories import make_user

class AuthLoginAPITest(TestCase):
    def test_login_success(self):
        user = make_user(email="login@test.com")
        resp = self.client.post(
            "/api/v1/auth/login/",
            data=json.dumps({"email": user.email, "password": user._test_password}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("access_token", data)
        self.assertNotIn("refresh_token", data)
```

### What to Test

| Area | Suggestion |
|------|------------|
| Registration | Duplicate email returns success (privacy), slug race-condition retry |
| Login | Wrong password increments counter, 5th failure locks account (423) |
| Refresh | Old token revoked, new `access_token` issued (no refresh rotation); reused refresh token returns 401 |
| Password Reset | Token expires after 24h (`PASSWORD_RESET_TIMEOUT = 86_400`), reset revokes all refresh tokens and clears the forced-change flag |
| Temporary credential | Expiry 72h (`TEMP_PASSWORD_MAX_AGE`); expired at login → `403` `code: TEMP_PASSWORD_EXPIRED` |
| Forced change gate | While `must_change_password` is pending, every endpoint except `/users/me/`, `/change-password/`, `/logout/` answers `403` `code: MUST_CHANGE_PASSWORD` |
| Google OAuth | Audience mismatch rejected, unverified email rejected |
| RBAC | OWNER endpoints return 403 for MANAGER/STAFF |
| Phone Verify | Twilio SID roundtrip, 5-attempt lockout |

---

## 8. Troubleshooting

### Issue: Login returns 401 for correct credentials
- Check `user.is_active` — deactivated users are rejected.
- Check `user.is_locked` — 5 failed attempts trigger a 15-minute lockout.
- Verify password hasher: project uses `Argon2PasswordHasher`.

### Issue: Refresh token returns 401
- The refresh token was already used and revoked (token rotation).
- The token expired (30 days).
- The user was deactivated or password was changed (revokes all tokens).

### Issue: Google OAuth login fails
- Verify `GOOGLE_OAUTH_CLIENT_ID` is set in Vault.
- Ensure the frontend sends a valid Google ID token (not an auth code).
- Check `email_verified` in the Google payload — unverified emails are rejected.

### Issue: Email OTP not received
- Verify `EMAIL_BACKEND` is configured (`common.email_backend.PlatformSettingEmailBackend`).
- Check `DEFAULT_FROM_EMAIL` and Mailjet credentials in Vault.
- OTP entries live in Redis for 15 minutes; verify Redis connectivity.

### Issue: Account lockout email not sent
- The lockout logic calls `send_mail(..., fail_silently=True)` — check application logs.
- Ensure `DEFAULT_FROM_EMAIL` is valid and not flagged as spam.

### Issue: Registration slug collision
- The retry loop attempts 5 times with suffix counters, then falls back to UUID.
- Check for database-level unique constraints on `tenants.Tenant.slug`.

---

## Reference Files

| File | Purpose |
|------|---------|
| `apps/authentication/models.py` | `User`, `RefreshToken`, `UserRole` |
| `apps/authentication/api.py` | Auth lifecycle endpoints |
| `apps/authentication/users_api.py` | Profile, team, phone verify |
| `apps/authentication/tokens.py` | JWT create/decode utilities |
| `apps/authentication/helpers.py` | `issue_tokens`, `store_otp`, `verify_otp`, `slugify_business` |
| `apps/authentication/schemas.py` | Pydantic request/response models |
| `apps/authentication/otp_service.py` | Twilio Verify integration |
| `common/permissions.py` | `JWTAuth`, `jwt_auth`, role decorators |
| `apps/tenants/middleware.py` | `TenantMiddleware` |

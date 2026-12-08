# Authentication

Tenant-scoped user authentication with JWT access/refresh rotation, Google OAuth, email verification, password recovery, Twilio Verify phone verification, and team user management.

## Models

- `User` (custom, `UserManager`) — tenant user with RBAC role (`UserRole`: `SUPER_ADMIN`, `OWNER`, `MANAGER`, `STAFF`), profile fields, `is_phone_verified`, `security_pin_hash`, lockout fields (`locked_until`), `preferred_language`.
- `RefreshToken` — hashed refresh token with `device_name`, `expires_at`, `revoked_at`.
- Phone verification has **no model**: state lives on `User` (`is_phone_verified`, verification SID) and in the Twilio Verify session.

## API endpoints (Django Ninja)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/auth/register/` | Tenant + owner registration |
| POST | `/api/v1/auth/login/` | JWT login (access + refresh tokens) |
| POST | `/api/v1/auth/refresh/` | Rotate access token |
| POST | `/api/v1/auth/logout/` | Revoke refresh token |
| POST | `/api/v1/auth/verify-email/` | Confirm email with token |
| POST | `/api/v1/auth/forgot-password/` | Password reset email |
| POST | `/api/v1/auth/reset-password/` | Confirm reset with token |
| GET | `/api/v1/auth/google/config/` | Google OAuth client config |
| POST | `/api/v1/auth/google/login/` | Google OAuth login/registration |
| POST | `/api/v1/auth/phone/verify-phone/start/` | Start Twilio Verify (OTP) |
| POST | `/api/v1/auth/phone/verify-phone/check/` | Check OTP code |
| GET | `/api/v1/auth/users/me/` | Current user profile |
| PUT | `/api/v1/auth/users/profile/` | Update profile |
| POST | `/api/v1/auth/users/change-password/` | Change password |
| POST | `/api/v1/auth/users/invite/` | Invite team member |
| GET | `/api/v1/auth/users/users/` | List users |
| DELETE | `/api/v1/auth/users/users/{user_id}/` | Remove user |
| POST | `/api/v1/auth/users/phone/verify/request/` | Request phone verification |
| POST | `/api/v1/auth/users/phone/verify/confirm/` | Confirm phone verification |

## Services and tasks

- `tokens.py` — JWT encode/decode with rotation (`jwt_secret_key` / `jwt_private_key` / `jwt_public_key` in Vault).
- `otp_service.py` — Twilio Verify wrapper (Vault `twilio_verify_*` keys).
- `helpers.py` — password policy validation, invitation flows.
- `services.py` — registration/verification business logic.
- `tasks.py` → `cleanup_expired_tokens` (Celery beat, daily 03:00, `default` queue).

## How it connects

- `apps.tenants` (Tenant creation on register/invite; team management lives in `apps.tenants.api`).
- Frontend login/register/forgot-password pages and the Google OAuth flow.

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 2.0 | 2026-12-08 | Rewritten against current code. |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

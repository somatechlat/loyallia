# Transactions

Ledger of loyalty events: accruals and redemptions (stamps, cashback, coupons, gift, membership validation, referrals, multipass, remote rewards), plus enrollments and the scanner V1 endpoints.

## Models

- `Transaction` — single event: `transaction_type` (12 choices incl. `stamp_earned`, `stamp_redeemed`, `cashback_earned`, `cashback_redeemed`, `coupon_redeemed`, `gift_redeemed`, `membership_validated`, `corporate_validated`, `referral_reward`, `multipass_used`, `remote_reward`, `denied`), `amount`, `quantity`, staff/location FKs, `transaction_data` JSON, `is_remote`, `idempotency_key`, `denial_reason`, `rules_evaluated` JSON.
- `Enrollment` — how a customer joined a program (`enrollment_method`, `referral_code_used`, location, user agent, IP).
- `TransactionType` — choices enum.

## API endpoints (Django Ninja)

Scanner V1 (`scanner_router`, mounted at `/api/v1/scanner/`):

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/scanner/validate/` | Validate QR code |
| POST | `/api/v1/scanner/transact/` | Process scan transaction |
| GET | `/api/v1/scanner/customer/search/` | Find customer by email/phone |

Transactions (`router`, mounted at `/api/v1/transactions/`):

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/transactions/` | List transactions |
| GET | `/api/v1/transactions/{transaction_id}/` | Transaction detail |
| POST | `/api/v1/transactions/remote-issue/` | Issue a reward remotely |

## Services

- `service.py` — transaction processing with idempotency keys and plan-limit checks (extracted from the API views for testability).

## How it connects

- `apps.customers` (CustomerPass state), `apps.cards` (Card rules), `apps.redemption` (scanner V2 engine writes here), `apps.tenants` (Tenant, Location), `apps.analytics` (rollups), `apps.automation` (transaction-completed triggers).
- Consumed by the QR scanner UI (`/scanner/scan`), dashboard transaction history, and remote reward issuance.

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

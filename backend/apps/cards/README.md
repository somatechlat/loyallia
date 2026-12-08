# Cards (Loyalty Programs)

Loyalty program definitions — the "program" resource of the platform. A single `Card` model covers all 10 program types: stamp, cashback, coupon, affiliate, discount, gift certificate, VIP membership, corporate discount, referral pass, and multipass.

## Models

- `Card` (extends `TimestampedModel`) — program definition: `card_type`, branding (colors, logo, strip image, icon), `barcode_type` (qr_code, aztec, code_128, pdf417, data_matrix), lifecycle (`is_active`, `is_published`), rule fields (`stamps_required`, `cashback_percentage`, `minimum_purchase`, `credit_expiry_days`), plus `metadata`, `locations`, `redemption_rules` JSON fields.
- `CardType`, `BarcodeType` — choices enums.

Rewards configuration (cashback reward ladder, referral rewards, coupon dates) lives **inside `Card.metadata`** JSON — validated by `rewards.py` (`validate_rewards_config`, `build_rewards_payload`). There are no separate `Reward`/`StampRule`/`CashbackRule` models.

## API endpoints (Django Ninja, mounted at `/api/v1/programs/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/programs/` | List programs |
| POST | `/api/v1/programs/` | Create program |
| GET | `/api/v1/programs/{program_id}/` | Program detail |
| PATCH | `/api/v1/programs/{program_id}/` | Update program |
| POST | `/api/v1/programs/{program_id}/publish/` | Publish |
| POST | `/api/v1/programs/{program_id}/suspend/` | Suspend |
| DELETE | `/api/v1/programs/{program_id}/` | Delete |
| GET | `/api/v1/programs/{program_id}/member-count/` | Enrollment count |
| GET | `/api/v1/programs/member-counts/bulk/` | Counts for many programs |
| GET | `/api/v1/programs/{program_id}/segment-counts/` | Members per segment |
| GET | `/api/v1/programs/{program_id}/members/` | Enrolled members |
| GET | `/api/v1/programs/{program_id}/transactions/` | Program transactions |
| GET | `/api/v1/programs/{program_id}/stats/` | Program statistics |
| GET | `/api/v1/programs/{slug}/public/` | Public program info (enrollment page) |

Legacy aliases `/api/v1/cards/…` map to the same handlers for old clients.

## Services

- `services.py` — program CRUD/validation business logic extracted from the API views.
- `rewards.py` — cashback rewards config validation and pass display payload.

## How it connects

- `apps.tenants` (Tenant), `apps.customers` (CustomerPass enrollment counts, pass generation), `apps.transactions` / `apps.redemption` (rules evaluated at scan time).
- Consumed by the dashboard program management pages, the wallet designer, and the public enrollment page `/enroll/{slug}`.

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

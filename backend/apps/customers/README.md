# Customers

Customer database, program enrollment, Apple/Google wallet pass generation and lifecycle, customer segments, CSV import/export, and the self-service customer portal.

## Models

- `Customer` — profile (name, email, phone, DOB, gender, referral code/referred_by, notes, `total_visits`, `total_spent`, `last_visit`).
- `CustomerPass` — enrollment linking customer ↔ card per tenant: pass JSON, `stamp_count`, `cashback_balance`, `gift_balance`, `multipass_remaining`, `referral_count`, `apple_pass_id` / `google_pass_id`, `qr_code`, `lifecycle_state`, `pending_rewards`, coupon redemption counters.
- `ApplePassRegistration` — Apple web-service registrations (`device_library_id`, `push_token` → APNs updates).
- `CustomerPortalAccount` — portal login (unique email + password, `is_active`).

There are no `CustomerSegment`/`PassEvent` models: segments are built-in computed filters (see below) and events are `apps.transactions.Transaction` rows.

## API endpoints (Django Ninja)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/customers/` | List customers (filter, paginate) |
| GET | `/api/v1/customers/search/` | Search |
| POST | `/api/v1/customers/` | Create customer |
| POST | `/api/v1/customers/import/` | CSV import |
| POST | `/api/v1/customers/enroll/` | Public/POS enrollment |
| POST | `/api/v1/customers/resend-pass/` | Resend pass link |
| GET/PATCH/PUT/DELETE | `/api/v1/customers/{customer_id}/` | Detail / update / delete |
| GET | `/api/v1/customers/{customer_id}/passes/` | Customer's passes |
| POST | `/api/v1/customers/{customer_id}/enroll/` | Enroll in a program |
| GET | `/api/v1/customers/export/` | CSV export |
| GET/POST | `/api/v1/customers/segments/…` | Built-in segments, members, export |

Public pass surfaces (mounted at `/api/v1/` by `apps/customers/wallet_api.py`): `/cards/public/{card_id}/`, `/wallet/apple/{pass_id}/`, `/wallet/google/{pass_id}/`, `/wallet/status/{pass_id}/`, `/pass/public/{pass_id}/`, `/wallet/preview/`, `/wallet/preview/download/apple/{pass_id}/`. Apple's pass web service is mounted at `/wallet/apple/v1/…` (registrations, latest pass, logs). The customer portal is under `/api/v1/portal/` (login, passes, my-data, export/delete data, delete account).

## Services and pass engine

- `import_service.py` — CSV import with duplicate detection · `service.py` — customer CRUD · `portal_auth.py` — portal JWTs (`type="customer_access"`).
- `pass_engine/` — Apple `.pkpass` generation (`apple_pass*.py`, field layouts, image utils), APNs push (`apple_push.py`), Google Wallet JWTs (`google_pass.py`), QR codes (`qr_generator.py`), pass schema and campaign message helpers.
- `services/` — `linked_card_issuance.py`, `pass_transactions.py`, `portal_email.py`.

## Celery tasks

`pass_generation` queue: `generate_qr_for_pass`, `trigger_pass_update`, `update_customer_analytics`, `update_loyalty_class_async`, `update_wallet_object_async`, `send_google_push_notification_async`, `delete_wallet_class_async`.
`tasks_notify.py` (mostly `pass_generation`): `redistribute_card_design`, `notify_card_google_fanout`, `dispatch_scheduled_field_notifications` (beat every 15 min), `dispatch_expiry_warning_notifications` (beat daily 09:00), `dispatch_redeem_wallet_message`.

## How it connects

- `apps.cards` (Card), `apps.tenants` (Tenant, Location), `apps.transactions` (Enrollment/Transaction), `apps.notifications` (campaign delivery), `apps.wallet` (studio templates → pass design).
- Consumed by the dashboard customer pages, `/enroll/{slug}`, `/pass/{id}`, the portal, and the scanner.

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

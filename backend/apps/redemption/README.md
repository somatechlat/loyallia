# Redemption

The scanner V2 redemption engine: validates QR scans and executes reward rules (earn/redeem) across all 10 card types. Pure service layer — this app has **no models**; state changes land on `apps.customers.CustomerPass` and `apps.transactions.Transaction`.

## API endpoints (Django Ninja, mounted at `/api/v1/scanner/v2/`)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/scanner/v2/validate/` | Validate a pass QR code (pre-scan info) |
| POST | `/api/v1/scanner/v2/transact/` | Execute the redemption/accrual |

(Scanner V1 lives in `apps.transactions.api.scanner_router` under `/api/v1/scanner/`.)

## Internals

- `command.py` — `RedemptionCommand` (validated scan input; `MAX_TRANSACTION_AMOUNT` / `MAX_TRANSACTION_QUANTITY` guards).
- `gateway.py` — `RedemptionGateway`, the single entry point used by the API.
- `rules.py` + `rule_datetime.py` — rule evaluation incl. coupon date rules.
- `strategies/` — per-card-type strategies behind `registry.py`: `stamp`, `cashback`, `coupon`, `discount`, `gift`, `membership`, `corporate`, `multipass`, `referral` (+ `base.py`).
- `accrual.py` — stamp/points/cashback accrual math.
- `idempotency.py` — duplicate-scan protection (idempotency keys).
- `side_effects.py` — post-redemption effects (analytics updates, downstream triggers).
- `context.py`, `result.py` — evaluation context and result types.

## Management commands

- `verify_schema` — validates redemption-related schema invariants.

## How it connects

- Reads `apps.customers.CustomerPass` and `apps.cards.Card`; writes `apps.transactions.Transaction` rows (including `rules_evaluated` and `denial_reason`).
- Called by the QR scanner UI (`/scanner/scan`) through the scanner V2 endpoints; plan/permission checks via `common/permissions` (`is_scanner_operator`) and per-user rate limits.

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

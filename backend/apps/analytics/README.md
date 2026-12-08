# Analytics

Business intelligence: dashboard KPIs, trends, per-customer/per-program rollups, RFM segmentation, and revenue breakdowns.

## Models

- `CustomerAnalytics` — per-customer rollup (visits, spend, average transaction, rewards earned/redeemed, segment).
- `ProgramAnalytics` — per-program rollup (enrollments, active members, revenue, redemption/engagement/repeat-purchase rates).
- `DailyAnalytics` — daily snapshot per tenant.

## API endpoints (Django Ninja, mounted at `/api/v1/analytics/`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/analytics/overview/` | Dashboard KPIs |
| GET | `/api/v1/analytics/customers/` | Customer analytics list |
| GET | `/api/v1/analytics/customers/{customer_id}/` | Single customer analytics |
| GET | `/api/v1/analytics/programs/` | Program performance |
| GET | `/api/v1/analytics/programs/{program_id}/` | Single program performance |
| GET | `/api/v1/analytics/trends/` | Time-series trends |
| GET | `/api/v1/analytics/segments/` | Segment distribution |
| GET | `/api/v1/analytics/rfm/` | RFM analysis |

Advanced analytics (`advanced_api.py`, sub-mounted in `api.py`; plan feature `advanced_analytics`):

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/analytics/revenue-breakdown/` | Revenue by channel |
| GET | `/api/v1/analytics/visits/` | Visit patterns |
| GET | `/api/v1/analytics/top-buyers/` | Highest-value customers |
| POST | `/api/v1/analytics/notify-top-buyers/` | Send a notification to top buyers |
| GET | `/api/v1/analytics/demographics/` | Customer demographics |
| GET | `/api/v1/analytics/by-program-type/` | Performance by card type |

## Tasks

- `tasks.py` → `update_tenant_analytics` (Celery, `default` queue) — recomputes the rollup tables.
- `rfm.py` — RFM scoring helpers used by `/segments/` and `/rfm/`.

## How it connects

- Reads `apps.customers` (Customer, CustomerPass), `apps.transactions` (Transaction, Enrollment), `apps.cards` (Card), `apps.tenants` (Tenant).
- Consumed by the dashboard analytics page; per-customer updates are also triggered from `apps.customers.tasks.update_customer_analytics`.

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

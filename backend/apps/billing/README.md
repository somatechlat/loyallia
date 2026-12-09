# Billing

Subscription management, plan/feature enforcement, invoicing, and payment processing through a pluggable gateway. There is **no Stripe integration** — the default gateway is manual (admin-verified payments).

## Models

- `SubscriptionPlan` — DB-driven plan definitions with per-resource limits and feature flags (`status`: draft/published/archived, `sort_order`, `trial_days`). `ai_level` (`off`/`restricted`/`full`) is the AI ceiling: no role on the plan may be granted an AI mode above it (`common/ai_access.py`).
- `Subscription` — one per tenant; status `trialing` / `active` / `past_due` / `suspended` / `canceled`, trial window, billing cycle, gateway identifiers, payment failure counters.
- `payment_models.py`: `PaymentMethod` (tokenized), `Invoice` + `InvoiceCounter` (sequenced invoice numbers), `WebhookEvent` (gateway webhook log).

## API endpoints (Django Ninja)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/billing/plans/` | Published plan catalog |
| GET | `/api/v1/billing/subscription/` | Current subscription |
| GET | `/api/v1/billing/usage/` | Resource usage vs limits |
| POST | `/api/v1/billing/subscribe/` | Subscribe to a plan |
| PUT | `/api/v1/billing/subscription/` | Update subscription |
| POST | `/api/v1/billing/subscription/cancel/` | Cancel at period end |
| POST | `/api/v1/billing/subscription/reactivate/` | Reactivate |
| GET | `/api/v1/billing/payments/payment-methods/` | List payment methods |
| POST | `/api/v1/billing/payments/payment-methods/` | Add payment method |
| DELETE | `/api/v1/billing/payments/payment-methods/{id}/` | Remove payment method |
| POST | `/api/v1/billing/payments/payment-methods/{id}/default/` | Set default |
| GET | `/api/v1/billing/payments/invoices/` | Invoice history |
| GET | `/api/v1/billing/payments/invoices/{invoice_id}/` | Invoice detail |
| POST | `/api/v1/billing/payments/webhook/` | Gateway webhook receiver |

## Plan enforcement

- `common/plan_enforcement.py` — decorators `@enforce_limit(resource)`, `@require_feature(feature)`, `@require_active_subscription`, plus usage/limit resolvers used across all apps.
- `Subscription.get_limit()` — resolves plan limits, falling back to `TRIAL_LIMITS` (`billing/constants.py`) for trials.
- `SubscriptionPlan.published_catalog()` — single source of truth for the consumer catalog (`status='published'` + `is_active`, ordered by `sort_order`); draft/archived plans are Super Admin only.
- `seed_subscription_plans` management command seeds the canonical fixture; `--check` audits the catalog (orphans, duplicate slugs, duplicate published trial-like plans); `--archive-orphans` archives non-fixture plans without deleting.

## AI plan matrix

The canonical catalog (`fixtures/subscription_plans.json`) fixes the AI
ceiling per tier: trial `full` (AI quota 200 — `TRIAL_LIMITS["ai_queries_month"]`
must match), starter `off`, professional `restricted` (includes
`ai_assistant`, AI quota 500), enterprise `full` (AI quota 2000). The `ai_assistant` feature and a non-off
`ai_level` are validated as two halves of the same switch (SuperAdmin plan
API rejects one without the other). Per-role AI modes live in
`tenants.RoleAISetting` and are capped by this ceiling.

## Payment gateway (`payment_gateway.py`)

Pluggable interface selected by Vault `payment_gateway_provider`: `manual` (ManualGateway — admin-verified payments) or `disabled`. Credentials (`payment_gateway_login`, `payment_gateway_tran_key`) come from Vault. Plan/subscription logic lives in `api.py` and `services.py` (single source of truth for the published catalog: `SubscriptionPlan.published_catalog()`).

## How it connects

- `apps.tenants` (Tenant, super admin confirm-payment flow in `apps.tenants.super_admin_api.billing`).
- Every plan-gated endpoint uses the `common.plan_enforcement` decorators; the dashboard billing page and plan selection UI consume this API.

## Change control

| Version | Date | Description of Changes |
|---------|------|------------------------|
| 2.1 | 2026-12-08 | Added the AI plan matrix: `SubscriptionPlan.ai_level` ceiling, canonical catalog tiers (trial full/200, starter off, professional restricted, enterprise full), `TRIAL_LIMITS` lockstep, and the feature⇔ceiling coherence rule in the SuperAdmin plan API. |
| 2.0 | 2026-12-08 | Rewritten against current code. |

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

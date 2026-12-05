---
title: "LOYALLIA — INDEPENDENT AUDIT FIXES REPORT"
document_id: "LOYALLIA-DOC-AUDIT_FIXES_REPORT_20261205.MD"
version: "1.0"
status: "approved"
last_updated: "2026-12-05"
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
| **Document ID** | LOYALLIA-DOC-AUDIT_FIXES_REPORT_20261205.MD |
| **Title** | LOYALLIA — INDEPENDENT AUDIT FIXES REPORT |
| **Version** | 1.0 |
| **Date** | 2026-12-05 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |

## 1. Scope

Fixes for the verified findings of the independent audit, covering
`frontend/**` and the notification contract files
`backend/apps/customers/pass_engine/notify.py` and
`backend/apps/customers/services/__init__.py` (verified in depth, no change
required — see §3 HIGH-2). Backend fixes outside those two files belong to
the concurrent backend workstream and are out of scope here.

Commits: `fix(wallet)`, `fix(i18n)`, `fix(coupons)`, `test(e2e)` on `main`.

## 2. Verification gates

| Gate | Result |
|------|--------|
| `npm run typecheck` | 0 errors |
| `npm run test:unit` | 1159 passed / 96 files (baseline 1119 / 93 — grew, never regressed) |
| `npm run lint` | 0 errors (pre-existing warnings only, none in touched files) |
| targeted pytest (`test_google_pass`, `test_notification_dispatch`, `test_pass_field_parity`, `test_pass_schema`, `test_wallet_preview_export`) | 66 passed |

## 3. Findings

### HIGH-1 — Studio credit expiry was a dead store

**Fix (mechanism).** `wallet_studio.cardTypeConfig` is now the single source
of truth (`cashback.creditExpiryType` / `creditExpiryDays`).
`buildWalletDesignMetadata` derives the backend contract keys at the
metadata root (`credit_expiry_mode`, `credit_expiry_days`) from it, and
`parseWalletDesignFromMetadata` restores the config — legacy rows resolve
through `resolveCreditExpiryMode` (root mode keys win over stored config;
legacy coupon root keys only fill **empty** config values so studio edits are
never clobbered). The wizard mirrors sync both ways
(`mergeWizardMetaIntoCardTypeConfig` / `wizardMetaFromCardTypeConfig`,
value-equality guarded) in `programs/new/page.tsx`, and `createPayload.ts`
folds meta → cardTypeConfig before building while keeping the CBK-01
explicit-mode base. UI parity: the days input renders for `defined_period`
**and** `defined_at_issue` (`CashbackTab.tsx`).

**Tests.** `credit-expiry-serialization.test.ts` — 13 tests (mirror
derivation, wizard fold/round-trip, legacy resurrect, no-clobber, root-mode
precedence).

**E2E.** designer 47/43/46 sanity: **40/40**; 14-program-crud-full: **8/8**.

### HIGH-2 — Coupon push was store-and-forget

**Fix (mechanism).** The push module copy now feeds both live backend
contracts, derived in `buildWalletDesignMetadata` from the canonical
`cardTypeConfig`:

1. `wallet_settings.notifications.onEnroll` — `header` = push title,
   `message` = push message, `enabled` when either is non-empty (the panel
   opt-in still works without any coupon copy). Catalog-key defaults export
   as `''`, fixing the raw-i18n-key push leak (backend falls back to
   `WALLET_NOTIF_ENROLL_*`).
2. A synthetic hidden field `coupon-expiry-reminder` (`showOnApple: false`,
   `showOnGoogle: false`) carrying
   `googleMessage = { enabled, header, body, trigger: 'beforeExpiry', daysBeforeExpiry: 3 }`
   — exactly the shape `resolve_field_notification_settings` (notify.py)
   normalizes and `_field_ids_with_trigger` (tasks_notify) selects. Omitted
   entirely when the reminder is off; stripped from `state.fields` on parse
   and regenerated on every build (no stale duplicates).

The UI gained the missing surfaces: studio push title + reminder toggle +
reminder copy editors (`CouponTab.tsx`), and the wizard reminder copy
(`CouponConfig.tsx`) behind the existing `#push_expiry_reminder` toggle that
suite 16 asserts. One draft per module; save commits only changed keys in a
single patch. Legacy root copy (`push_*`) resurrects into empty config values
(store-and-forget data becomes live).

**Tests.** `coupon-push-serialization.test.ts` — 13 tests (onEnroll
derivation, hidden-field exact shape, omission, stale-artifact strip,
round-trip leak check, mirrors, legacy resurrect, no-clobber);
`CouponPushModule.test.tsx` — 11 tests (extended: title/reminder commit,
change-only patches, toggle-on seeding); `CouponConfig.test.tsx` — 4 tests
(wizard seeding, `#push_expiry_reminder` contract);
`program-notifications-serialization.test.ts` — 9 tests (export
normalization, no raw keys).

**E2E.** 16-srs-hardening (includes the reminder-checkbox contract):
**14/14**; 47/43/46: **40/40**.

### HIGH-2 judgment — expiry reminder: implement, not remove

**Decision: implement.** Reasons:

1. The entire backend pipeline already existed and is out of scope for
   change: the `dispatch_expiry_warning_notifications` beat job selects
   fields with `trigger == 'beforeExpiry'`, resolves copy via
   `resolve_field_notification_settings` (camelCase contract, dedup per
   window in `pass_data["wallet_notification_log"]`, expiry from
   `card.metadata.coupon_end_date`) and emits `EVENT_BEFORE_EXPIRY` with
   `WALLET_NOTIFY_EXPIRY_WARNING_DAYS = 3`. The audit's finding was only that
   the frontend never produced a field carrying that trigger.
2. The surface is client-visible and specified: the wizard toggle
   ("Recordatorio de vencimiento") is asserted by SRS suite 16. Removing it
   would delete a promised feature.
3. Implementing required zero backend edits — serialization writes the
   contract the beat already consumes.

Design notes: the reminder copy is **merchant-typed literal text**, seeded
with localized defaults at toggle-on, because the dispatch sends header/body
verbatim (no templating) — never a raw i18n key. `daysBeforeExpiry` is fixed
at 3 to match the backend constant. Consent policy rides the existing
`before_expiry` default (no consent required) — unchanged.

### HIGH-3 — Vacuous barcode E2E test

**Fix.** `BarcodeTab.tsx` exposes `data-testid="barcode-format-<FORMAT>"`
for every format card; suite 36 asserts the full 8-format set
(`QR_CODE, AZTEC, PDF417, CODE128, CODE39, CODABAR, EAN13, ITF`) and
exercises **every** format with a visible → click → `aria-pressed` → canvas
alive cycle. The old locator matched nothing, so the loop ran zero
iterations and reported success.

**Proof of non-vacuity.** Sanity-fail run (one invented format in the
expected list) **failed** as designed (1 failed); restored, the test passed
again (**2/2** with setup). Full E2E: suite 36 barcode test **1/1**.

### MEDIUM-1 — Missing English keys

**Fix.** 34 keys backfilled in `en.json` (2 `superadmin.plans.modal.*`,
22 `settings.integrations.whatsapp.*`, 10 `campaigns.whatsappAccount.*`).
ES↔EN leaf-path parity now holds both directions (flat + nested aware).

**Tests.** `i18n-keys.test.ts` parity guards (24 tests total).
**E2E.** 01-auth: **18/18**.

### MEDIUM-2 — Hardcoded/missing interpolation and dead keys

**Fix.** `{min}` interpolation via `PASSWORD_MIN_LENGTH` in the three
password placeholders (auth reset, profile modal, tenant detail) with call
sites wired; removed dead keys (`portal.login.passwordCreateLabel`,
`portal.login.validation.passwordMin`, stale nested `en.dashboard.todayDate`);
today label is locale-aware (`es-EC` keeps the suite-13 "Hoy - DD Mes YYYY"
format, `en-US` reads naturally); the hardcoded analytics "Cargando
gráficos..." is now `analytics.loadingCharts` via `ChartLoadingFallback`.

**Tests.** `i18n-keys.test.ts` `{min}` guard.
**E2E.** 13-dashboard-kpis (date regex): **13/13**.

### MEDIUM-3 — Review step credit-expiry rows

**Fix (folded into the HIGH-1 commit).** `ProgramReviewStep` labels
`credit_expiry_days` per mode (`programs.metaLabels.creditExpiryDaysAfterIssue`
for `defined_at_issue`) and hides the row entirely when the mode is
`unlimited` (0 days is meaningless there).

### MEDIUM-4 — Playwright project wiring

**Fix.**

- `billing` project: the `grep: /@billing/` matched **zero** tests in suite
  32 (tagged `@owner @settings`) — `test:e2e:billing-self` silently ran
  nothing. Grep removed.
- `test:e2e:external` referenced the non-existent `external-providers`
  project (the command could not run at all); it now runs the `whatsapp`
  project (bridge/Chatwoot suites 17/18; the WhatsApp-override suite 31 runs
  under `superadmin` where its SA auth belongs).
- Every suite is now reachable from a module project:
  `20-plan-rate-limits` partitions by its describe tags into
  `settings-billing` / `superadmin` / `security` (self-authenticating suite),
  `25-owner-full-menu` gets a new `owner` project, `44-visual-audit` a new
  `visual-audit` project (untagged), `50/51/52` join `designer`,
  `39-whatsapp-campaign-ui` joins `whatsapp`.
- Deleted the `99-*` debug specs and `playwright.debug.config.ts` (whose
  `baseURL` defaulted to the production URL).
- `full` remains the aggregate project (636 tests) as the docs assume.

**Evidence.** `--list`: 1263 tests / 54 files, **0** suite files reachable
only through `full`. Runs: suite 20 **9/9** across its three projects,
25 spot **2/2**, 44 spot **2/2**, 32-billing **2/2** (previously 0),
36 barcode **2/2**.

## 4. E2E re-verification (exact numbers)

| Suite | Project | Result |
|-------|---------|--------|
| 01-auth | auth | 18/18 |
| 13-dashboard-kpis | analytics | 13/13 (after the backend `program_id` fix landed: `GET /analytics/visits/?days=30&program_id=nonexistent` → 200 + echoed `program_id`) |
| 14-program-crud-full | programs | 8/8 |
| 16-srs-hardening | programs | 14/14 |
| 32-billing-self-subscribe | billing | 1/1 (+setup) — first real run of the repaired project |
| 43-card-creation-flows | designer | 24/24 |
| 46-studio-components | designer | 11/11 |
| 47-card-type-configs | designer | 4/4 |
| 36 barcode formats | designer | 1/1 + sanity-fail proof |

Transient infra note: the auth setup hit `socket hang up` on
`POST /api/v1/auth/login/` three times while concurrent backend test jobs
saturated the API (both containers healthy, manual login succeeded seconds
later); per the retry protocol each cluster was retried and the suites
above are the clean results.

## 5. Residual / follow-up

- `beforeExpiry` reminder copy has no templating on the dispatch side;
  per-coupon merchant copy is the design. If localization per customer
  language is later required, the backend `resolve_field_notification_settings`
  seam is the place.
- The reminder window is fixed at 3 days (`WALLET_NOTIFY_EXPIRY_WARNING_DAYS`);
  exposing it per coupon needs a backend contract change first.

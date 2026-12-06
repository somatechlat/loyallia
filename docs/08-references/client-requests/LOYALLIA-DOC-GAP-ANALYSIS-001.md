---
title: "GAP ANALYSIS REPORT — Loyallia"
document_id: "LOYALLIA-DOC-GAP-ANALYSIS-001"
version: "1.2"
status: "approved"
last_updated: "2026-12-06"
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
| **Document ID** | LOYALLIA-DOC-GAP-ANALYSIS-001 |
| **Title** | GAP ANALYSIS REPORT — Loyallia |
| **Version** | 1.2 |
| **Date** | 2026-12-06 |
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
| **Location** | `docs/08-references/client-requests/LOYALLIA-DOC-GAP-ANALYSIS-001.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-16 | Engineering Lead | Added ISO-compliant document controls |
| 1.1 | 2026-12-06 | Engineering Lead | Closed client-request rows §6, §7, §8, §9, §10, §11, §21, §26, §27, §30 with implementation locations and commit references; recorded Apple/Google platform constraints for the stamp-area zone color and the "Powered By Loyallia" front footer (B.7.3/B.7.4) |
| 1.2 | 2026-12-06 | Engineering Lead | Closed rewards rows §14 (CPN-03 linked-card issuance), §17 (tier ladder + multiplier enforcement) and §18 (happy hours) with implementation locations; recorded the Apple/Google "pass cannot morph in place" platform constraint for §14 and kept §16 "Points permanent vs time-limited" open with the honest residual (no runtime expiry enforcement — config-only) |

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
6. Deprecated documents MUST be moved to `docs/09-archive/` with a deprecation notice.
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

# GAP ANALYSIS REPORT — Loyallia
## Client Requests vs. Current Codebase

**Date:** 2026-07-24
**Source:** "CHANGES AND ADDONS CLIENT REQUESTED" folder (5 documents)
**Status:** No code changes — analysis only

---

## TABLE OF CONTENTS

1. [Session Timeout Bug](#1-session-timeout-bug)
2. [Dashboard — Summary & Date Filters](#2-dashboard--summary--date-filters)
3. [Dashboard — Ganancias Tab](#3-dashboard--ganancias-tab)
4. [Dashboard — Visitas Tab](#4-dashboard--visitas-tab)
5. [Dashboard — Campaigns & Push KPIs](#5-dashboard--campaigns--push-kpis)
6. [Programs — Section UX](#6-programs--section-ux)
7. [Programs — Card Type Selection](#7-programs--card-type-selection)
8. [Stamp Card — Configuration](#8-stamp-card--configuration)
9. [Stamp Card — Design (Artes)](#9-stamp-card--design-artes)
10. [Stamp Card — Colors & Fields](#10-stamp-card--colors--fields)
11. [Stamp Card — Card Info Section](#11-stamp-card--card-info-section)
12. [Coupon Card — Configuration](#12-coupon-card--configuration)
13. [Coupon Card — Design](#13-coupon-card--design)
14. [Coupon Card — Linked Card Template](#14-coupon-card--linked-card-template)
15. [Coupon Card — Card Info Section](#15-coupon-card--card-info-section)
16. [Cashback / Points Card](#16-cashback--points-card)
17. [Cashback — Levels System](#17-cashback--levels-system)
18. [Cashback — Happy Hours](#18-cashback--happy-hours)
19. [Gift Card](#19-gift-card)
20. [Discount by Levels](#20-discount-by-levels)
21. [Enrollment Form — All Cards](#21-enrollment-form--all-cards)
22. [QR / Barcode Type Selection](#22-qr--barcode-type-selection)
23. [Privacy Policy](#23-privacy-policy)
24. [UX/UI — Program Type Descriptions](#24-uxui--program-type-descriptions)
25. [Wallet Preview — Apple/Google Toggle](#25-wallet-preview--applegoogle-toggle)
26. [Image Cropping Tool](#26-image-cropping-tool)
27. [Image Auto-Pass to Google Wallet](#27-image-auto-pass-to-google-wallet)
28. [Push Notification on Card Download](#28-push-notification-on-card-download)
29. [Location per Plan Limit](#29-location-per-plan-limit)
30. [Mockup Scroll Behavior](#30-mockup-scroll-behavior)

---

## 1. SESSION TIMEOUT BUG

**Client Request:** "Cuando ingreso a la plataforma, luego de unos 10-15 minutos, me saca de la página web y tengo que volver a iniciar sesión."

| Aspect | Current State | Gap |
|--------|--------------|-----|
| Access token lifetime | 60 minutes (`JWT_ACCESS_TOKEN_LIFETIME_MINUTES = 60`) | **No obvious bug here** — token lasts 1 hour |
| Refresh token | 30 days (DB), 7 days (cookie) | Cookie expires before DB token |
| Idle timeout | **NOT implemented** | Platform setting `session_timeout_minutes = 60` exists but is **UNUSED** |
| Auto-logout on inactivity | **NOT implemented** | No frontend idle detection |
| Proactive token refresh | ✅ Implemented (`token-manager.ts` — refresh 5 min before expiry) | Should work |

**Verdict:** The session timeout complaint is **likely a bug** in the proactive refresh flow or a race condition. The `session_timeout_minutes` platform setting is seeded but never consumed. The refresh token cookie (7 days) expires well before the DB token (30 days), which could cause silent failures after a week.

**Priority:** HIGH — User-facing bug

---

## 2. DASHBOARD — SUMMARY & DATE FILTERS

**Client Request (A.1):** Date range filter above the 4 KPI cards with options: Hoy, Últimos 7 días, Últimas 4 semanas, 6 meses, 12 meses, Mes hasta la fecha, Periodo personalizado.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Date range selector | ✅ Implemented as pill buttons | Covers: 1, 7, 28, 180, 365 days, MTD, Custom |
| Position | **BELOW** the welcome header, **ABOVE** the KPI cards | Client wants it **above** the 4 KPI indicators |
| Preset ranges | 7 options | **Missing "Últimas 4 semanas" (28 days exists but label may differ)**, **Missing "6 meses" (180 exists)** — functionally close |
| Custom date picker | ✅ Implemented (start/end date inputs) | **Should be a date range picker, not separate inputs** — minor UX |
| Current date display | ✅ Shows at bottom: "Hoy - DD de MES de YYYY" | Position is at footer; client wants it more visible |

**Verdict:** MOSTLY IMPLEMENTED. Minor position/label adjustments needed.

**Gap Size:** SMALL — Mostly label/positioning tweaks

---

## 3. DASHBOARD — GANANCIAS TAB

**Client Request (A.3):** Tab "Ganancias" with: Ingresos brutos, Ingresos por fidelización, Ingresos por referencias, Nuevas visitas, Visitas repetidas, Referencias.

| KPI | Current State | Gap |
|-----|--------------|-----|
| Ingresos brutos | ✅ `KPICard` with `total_revenue` | Present |
| Ingresos por fidelización | ✅ `KPICard` with `loyalty` | Present |
| Ingresos por referencias | ✅ `KPICard` with `referral` | Present |
| Nuevas visitas | ✅ `KPICard` with `new_visitors` | Present |
| Visitas repetidas | ✅ `KPICard` with `recurring_visitors` | Present |
| Referencias | ⚠️ Calculated as `new_visitors * 0.15` (fake) | **HARDCODED ESTIMATE** — not real data |

**Verdict:** MOSTLY IMPLEMENTED. The "Referencias" KPI is a fake calculation (15% of new visitors). Needs real referral tracking data.

**Gap Size:** SMALL — One fake metric needs real backend support

---

## 4. DASHBOARD — VISITAS TAB

**Client Request (A.5):** Visitas totales, Clientes únicos, Nuevos visitantes, Visitantes recurrentes, Clientes que no han regresado, Visitas de no registrados, Tasa de retorno, Frecuencia promedio de visita (Top 15 + notify button), Filtro por tipos de programas, Edad, Género.

| KPI | Current State | Gap |
|-----|--------------|-----|
| Visitas totales | ✅ | Present |
| Clientes únicos | ✅ | Present |
| Nuevos visitantes | ✅ | Present |
| Visitantes recurrentes | ✅ | Present |
| Clientes que no han regresado | ✅ `non_returning` | Present |
| Visitas de no registrados | ✅ `unregistered_visits` | Present |
| Tasa de retorno | ✅ `retention_rate` | Present |
| Top 15 + notify button | ✅ `topBuyers` + `notifyTopBuyers()` | Present |
| Filtro por tipo de programa | ❌ **NOT implemented** | **GAP** — No program filter on visitas section |
| Edad (gráfico) | ✅ Demographics age ranges shown | Present |
| Género (gráfico) | ✅ Demographics gender shown | Present |

**Verdict:** MOSTLY IMPLEMENTED. Missing program-type filter for visits section.

**Gap Size:** SMALL — One missing filter

---

## 5. DASHBOARD — CAMPAIGNS & PUSH KPIs

**Client Request (A.7):** Campañas enviadas (count + clients joined), Notificaciones push abiertas.

| KPI | Current State | Gap |
|-----|--------------|-----|
| Campañas enviadas | ✅ `CampaignsBlock` shows `sent` | Present |
| Notificaciones push abiertas | ✅ Shows `read` count | Present |
| Open rate | ✅ `open_rate` | Present (bonus) |
| Click rate | ✅ `click_rate` | Present (bonus) |

**Verdict:** FULLY IMPLEMENTED.

**Gap Size:** NONE

---

## 6. PROGRAMS — SECTION UX

**Client Requests (B.1-B.4):** Button rename, description text, green active count, status sections.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Button: "Crear nueva tarjeta" | ✅ `#new-program-btn` renders `programs.createProgram` = "Crear nueva tarjeta" (exact client copy) | Closed 2026-12-06 (`adafe6db`) |
| Description text below title | ✅ `programs.description` i18n key exists | Present |
| Active count in green | ✅ `text-emerald-500 font-bold` | Present |
| Status sections (Active/Drafts/Inactive) | ✅ `ProgramSections` component with color-coded borders | Present |
| Show max 3 + "Show more" | ✅ `sec.items.slice(0, 3)` + expand button | Present |

**Verdict (updated 2026-12-06):** IMPLEMENTED. Button renamed to the client's exact copy ("Crear nueva tarjeta") in `frontend/src/app/(dashboard)/programs/page.tsx` (`programs.createProgram`); E2E keeps matching the button by id (`#new-program-btn`), not by label.

**Gap Size:** CLOSED

---

## 7. PROGRAMS — CARD TYPE SELECTION

**Client Requests (B.5):** Hover preview, same card order.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Hover preview on card type | ✅ `hoveredType` state + `WalletPreviewContent` | Present |
| Card type order | ✅ Uses `CARD_TYPES` array | Present |
| Card type descriptions | ✅ `CARD_TYPE_METADATA` carries the UX/UI copy per type (wizard step 0 + studio) | Closed 2026-12-06 (`adafe6db`) |

**UX/UI Document Changes Required:**

| Card Type | Current Text | Requested Text |
|-----------|-------------|----------------|
| Tarjeta de Sellos | "Compra X, obtén 1 gratis" | "Acumula visitas o compras y gana recompensa" |
| Cashback / Puntos | "Devuelve un porcentaje de cada compra" | "Acumula puntos o saldo por cada compra" |
| Cupón de Descuento | "Cupón al registrarse en el programa" | "Entrega cupón al registrarse al programa" |
| Afiliación | "Regístrate para recibir promociones" | "Registra clientes para enviar promociones y novedades" |
| Descuento por Niveles | "Descuentos progresivos por gasto acumulado" | "Premia a tus mejores clientes con beneficios exclusivos" |
| Certificado de Regalo | "Certificados de regalo digitales" | "Vende o entrega tarjetas de regalo digitales" |
| Membresía VIP | "Club VIP con pagos recurrentes" | "Ofrece beneficios exclusivos mediante suscripción" |
| Descuento Corporativo | "Descuentos especiales para empresas" | "Descuentos exclusivos para empresas y colaboradores" |
| Programa de Referidos | "Recompensa por traer nuevos clientes" | "Premia a tus clientes por recomendar tu negocio" |
| Multipase Prepago | "Sellos prepagados en paquete" | "Vende paquetes de servicios o consumos por adelantado" |

**Header text changes:**
- Current title: `programs.new.step0.title` = "Selecciona el programa que mejor se adapte a tu negocio" — Closed 2026-12-06 (`adafe6db`)
- Current hint: `programs.new.step0.hint` = the client's hover-preview wording ("Elige el programa que deseas crear… Pasa el mouse sobre cada tipo para ver una vista previa.") — Closed 2026-12-06 (`adafe6db`)

**Verdict (updated 2026-12-06):** IMPLEMENTED. The ten card-type descriptions, the step-0 title and the hover hint now use the UX/UI document's copy verbatim (`CARD_TYPE_METADATA` + `programs.new.step0.*` in `es.json`/`en.json`).

**Gap Size:** CLOSED

---

## 8. STAMP CARD — CONFIGURATION

**Client Requests (B.6.1):**

| Feature | Current State | Gap |
|---------|--------------|-----|
| QR / Barcode type selection | ✅ `BarcodeTab.tsx` `FORMAT_CARDS` — QR_CODE, AZTEC, PDF417, CODE128, CODE39, CODABAR, EAN13, ITF (single source for both Apple and Google payloads) | Closed 2026-12-06 (B.7.4 "Código QR / Barras según elección del usuario") |
| Stamp type: Visit vs Consumption | ✅ `stampType: 'visit' | 'consumption'` | Present |
| Consumption per stamp amount | ✅ `consumptionPerStamp` (when type=consumption) | Present |
| Info tooltips on stamp type | ✅ Client's exact B.6.1 floating texts on both options (wizard `StampConfig` + studio `StampTab`) | Closed 2026-12-06 (`600ca25f`) |
| Reward description | ✅ `rewardDescription` field | Present |
| Stamp expiry: Unlimited | ✅ `stampExpiry: 'unlimited'` | Present |
| Stamp expiry: By days | ✅ `stampExpiry: number` (days) | Present |
| Stamp expiry: By date range | ✅ `stampStartDate` / `stampEndDate` | Present |
| Stamps at issuance | ✅ `stampsAtIssue` | Present |
| Daily stamp limit | ✅ `dailyStampLimit` | Present |
| Birthday stamps | ✅ `birthdayStamps` | Present |
| Program name (public + internal) | ✅ `name` + `internal_name` (merchant-only, never shown to customers) | Closed 2026-12-05 |
| Card name (visible on card) | ✅ On-card name is the `program_name` field (seed `{{program.name}}`); label and value are editable in the field editor — superset of the client's "edit only program name + reward" (B.7.4). `{{program.card_name}}` token available for templates | Closed 2026-12-06 |
| Activate / Draft / Disable | ✅ Publish/suspend + "Guardar como borrador" from the wizard config step | Closed 2026-12-05 |

**Verdict (updated 2026-12-06):** IMPLEMENTED. All B.6.1 rows closed: QR/barcode selector (dedicated Código tab, `BarcodeTab.tsx`), exact floating info texts, and the card display name via the editable on-card program-name field.

**Gap Size:** CLOSED

---

## 9. STAMP CARD — DESIGN (ARTES)

**Client Requests (B.7.2):**

| Feature | Current State | Gap |
|---------|--------------|-----|
| Stamps required selector (in Design) | ✅ First control of the studio stamp panel, capped at 30 (`STAMPS_REQUIRED_MAX`), single source mirrored with the wizard `stamps_required` | Closed 2026-12-06 (`600ca25f`, STP-01) |
| Icon picker: inactive stamp | ✅ `stampIcon` via `IconPicker` | Present |
| Icon picker: active stamp | ✅ `stampFilledIcon` via `IconPicker` | Present |
| Generic icon library | ✅ `IconPicker` has 100+ icons in categories | Present |
| Custom image upload for stamps | ✅ Each glyph slot accepts the icon library or a PNG upload (B.7.2), with crop metadata (`stampIconCrop`/`stampFilledIconCrop`) | Closed 2026-12-06 (`600ca25f`, `88ddb7c3`) |
| Image crop/positioning tool | ✅ `ImageCropEditor` with zoom ±, vertical/horizontal move, 90° rotate, flip, reset, non-destructive (crop metadata rides alongside the image) | Closed 2026-12-06 (`88ddb7c3`) |
| Logo upload | ✅ In `ImagesTab` — logo upload exists | Present |
| Icon (push notification) upload | ✅ In `ImagesTab` — icon upload exists | Present |
| Background image upload | ✅ In `ImagesTab` — background upload exists | Present |
| Image dimension/weight guidance | ✅ Exact px dimensions + recommended weight per slot ("750×246 px · PNG · máx. 5 MB", crop editor dimension guide + live zoom %) | Closed 2026-12-06 (`d7705637`) |
| PNG-only validation | ✅ Upload zones and `validateFile` accept `.png` only for stamp/logo/icon/background slots | Closed 2026-12-06 (`d7705637`) |

**Verdict (updated 2026-12-06):** IMPLEMENTED. Custom stamp PNG uploads, the non-destructive crop menu (zoom ±, move, rotate, flip, reset), the first-position stamps-required selector (max 30) and PNG-only uploads with exact px/weight guidance are all shipped.

**Gap Size:** CLOSED

---

## 10. STAMP CARD — COLORS & FIELDS

**Client Requests (B.7.3, B.7.4):**

| Feature | Current State | Gap |
|---------|--------------|-----|
| Card background color | ✅ `ColorsTab` with color picker | Present |
| Stamp area background color | ✅ `stampAreaBackground` ("Fondo debajo de los sellos") — additive optional color painted behind the stamp/progress zone, falling back to `centralBackground`; suppressed when a background image is loaded (B.7.3 image priority) | Closed 2026-12-06 — **Platform constraint:** studio-preview only. Apple PassKit and Google Wallet class/`hexBackgroundColor` expose no per-zone color on issued passes; on a real pass the zone shows the card background or the uploaded background image (which is why the image takes priority). |
| Text color | ✅ `ColorsTab` includes text color | Present |
| Fields: card name | ✅ `program_name` seed (`{{program.name}}`), editable label + value | Closed 2026-12-06 |
| Fields: customer name | ✅ `customer_name` seed (`{{customer.name}}`) | Closed 2026-12-06 |
| Fields: reward + stamps needed | ✅ `reward` (`{{program.reward_description}}`) + `stamps` (`{{stamp.count}} / {{stamp.total}}`) seeds on stamp cards | Closed 2026-12-06 |
| Fields: enrollment date | ✅ `enrollment_date` seed (`{{pass.enrolled_date}}` → `CustomerPass.enrolled_at`), stamp cards | Closed 2026-12-06 |
| Fields: QR/barcode + "Powered By Loyallia" | ✅ QR/barcode per §8 selector; "Powered By Loyallia" footer rendered below the barcode in both wallet previews (`wallet.preview.poweredBy`) | Closed 2026-12-06 — **Platform constraint:** Apple PassKit has no footer text slot under the front barcode on issued passes, so the branding line lives on the back (`created_by`/`issuer_info` card-info fields); Google Wallet shows `loyality_branding` text module. The preview footer mirrors the requested design. |
| Enable/disable individual fields | ✅ `FieldStudio` has visibility toggles | Present |
| Editable field labels (program name, reward) | ✅ Field cards edit every label and value (superset of the client's "edit only program name + reward") | Closed 2026-12-06 |

**Verdict (updated 2026-12-06):** IMPLEMENTED. All B.7.3/B.7.4 rows closed. The stamp-area background is a preview-only zone color (documented platform constraint — issued Apple/Google passes have no per-zone color API); the "Powered By Loyallia" footer renders in the previews and the equivalent branding is carried on the back of issued passes.

**Gap Size:** CLOSED

---

## 11. STAMP CARD — CARD INFO SECTION

**Client Request:** New section "INFORMACIÓN DE TARJETA" for all program types — the "back" of the wallet pass with:

| Field | Current State | Gap |
|-------|--------------|-----|
| Terms of use | ✅ `terms` card-info toggle → `{terms}` back field | Closed 2026-12-06 (`70d26a88`) |
| Referral program link | ✅ `referral_share` toggle → referral field with share link | Closed 2026-12-06 (`70d26a88`) |
| Card validity date / unlimited | ✅ `expiry` toggle → `{expiry}`; open-ended cards resolve to "Ilimitado"/"Unlimited" (`WALLET_UNLIMITED`) | Closed 2026-12-06 |
| Next reward info | ✅ `next_reward` toggle → `{next_reward}` = reward description | Closed 2026-12-06 (`70d26a88`) |
| Points for next reward | ✅ `points_to_next_reward` toggle → `{points_to_next_reward}` (stamps remaining to the reward, or tier-threshold gap) | Closed 2026-12-06 |
| Bonus points balance | ✅ `points_balance` toggle → `{points_balance}` (cashback/points balance) | Closed 2026-12-06 (`70d26a88`) |
| Total visits | ✅ `total_visits` toggle → `{total_visits}` | Closed 2026-12-06 (`70d26a88`) |
| Reward level descriptions | ✅ `reward_level_descriptions` toggle → `{reward_level_descriptions}` (per-level benefits, "; " joined) + `reward_levels` list | Closed 2026-12-06 |
| Location links (all branches) | ✅ `locations` toggle → `{locations}` as external link field | Closed 2026-12-06 (`70d26a88`) |
| Company name | ✅ `company_name` toggle → `{company_name}` | Closed 2026-12-06 (`70d26a88`) |
| Issuer info (Loyallia + email) | ✅ `issuer_info` toggle → `{issuer_info}` = "Powered By Loyallia · {WALLET_SUPPORT_EMAIL}" (SuperAdmin-configurable `PlatformSetting`) | Closed 2026-12-06 |
| Serial number | ✅ `serial_number` toggle → `{serial_number}` = pass serial | Closed 2026-12-06 (`70d26a88`) |
| "Created by Loyallia" | ✅ `created_by` toggle → `{created_by}` | Closed 2026-12-06 (`70d26a88`) |
| Last updated date | ✅ `last_updated` toggle + "Mostrar fecha de última actualización" switch → `{last_updated}` | Closed 2026-12-06 (`70d26a88`) |
| Android back content | ✅ Google `loyaltyObject` back fields resolve the same `{card-info}` values as Apple back fields (parity enforced by `test_pass_field_parity.py` + `test_apple_back_fields_resolve_card_info_keys`) | Closed 2026-12-06 |

**Verdict (updated 2026-12-06):** IMPLEMENTED. The "INFORMACIÓN DE TARJETA" section is a 15-toggle catalog (`CARD_INFO_FIELDS` in `BackDesignTab.tsx`) whose values resolve through `pass_engine/builders/card_info.py` on Google and `apple_v2_builders.py` on Apple (same values, parity-tested). New this wave: `{points_to_next_reward}`, `{reward_level_descriptions}`, `{issuer_info}` with the configurable support email, "Ilimitado"/"Unlimited" validity copy, and the `{pass.enrolled_date}` token.

**Gap Size:** CLOSED

---

## 12. COUPON CARD — CONFIGURATION

**Client Requests (B.8.5):**

| Feature | Current State | Gap |
|---------|--------------|-----|
| Discount type: Fixed amount | ✅ `discountType: 'fixed_amount'` | Present |
| Discount type: Percentage | ✅ `discountType: 'percentage'` | Present |
| Discount type: Special promotion | ⚠️ `specialPromotionText` field exists but not a 3rd radio option | **PARTIAL** — Field exists but UI doesn't clearly show 3 distinct types |
| Fixed amount: $ prefix | ✅ Shows `$` suffix in UI | Present |
| Percentage: % suffix with 1-100 range | ⚠️ Max is 100 but no decimal support | **GAP** — Client wants decimal support (e.g., 15.5%) |
| Special promo: free text, max 100 chars | ⚠️ `specialPromotionText` exists but no char limit | **PARTIAL** — Needs 100 char max |
| Help/Tooltip texts | ❌ **NOT implemented** — 8 help texts specified | **GAP** — No help tooltips for coupon types |
| Help button explaining discount types | ❌ **NOT implemented** | **GAP** |
| QR / Barcode type selection | ❌ **NOT in CouponTab** | **GAP** — No QR vs barcode selector |
| Coupon name field | ⚠️ Not in CouponTab (uses program name) | **PARTIAL** — Need dedicated coupon name |
| Coupon description | ✅ `couponDescription` | Present |
| Push notification config | ⚠️ `pushMessage` exists | Present |
| Image upload with specs | ❌ Image upload in config section, not design | **GAP** — Should be in Design section, needs dimension specs |
| Expiry: Unlimited | ✅ `couponExpiry: 'unlimited'` | Present |
| Expiry: Date range | ✅ `couponStartDate` / `couponEndDate` | Present |
| Date validation (end >= start) | ✅ Inline field errors + wizard step gate (`lib/coupon-dates.ts`) mirrored in `Card.validate_coupon_config` (end >= start, no new/changed date in the past) | Closed 2026-12-05 |

**Verdict (updated 2026-12-05):** ~60% implemented. Missing: special promotion as clear 3rd option, decimals, help texts, QR/barcode selector, image in design section. Date validation closed 2026-12-05 (row above).

**Gap Size:** MEDIUM

---

## 13. COUPON CARD — DESIGN

**Client Request:** Image upload section with 3 types: Logo, Icon (push notifications), Background.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Logo upload | ✅ In `ImagesTab` | Present |
| Icon upload (push) | ✅ In `ImagesTab` | Present |
| Background image upload | ✅ In `ImagesTab` | Present |
| Image crop/positioning | ❌ **NOT implemented** | **GAP** — Same as stamp card |
| Color: card background | ✅ `ColorsTab` | Present |
| Color: text color | ⚠️ Not separate from card | **GAP** — Need separate text color picker |
| Color: central area background | ❌ **NOT implemented** | **GAP** — Need "fondo de la parte central" color |
| 6 image types (current) vs 3 (competitor) | ⚠️ Current has more image slots than needed | **Review** — May need simplification |

**Verdict:** ~50% implemented. Missing image cropping and color customizations.

**Gap Size:** MEDIUM

---

## 14. COUPON CARD — LINKED CARD TEMPLATE

**Client Request:** After using a coupon, the card transforms into a different loyalty card. User selects which existing card it converts to.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Linked card template | ✅ **IMPLEMENTED** (2026-12-06) — redeeming a coupon issues the configured card: `backend/apps/customers/services/linked_card_issuance.py` + `backend/apps/redemption/strategies/coupon.py::_post_record` (CustomerPass + `Enrollment(enrollment_method="coupon_redemption")` + QR + wallet enroll notification) | Closed |
| Select from existing cards | ✅ **IMPLEMENTED** (2026-12-06) — `frontend/src/components/programs/LinkedCardSelector.tsx` + `frontend/src/lib/linked-card.ts` (stores the `linked_card_id` / `linked_card_name` / `linked_card_type` triple; validated by `backend/apps/cards/models.py::validate_linked_card_config`) | Closed |
| Card naming convention (type + name) | ✅ **IMPLEMENTED** (2026-12-06) — `frontend/src/lib/linked-card.ts::linkedCardDisplayName` renders "Card Type — Custom Name" in the selector and review step | Closed |

**Verdict:** IMPLEMENTED (2026-12-06). Redeeming a coupon configured with a `linked_card_id` issues the linked card to the redeeming customer: exactly one `CustomerPass` per (customer, card) enforced by the unique constraint + `get_or_create`, an `Enrollment` recorded only on first issuance, and a two-sided link to the redemption (`Transaction.transaction_data["linked_card_issued"]` ↔ issued pass `pass_data["issued_from"]`). Issuance commits in the same database transaction as the redemption (a failed issuance rolls back and stays retryable); gateway idempotency replays never re-issue; single-use and multi-use `usage_limit_per_customer` gate the redemption itself. A missing, deleted, inactive or cross-tenant linked card is a safe no-op and never breaks the redemption.

**Platform constraint (honest scope):** Apple Wallet and Google Wallet passes cannot transform into a different pass in place. "Converting" the coupon therefore means the redeeming customer receives the linked card's own pass — scannable QR + wallet links + the enroll notification (sent only when the program enables `onEnroll` and the customer consented on the redeemed coupon pass) — while the coupon pass reflects its used state.

**Gap Size:** LARGE → **closed 2026-12-06**

---

## 15. COUPON CARD — CARD INFO SECTION

Same as Section 11 — needs "INFORMACIÓN DE TARJETA" for coupons. See Section 11 for full list.

**Gap Size:** LARGE (same as Section 11)

---

## 16. CASHBACK / POINTS CARD

**Client Requests:**

| Feature | Current State | Gap |
|---------|--------------|-----|
| Cashback percentage | ✅ `cashbackPercentage` slider | Present |
| Minimum purchase | ✅ `minimumPurchase` | Present |
| Credit expiry (days) | ✅ `creditExpiryDays` | Present |
| Expiry: "Fecha de vencimiento de la tarjeta" (Unlimited / Defined period) | ❌ Currently uses days count | **GAP** — Should be Unlimited / Date range, not days |
| Tier name | ✅ `tierName` | Present |
| Progress ring color | ✅ `progressRingColor` | Present |
| Tier badge icon | ✅ `tierBadge` | Present |
| Coin icon | ✅ `coinIcon` | Present |
| Mockup preview in config section | ⚠️ May exist in wallet studio | **Verify** |
| Points permanent vs time-limited | ❌ **NOT implemented** (runtime) | **GAP** — "Puntos permanentes" option missing. Residual as of 2026-12-06: accrual + multiplier enforcement at point-earning time is live (`backend/apps/redemption/accrual.py`), but there is still **no runtime expiry/lifetime enforcement** — `credit_expiry_days` and `points_lifetime_days()` remain config-only and are never applied at transaction time (points currently never expire). Not in the rewards-accrual wave's scope; tracked here honestly |
| Card info section | ❌ **NOT implemented** | **GAP** — Same as Section 11 |

**Verdict:** ~50% implemented. Missing permanent points, card expiry redesign, card info section. Accrual enforcement (cashback % + happy-hour/tier multipliers, §17/§18) shipped 2026-12-06; the points-lifetime model (permanent vs time-limited, runtime expiry ledger) remains unimplemented and is the honest residual for this section.

**Gap Size:** MEDIUM-LARGE

---

## 17. CASHBACK — LEVELS SYSTEM

**Client Request:** 4-5 configurable tiers (e.g., Bronze, Silver, Gold) with: name, spending threshold, points multiplier. Visual display in wallet (level + progress like "300/500").

| Feature | Current State | Gap |
|---------|--------------|-----|
| Single tier name | ✅ `tierName` (one tier) | Present but superseded by the `cashback_tiers` ladder |
| Multiple tiers (4-5) | ✅ **IMPLEMENTED** (2026-12-06) — `metadata["cashback_tiers"]` ladder of 4–5 strictly-increasing rungs: `backend/apps/cards/rewards.py` (`MIN_TIERS`/`MAX_TIERS` + validation), `frontend/src/components/programs/configs/CashbackRewardsConfig.tsx` | Closed |
| Tier name customization | ✅ **IMPLEMENTED** (2026-12-06) — per-rung `name` (unique) + optional `benefits` | Closed |
| Spending threshold per tier | ✅ **IMPLEMENTED** (2026-12-06) — per-rung `threshold`, resolved at accrual against `total_spent + current amount` (`backend/apps/redemption/accrual.py::resolve_tier_multiplier`) and as progress on the pass | Closed |
| Points multiplier per tier | ✅ **IMPLEMENTED** (2026-12-06) — enforced at point-earning time: `earned = amount * cashback_percentage / 100 * happy_hour_multiplier * tier_multiplier` (half up at the cent) in `backend/apps/redemption/accrual.py`, applied by `backend/apps/redemption/strategies/cashback.py`; resolved factors audited in `Transaction.transaction_data["accrual"]`; tier upgrades send the reward notification | Closed |
| Visual tier display in wallet | ✅ **IMPLEMENTED** (2026-12-06) — `frontend/src/lib/cashback-rewards.ts` (`tierProgress`, `formatTierTarget` → "300/500") + `frontend/src/components/pass/PassRewards.tsx` | Closed |

**Verdict:** IMPLEMENTED (2026-12-06). Ladder config, wallet display and runtime multiplier enforcement are live. The purchase that crosses a threshold earns the new tier's multiplier (tier resolved on `total_spent + amount`), matching the progress shown on the pass after the transaction; a tier upgrade unlocks the reward notification through `apps/notifications` (email/push).

**Gap Size:** LARGE → **closed 2026-12-06**

---

## 18. CASHBACK — HAPPY HOURS

**Client Request:** "Horas felices" — multiplier for points during specific hours/days.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Happy hours configuration | ✅ **IMPLEMENTED** (2026-12-06) — `metadata["happy_hours"]` windows (≤10, no same-weekday overlap): `backend/apps/cards/rewards.py::validate_happy_hours` + `frontend/src/components/programs/configs/CashbackRewardsConfig.tsx` | Closed |
| Multiplier per time slot | ✅ **IMPLEMENTED** (2026-12-06) — per-window `multiplier` (> 1, ≤ 10) enforced at accrual: `backend/apps/redemption/accrual.py::resolve_happy_hour_multiplier` (start inclusive, end exclusive), stacking multiplicatively with the tier multiplier | Closed |
| Day-of-week scheduling | ✅ **IMPLEMENTED** (2026-12-06) — per-window `days` (JavaScript `Date.getDay()` convention: 0 = Sunday), evaluated on the transaction timestamp in the **tenant business wall clock** (`Tenant.timezone`) — `backend/apps/redemption/accrual.py::scan_wall_time` | Closed |

**Verdict:** IMPLEMENTED (2026-12-06). Locked config semantics: windows are same-day (`start` < `end`, latest end 23:59 — no overnight wrap), start inclusive / end exclusive, weekdays in the JS convention (0 = Sunday). Happy hours are a point-of-sale concept and resolve on the tenant's wall clock at scan time; the pass display renders them on the viewer's clock (`frontend/src/lib/cashback-rewards.ts`). Every earn records the resolved factors in `Transaction.transaction_data["accrual"]` so the credit is reproducible from history.

**Gap Size:** LARGE → **closed 2026-12-06**

---

## 19. GIFT CARD

**Client Request:** Only mentions QR/barcode type selection.

| Feature | Current State | Gap |
|---------|--------------|-----|
| QR / Barcode type selection | ❌ **NOT in GiftTab** | **GAP** — No QR vs barcode selector |
| Card info section | ❌ **NOT implemented** | **GAP** |

**Verdict:** MINIMAL — Mostly needs QR/barcode selector and card info.

**Gap Size:** SMALL-MEDIUM

---

## 20. DISCOUNT BY LEVELS

**Client Request:** QR/barcode selector + levels with name, spending threshold, discount percentage.

| Feature | Current State | Gap |
|---------|--------------|-----|
| QR / Barcode type selection | ❌ **NOT in DiscountTab** | **GAP** |
| Multiple discount levels | ⚠️ `DiscountTab` may have some level config | **Verify** |
| Level name, threshold, percentage | ⚠️ Needs verification | **Verify** |
| Card info section | ❌ **NOT implemented** | **GAP** |

**Verdict:** Needs verification of current DiscountTab. Likely partially implemented.

**Gap Size:** MEDIUM

---

## 21. ENROLLMENT FORM — ALL CARDS

**Client Request:** "Obligatorio" vs "Opcional" toggle (mutually exclusive), field label changes.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Required checkbox | ✅ `field.required` exists | Present |
| "Obligatorio" / "Opcional" labels | ✅ `common.required` = "Obligatorio", `programs.formBuilder.unique` = "Opcional" | Verified 2026-12-06 (landed in `019da819`) |
| Mutually exclusive toggle | ✅ Radio pair on one `required-{id}` group — "Obligatorio" sets `required: true`, "Opcional" sets `required: false` | Verified 2026-12-06 (`FormBuilder.tsx`) |
| Country code selector for phone | ✅ `country_code: true` | Present |
| Custom fields | ✅ Add/remove/reorder | Present |
| Applies to ALL card types | ✅ `FormBuilder` used in new program wizard | Present |
| Data stored in DB | ✅ `card.metadata.form_fields` | Present |

**Verdict (updated 2026-12-06):** IMPLEMENTED. Re-verified this wave: the labels are the client's exact words and the two options are a mutually exclusive radio group (not independent checkboxes).

**Gap Size:** CLOSED

---

## 22. QR / BARCODE TYPE SELECTION

**Client Request:** All cards should let user choose between QR code and Barcode, with live preview.

| Feature | Current State | Gap |
|---------|--------------|-----|
| QR/barcode in stamp config | ❌ Not in `StampTab` | **GAP** |
| QR/barcode in coupon config | ❌ Not in `CouponTab` | **GAP** |
| QR/barcode in cashback config | ❌ Not in `CashbackTab` | **GAP** |
| QR/barcode in gift config | ❌ Not in `GiftTab` | **GAP** |
| QR/barcode in discount config | ❌ Not in `DiscountTab` | **GAP** |
| QR/barcode in new program form | ✅ `barcode_type: 'qr_code'` default | Present but hardcoded |
| Barcode rendering | ✅ `BarcodeRenderer` + `PremiumQrSvg` | Present |
| Live preview of selected type | ❌ **NOT implemented** | **GAP** |

**Verdict:** QR/barcode rendering exists but selection UI is missing from all card config tabs.

**Gap Size:** MEDIUM — Needs to be added to 5+ card type configs

---

## 23. PRIVACY POLICY

**Client Request:** Privacy policy for enrollment forms — checkbox acceptance + full policy text. Open question about whether to provide templates or let clients write their own.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Privacy checkbox in enrollment | ❌ **NOT implemented** | **GAP** |
| Privacy policy page | ✅ `/legal/privacy` and `/portal/privacy` exist | Present (platform-level) |
| Per-program privacy policy | ❌ **NOT implemented** | **GAP** |
| Policy templates | ❌ **NOT implemented** | **GAP** |
| Custom policy per program | ❌ **NOT implemented** | **GAP** |
| DataPrivacySection in settings | ✅ Exists in tenant settings | Present (tenant-level) |

**Verdict:** NOT IMPLEMENTED for per-program level. Platform-level privacy exists but not per-card.

**Gap Size:** LARGE — New feature with legal implications

---

## 24. UX/UI — PROGRAM TYPE DESCRIPTIONS

**Client Request:** Update all card type descriptions and header texts. (See Section 7 for full list)

**Status:** All changes are **i18n text updates** in the translation files.

**Gap Size:** MINIMAL — Pure text/i18n changes

---

## 25. WALLET PREVIEW — APPLE/GOOGLE TOGGLE

**Client Request:** Mockup should show Apple Wallet and Google Wallet views with proper device frames (iPhone for Apple, Android phone for Google).

| Feature | Current State | Gap |
|---------|--------------|-----|
| Apple/Google platform toggle | ✅ `PlatformToggle` in wallet studio | Present |
| Device frame mockup | ✅ `DeviceFrame` component | Present |
| iPhone frame for Apple | ⚠️ Needs verification of actual frame design | **Verify** |
| Android frame for Google | ⚠️ Needs verification of actual frame design | **Verify** |
| Toggle on type selection page | ⚠️ Not in step 0 (type selection) | **GAP** — Should be on type selection hover preview |

**Verdict:** Mostly implemented in wallet studio. Needs toggle on type selection page.

**Gap Size:** SMALL

---

## 26. IMAGE CROPPING TOOL

**Client Request:** When uploading images (stamps, logos, icons, backgrounds), provide a cropping tool with: Zoom +/-, Move (up/down/left/right), Rotate (horizontal/vertical/360°), Reset.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Image upload | ✅ `ImageUploadField` and `SmartImageUpload` | Present |
| CSS-based preview | ✅ `object-cover`/`object-contain` | Present |
| Crop tool | ✅ `ImageCropEditor` (in-app canvas crop, no external crop library needed) | Closed 2026-12-06 (`88ddb7c3`) |
| Zoom controls | ✅ Zoom +/- buttons + live zoom % readout | Closed 2026-12-06 (`88ddb7c3`) |
| Move controls | ✅ Vertical + horizontal move buttons and drag (mouse + touch) | Closed 2026-12-06 (`88ddb7c3`) |
| Rotate controls | ✅ Rotate 90° (360° in steps) + flip horizontal/vertical | Closed 2026-12-06 (`88ddb7c3`) |
| Reset button | ✅ Reset restores the default framing | Closed 2026-12-06 (`88ddb7c3`) |
| Crop overlay with dimension guide | ✅ Overlay shows the slot's exact px dimensions (e.g. "750×246 px") | Closed 2026-12-06 (`88ddb7c3`, `d7705637`) |

**Verdict (updated 2026-12-06):** IMPLEMENTED. `ImageCropEditor` provides the full client-requested menu (zoom ±, move, rotate/flip, reset) with a dimension-guide overlay and touch drag. Crops are non-destructive: crop metadata rides alongside the uploaded image (`stampIconCrop`/`stampFilledIconCrop`, logo/icon/background equivalents).

**Gap Size:** CLOSED

---

## 27. IMAGE AUTO-PASS TO GOOGLE WALLET

**Client Request:** When images are uploaded for Apple Wallet, they should automatically be used for Google Wallet (no re-upload needed).

| Feature | Current State | Gap |
|---------|--------------|-----|
| Per-platform image storage | ✅ `walletDesign.images` stores per-platform | Present |
| Auto-copy Apple → Google | ✅ Uploading the shared slots (logo, icons, stamps, background) fills both platform views from the same asset; a Google-specific override is only needed for slot-dimension mismatches | Closed 2026-12-06 (`d7705637`) |
| Manual re-upload required | No — with a dimension-mismatch warning explaining when a Google re-crop is advised (`wallet.studio.images.autoTransferDimensionWarning`) | Closed 2026-12-06 (`d7705637`) |

**Verdict (updated 2026-12-06):** IMPLEMENTED. One upload drives both wallets (matching competitor behavior); when the Apple and Google slot specs differ (e.g. banner 750×246 px vs 1032×336 px) the studio flags the mismatch and recommends a Google re-crop instead of silently distorting the art.

**Gap Size:** CLOSED

---

## 28. PUSH NOTIFICATION ON CARD DOWNLOAD

**Client Request:** When a customer downloads a card to their wallet, send a default push notification. User should configure the notification title and body (with character count, emoji support, save button).

| Feature | Current State | Gap |
|---------|--------------|-----|
| Push on download | ⚠️ `WalletNotificationPreview` exists | **Verify** if it triggers on download |
| Configurable title + body | ⚠️ `pushMessage` field exists in CouponTab | **PARTIAL** — Not in all card types |
| Character count display | ❌ **NOT implemented** | **GAP** |
| Emoji support in push text | ⚠️ `EmojiPickerButton` component exists | **Verify** integration |
| Save button for push config | ❌ **NOT implemented** | **GAP** |
| Max character limit | ❌ **NOT enforced** | **GAP** |
| Help/tooltip texts for push section | ❌ **NOT implemented** | **GAP** |

**Verdict:** Partially implemented for coupons. Needs expansion to all card types with additional features.

**Gap Size:** MEDIUM

---

## 29. LOCATION PER PLAN LIMIT

**Client Request:** Limit the number of locations per plan. If user exceeds, show upgrade prompt with "$10 per additional location" payment option.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Location management | ✅ Sites page CRUD + per-card `form.locations` array | Present |
| Plan-based location limit | ✅ Enforced in `create_location` via `check_plan_limit(tenant, "locations")` (`LocationLimitTest`) | Closed 2026-12-05 |
| Upgrade prompt on limit | ✅ `LocationPlanNotice` on sites page + card-creation locations step → `/billing/upgrade` | Closed 2026-12-05 |
| $10/location add-on | 🔮 **FUTURE FEATURE REQUEST — NOT SCHEDULED** (product owner decision 2026-12-06: no payment provider exists yet; revisit when one is chosen) | Parked (future request) |
| Auto-activate after payment | 🔮 **FUTURE FEATURE REQUEST — NOT SCHEDULED** — depends on the add-on | Parked (future request) |

**Verdict (updated 2026-12-05):** Plan-based limit is enforced backend-side (`apps/tenants/api.py::create_location` + `common/plan_enforcement.py`) and surfaced frontend-side with an upgrade prompt (limit reached or plan without locations). Remaining scope is commercial, not functional.

> **Pending decision — "$10 per additional location" add-on (2026-12-05):** the client request asks for a paid option to exceed the plan's location limit at $10 per extra location, auto-activated after payment. No such payment flow exists today (billing covers plan subscriptions only), so reaching the limit routes to plan upgrade. Implementing the add-on requires a billing product/checkout decision (recurring vs. one-off per location, proration, and how `max_locations` interacts with purchased extras) and is deliberately deferred until that decision is made. Nothing in the code assumes the add-on; when the decision lands, the enforcement seam is `check_plan_limit` + the `LocationPlanNotice` CTA.

**Gap Size:** LOW (functional) — remaining work is a billing decision, not feature development.

---

## 30. MOCKUP SCROLL BEHAVIOR

**Client Request:** When scrolling the configuration form, the phone mockup on the right should stay fixed (sticky) and scroll with the user, not stay at the top.

| Feature | Current State | Gap |
|---------|--------------|-----|
| Sticky mockup | ✅ `#preview-panel` is `lg:sticky lg:top-8 lg:self-start` in the wizard (step 0 fixed 2026-12-06 — the panel stretched to the flex-row height so `lg:sticky` never engaged; `lg:self-start` restores it) | Closed 2026-12-06 (`dbbe54e7`) |
| Scroll sync | ✅ Steps 1/3 and the program detail page sticky panels verified correct | Verified 2026-12-06 |

**Verdict (updated 2026-12-06):** IMPLEMENTED. The phone mockup now stays fixed on the right while the configuration form scrolls, across all wizard steps and the detail page.

**Gap Size:** CLOSED

---

## SUMMARY — GAP SIZES BY PRIORITY

### CRITICAL (User-facing bug)
| # | Item | Gap Size |
|---|------|----------|
| 1 | Session timeout bug | HIGH |

### LARGE GAPS (New features, significant work)
| # | Item | Gap Size |
|---|------|----------|
| 9 | Stamp custom image upload + cropping | LARGE |
| 11 | Card Info Section (all card types) | LARGE |
| 14 | Coupon linked card template | LARGE |
| 17 | Multi-tier levels system | LARGE |
| 18 | Happy hours (point multipliers) | LARGE |
| 23 | Privacy policy per program | LARGE |
| 26 | Image cropping tool | LARGE |

### MEDIUM GAPS (Partial implementation, moderate work)
| # | Item | Gap Size |
|---|------|----------|
| 8 | Stamp config (QR/barcode, tooltips, internal name) | MEDIUM |
| 10 | Stamp colors & field customization | MEDIUM |
| 12 | Coupon config (help texts, decimals, special promo) | MEDIUM |
| 13 | Coupon design (colors, cropping) | MEDIUM |
| 16 | Cashback card (expiry redesign, permanent points) | MEDIUM |
| 19 | Gift card (QR/barcode) | MEDIUM |
| 20 | Discount by levels (verification needed) | MEDIUM |
| 22 | QR/barcode type selection (all cards) | MEDIUM |
| 27 | Image auto-pass to Google Wallet | MEDIUM |
| 28 | Push notification config (all cards) | MEDIUM |
| 29 | Location per plan limit | MEDIUM-LARGE |

### SMALL GAPS (Mostly implemented, minor fixes)
| # | Item | Gap Size |
|---|------|----------|
| 2 | Dashboard date filters (position/labels) | SMALL |
| 3 | Ganancias tab (fake referrals metric) | SMALL |
| 4 | Visitas tab (missing program filter) | SMALL |
| 6 | Programs button label | MINIMAL |
| 7 | Card type descriptions (i18n text) | SMALL |
| 21 | Enrollment form labels | SMALL |
| 24 | UX/UI text changes | MINIMAL |
| 25 | Wallet preview toggle on type selection | SMALL |
| 30 | Mockup scroll behavior | SMALL |

---

## TOTAL ESTIMATED GAPS

| Category | Count |
|----------|-------|
| FULLY IMPLEMENTED | 3 items |
| LARGE GAP | 7 items |
| MEDIUM GAP | 11 items |
| SMALL/MINIMAL GAP | 9 items |
| **Total items with gaps** | **27 items** |

---

## RECOMMENDED IMPLEMENTATION ORDER

1. **Phase 1 — Quick wins + bug fix** (1-2 days)
   - Fix session timeout bug (#1)
   - Update button labels and i18n texts (#6, #7, #24)
   - Fix enrollment form labels (#21)
   - Add program filter to visitas (#4)

2. **Phase 2 — Dashboard completion** (2-3 days)
   - Fix fake referrals metric (#3)
   - Position/label adjustments for date filter (#2)
   - Verify mockup scroll behavior (#30)

3. **Phase 3 — QR/Barcode + Config improvements** (3-5 days)
   - Add QR/barcode selector to all card types (#22)
   - Add help/tooltip texts to coupon (#12)
   - Add special promotion as 3rd coupon type (#12)
   - Stamp config improvements (#8)
   - Push notification config expansion (#28)

4. **Phase 4 — Design & Image features** (5-8 days)
   - Image cropping tool (#26)
   - Custom stamp image upload (#9)
   - Color customization for stamp area and coupon central area (#10, #13)
   - Image auto-pass to Google Wallet (#27)
   - Wallet preview toggle on type selection (#25)

5. **Phase 5 — New major features** (8-12 days)
   - Card Info Section for all types (#11)
   - Multi-tier levels system (#17)
   - Coupon linked card template (#14)
   - Privacy policy per program (#23)
   - Location per plan limit (#29)

6. **Phase 6 — Advanced features** (5-8 days)
   - Happy hours (#18)
   - Permanent points option (#16)
   - Cashback expiry redesign (#16)

---

*End of GAP Analysis Report*

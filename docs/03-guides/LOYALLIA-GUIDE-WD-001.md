---
title: "Wallet Designer — Feature Specification"
document_id: "LOYALLIA-GUIDE-WD-001"
version: "1.0"
status: "approved"
last_updated: "2026-12-09"
author: "Engineering Lead"
owner: "Engineering Lead"
approver: "Product Owner"
classification: "Internal Use"
confidentiality: "Internal — Restricted to Engineering and Product teams"
review_cycle: "Upon each major release, or annually (whichever comes first)"
standard: "ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011"
parent_document: "N/A"
---

# WALLET DESIGNER — FEATURE SPECIFICATION
## Loyallia — Diseñador Wallet Studio, Wallet Previews, Templates, Image Effects
**Document ID:** LOYALLIA-GUIDE-WD-001
**Version:** 1.0
**Status:** approved
**Date:** 2026-12-09
**Last Updated:** 2026-12-09
**Author:** Engineering Lead
**Owner:** Engineering Lead
**Approver:** Product Owner
**Classification:** Internal Use
**Confidentiality:** Internal — Restricted to Engineering and Product teams
**Review Cycle:** Upon each major release, or annually (whichever comes first)
**Standard:** ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011
**Parent Document:** N/A

---

## DOCUMENT CONTROL

| Field | Details |
|-------|---------|
| **Document ID** | LOYALLIA-GUIDE-WD-001 |
| **Title** | Wallet Designer — Feature Specification |
| **Version** | 1.0 |
| **Date** | 2026-12-09 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | approved |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011 |
| **Parent Document** | N/A |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/03-guides/LOYALLIA-GUIDE-WD-001.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-12-09 | Engineering Lead | Initial release. Complete feature specification of the Wallet Designer (Diseñador Wallet studio, wallet previews, templates, stamp glyph system, image effects pipeline and CSS mirror, data-binding rule, platform rules, quality bar, conformance map), audited against the code of record on 2026-12-09. |
| 1.1 | 2026-12-15 | Engineering Lead | Docs-vs-code reconciliation. §5.1: non-empty-field-list precondition for derived hero/pill baking, Google class-level row template checks the raw value (structural), strict code sourcing names its enforcement points. §5.2: barcode alt-text fallback corrected (no zero string). §5.4: actual `buildContext` fallback literals documented, dead `getGoogleSampleValue` reference removed, 2026-12-15 hardening recorded (unknown tokens blank on export, pattern never hero/chip). §7.1: referral/affiliate real-code hero listed, pill chain names `mapFieldsToHeaderBadgeCandidates` → `resolvePillSlot`, combined-limit/barcode truth. §4.6 + reference doc: first-**non-blank** primary field. §8.4/§11: `test_image_effects.py` = 80 tests, missing suites added to §11.1. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Engineering Lead | Author / Owner | Maintains document |
| Product Owner | Approver | Business validation |
| Security Officer | Reviewer | Security requirements validation |
| QA Lead | Reviewer | Quality assurance validation |
| Frontend Engineer | Implementer | Primary consumer — studio, previews, templates |
| Backend Engineer | Implementer | Primary consumer — pass engine, AI endpoints |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-GUIDE-DS-001 | Wallet Card Design System Guide | Sibling — design tokens (§9 of this document defers to it) |
| LOYALLIA-GUIDE-TPL-001 | Wallet Card Templates Guide | Sibling — template library detail (WD-4.4) |
| LOYALLIA-GUIDE-ICONS-001 | Wallet Icon System Guide | Sibling — icon library detail (WD-4.3, §6) |
| LOYALLIA-GUIDE-NOTIFY-001 | Wallet Notification Engine Guide | Sibling — installed-pass notifications (WD-4.10) |
| LOYALLIA-DOC-PASS-ENGINE-ARCHITECTURE | Wallet Pass Engine Architecture | Reference — pass build pipeline (WD-4.13, §8) |
| LOYALLIA-DOC-APPLE_WALLET_WEB_PKPASS_NFC | Apple Wallet Web PKPass And NFC Architecture | Reference — PassKit web service and NFC gating |
| wallet-platform-surfaces-and-image-effects | Wallet Platform Surfaces & Image Effects — Binding Spec | Binding reference — §7 and §8 implement it |
| LOYALLIA-DOC-GAP-ANALYSIS-001 | GAP ANALYSIS REPORT — Loyallia | Reference — client requests B.7.2/B.7.3/B.7.4 (§6, §7) |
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
8. The code of record is authoritative. When code and this document disagree, the
   code wins and this document is corrected under items 3–5 above. Known
   divergences are listed in §8.4 and tracked until closed (§5.4 closed 2026-12-09).

---

## 1. Purpose

This document is the feature specification of the Loyallia **Wallet Designer**
(the UI product name is "Diseñador Wallet"; the code names it the **Wallet Pass
Studio**): the studio in which a merchant designs the digital loyalty pass that
is issued to Apple Wallet and Google Wallet, together with the wallet preview
renderers, the template library, the stamp glyph system, the design score, and
the image effects pipeline.

It exists so that every behaviour of the designer is (a) written down once,
(b) traceable to the code that implements it, and (c) traceable to the tests
that prove it. Feature sections carry an ID of the form `WD-4.x` and every
claim names a real code path and a real test file.

Related specifications are kept separate and are referenced, not duplicated:

- Design tokens (palettes, type scale, radius, shadow, chrome): LOYALLIA-GUIDE-DS-001.
- System template library (31 presets, registry, gallery components): LOYALLIA-GUIDE-TPL-001.
- Icon library (motifs, shapes, renderer, picker): LOYALLIA-GUIDE-ICONS-001.
- Pass build pipelines (Apple PKPass, Google Wallet): LOYALLIA-DOC-PASS-ENGINE-ARCHITECTURE.
- Platform surfaces and image effects binding spec:
  `docs/08-references/wallet-platform-surfaces-and-image-effects.md`.

## 2. Scope

**In scope** — everything a merchant sees and does inside the designer, and how
the designer's output renders and is stored:

- The studio shell, its eight tool panels, and its canvas/preview controls.
- The ten card types and their `cardTypeConfig` options.
- Templates (gallery, live preview, apply, save-as-template).
- The stamp glyph system (default shapes, icon-library glyphs, custom PNG
  glyphs with non-destructive crops).
- Field editing on both platform surfaces (Apple field groups vs Google module
  stack), back/reverse content, barcode, colours, notifications, advanced
  platform options, image uploads and crops.
- Design score, export/preview pass, save/persistence (state serialization),
  and the AI designer.
- Preview rendering rules: colour-channel resolution, Apple field slots and
  limits, Google modules, and the CSS mirror of the image effects pipeline.
- The data-binding rule for every value shown in a preview (§5).

**Out of scope** — pass issuance mechanics (signing, save URLs, APNs/push,
scanner, redemption, campaigns), which are covered by
LOYALLIA-DOC-PASS-ENGINE-ARCHITECTURE and the redemption guide; billing/plan
quotas except where they gate the AI designer; and the design-token catalogue
itself (LOYALLIA-GUIDE-DS-001).

**Code of record** (audited 2026-12-09):

- `frontend/src/components/wallet/` — `design-system.ts`,
  `AppleWalletPreview.tsx`, `GoogleWalletPreview.tsx`, `apple-wallet-helpers.ts`,
  `preview-design-builder.ts`, `preview-decorations.tsx`, `BarcodeRenderer.tsx`,
  `DeviceFrame.tsx`, `IconRenderer.tsx`, `icon-library.ts`, `image-effects.ts`,
  `seed-default-fields.ts`, `serialization.ts`, `constants.ts`, `studio/`,
  `templates/`, `types/`, `utils/`, `services/`, `icons/`.
- `frontend/src/hooks/` — `useWalletStudio.ts`, `useDesignScore.ts`,
  `useLogoGlassPlate.ts`, `useKeyboardShortcuts.ts`, `useAI.ts`.
- `frontend/src/components/ui/StampIcons.tsx`.
- `backend/apps/customers/pass_engine/` — `image_effects.py`,
  `apple_image_utils.py`, `apple_pass.py`, `google_pass.py`, `builders/*`.
- `backend/apps/ai/` — `services/designer_engine.py`,
  `services/fallback_designer.py`, `views.py`, `urls.py`.

## 3. Terms and definitions

| Term | Definition |
|------|-----------|
| Wallet Designer / Wallet Pass Studio | The design surface for a program's wallet pass. UI name "Diseñador Wallet". Entry: `studio/WalletStudio.tsx` (also `WalletDesignerOverlay.tsx`). |
| Card type | One of the 10 program types (`CardType` in `types/unified-state.ts`): `stamp`, `cashback`, `coupon`, `affiliate`, `discount`, `gift_certificate`, `vip_membership`, `corporate_discount`, `referral_pass`, `multipass`. |
| `cardTypeConfig` | The per-card-type configuration union in `types/card-type-config.ts` (business rules + visual options). |
| Unified state (v2) | `WalletPassStudioState` (`types/unified-state.ts`), serialized under the `wallet_studio` metadata key (`serialization.ts`). |
| UnifiedField | One designer field (`types/unified-field.ts`): label, value, `fieldGroup`, per-platform visibility (`showOnApple`/`showOnGoogle`), data type, notifications, formatting. |
| Field group | `header`, `primary`, `secondary`, `auxiliary`, `back` — mirrors the Apple PassKit field slots (§7). |
| Face channels / decoration channels | `background`, `foreground`, `label`, `accent` are face channels; `centralBackground`, `stampAreaBackground` are decoration channels that never affect the face (`preview-design-builder.ts`). |
| Untouched seed | A colour set still equal to `getStudioSeedColors(cardType)`; previews then paint the palette gradient instead of a flat surface (§10). |
| Back content | `BackContent` (`types/back-content.ts`): `fields`, `links`, `detailImages`, `appLink`, `termsAndConditions` — one source rendered per platform (Apple `backFields` vs Google module stack). |
| Card-info catalog | The 15 toggle fields ("INFORMACIÓN DE TARJETA") in `studio/BackDesignTab.tsx`, resolved at build time by `pass_engine/builders/card_info.py` (Google) and `apple_v2_builders.py` (Apple). |
| Template | `WalletTemplate` (`types/templates.ts`); `type` is `system` \| `user` \| `ai`. System presets live in `templates/presets-*.ts`. |
| `paletteKey` | The design-system palette a template renders with; lets one card type ship several art directions without inventing hex. |
| Stamp glyph | The artwork of one stamp slot: a default shape SVG, an icon-library id, or a custom PNG URL with a non-destructive crop (§6). |
| Non-destructive crop | `ImageCrop` (`zoom`, `offsetX`, `offsetY`, `rotate`, `flipH`, `flipV`); offsets are fractions of the render box. Applied as a CSS transform in previews (`utils/crop-style.ts`) and baked into the **derived** pass assets at build time (`pass_engine/image_effects.apply_image_crop`) — the uploaded originals are never modified. |
| Image effects pipeline | Pillow treatments baked into image bytes at build time (`pass_engine/image_effects.py`), mirrored 1:1 in CSS for previews (`frontend/.../image-effects.ts`, `useLogoGlassPlate.ts`) — §8. |
| Design score | `useDesignScore` — 16 quality checks, weighted 0–10 score with level (§4.12). |
| Pass-schema tokens | `{{namespace.leaf}}` placeholders (the `TOKENS` dictionary in `types/pass-schema.ts`); legacy single-brace `{key}` tokens are migrated/accepted by `apple-wallet-helpers.ts` and `types/pass-schema.ts`. |
| B.7.2 / B.7.3 / B.7.4 | Client-request identifiers from the gap analysis: custom stamp design (B.7.2), stamp-area zone colour (B.7.3), QR/barcode choice + "Powered By Loyallia" line (B.7.4). |

## 4. Feature inventory

Each feature lists: ID, name, description, user-visible behaviour, the
source-of-truth code location, and the tests that prove it.

### WD-4.1 Studio shell and tool navigation

- **Description:** The designer is a modal/overlay workbench with a left tool
  rail (desktop) or bottom-sheet switcher (mobile) driving eight tool panels.
  AI is deliberately an *action* (chat modal), not a tool.
- **User-visible behaviour:** Eight tools in fixed order — Imágenes
  (`images`), Tipo de tarjeta (`cardType`), Campos (`fields`), Reverso
  (`back`), Código (`barcode`), Colores (`colors`), Notificaciones
  (`notifications`), Avanzado (`advanced`). Panels swap without leaving the
  studio; an error in one panel is contained by the panel ErrorBoundary.
- **Source of truth:** `frontend/src/components/wallet/studio/tools.ts`
  (`STUDIO_TOOLS` / `StudioToolId` is the single nav source),
  `studio/WalletStudio.tsx`, `studio/StudioSidebar.tsx`, `studio/ActivityBar.tsx`,
  `studio/MobileBottomSheet.tsx`, `studio/ErrorBoundary.tsx`.
- **Tests:** `__tests__/tools.test.ts`, `__tests__/studio-nav.test.tsx`,
  `__tests__/studio-chrome.test.tsx`, `__tests__/ActivityBar.test.tsx`,
  `__tests__/StudioSidebar.test.tsx`, `__tests__/MobileBottomSheet.test.tsx`,
  `__tests__/ErrorBoundary.test.tsx`.

### WD-4.2 Canvas, preview rendering and view controls

- **Description:** Live preview of the pass, shared with the review step and
  the template modal through `preview-design-builder.ts`.
- **User-visible behaviour:**
  - Platform views **Apple / Google / Ambos** (`ui.platformView`) switch the
    preview stage(s).
  - **Frente / Reverso** toggle (`ui.showBack`) swaps the card face for the
    back surface: `AppleWalletBackCard` (flipped `backFields`) and
    `GoogleWalletBackCard` (detail screen with module stack).
  - **Phone frame** toggle (`ui.showDeviceFrame`) draws the device chrome
    (`DeviceFrame.tsx`, iPhone/Pixel shells; tokens in `DEVICE_CHROME`).
  - **Zoom** 50%–200% in 10% steps (`ui.zoom`, toolbar clamps).
  - **Undo / redo** over durable design state only (structural sharing, no
    serialization snapshots); UI chrome (zoom, grid, active tab) never enters
    the history and never dirties the design.
  - Colour rendering: untouched palette seed → full palette gradient face;
    customised face → explicit flat surface (§5 of LOYALLIA-GUIDE-DS-001 and
    §10 below).
- **Source of truth:** `studio/StudioCanvas.tsx`, `studio/StudioToolbar.tsx`,
  `AppleWalletPreview.tsx`, `GoogleWalletPreview.tsx`, `preview-design-builder.ts`
  (`resolvePreviewColorChannels`, `buildWalletDesignFromState`),
  `hooks/useWalletStudio.ts`, `DeviceFrame.tsx`.
- **Tests:** `__tests__/StudioCanvas.test.tsx`, `__tests__/studio-undo.test.tsx`,
  `__tests__/useWalletStudio.test.ts`, `__tests__/default-design-palette.test.ts`,
  `__tests__/apple-preview-design.test.tsx`, `__tests__/GoogleWalletPreview.test.tsx`,
  `__tests__/google-wallet-preview-style.test.ts`.

### WD-4.3 Card type configuration (10 card types)

- **Description:** Every program type has a dedicated configuration panel
  (`studio/tabs/*Tab.tsx`) editing its `cardTypeConfig` (business rules and
  visual options). Defaults come from `getDefaultCardTypeConfig()` in
  `types/card-type-config.ts`; the wizard's meta↔config mirror is
  `serialization.ts` (`mergeWizardMetaIntoCardTypeConfig` /
  `wizardMetaFromCardTypeConfig`). The stamp reward ceiling `STAMPS_REQUIRED_MAX
  = 30` is shared by the wizard, the studio and the mirror.
- **User-visible behaviour:** The panel changes the canvas decoration
  immediately (stamp grid, coupon layout, VIP styling, tier ladder, bundle
  badge …) via `cardTypeConfig` passed into the previews and
  `preview-decorations.tsx`.
- **Source of truth:** `types/card-type-config.ts`, `studio/CardTypeTab.tsx`,
  `studio/tabs/{StampTab,CashbackTab,CouponTab,AffiliateTab,DiscountTab,GiftTab,VIPTab,CorporateTab,ReferralTab,MultipassTab}.tsx`,
  `preview-decorations.tsx`.
- **Tests:** `__tests__/CardTypeTab.test.tsx`, `__tests__/card-type-tabs.test.tsx`,
  `__tests__/stamp-grid-decoration.test.tsx`, `__tests__/CouponPushModule.test.tsx`,
  `__tests__/credit-expiry-serialization.test.ts`, `__tests__/coupon-push-serialization.test.ts`.

`cardTypeConfig` options per type (from `types/card-type-config.ts`):

| Card type | Configuration options |
|-----------|----------------------|
| `stamp` | `stampsRequired` (1–30), `stampsAtIssue`, `rewardDescription`, `stampType` (`visit` \| `consumption`), `consumptionPerStamp`, `stampExpiry` (`unlimited` \| days) + `stampStartDate`/`stampEndDate`, `dailyStampLimit`, `birthdayStamps`, `stampShape` (`circle` \| `square` \| `star` \| `heart` \| `diamond` \| `hexagon`), `stampColor`, `stampIcon` + `stampIconCrop`, `stampFilledIcon` + `stampFilledIconCrop`, `stampGridLayout` (`3x3` \| `4x4` \| `5x2` \| `6x2` \| `dynamic`) |
| `cashback` | `cashbackPercentage`, `minimumPurchase`, `creditExpiryDays`, `creditExpiryType` (`unlimited` \| `defined_period` \| `defined_at_issue`), `tierName`, `coinIcon`, `tierBadge`, `progressRingColor` |
| `coupon` | `discountType` (`fixed_amount` \| `percentage`), `discountValue`, `usageLimitPerCustomer`, `couponDescription`, `specialPromotionText`, `couponExpiry` (`unlimited` \| days) + `couponStartDate`/`couponEndDate`, `pushTitle`, `pushMessage`, `expiryReminder`, `expiryReminderTitle`, `expiryReminderMessage`, `cutLineStyle` (`dashed` \| `dotted` \| `solid` \| `zigzag`), `discountBadgeStyle` (`pill` \| `banner` \| `circle` \| `tag`), `offerTag` |
| `affiliate` | `affiliateCodePattern`, `benefitsDescription`, `partnerLogoUrl`, `referralChainIcon`, `ambassadorBadge`, `badgeColor`, `referralBannerText` |
| `discount` | `tiers[]` (`tierName`, `threshold`, `discountPercentage`), `tierBadgeIcons[]`, `progressBarColor`, `percentageDisplayStyle` (`compact` \| `expanded` \| `badge`), `discountBannerText` |
| `gift_certificate` | `denominations[]`, `expiryDays`, `boxGraphic`, `ribbonColor`, `occasion`, `denominationBadge` |
| `vip_membership` | `membershipName`, `monthlyFee`, `annualFee`, `validityPeriod` (`monthly` \| `annual` \| `lifetime`), `perks[]`, `crownIcon`, `memberBadgeStyle` (`gold` \| `silver` \| `platinum` \| `bronze`), `benefitsListIcons[]` |
| `corporate_discount` | `corporateDiscountPercentage`, `companyName`, `employeeIdRequired`, `companyLogoUrl`, `buildingIcon`, `departmentBadge`, `badgeStyle` (`corporate` \| `standard` \| `minimal`), `idBadgeColor`, `securitySeal` |
| `referral_pass` | `referrerReward`, `refereeReward`, `maxReferralsPerCustomer`, `referralsMade` (preview progress state, default 0), `referralCodePattern` (generation format — never a hero/chip value; previewable inside a field token), `referralIcon`, `shareButtonColor`, `rewardBadgeIcon`, `friendAvatarPlaceholder` |
| `multipass` | `bundleSize`, `bundlePrice`, `passTypeLabel`, `usesRemaining` (preview progress state, defaults to `bundleSize`; clamped ≤ `bundleSize`), `ticketGraphic`, `punchIcon`, `bundleBadgeStyle` (`numeric` \| `visual` \| `minimal`), `indicatorStyle` |

### WD-4.4 Templates (gallery, preview, apply, save-as-template)

- **Description:** The template system: 31 system presets (see
  LOYALLIA-GUIDE-TPL-001 for the preset catalogue), user templates and AI
  templates; a modal gallery with search/filters; a full WYSIWYG preview
  modal; template application onto the studio state; and "save as template".
- **User-visible behaviour:** Gallery tabs system/user/ai; text search and
  industry/card-type filters; category chips; rename/duplicate/delete/favourite
  for user and AI templates; `TemplatePreviewModal` renders an Apple/Google
  variant toggle at iPhone scale plus a device-frame mode; applying a template
  replaces name, card type, industry, colours, fields, `cardTypeConfig`,
  barcode, back content and Apple/Google config (and asks for confirmation when
  the current design is modified); "Guardar como plantilla" opens
  `SaveTemplateModal`.
- **Source of truth:** `studio/TemplateGallery.tsx`, `studio/TemplateCard.tsx`,
  `studio/TemplatePreviewModal.tsx`, `studio/SaveTemplateModal.tsx`,
  `studio/DynamicTemplatePicker.tsx`, `templates/{registry,palette-utils,gallery-api}.ts`,
  `types/templates.ts`; apply logic `WalletStudio.handleSelectTemplate`
  (`studio/WalletStudio.tsx`).
- **Tests:** `__tests__/template-presets.test.ts`,
  `__tests__/template-gallery-design.test.tsx`, `__tests__/template-cards.test.tsx`,
  `__tests__/TemplateGallery.test.tsx`, `__tests__/DynamicTemplatePicker.test.tsx`.

### WD-4.5 Images tab (uploads and non-destructive crops)

- **Description:** Upload slots for every image role with per-role dimension
  guidance, PNG/JPEG validation, weight limits, and a crop editor per asset.
- **User-visible behaviour:** Logo (also feeds `logo2x`/`logo3x`), strip/hero
  (the strip upload also feeds `heroImage` and 2x/3x), icon (Apple icon /
  push icon), thumbnail, background (incl. stamp background and coupon central
  slots), wide logo, and the Google image module. The crop editor
  (`ImageCropEditor`) offers zoom ±, drag/arrow move, 90° rotate, horizontal and
  vertical flip, and reset; the crop is stored on the `ImageAsset` and rendered
  as a CSS transform (`utils/crop-style.ts`), so uploads are never re-encoded by
  the studio.
- **Source of truth:** `studio/ImagesTab.tsx`, `studio/ImageCropEditor.tsx`,
  `utils/crop-style.ts`, `types/unified-state.ts` (`WalletImages`, `ImageAsset`),
  `lib/upload.ts`.
- **Tests:** `__tests__/ImagesTab.test.tsx`, `__tests__/ImageCropEditor.test.tsx`.

### WD-4.6 Fields tab (platform-scoped field editing)

- **Description:** The field editor is **scoped to the selected platform**:
  `apple` shows only fields with `showOnApple`, `google` only `showOnGoogle`,
  `both` shows every field with platform chips. Creating a field targets the
  active surface; toggling visibility touches only the active surface.
- **User-visible behaviour:** Field cards per group (header/primary/secondary/
  auxiliary/back) with label, value, data type, alignment and formatting;
  per-field Apple/Google options and notifications; live character counter;
  limit indicators and warnings (`FieldLimitIndicator`, `LimitReached`); token
  insertion via the dynamic-template picker; validation feedback for empty
  labels/values and unknown `{{tokens}}`.
- **Source of truth:** `studio/FieldStudio.tsx`, `studio/FieldCard.tsx`,
  `studio/FieldLimitIndicator.tsx`, `studio/CharCounter.tsx`,
  `studio/LimitReached.tsx`, `studio/LockedFeature.tsx`,
  `utils/field-validation.ts` (`LIMITS` from `types/pass-schema.ts` is the only
  frontend limit table), `utils/field-mappers.ts`, `utils/field-formatting.ts`,
  `seed-default-fields.ts` (per-card-type seeded fields).
- **Tests:** `__tests__/FieldStudio.test.tsx`, `__tests__/FieldCard.test.tsx`,
  `__tests__/FieldLimitIndicator.test.tsx`, `__tests__/field-validation.test.ts`,
  `__tests__/field-mappers.test.ts`, `__tests__/apple-preview-limits.test.tsx`.

Field-group limits (enforced; `types/pass-schema.ts` `LIMITS`):

| Group | Max | Extra rule |
|-------|-----|------------|
| `header` | 3 | |
| `primary` | 1 | Only the first **non-blank** primary field renders (the hero, §7.1); a blank-resolved field is omitted before the slot assigns |
| `secondary` | 4 | Combined secondary + auxiliary ≤ **4** for storeCard/coupon-mapped card types (see §7) |
| `auxiliary` | 4 | Same combined rule |
| `back` | 8 | Design limit; PassKit itself allows more |

### WD-4.7 Back / reverse tab (back content + card-info catalog)

- **Description:** Editor for `state.backContent` — free-text rows, links,
  detail images, terms & conditions — plus the 15-toggle card-info catalog
  and the Google info-module presentation (INF-03).
- **User-visible behaviour:** Add/edit/reorder back rows (label + value),
  link rows (website/email/phone/map/social), detail images with
  descriptions, a terms & conditions block; per-card-info toggles (terms,
  referral link, validity, next reward, points to next reward, points balance,
  total visits, reward level descriptions, locations, company name, issuer
  info, serial number, created-by, last-updated + "show last update" switch);
  Google info module toggle (`infoModule.enabled`) and
  `showLastUpdateTime`. The tab shows a resolved preview of the rows.
- **Source of truth:** `studio/BackDesignTab.tsx` (`CARD_INFO_FIELDS`),
  `types/back-content.ts`, `types/unified-state.ts` (`GoogleInfoModuleConfig`),
  `utils/back-content-defaults.ts`, `StudioCanvas`'s `buildInfoModuleRows`
  consumer in `GoogleWalletPreview.tsx`.
- **Tests:** `__tests__/BackDesignTab.test.tsx`, `__tests__/serialization.test.ts`,
  `__tests__/program-notifications-serialization.test.ts`; card-info value
  parity on the backend: `backend/tests/test_pass_field_parity.py`.

### WD-4.8 Barcode tab

- **Description:** Barcode payload and format selection, one source for both
  platforms.
- **User-visible behaviour:** 8 selectable format cards — QR_CODE, AZTEC,
  PDF417, CODE128, CODE39, CODABAR, EAN13, ITF (`FORMAT_CARDS` in
  `studio/BarcodeTab.tsx`) — with mini SVG previews and per-platform support
  badges; message payload, message encoding and alt text. The `BarcodeFormat`
  type additionally carries `DATA_MATRIX` (round-tripped by serialization and
  the mappers; `BARCODE_FORMAT_METADATA` records Apple/Google support for all
  9). The renderer is honest: unencodable payloads render a "not scannable"
  badge instead of a fake code, and QR/Code128 encode real symbols.
- **Source of truth:** `studio/BarcodeTab.tsx`, `BarcodeRenderer.tsx`,
  `utils/code128.ts`, `constants.ts` (`BARCODE_FORMAT_METADATA`),
  `preview-design-builder.ts` (`mapBarcodeFormat`).
- **Tests:** `__tests__/BarcodeTab.test.tsx`, `__tests__/crop-barcode.test.ts`,
  `__tests__/constants.test.ts`, `__tests__/apple-preview-limits.test.tsx`
  (`BarcodeSvg honesty`).

### WD-4.9 Colors tab

- **Description:** Six colour channels with pickers, presets and the
  decoration channels.
- **User-visible behaviour:** `background`, `foreground`, `label`, `accent`
  (face channels) plus `centralBackground` ("fondo central", coupon strip /
  cashback zone) and `stampAreaBackground` ("Fondo debajo de los sellos",
  B.7.3). The stamp-area colour is optional and additive: it falls back to
  `centralBackground`, and it is not painted when a background image is loaded
  (the image takes priority — B.7.3 image priority). Changing any face channel
  switches previews from the palette gradient to the explicit flat surface with
  readable text derived by `utils/colors.ts`.
- **Source of truth:** `studio/ColorsTab.tsx`, `types/unified-state.ts`
  (`WalletColors`), `constants.ts` (`COLOR_PRESETS`),
  `utils/colors.ts` (`resolveReadableCardColors`, `ensureReadableText`),
  `utils/contrast.ts`.
- **Tests:** `__tests__/ColorsTab.test.tsx`, `__tests__/colors.test.ts`,
  `__tests__/contrast.test.ts`, `__tests__/default-design-palette.test.ts`.

### WD-4.10 Notifications tab

- **Description:** Program-level enroll/redeem/value-change notifications,
  per-field change notifications for both platforms, and the coupon push
  module ("Notificación automática al guardar el cupón").
- **User-visible behaviour:** Notification panels with live previews that
  substitute the field's configured value into the Apple `%@` change message or
  the Google `{value}` body; triggers `onChange` / `scheduled` / `beforeExpiry`
  with `daysBeforeExpiry`/`durationDays`; the coupon module (inside
  `CouponTab`) edits `pushTitle`/`pushMessage` and the expiry reminder with
  enforced character limits, live count, emoji support, and a save action that
  only reports "saved" after a real commit to the card configuration.
- **Source of truth:** `studio/NotificationConfigPanel.tsx`,
  `studio/NotificationConfigInline.tsx`, `studio/NotificationPreviews.tsx`,
  `studio/ProgramNotificationsPanel.tsx`, `studio/tabs/CouponTab.tsx`
  (`PushModuleDraft`), `types/unified-field.ts` (`FieldNotifications`),
  `types/wallet-settings.ts` (`ProgramNotificationSettings`),
  `lib/push-notification-limits.ts`.
- **Tests:** `__tests__/NotificationConfigPanel.test.tsx`,
  `__tests__/notification-previews.test.tsx`,
  `__tests__/ProgramNotificationsPanel.test.tsx`, `__tests__/CouponPushModule.test.tsx`,
  `__tests__/program-notifications-serialization.test.ts`,
  `__tests__/coupon-push-serialization.test.ts`.

### WD-4.11 Advanced tab (platform-exclusive options)

- **Description:** Apple- and Google-specific options (SRS-003 §8.6).
- **User-visible behaviour:** Apple section — pass description / VoiceOver
  text, "prohibit sharing", "suppress strip shine", locations (lat/lng/alt/
  relevant text) and beacons (UUID/major/minor). Google section — pass class
  type, program name, hex background colour, review status, user-ownership
  mode, homepage/help URIs, message feed, notify preference.
- **Source of truth:** `studio/AdvancedTab.tsx`, `types/unified-state.ts`
  (`AppleSpecificConfig`, `GoogleSpecificConfig`).
- **Tests:** `__tests__/AdvancedTab.test.tsx`, `__tests__/serialization.test.ts`.

### WD-4.12 Design score

- **Description:** `useDesignScore(state)` returns a 0–10 weighted score, a
  level (`excelente` ≥ 9, `bueno` ≥ 7, `aceptable` ≥ 5, else
  `necesita_trabajo`) and 16 named checks with i18n messages.
- **User-visible behaviour:** The score panel lists every check with pass/fail
  and remediation text. The 14 weighted checks follow SRS-008 §8 weights
  (contrast 18% split across `contrast_text`/`contrast_label`, logo 13%,
  logo dimensions 9%, required primary field 13%, hero image 9%, image aspect
  ratios 9%, barcode 9%, back content 15% split across
  `has_back_fields`/`has_terms`/`has_contact_info`/`has_program_rules`/
  `back_content_length`, dual-platform 5% `platform_compat`); the 2
  informational checks (`color_harmony`, `notifications_ok`) are unweighted.
  `color_harmony` passes once the design differs from the palette seed — the
  same seed test as the "customized" state (`hasCustomDesign`).
- **Source of truth:** `hooks/useDesignScore.ts`, `studio/DesignScore.tsx`,
  `utils/contrast.ts`, `constants.ts`, `design-system.ts`
  (`getStudioSeedColors`).
- **Tests:** `__tests__/useDesignScore.test.ts`.

### WD-4.13 Export / preview pass

- **Description:** Export generates a real preview `.pkpass` / Google save URL
  from the current studio state through the backend, and downloads or opens it.
- **User-visible behaviour:** "Exportar" builds a preview pass
  (`generatePreviewPass` → backend preview export endpoint) and downloads the
  file (Apple) or opens the save URL (Google). The backend creates temporary
  records with unique preview ULID names and removes them on success or
  failure; a program named "Preview" is never touched; a missing card type
  falls back to `stamp`.
- **Source of truth:** `frontend/src/components/wallet/services/export.ts`,
  `backend/apps/customers/wallet_api.py` preview export surface;
  `browser/tests`-independent backend proof below.
- **Tests:** `backend/tests/test_wallet_preview_export.py`
  (`TestStudioPreviewExport`).

### WD-4.14 Save and persistence (state serialization)

- **Description:** The studio state is persisted onto the program as
  `wallet_studio` v2 metadata, with legacy migration and a wizard mirror.
- **User-visible behaviour:** "Guardar" persists the design from the studio or
  the program edit page without a page save; failures surface as errors while
  keeping the local draft. Metadata round-trips the full state (colours, images
  with crops, fields, barcode, back content, Apple/Google config,
  notifications); legacy `{key}` tokens are migrated to `{{namespace.leaf}}`;
  v1 `wallet_design` metadata is rejected loudly; `wallet_studio` wins over
  `wallet_design` when both exist.
- **Source of truth:** `frontend/src/components/wallet/services/program-design.ts`
  (`persistProgramDesign`), `serialization.ts`
  (`buildWalletDesignMetadata`, `parseWalletDesignFromMetadata`,
  `mergeWizardMetaIntoCardTypeConfig`, `wizardMetaFromCardTypeConfig`),
  `types/pass-schema.ts` (`migrateLegacyTokens`, `TOKENS`, `LEGACY_ID_MAP`),
  `types/__tests__/golden/pass-schema.json` (golden schema fixture; backend
  mirror `pass_engine/schema.py`).
- **Tests:** `__tests__/program-design.test.ts`, `__tests__/serialization.test.ts`,
  `__tests__/studio-save.test.tsx`, `types/__tests__/pass-schema.test.ts`,
  `backend/tests/test_pass_schema.py`, `backend/tests/test_wallet_studio_v2_e2e.py`,
  `backend/tests/test_wallet_studio_v2_real_e2e.py`.

### WD-4.15 AI designer

- **Description:** AI-assisted design actions backed by the Loyallia Designer
  Engine (`backend/apps/ai/services/designer_engine.py`, OpenAI-compatible
  provider) with `FallbackDesigner` (`services/fallback_designer.py`) when the
  provider is unavailable.
- **User-visible behaviour:** The AI chat modal (`AIChatModal`, wired through
  `hooks/useAI.ts`) offers template generation from a business description,
  colour palette suggestions, design critique/scoring, stamp icon suggestions
  and layout suggestions. Every endpoint requires JWT + tenant, the
  `ai_assistant` plan feature and the effective AI mode
  (`@require_ai_mode("full")` via `common.ai_access`), enforces plan limits
  (`common.plan_enforcement.enforce_limit`) and logs per-call usage
  (`AIQueryLog`) with a monthly quota in the response payload.
- **Source of truth:** `studio/AIChatModal.tsx`, `hooks/useAI.ts`,
  `backend/apps/ai/urls.py` (`generate-template/`, `suggest-colors/`,
  `critique-design/`, `suggest-stamp-icons/`, `suggest-layout/` under
  `/api/v1/ai/`), `backend/apps/ai/views.py`,
  `backend/apps/ai/services/designer_engine.py`,
  `backend/apps/ai/services/fallback_designer.py`.
- **Tests:** `__tests__/AIChatModal.test.tsx`, `__tests__/useAI.test.ts`,
  `__tests__/PlanGate.test.tsx`,
  `backend/apps/ai/tests/test_designer_engine.py`,
  `backend/apps/ai/tests/test_ai_endpoints.py`,
  `backend/apps/ai/tests/test_no_branding_guard.py`.

### WD-4.16 Keyboard shortcuts

- **Description:** Global studio shortcuts per SRS-003 §11 that never steal
  keys from the browser or from form controls.
- **User-visible behaviour:** Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z redo, Ctrl/Cmd+S
  save, Ctrl/Cmd+E export, Ctrl/Cmd+I AI, Ctrl/Cmd+D duplicate, Ctrl/Cmd+G grid,
  Ctrl/Cmd +/−/0 zoom in/out/reset, Delete/Backspace deletes only with a field
  selected and focus outside a form control, arrow keys nudge a selected field
  (Shift = 10px) and never hijack page scroll otherwise. Bare `B` does not flip
  the card while typing; Escape stays with the modal stack; Tab is never
  claimed.
- **Source of truth:** `hooks/useKeyboardShortcuts.ts`,
  `studio/WalletStudio.tsx`.
- **Tests:** `__tests__/keyboard-shortcuts.test.ts`.

## 5. Data binding

### 5.1 The rule (normative)

**Every value shown in a preview comes from exactly one of:**

- **(a) the user's input in the designer** — a field label/value the merchant
  typed, or a `cardTypeConfig` / barcode / colours / images / advanced option;
  or
- **(b) real system data** — the program name, the business/tenant name, the
  customer name, dates derived from the configured validity, the pass serial,
  the configured support contact, the fixed product branding
  ("Powered By Loyallia"); or
- **(c) a derived value** computed from (a)/(b) — e.g. stamp display
  `stampsAtIssue / stampsRequired`, or a formatted date/currency rendering of a
  bound value.

**No invented placeholder strings.** When a source has no data, the value
renders as the neutral empty/zero-state (blank, `0`, `0 / N`) or is omitted —
never as an illustrative string. This rule governs every preview surface:
card face fields, decorations, barcode alt text, Google module rows, message
chips and the back surface.

**Export parity (WD-5, normative).** The exported pass is bound by the same
rule, byte for byte:

- **Blank rule** — a field renders only when its **resolved** value is
  non-blank. An empty slot is omitted entirely (label and all) — never a label
  over an empty body, never filled with invented copy. *What the preview
  omits, the exported pass omits*: the Apple builders
  (`pass_engine/apple_v2_builders.py`) and the Google builders
  (`pass_engine/builders/base.py`) drop blank-resolved fields, back rows and
  text modules the way `utils/design-slots.ts` drops them in the previews —
  the check always runs on the **resolved** value. One structural exception:
  Google row templates live on the shared class and are keyed by
  `fieldPath`, so `_derive_google_rows_from_fields` can only check the
  **configured raw** value; per-customer blankness is enforced where the values
  resolve (the text module the row references is omitted). Omission is
  self-healing: pass updates rebuild `pass.json` from the studio fields, so a
  field whose value arrives later reappears.
- **Derived hero/pill baking** — when the design's own hero/pill slots are all
  blank **and the studio has a non-empty field list** (a zero-field studio
  keeps the legacy layouts — the builders emit nothing for an empty list), the
  export bakes the same labelled `cardTypeConfig` metric the preview shows
  (hero into `primaryFields`, status badge into `headerFields`), resolved by
  the byte-mirror Python port `pass_engine/preview_slots.py`
  (`resolve_hero_metric`, `resolve_pill_slot`).
- **Strict code sourcing** — the referral/affiliate heroes and decoration
  chips only ever carry the customer's **real** code (system data). The
  template context's `qr_code` / `"N/A"` fallbacks and the
  `referralCodePattern` / `affiliateCodePattern` generation formats are never
  displayable codes and never become hero/chip values: the export builds hero
  context from system data only (`hero_ctx`) and filters the `"N/A"`
  sentinel (`preview_slots._real_code`); the preview screens the pattern seed
  out (`resolveCustomerCode`, `utils/hero-metric.ts`). A pattern can still
  appear inside a designer-inserted field token (`{{referral.code}}`) as a
  format preview — that is field text, not hero sourcing.
- **Number printing parity** — the derived strings print exactly like the JS
  template literals: `String(5.0)` is `"5"`, fractions print `"3 / 10"`, hero
  coupon money is `toFixed(2)` while pill coupon money is the raw number.
  Formatting of the *user's own* field values stays non-destructive (raw value
  + PassKit `dateStyle`/`numberStyle`/`currencyCode`), so Apple renders it in
  the device locale.
- **Golden labels** — every label the resolvers print is pinned key → string
  in `frontend/src/components/wallet/types/__tests__/golden/preview-labels.json`
  and enforced on **both** sides:
  `frontend/.../types/__tests__/preview-labels.test.ts` (vs the shipped
  `es.json`/`en.json` catalogs) and `backend/tests/test_preview_slots_parity.py`
  (vs `common/messages` `WALLET_PREVIEW_*` codes through
  `preview_slots.LABEL_MESSAGE_CODES`). A label printed on an exported pass is
  byte-identical to the preview's.

### 5.2 Preview value source table

Token names refer to the `TOKENS` dictionary (`types/pass-schema.ts`); the
preview resolver is `resolveLegacyTemplate` + `buildContext`
(`apple-wallet-helpers.ts`, shared by `AppleWalletPreview.tsx`,
`GoogleWalletPreview.tsx`, `StudioCanvas.tsx`, `BackDesignTab.tsx`).

| Preview value | Where it renders | Source |
|---------------|------------------|--------|
| Program / card name | face `program_name` field, Google header + class `programName` | (a) user input — studio name / field value; token `{{program.name}}` |
| Customer name | `customer_name` header field | (b) system data — customer record; token `{{customer.name}}` |
| Business / company name | `merchant.name`, `company_name` fields | (b) system data — tenant/business name |
| Stamps collected | `{{stamp.count}}`, stamp grid `filled` | (b) system data at issuance; designer preview shows (a) `stampsAtIssue` |
| Stamps required | `{{stamp.total}}`, grid `total` | (a) `cardTypeConfig.stampsRequired` (cap 30) |
| Stamp display `N / M` | `stamp_display` | (c) derived from `stampsAtIssue` / `stampsRequired` |
| Reward description | `{{program.reward_description}}` | (a) `cardTypeConfig.rewardDescription` |
| Cashback percentage / minimum purchase | cashback fields | (a) `cashbackPercentage`, `minimumPurchase` |
| Cashback balance | `{{cashback.balance}}` | (b) system data at issuance; designer preview shows the configured zero state |
| Coupon discount / usage | coupon fields | (a) `discountValue`, `usageLimitPerCustomer` |
| Coupon validity | `coupon_end_date` | (c) from (a) `couponEndDate` / `couponExpiry` |
| Gift denominations / balance | gift fields | (a) `denominations[]`, `expiryDays` (runtime balance is system data) |
| VIP membership name / perks / validity | VIP fields | (a) `membershipName`, `perks[]`, `validityPeriod` |
| Discount tiers | discount fields | (a) `tiers[]` |
| Corporate discount / company | corporate fields | (a) `corporateDiscountPercentage`, `companyName` |
| Referral code / rewards / limit | referral fields | (a) `referralCodePattern`, `referrerReward`, `refereeReward`, `maxReferralsPerCustomer` |
| Affiliate code / benefits / banner | affiliate fields | (a) `affiliateCodePattern`, `benefitsDescription`, `referralBannerText` |
| Multipass bundle / price / label | multipass fields | (a) `bundleSize`, `bundlePrice`, `passTypeLabel` |
| Enrollment date | `{{pass.enrolled_date}}` | (b) system data — `CustomerPass.enrolled_at` at issuance |
| Validity / expiry copy | card-info `expiry` | (c) derived from the configured validity; open-ended → "Ilimitado"/"Unlimited" |
| Current date, last-updated | `{{pass.current_date}}`, `last_updated` | (b) system data — clock / pass record |
| Barcode message | barcode plate | (a) `barcode.message` |
| Barcode alt text | under the barcode | (a) `barcode.altText`, falling back to (a) `barcode.message`; when both are empty the caption renders nothing — never invented copy |
| Field labels and values | all field slots | (a) the `UnifiedField` records (label, value, formatting) |
| Back rows / links / terms | back surfaces | (a) `backContent.*` |
| Card-info rows (terms, points balance, total visits, reward levels, locations, serial …) | back surfaces | (b) system data resolved by `pass_engine/builders/card_info.py` / `apple_v2_builders.py`; toggles themselves are (a) |
| Google messages (chips) | Google face + updates feed | (a) `google.messages[]` |
| Google info-module rows | Google detail screen | (a) `backContent.fields` selection + (b) resolved values |
| Google `hexBackgroundColor` | class surface | (c) from (a) `colors.background` once customised; untouched → palette gradient (no explicit surface) |
| Stamp grid / coupon layout / VIP styling decorations | face decorations | (a) `cardTypeConfig` |
| Images (logo, strip/hero, thumbnail, icon, background, wide logo, image module) | all roles | (a) uploads with their crops |
| "Powered By Loyallia" preview footer (`wallet.preview.poweredBy`) | below the barcode in both previews | (b) system data — fixed product branding string (B.7.4) |
| Issued-pass branding (`issuer_info`, `created_by`) | pass back / branding module | (b) system data — `WALLET_POWERED_BY` message + `WALLET_SUPPORT_EMAIL` `PlatformSetting` (B.7.4) |
| Notification message previews | notification panels | (a) the field's configured value substituted into `%@` / `{value}` |

### 5.3 Resolution order

1. The user's typed field value, if it contains no token.
2. Token resolution: `{{namespace.leaf}}` (and migrated legacy `{key}`) mapped
   to the context key table in `apple-wallet-helpers.ts`
   (`SCHEMA_TOKEN_TO_CTX_KEY`), then supplied by `buildContext` in this order:
   (i) `cardTypeConfig`-derived values, (ii) system/form values (`form.name`,
   `form.description`, `customerName`), (iii) the neutral empty/zero-state.
3. Formatting via `utils/field-formatting.ts` (dates, currency, numbers,
   phone/email/url), then rendering. **Formatting is non-destructive:** only an
   unambiguous plain number (optional sign, digits, optional dot decimal, or US
   thousands `1,234.56`) is reformatted. A value already carrying a currency
   symbol, letters, a comma decimal (`25,50`) or a compound (`3/10`) is display
   text and renders verbatim. `parseFloat('25,50 €') === 25` used to rewrite the
   business's own figure as `$25.00` on both platforms; that is now impossible
   (`parsePlainNumber`, pinned by `field-formatting.test.ts`).

Unknown tokens are rejected at edit time by `validateDynamicTemplates`
(`utils/field-validation.ts`) and never render raw on a card.

### 5.4 Conformance status (audited 2026-12-09, closed 2026-12-09; re-audited 2026-12-15)

Steps (1), (2.i), (2.ii) and (2.iii) of §5.3 are fully implemented. The
step (2.iii) fallback map in `buildContext` (`apple-wallet-helpers.ts`) was
conformed on 2026-12-09 and tightened on 2026-12-15:

- Identity/content values resolve from designer input or real system data:
  `customer_name` resolves to the named customer, then the program name the
  user typed, else the neutral literal `wallet.preview.customer`
  ("Cliente"); `business_name`/`tenant_name`/`merchant_name`/`issuer_info`/
  `created_by` resolve to the logged-in tenant, else the neutral literal
  `wallet.preview.company` ("Empresa"); `terms` resolves from the user's
  terms field, else `wallet.preview.terms` ("Términos y condiciones");
  `coupon_terms` resolves from `couponDescription` → `form.description` →
  `form.terms_conditions`.
- The neutral empty/zero-state applies elsewhere (`referral_code: ''`,
  `affiliate_code: ''`, `barcode_data`/`qr_code`/`serial_number: ''`,
  `points_balance: '0'`, `total_visits: '0'`, `bundle_price: '0.00'`,
  `enrolled_date` = today, `referral_share: ''`). Demo metrics visible on a
  face (hero values, stamp progress) are derived from `cardTypeConfig` — the
  designer's own numbers.
- The barcode alt-text zero string in `GoogleWalletPreview.tsx` was removed on
  2026-12-09: the caption renders only user-entered barcode text.
- 2026-12-15 hardening: unknown/unresolvable tokens now resolve to the empty
  string on the export exactly as in the preview (never raw `{{…}}` text on
  an issued pass), and the `referralCodePattern`/`affiliateCodePattern`
  context seeds can never become a hero or decoration chip
  (`resolveCustomerCode`, `utils/hero-metric.ts`). Both platforms resolve
  values through the same `resolveLegacyTemplate` pipeline (JS in
  `apple-wallet-helpers.ts`, byte-mirror in `pass_engine/preview_slots.py`).

This section is now **closed**; the rule remains binding for any change to
the resolvers.

## 6. Stamp glyph system

The stamp glyph system (client request B.7.2 — "subir su propio diseño de
sello … con el menú de recorte") renders every stamp/progress slot.

**Slot model.** Slots come from `progressSlots(filled, total)`
(`design-system.ts`) — clamped, filled-first. On a stamp card `filled =
stampsAtIssue`, `total = stampsRequired` (cap `STAMPS_REQUIRED_MAX = 30`).
Glyphs are rendered by `StampProgressGrid` in `frontend/src/components/ui/StampIcons.tsx`
and consumed by `AppleWalletPreview.tsx` (`StampProgressGrid`), the Google
preview (`ProgressSlots`), and `preview-decorations.tsx`
(`StampGridDecoration`).

**Three tiers per slot state (empty and filled independently):**

1. **Default shape SVG** — `StampIcon` draws a 24×24 outline path; the shape
   set is `circle`, `square`, `star`, `heart`, `diamond`, `hexagon`
   (`StampShape`). Filled slots paint `filledColor` (the configured
   `stampColor`, else `palette.accent`) with a check accent; empty slots paint
   `emptyColor` (`palette.accentSoft`) as an outline. Block characters
   (`█`/`░`) are banned (enforced by `design-system.rules.test.ts`).
2. **Icon-library id** — `stampIcon` / `stampFilledIcon` hold an id resolved by
   `IconRenderer` from `icon-library.ts`: 27 filled stamp motifs + 13
   dedicated empty/outline variants (paired via `emptyId`/`filledId`), plus 10
   shape silhouettes — 50 registry ids in total (`ICON_LIBRARY`), tagged across
   11 categories (food, retail, transport, health, finance, social, nature,
   technology, stamp, badge, decorative). Artwork is `currentColor` in a 24×24
   viewBox so it inherits the slot colours. See LOYALLIA-GUIDE-ICONS-001.
3. **Custom PNG upload** — the merchant's own design (PNG-only, weight-checked
   at the UI level, uploaded via `lib/upload.ts`) with a **non-destructive
   crop** (`stampIconCrop` / `stampFilledIconCrop`: zoom, offsets, rotate,
   flipH, flipV) applied as a CSS transform through `utils/crop-style.ts`
   (`cropToStyle`). The crop is preview art metadata; the uploaded bytes are
   untouched.

**UI.** `studio/tabs/StampTab.tsx` exposes two glyph slots ("empty"/"filled"),
each offering the `IconPicker` (motif/shape tabs, category + motif-group
filters, search) or a custom PNG upload with the crop editor
(`studio/ImageCropEditor.tsx`). Shape (`stampShape`), colour (`stampColor`) and
grid layout (`stampGridLayout`: `3x3`, `4x4`, `5x2`, `6x2`, `dynamic`) round
out the controls; `stampsRequired` is the first control (max 30) and
`stampsAtIssue` cannot exceed it (inline validation).

**Grid layout is a column rhythm, never a hard cap.** `getStampGridColumns`
(`preview-decorations.tsx`) maps the layout to a column count and the rows
grow to hold every configured slot: `5x2` with `stampsRequired = 12` renders
5×3 (12 slots), never a truncated 10. `StampProgressGrid` (Apple) and
`ProgressSlots` (Google) both take that `columns` value, so the two platforms
lay out identically. `dynamic` sizes columns to the slot count (max 10). A
legacy state with no `stampGridLayout` falls back to `undefined` (wrapping
grid), which is the only case with no explicit rhythm.

**Progress state is bound, never fabricated.** Every progress visual reads an
explicit count and fills exactly what its label names — *filled dots = the
asset the card holds*: stamps → `stampsAtIssue / stampsRequired`; multipass →
`usesRemaining / bundleSize` (uses left, labelled *Usos restantes*; defaults
to a fresh card with all uses left); referral →
`referralsMade / maxReferralsPerCustomer` (default 0). The counts are preview
state the designer sets (`wallet.studio.multipass.usesRemaining`,
`wallet.studio.referral.referralsMade`) and are clamped to their totals; real
redemption/referral counts are runtime data. Before this binding the
multipass visual always rendered `bundleSize / bundleSize` ("SESIONES
RESTANTES 10/10" beside a row claiming "4 visitas") and the referral visual
always rendered 0. Decoration icon slots (`ticketGraphic`, `boxGraphic`,
`coinIcon`, badges, …) hold **icon-library ids or image URLs** and render
through `IconRenderer` (URL → image, library id → motif, unknown → fallback
motif — never a broken image box). Stamp glyph overrides come in matched
pairs: `motif-<name>` (filled silhouette) with `motif-<name>-empty` (outline),
e.g. `motif-coffee` / `motif-coffee-empty`. Every icon id baked into system
templates or default configs is pinned to resolve against the library by
`__tests__/template-icon-ids.test.ts` — pseudo-ids (`gift-box`,
`coffee-filled`, `coin`, …) silently rendered as the fallback circle and are
rejected by that test.

**Tests:** `__tests__/stamp-progress-glyphs.test.tsx` (default shapes, custom
PNG per slot state with crop applied, icon-library ids, per-state fallback),
`__tests__/stamp-icon-system.test.ts` (motif/shape inventory, pairing),
`__tests__/icon-renderer.test.tsx`, `__tests__/IconPicker.test.tsx`,
`__tests__/stamp-grid-decoration.test.tsx`, `__tests__/CardTypeTab.test.tsx`.

## 7. Platform rules

The binding reference is `docs/08-references/wallet-platform-surfaces-and-image-effects.md`;
this section states the rules the designer enforces.

### 7.1 Apple (PassKit `storeCard` / `coupon` and friends)

- **Front field slots** — `headerFields`, `primaryFields`, `secondaryFields`,
  `auxiliaryFields` map 1:1 from the field groups. Enforced maxima: §4.6 table
  (`LIMITS`). `primaryFields` renders exactly one hero value.
- **Header status badge** — the accent pill on the face is a **status / offer
  badge**, never the card-type label: the type already reads under the program
  name. It resolves in this order, identically on both platforms
  (`mapFieldsToHeaderBadgeCandidates` (`utils/field-mappers.ts`) →
  `resolvePillSlot` (`utils/design-slots.ts`) over the candidate list, with
  the derived badge from `utils/header-badge.ts`; the raw-first-candidate
  shapes `mapFieldsToHeaderBadge` → `googleHeaderBadge` /
  `appleFields.headerFields[0]` are legacy fallbacks only):
  1. the design's own **first non-blank header-group field** visible on that
     platform (user input, §5 rule; WD-5 blank rule — blank fields are omitted
     before the slot assigns) — so the two surfaces can never badge one card
     differently ("Con cariño" on Apple once faced "$50.00" on Google);
  2. otherwise a status derived from the user's `cardTypeConfig`: stamp →
     `stampsAtIssue / stampsRequired`, coupon → `discountValue`, cashback →
     `cashbackPercentage` (the **rate** — labelled
     `wallet.preview.defaultHeader.cashbackRate`, *Reembolso*; the balance is
     the hero, and `minimumPurchase` is a secondary row, not a badge),
     discount → first tier name, corporate → `corporateDiscountPercentage`,
     multipass → `usesRemaining / bundleSize` (uses left — labelled *Usos
     restantes*, so the label means exactly the fraction shown), referral →
     `referralsMade / maxReferralsPerCustomer`, VIP → `memberBadgeStyle` level
     (*Oro / Plata / Platino / Bronce* — the mockup's "★ ORO", never the
     card-type name);
  3. otherwise **no badge** — the pill is omitted. Gift certificates carry no
     status (a denomination is *value*, the hero's job), and an unset rate or
     tier is omitted rather than filled with invented copy (the old "Bronze"
     tier fallback and the "gift denomination" chip are gone).
  On the Google face the hero and pill fields are never repeated in the detail
  rows (preview-face only; the pass payload keeps every field in `rows`).
- **Hero metric** — the face's one big value (the primary slot) resolves in
  this order, identically on Apple and Google (`utils/field-mappers.ts`
  `mapFieldsToPrimaryHeroCandidates` → `firstNonBlankField`
  (`utils/design-slots.ts`) → `googlePrimaryFieldCandidates`; the Apple side
  passes `appleFields.primaryFields` through the same filter):
  1. the design's own **first non-blank primary-group field** visible on that
     platform (user input, §5 rule; WD-5 — a blank field is omitted before the
     slot assigns, exactly as the export omits it) — so the two surfaces can
     never disagree about what the card is about;
  2. otherwise a metric derived from `cardTypeConfig`, labelled so the label
     means exactly the number shown: stamp → `stampsAtIssue / stampsRequired`
     (*Sellos acumulados*), cashback → `cashbackPercentage` (*Reembolso*),
     coupon → `discountValue` (*Oferta*), discount → first tier percentage
     (*Descuento actual*), corporate → percentage, multipass → `bundleSize`
     (*Pases incluidos*, **not** *Usos restantes*), VIP → `membershipName`.
     Gift certificates have **no** derived hero: denominations are
     purchasable *options*, so they appear only as a *Denominaciones* row —
     no config number can be labelled as **the** card value. Referral and
     affiliate cards derive the hero from the customer's **real** code
     (*Código de referido / Código de afiliado* — system data only, §5.1
     strict code sourcing; no code ⇒ no hero, never a pattern);
  3. otherwise **no hero at all** — the block is omitted. A sample code, a
     `0.00` balance or a relabelled number is invented data and forbidden.
  The resolver is single-sourced in `utils/hero-metric.ts`
  (`resolveHeroMetric`) and mirrored rule-for-rule by the export port
  `pass_engine/preview_slots.py` (§5.1 export parity): the exported pass bakes
  the same derived hero/pill when the design's own slots are blank and the
  studio has a non-empty field list (§5.1). The
  wizard's wallet preview
  (`components/programs/WalletPreviewContent.tsx`) binds the same way — user
  fields first, labelled `cardTypeConfig` metrics second, empty slots omitted
  — and its stamp progress grid binds `stampsAtIssue / stampsRequired` (never
  a demo count), its footer cells the design's secondary/auxiliary fields, and
  its QR the design's real barcode payload (an empty payload omits the QR and
  keeps only the *Powered by Loyallia* footer, B.7.4). The type illustration
  shown when no design exists is decorative sample art and never mixes with
  real designer data.
- **Combined limit** — secondary + auxiliary combined ≤ **4** for the card
  types mapped to PassKit storeCard/coupon: `stamp`, `cashback`, `coupon`,
  `discount`, `gift_certificate`, `multipass`
  (`utils/field-validation.ts` `COMBINED_LIMIT_4_CARD_TYPES`,
  `getCombinedSecAuxMax`; mirrored by the preview cap in
  `AppleWalletPreview.tsx`). Other card types cap the combination at 8 —
  their per-group maxima (4 + 4) already reach 8. A rectangular barcode
  (PDF417, CODE128, CODE39, CODABAR, EAN13, ITF) activates the combined
  check (`isCombinedLimitConstrained`) so the two groups validate together,
  but it tightens **no numeric cap**. The preview never shows more slots than
  the limit allows.
- **Back = `backFields[]`** — Apple is the only platform with a real flipped
  card: free-form label/value rows, link fields (`isLink`), and a terms block.
  Design limit ≤ 8 rows (enforced by `LIMITS.backFields`); Apple
  de-duplicates back rows by `(label, value)` before rendering
  (`AppleWalletPreview.tsx`).
- **Images** — logo (wide), strip (full-bleed header, fade required), icon,
  thumbnail, background (event-ticket role), 2x/3x variants; treated per §8.
  Front width 375pt at PassKit scale.
- **B.7.3 — stamp-area zone colour is preview-only.** `stampAreaBackground`
  ("Fondo debajo de los sellos") paints the zone behind the stamps in the
  studio preview; Apple PassKit and Google class APIs expose no per-zone
  colour, so an issued pass shows the card background or the uploaded
  background image in that zone (which is why the image takes priority).
- **B.7.4 — "Powered By Loyallia".** The preview renders the branding line
  below the barcode on both platforms (`wallet.preview.poweredBy` in
  `AppleWalletPreview.tsx`, `GoogleWalletPreview.tsx`,
  `programs/WalletPreviewContent.tsx`). Issued Apple passes have no front
  footer slot, so the equivalent branding lives on the back as the card-info
  `issuer_info` / `created_by` values (`pass_engine/builders/card_info.py`:
  `WALLET_POWERED_BY` + the `WALLET_SUPPORT_EMAIL` PlatformSetting).

### 7.2 Google (Wallet `loyaltyCard` / `offer` / `giftCard` / generic)

- **There is no flip and no `backFields`.** "The back" is the module stack on
  the detail screen: `textModulesData` (back rows), `infoModulesData`
  (two-column rows + optional last-updated — INF-03), `linksModuleData` (back
  links), `imageModulesData` (detail images), `messages[]` (updates feed,
  rendered as message chips on the face preview).
- **Rows** — each field group visible on Google renders at most 3 items per
  row (the `oneItem`/`twoItems`/`threeItems` row-type mapping in
  `utils/field-mappers.ts`; `googleRowMaxItems` in `utils/field-validation.ts`
  is the validation message for the cap).
- **Class identity** — single flat `hexBackgroundColor` (Google has no
  gradients on the pass itself; the studio preview paints the palette gradient
  only while the design is untouched), `heroImage` 1032×660, square `logo`
  660×660, `wideLogo`, optional `imageModule`. Apple-style field paths are
  invalid on Google.
- **Pass types** — `LoyaltyClass`, `OfferClass`, `GiftCardClass`,
  `GenericClass` (`GoogleSpecificConfig.passType`); advanced options per WD-4.11.
- **B.7.4** — the real-pass equivalent of the preview footer is the Google
  branding text module (`id: "loyallia_branding"`, `builders/loyalty.py`).

### 7.3 Canonical mapping (`state.backContent` → platforms)

| Studio `backContent` | Apple | Google |
|---|---|---|
| `fields[]` | `backFields[]` rows | `textModulesData[]` (+ `infoModulesData[]` rows when the info module is enabled) |
| `links[]` | link `backFields[]` | `linksModuleData.uris[]` |
| `detailImages[]` | back image rows | `imageModulesData[]` |
| `termsAndConditions` | final `backFields` row, full text | "Términos" text module |

One source of truth in the studio; each preview renders *its own* surface —
Apple previews show the flipped back, Google previews show the module stack
(`GoogleWalletBackCard` renders info-module rows, stacked text-module rows and
link chips — never Apple field groups).

## 8. Image effects pipeline and CSS mirror parity

**Principle:** a user upload is treated so it looks intentionally designed.
Effects are baked into the image bytes at build time by Pillow
(`backend/apps/customers/pass_engine/image_effects.py`, entered via
`apple_image_utils.prepare_role_image` for Apple and `builders/images.py`
`_build_class_images` for Google — derived objects are published under
`uploads/{tenant}/image-effects/`, originals untouched, original-URL fallback
on any effect failure). The previews replicate the identical math as CSS/JS
(`frontend/src/components/wallet/image-effects.ts`, `hooks/useLogoGlassPlate.ts`)
so what the studio shows is what the pass shows.

### 8.1 Effects per role

| Role | Effects (in order) |
|------|-------------------|
| Logo | trim whitespace → pad to safe square (10% margin) → contrast check against the face; below 4.5:1 effective contrast (mean opaque-pixel luminance) a **glass plate** (rounded 12px) is placed behind the mark — `rgba(255,255,255,0.86)` on dark faces / `rgba(0,0,0,0.06)` on light faces. The brand mark is never recoloured. |
| Strip | cover-crop to role size → bottom **22%** linear alpha fade to transparent → optional 1px top highlight `rgba(255,255,255,0.12)` |
| Background | cover-crop → optional `blur(6px)` → **scrim**: face-colour gradient from 40% height to the bottom at `a_max = 0.85`, plus a flat `0.25` black darken pass when front text overlays it |
| Hero (Google) | cover-crop 1032×660 → bottom **18%** fade to `hexBackgroundColor` |
| Detail / thumbnail | rounded 12px corners with alpha → 1px `rgba(255,255,255,0.14)` border on dark faces only |

### 8.2 Parity table (constant, Pillow, CSS mirror, enforcement)

| Constant | Pillow (`pass_engine/image_effects.py`) | CSS mirror (`frontend/.../image-effects.ts`) | Where enforced |
|----------|------------------------------------------|----------------------------------------------|----------------|
| Strip bottom fade ratio | `FADE_RATIO_STRIP = 0.22` | `STRIP_FADE_RATIO = 0.22` → mask from 78% | `fade_edge` / `stripFadeMaskCss()`; pinned by `tests/test_image_effects.py` and `__tests__/image-effects.test.ts` |
| Hero bottom fade ratio | `FADE_RATIO_HERO = 0.18` | `HERO_FADE_RATIO = 0.18` → gradient from 82% | `fade_edge` / `heroFadeCss()` |
| Scrim top fraction | `SCRIM_TOP_FRACTION = 0.40` | `SCRIM_TOP_FRAC = 0.4` | `apply_scrim` / `scrimOverlayCss()` |
| Scrim max alpha | `SCRIM_A_MAX = 0.85` | `SCRIM_A_MAX = 0.85` | `apply_scrim` / `scrimOverlayCss()` |
| Global darken | `GLOBAL_DARKEN = 0.25` | `SCRIM_DARKEN = 0.25` | `apply_scrim` / `darkenOverlayCss()` |
| Glass contrast threshold | `GLASS_CONTRAST_MIN = 4.5` | `GLASS_CONTRAST_THRESHOLD = 4.5` | `needs_glass_plate` / `needsGlassPlate` + `useLogoGlassPlate` |
| Glass plate radius | `GLASS_RADIUS = 12` | `GLASS_PLATE_RADIUS_PX = 12` | `glass_plate` / `glassPlateCss()` |
| Glass on dark face | `GLASS_PLATE_DARK_FACE = (255,255,255,224)`  `rgba(255,255,255,0.86)` | `GLASS_PLATE_ON_DARK = 'rgba(255, 255, 255, 0.86)'` | same |
| Glass on light face | `GLASS_PLATE_LIGHT_FACE = (0,0,0,15)` ≙ `rgba(0,0,0,0.06)` | `GLASS_PLATE_ON_LIGHT = 'rgba(0, 0, 0, 0.06)'` | same |
| Detail corner radius | `CORNER_RADIUS = 12` | `DETAIL_RADIUS_PX = 12` | `round_corners` / `detailChromeCss()` |
| Detail border (dark only) | `DETAIL_BORDER_DARK_FACE = (255,255,255,36)` ≙ `rgba(255,255,255,0.14)`, 1px | `DETAIL_BORDER_ON_DARK`, `DETAIL_BORDER_PX = 1` | `round_corners` / `detailChromeCss()` |
| Strip top highlight | `STRIP_TOP_HIGHLIGHT = (255,255,255,31)` ≙ `rgba(255,255,255,0.12)`, 1px | `STRIP_TOP_HIGHLIGHT` | `_add_strip_highlight` / `stripTopHighlightCss()` |
| Logo safe margin | `LOGO_MARGIN_RATIO = 0.10` | `LOGO_SAFE_MARGIN = 0.1` | `trim_and_pad` |
| Background blur | `BACKGROUND_BLUR_RADIUS = 6.0` | (baked only; preview shows the unblurred upload) | `normalize_to_role` |
| Dark-face rule | WCAG relative luminance < 0.5 | `isDarkFace()` (same formula) | `relative_luminance` / `relativeLuminance` |
| Role sizes | `ROLE_SIZES`: strip 750×196, logo 320×100, hero 1032×660, background 360×440, thumbnail 180×180 | (dimension guidance) | `normalize_to_role` (`cover_crop` for exact targets, contained aspect for logo) |

Shared formulas (both sides): edge fade
`out_alpha(y) = 255 · (1 − clamp01((y − start)/(end − start)))` with
`start = H · (1 − fade_ratio)`, and scrim
`a(y) = a_max · clamp01((y − top)/(bottom − top))` with `top = H · 0.40`,
`bottom = H`.

### 8.3 Wiring

`useLogoGlassPlate` samples the uploaded logo (32×32 canvas, opaque pixels
only) to compute effective luminance and decides the plate; both platform
previews (`AppleWalletPreview.tsx`, `GoogleWalletPreview.tsx`) apply
`glassPlateCss`, `stripFadeMaskCss`, `stripTopHighlightCss`, `scrimOverlayCss`,
`darkenOverlayCss`, `heroFadeCss` and `detailChromeCss` over the user images,
honouring each image's non-destructive crop (`utils/crop-style.ts`).

### 8.4 Conformance status (audited 2026-12-09)

All constants above are pinned at parity by tests on both sides
(`backend/tests/test_image_effects.py`, 80 tests;
`frontend/src/components/wallet/__tests__/image-effects.test.ts`). The copy
drift previously open here is closed: the upload guidance strings in
`lib/i18n/locales/*.json` (`wallet.studio.images.stripDimensions`,
`stripAppleHelp`, `stripGoogleHelp`) now state the binding sizes — Apple strip
750×196 px, Google hero 1032×660 px (`backend/loyallia/settings/constants.py`
`PASS_APPLE_STRIP_*`, `ROLE_SIZES`) — and `ImagesTab.test.tsx` pins them.
The canonical sizes in §8.2 remain normative; the hints are asserted at parity.

## 9. Design tokens

Tokens are defined and governed by **LOYALLIA-GUIDE-DS-001** and are not
duplicated here: the ten `CARD_PALETTES` (multi-stop gradient face, base,
accent, accentSoft, text, textMuted, glass), `CARD_TYPE_SCALE` (11/13/15/20/28
px; floor `MIN_CARD_FONT_PX = 11`), `CARD_SPACE`, `CARD_RADIUS`, `CARD_SHADOW`,
`CARD_CHROME`, `DEVICE_CHROME`, `DEFAULT_CARD_BACKGROUND`, `progressSlots()`,
the brand-mark exception (official Google logo colours are artwork, never
recoloured), and the dynamic studio-colour path (`utils/colors.ts`
`MIN_TEXT_CONTRAST_RATIO = 4.5`, `resolveReadableCardColors`).

Import contract (enforced by `__tests__/design-system.rules.test.ts`): preview
and studio components import palettes, type scale, radius, shadow and chrome
from `@/components/wallet/design-system`; raw hex literals, sub-11px type,
`opacity-(30|40|50)` text dimming and `max-w-[52px]` label traps are banned in
preview sources; stamp glyphs come from `@/components/ui/StampIcons`.

## 10. Quality bar — the three approved design directions

Every template, every saved design and every rendered pass conforms to the
three owner-approved design directions that are the rendering standard of the
platform (the "approved directions" quality bar of the wallet design overhaul;
codified in `design-system.ts`, `preview-design-builder.ts` and the image
effects pipeline, and pinned by `__tests__/default-design-palette.test.ts`):

- **D1 — Palette gradient face at template quality.** A design the merchant
  has not customized renders as the pure card-type palette: the multi-stop
  `CARD_PALETTES` gradient with per-type accent and real stamp glyphs. No
  generic black/blue chrome, no flat default surface. Colour is a variable,
  anatomy is an invariant: **every decoration colour derives from the palette**,
  exactly as the template presets do (`accentFromPalette(paletteKey)`), so an
  untouched design can never carry a hex that is not in the design system.
  *Enforced by:* `design-system.ts` (`CARD_PALETTES`, `getStudioSeedColors`),
  `preview-design-builder.ts` (`resolvePreviewColorChannels` — untouched seed
  omits `studioColors`/`hexBackgroundColor` so both platforms paint the
  gradient), `types/card-type-config.ts` (`stampColor`, `progressRingColor`,
  `badgeColor`, `progressBarColor`, `ribbonColor`, `idBadgeColor`,
  `shareButtonColor` all seeded from `getCardPalette(cardType).accent`),
  `default-design-palette.test.ts`, `template-presets.test.ts`.
- **D2 — Readable explicit surface once customized.** When the merchant
  customizes any face channel, the explicit flat surface takes over and text/
  label/accent are derived for readability (`ensureReadableText`,
  `MIN_TEXT_CONTRAST_RATIO = 4.5`); nothing renders below 11px or below 72%
  effective contrast. *Enforced by:* `utils/colors.ts`, `utils/contrast.ts`,
  `contrast.test.ts`, `colors.test.ts`, `design-system.rules.test.ts`,
  `useDesignScore` (`contrast_text`, `contrast_label`).
- **D3 — Treated imagery and honest rendering.** Every upload is treated by
  the image-effects pipeline (fades, scrim, glass plates, rounded detail) with
  an exact CSS mirror; barcodes encode real symbols or declare themselves
  unencodable; notification previews substitute configured values.
  *Enforced by:* `image-effects.test.ts`, `tests/test_image_effects.py`,
  `apple-preview-limits.test.tsx` (`BarcodeSvg honesty`),
  `notification-previews.test.tsx`.

The 31 system templates ship within this bar (distinct `paletteKey` art
directions per card type, curated Spanish display copy, complete back content
and metadata — LOYALLIA-GUIDE-TPL-001 §4.11), and the design score (WD-4.12)
grades live designs against it.

## 11. Conformance and testing

### 11.1 Frontend unit suites (Vitest — `cd frontend && npm run test:unit`)

| Suite (`frontend/src/components/wallet/__tests__/` unless noted) | Proves |
|---|---|
| `design-system.rules.test.ts`, `contrast.test.ts`, `colors.test.ts` | D1/D2 token discipline, contrast floor, readable colour derivation |
| `default-design-palette.test.ts` | Palette seeding, untouched→gradient / customised→flat rule |
| `apple-preview-design.test.tsx`, `apple-preview-limits.test.tsx`, `GoogleWalletPreview.test.tsx`, `google-wallet-preview-style.test.ts` | Apple face + field slots + combined-4 limit + barcode honesty; Google surface/modules styling |
| `image-effects.test.ts` | CSS-mirror constants and formulas (parity pins) |
| `stamp-progress-glyphs.test.tsx`, `stamp-icon-system.test.ts`, `stamp-grid-decoration.test.tsx`, `icon-renderer.test.tsx`, `IconPicker.test.tsx`, `template-icon-ids.test.ts` | Stamp glyph system (§6), template icon ids resolve to real motifs |
| `CardTypeTab.test.tsx`, `card-type-tabs.test.tsx`, `CouponPushModule.test.tsx`, `credit-expiry-serialization.test.ts`, `coupon-push-serialization.test.ts` | cardTypeConfig panels and their persistence |
| `FieldStudio.test.tsx`, `FieldCard.test.tsx`, `FieldLimitIndicator.test.tsx`, `field-validation.test.ts`, `field-mappers.test.ts`, `field-formatting.test.ts` | Platform-scoped field editing and limits (§7), non-destructive value formatting (§5.3) |
| `BackDesignTab.test.tsx` | Back content + card-info catalog (WD-4.7) |
| `BarcodeTab.test.tsx`, `crop-barcode.test.ts`, `constants.test.ts` | Barcode formats and metadata (WD-4.8) |
| `ColorsTab.test.tsx` | Colour channels incl. `stampAreaBackground` (WD-4.9) |
| `NotificationConfigPanel.test.tsx`, `notification-previews.test.tsx`, `ProgramNotificationsPanel.test.tsx`, `program-notifications-serialization.test.ts` | Notifications (WD-4.10) |
| `AdvancedTab.test.tsx` | Platform-exclusive options (WD-4.11) |
| `useDesignScore.test.ts` | 16 design-score checks (WD-4.12) |
| `program-design.test.ts`, `serialization.test.ts`, `studio-save.test.tsx`, `types/__tests__/pass-schema.test.ts` | Save/persistence, token dictionary, migration (WD-4.14) |
| `design-slots.test.ts`, `header-badge.test.ts`, `studio-design-parity.test.ts`, `types/__tests__/preview-labels.test.ts` | WD-5 blank rule, first-non-blank hero/pill order, derived badge values, studio↔shared-builder preview parity, golden preview labels (export parity) |
| `AIChatModal.test.tsx`, `useAI.test.ts`, `PlanGate.test.tsx` | AI designer + gating (WD-4.15) |
| `keyboard-shortcuts.test.ts`, `studio-undo.test.tsx`, `useWalletStudio.test.ts`, `tools.test.ts`, `studio-nav.test.tsx`, `studio-chrome.test.tsx` | Studio shell, undo/redo, shortcuts (WD-4.1, WD-4.2, WD-4.16) |
| `template-presets.test.ts`, `template-gallery-design.test.tsx`, `template-cards.test.tsx`, `TemplateGallery.test.tsx`, `DynamicTemplatePicker.test.tsx` | Templates (WD-4.4) |
| `ImagesTab.test.tsx`, `ImageCropEditor.test.tsx` | Uploads and crops (WD-4.5) |
| `coupon-push-serialization.test.ts`, `default-design-palette.test.ts` | Coupon push module contract and seeding |

### 11.2 Backend suites (pytest — `docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q`)

| Suite | Proves |
|-------|--------|
| `backend/tests/test_image_effects.py` (80 tests) | Pillow pipeline constants, formulas, role normalization (§8) |
| `backend/tests/test_pass_field_parity.py` | Apple/Google field parity, hidden fields, back-row de-duplication |
| `backend/tests/test_pass_schema.py` | Backend schema mirror vs golden fixture |
| `backend/tests/test_preview_slots_parity.py` | WD-5 export parity: hero/pill port vs golden labels, JS number printing, blank omission, strict code sourcing |
| `backend/tests/test_wallet_preview_export.py` | Preview export lifecycle (WD-4.13) |
| `backend/tests/test_wallet_studio_v2_e2e.py`, `test_wallet_studio_v2_real_e2e.py` | v2 studio metadata round-trip (WD-4.14) |
| `backend/tests/test_google_pass.py`, `test_google_class_sync.py`, `test_wallet.py`, `test_campaign_apple_message.py` | Issuance-side consumption of the designer's state |
| `backend/apps/ai/tests/test_designer_engine.py`, `test_ai_endpoints.py`, `test_no_branding_guard.py` | Designer Engine, FallbackDesigner, AI endpoints and gating (WD-4.15) |

### 11.3 End-to-end suites (Playwright — `frontend/tests/e2e/suite/`)

| Spec | Proves |
|------|--------|
| `24-designer-v2.spec.ts` | V2 designer open, platform tabs, colour save, Apple field add/remove, barcode selector, save-without-page-save |
| `33-designer-full.spec.ts`, `45-designer-full-workbench.spec.ts` | Full designer flows across the workbench |
| `34-designer-preview.spec.ts` | Preview rendering flows |
| `35-wallet-designer-complete.spec.ts`, `36-wallet-designer-workbench.spec.ts` | Tab set, image uploads, colour presets, workbench behaviour |
| `42-studio-corrections.spec.ts`, `46-studio-components.spec.ts` | Studio corrections and component behaviour |
| `53-wallet-studio-proof.spec.ts`, `54-designer-showcase.spec.ts` | Visual proof: Apple/Google × front/back × phone frame on/off |
| `55-designer-actions.spec.ts` | Toolbar actions: undo/redo, zoom clamp 50–200%, platform toggle, Frente/Reverso, phone frame, per-tool panels |
| `22-wallet-flows.spec.ts`, `39-pass-page.spec.ts`, `50-wallet-generation.spec.ts` | Wallet lifecycle around the designer |

### 11.4 Verification commands

```bash
cd frontend && npm run test:unit
cd frontend && npm run typecheck
cd frontend && npx vitest run src/components/wallet/__tests__/image-effects.test.ts src/components/wallet/__tests__/design-system.rules.test.ts
docker exec loyallia-api pytest --ds=loyallia.settings.test --reuse-db -q backend/tests/test_image_effects.py backend/tests/test_pass_field_parity.py backend/tests/test_wallet_preview_export.py
cd frontend && PLAYWRIGHT_BASE_URL=http://localhost:33906 npx playwright test tests/e2e/suite/55-designer-actions.spec.ts
```

---

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Engineering Lead | — | — | 2026-12-09 | Approved |
| Product Owner | — | — | 2026-12-09 | Approved |
| Security Officer | — | — | — | Pending Review |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-12-09 | Engineering Lead | Initial draft of the wallet designer feature specification |
| Approved | 2026-12-09 | Engineering Lead | Document approved for use |
| Revised | 2026-12-14 | Engineering Lead | WD-5 export parity: §5.1 export rules (blank omission, derived hero/pill baking, strict code sourcing, JS number printing, golden labels), §7.1 first-non-blank hero/pill order |
| Revised | 2026-12-15 | Engineering Lead | Docs-vs-code audit reconciliation (doc v1.1) + code hardening: unknown tokens resolve to empty on the export (never raw on a pass), `resolveCustomerCode` keeps generation patterns out of heroes/chips, blank legacy back rows omitted in the Apple back preview |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2027-12-09 | Annual review cycle |
| Major release | — | Triggered by major platform release or by closure of the §8.4 conformance gap |
---
title: "Wallet Card Design System Guide"
document_id: "LOYALLIA-GUIDE-DS-001"
version: "1.3"
status: "draft"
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

# WALLET CARD DESIGN SYSTEM GUIDE
## Loyallia — Frontend Wallet Design Tokens
**Document ID:** LOYALLIA-GUIDE-DS-001
**Version:** 1.3
**Status:** draft
**Date:** 2026-09-30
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
| **Document ID** | LOYALLIA-GUIDE-DS-001 |
| **Title** | Wallet Card Design System Guide |
| **Version** | 1.3 |
| **Date** | 2026-12-09 |
| **Author** | Engineering Lead |
| **Approver** | Product Owner |
| **Owner** | Engineering Lead |
| **Classification** | Internal Use |
| **Confidentiality** | Internal — Restricted to Engineering and Product teams |
| **Review Cycle** | Upon each major release, or annually (whichever comes first) |
| **Status** | draft |
| **Standard** | ISO/IEC 27001:2022, ISO 9001:2015, ISO/IEC 42010:2011 |
| **Parent Document** | N/A |
| **Supersedes** | N/A |
| **Language** | English |
| **Format** | Markdown (.md) |
| **Location** | `docs/03-guides/LOYALLIA-GUIDE-DS-001.md` |

### Revision History

| Version | Date | Author | Description of Changes |
|---------|------|--------|------------------------|
| 1.0 | 2026-09-30 | Engineering Lead | Initial release. Documents `frontend/src/components/wallet/design-system.ts`, card palettes, type scale, opacity floor, chrome tokens, `progressSlots()`, and the brand-mark exception. |
| 1.1 | 2026-10-24 | Engineering Lead | Aligned with code (commit 63baca05): documented dynamic studio-color application with readable-contrast derivation (`utils/colors.ts`) in Apple/Google previews and the back-of-card preview (`AppleWalletBackCard` / `GoogleWalletBackCard`). |
| 1.2 | 2026-12-08 | Engineering Lead | Audit alignment: `design-system.ts` line count corrected to 245. |
| 1.3 | 2026-12-09 | Engineering Lead | Audit correction: `design-system.ts` is 288 lines (the 1.2 figure of 245 was wrong). §5 rewritten: the `MIN_TEXT_OPACITY` export documented since 1.0 does not exist in code — the 72% low-emphasis floor is enforced by the `textMuted` palette alphas (0.85; 0.72 in `affiliate`) and the rules-test ban on `opacity-(30|40|50)`. The "textMuted … 0.82 alpha" claim corrected to 0.85 / 0.72. |

### Distribution List

| Recipient | Role | Purpose |
|-----------|------|---------|
| Engineering Lead | Author / Owner | Maintains document |
| Product Owner | Approver | Business validation |
| Security Officer | Reviewer | Security requirements validation |
| QA Lead | Reviewer | Quality assurance validation |
| Frontend Engineer | Implementer | Primary consumer of design tokens |

### Related Documents

| Document ID | Title | Relationship |
|-------------|-------|-------------|
| LOYALLIA-RULES-001 | Loyallia Agent Rules And Coding Standards | Reference |
| LOYALLIA-AGENTS-001 | Loyallia Agent Instructions | Reference |
| LOYALLIA-GUIDE-TPL-001 | Wallet Card Templates Guide | Sibling |
| LOYALLIA-GUIDE-ICONS-001 | Wallet Icon System Guide | Sibling |
| LOYALLIA-DOC-ARCHITECTURE.MD | Loyallia Architecture, Sequence & Flowchart Diagrams | Reference |

### Change Control Process

1. All changes to this document MUST be recorded in the Revision History table above.
2. Status transitions: `draft` → `review` → `approved` → `active` → `deprecated` → `archived`.
3. Changes after `approved` status require a new version number and re-approval.
4. Minor corrections (typos, formatting) increment the minor version (e.g., 1.0 → 1.1).
5. Major changes (new requirements, scope changes) increment the major version (e.g., 1.0 → 2.0).
6. Deprecated documents are hard-deleted; git history is the audit trail.
7. All dates in this document use ISO 8601 format (`YYYY-MM-DD`).

---

## 1. Purpose

`frontend/src/components/wallet/design-system.ts` is the single source of truth for how a loyalty card looks on Apple Wallet and Google Wallet. The file is 288 lines. Every preview component must import from it. Raw hex literals in preview source on a card, sub-11px type, and low-opacity text are banned. Tenant-chosen studio colors are runtime data, not literals — they are applied through `utils/colors.ts` (see §11).

The file exists because earlier previews used ad-hoc hex, `text-[8px]`, `opacity-30`, and `max-w-[52px]`. Those choices made cards unreadable at the rendered card width. The design system turns the style rules into named tokens so a test can enforce them.

Enforcement lives in `frontend/src/components/wallet/__tests__/design-system.rules.test.ts`. That test reads the source of `AppleWalletPreview.tsx` and `programs/WalletPreviewContent.tsx` and asserts:

- no `text-[(8|9|10)px]`
- no `opacity-(30|40|50)`
- no `max-w-[52px]`
- both files import `getCardPalette` and `CARD_TYPE_SCALE` from `@/components/wallet/design-system`
- `AppleWalletPreview.tsx` also imports `CARD_CHROME`, `CARD_RADIUS`, `CARD_SHADOW`
- stamp glyphs come from `@/components/ui/StampIcons` (no block characters `█░`)

## 2. Card types

`CardTypeKey` covers all 10 program types:

`stamp`, `cashback`, `coupon`, `vip_membership`, `gift_certificate`, `discount`, `affiliate`, `corporate_discount`, `referral_pass`, `multipass`.

## 3. Palettes

`CardPalette` has seven fields:

| Field | Role |
|-------|------|
| `gradient` | CSS `background-image` for the card face |
| `base` | Solid colour painted under the gradient |
| `accent` | Progress, stamps, call-outs |
| `accentSoft` | Accent at low alpha, for chips and wells |
| `text` | Text on the card face |
| `textMuted` | Secondary text. Never below 0.72 effective contrast |
| `glass` | Glass overlay on the header strip |

`CARD_PALETTES` holds one palette per card type. Values from `design-system.ts`:

| Card type | gradient | base | accent | accentSoft | text | textMuted |
|-----------|----------|------|--------|------------|------|-----------|
| `stamp` | `linear-gradient(155deg, #2B1A10 0%, #6B3F20 48%, #B07838 82%, #D9A055 100%)` | `#2B1A10` | `#F2CD8B` | `rgba(242, 205, 139, 0.22)` | `#FBF3E4` | `rgba(251, 243, 228, 0.85)` |
| `cashback` | `linear-gradient(155deg, #04231C 0%, #0B5540 50%, #12805C 84%, #1DA97B 100%)` | `#04231C` | `#4BE3A8` | `rgba(75, 227, 168, 0.22)` | `#E9FBF3` | `rgba(233, 251, 243, 0.85)` |
| `coupon` | `linear-gradient(155deg, #3E1560 0%, #8E2A87 46%, #C93D7C 78%, #F0576F 100%)` | `#3E1560` | `#FFC9E4` | `rgba(255, 201, 228, 0.24)` | `#FDF1F8` | `rgba(253, 241, 248, 0.85)` |
| `vip_membership` | `linear-gradient(155deg, #0A0F1C 0%, #131C2E 52%, #22304D 84%, #2F4166 100%)` | `#0A0F1C` | `#E8C877` | `rgba(232, 200, 119, 0.22)` | `#F4EEDC` | `rgba(244, 238, 220, 0.85)` |
| `gift_certificate` | `linear-gradient(155deg, #5E2308 0%, #A85216 48%, #D8842C 82%, #F0B05A 100%)` | `#5E2308` | `#FFE0B0` | `rgba(255, 224, 176, 0.24)` | `#FFF4E2` | `rgba(255, 244, 226, 0.85)` |
| `discount` | `linear-gradient(155deg, #46091A 0%, #8E1B31 50%, #C23B4E 84%, #E46570 100%)` | `#46091A` | `#FFC7C2` | `rgba(255, 199, 194, 0.24)` | `#FDEEEC` | `rgba(253, 238, 236, 0.85)` |
| `affiliate` | `linear-gradient(155deg, #FFFFFF 0%, #F1F7F4 52%, #E2EFE9 84%, #D3E8DF 100%)` | `#F1F7F4` | `#0D9470` | `rgba(13, 148, 112, 0.14)` | `#0B1220` | `rgba(11, 18, 32, 0.72)` |
| `corporate_discount` | `linear-gradient(155deg, #101418 0%, #222A34 52%, #35414F 84%, #46576A 100%)` | `#101418` | `#A8BCCF` | `rgba(168, 188, 207, 0.22)` | `#EFF3F7` | `rgba(239, 243, 247, 0.85)` |
| `referral_pass` | `linear-gradient(155deg, #08262E 0%, #0F4A52 50%, #1A7A7E 84%, #2FB3AD 100%)` | `#08262E` | `#9BE8DC` | `rgba(155, 232, 220, 0.22)` | `#EAFBF8` | `rgba(234, 251, 248, 0.85)` |
| `multipass` | `linear-gradient(155deg, #190E33 0%, #2E1364 50%, #4A1D9E 84%, #6D34CE 100%)` | `#190E33` | `#C9B2FF` | `rgba(201, 178, 255, 0.22)` | `#F2EDFF` | `rgba(242, 237, 255, 0.85)` |

`glass` is `rgba(255, 255, 255, 0.14)` for seven types. `vip_membership` and
`corporate_discount` use `rgba(255, 255, 255, 0.12)`. `affiliate` (the one
light face) uses `rgba(255, 255, 255, 0.55)`.

### `getCardPalette()`

```ts
export function getCardPalette(cardType: string | undefined): CardPalette {
  const key = (cardType ?? '') as CardTypeKey;
  return CARD_PALETTES[key] ?? CARD_PALETTES.stamp;
}
```

An unknown `cardType` falls back to the stamp palette. A bad value can never render as a blank card. `CARD_PALETTES_ALL` re-exports the record for tests and template tooling.

### `getStudioSeedColors()`

```ts
export function getStudioSeedColors(cardType: string | undefined): {
  background: string;   // palette.base
  foreground: string;   // palette.text
  label: string;        // palette.textMuted
  accent: string;       // palette.accent
  centralBackground: string;   // '' — decoration channel
  stampAreaBackground: string; // '' — decoration channel
}
```

The studio's working colours seed from this map (`makeDefaultStateFor` in
`useWalletStudio.ts`), so an uncustomized pass renders at template quality.
While the four face channels still equal the seed,
`resolvePreviewColorChannels` (in `preview-design-builder.ts`, shared by the
review step, the studio canvas and the template modal) omits `studioColors`
and `hexBackgroundColor` and both platform previews paint the full palette
gradient face. Once the user customises any face channel, the explicit flat
surface takes over. The design score (`useDesignScore`) and the
"customized" badge (`hasCustomDesign`) use the same seed to decide whether the
design has been touched.

## 4. Type scale

`CARD_TYPE_SCALE` exposes five Tailwind size classes. Sizes are 11 / 13 / 15 / 20 / 28 px.

| Token | Class | Size | Use |
|-------|-------|------|-----|
| `xs` | `text-[11px]` | 11px | Overlines, field labels, timestamps |
| `sm` | `text-[13px]` | 13px | Field values, secondary copy |
| `md` | `text-[15px]` | 15px | Body, program name |
| `lg` | `text-[20px]` | 20px | Card title, secondary hero |
| `xl` | `text-[28px]` | 28px | Primary hero value (balance, `3/5`, `15%`) |

Floor rule: nothing below 11px on a card. `MIN_CARD_FONT_PX = 11`. The rules test asserts every font-size class in the two preview sources comes from `CARD_TYPE_SCALE`, and that `MIN_CARD_FONT_PX` equals 11.

## 5. Opacity floor

Rule (watermark): **no dimming below 72% effective opacity** for text on a card. Text never sits at 30–50% opacity on a gradient.

There is no `MIN_TEXT_OPACITY` constant in `design-system.ts`; the floor is enforced structurally:

- every palette carries low-emphasis text pre-derived at **0.85 alpha** (`textMuted`; the `affiliate` palette uses **0.72**, exactly at the floor), and
- `design-system.rules.test.ts` bans `opacity-(30|40|50)` dimming classes in the preview sources.

## 6. Layout, radius, shadow, chrome

### `CARD_SPACE`

4px base rhythm: `xs` = `gap-1`, `sm` = `gap-2`, `md` = `gap-3`, `lg` = `gap-4`, `page` = `p-4`.

### `CARD_RADIUS`

| Token | Class | Use |
|-------|-------|-----|
| `apple` | `rounded-[18px]` | Apple PassKit card corner |
| `google` | `rounded-[28px]` | Google Wallet pass corner |
| `chip` | `rounded-lg` | Chips and wells |
| `plate` | `rounded-2xl` | Plates |

### `CARD_SHADOW`

| Token | Class |
|-------|-------|
| `card` | `shadow-[0_10px_30px_-12px_rgba(0,0,0,0.45)]` |
| `lift` | `shadow-[0_18px_44px_-16px_rgba(0,0,0,0.55)]` |

### `CARD_CHROME`

| Token | Class | Use |
|-------|-------|-----|
| `headerGlass` | `backdrop-blur-xl bg-white/[0.14] border-b border-white/15` | Frosted header strip over the gradient |
| `gloss` | `bg-gradient-to-b from-white/20 to-transparent` | Gloss sweep across the top of the card |
| `logoRing` | `ring-2 ring-white/25` | Ring around logo plates |
| `barcodePlate` | `bg-white rounded-xl px-3 py-2 shadow-inner` | White plate so scanners read the barcode |

### `DEVICE_CHROME`

Device chrome is the phone frame the card is previewed inside: bezel, buttons, camera. It is not card styling, but it is still a design token so no component carries raw hex.

| Token | Value | Token | Value |
|-------|-------|-------|-------|
| `iphoneBody` | `#151515` | `androidBody` | `#1b1b1b` |
| `iphoneBezel` | `#2d2d2d` | `androidBezel` | `#2a2a2a` |
| `iphoneSideButton` | `#3a3a3a` | `androidSideButton` | `#3a3a3a` |
| `iphoneCameraRing` | `#1a1a1a` | `androidScreen` | `#121212` |
| `iphoneCameraDot` | `#0a0a0a` | | |
| `iphoneScreen` | `#000000` | | |

### `DEFAULT_CARD_BACKGROUND`

```ts
export const DEFAULT_CARD_BACKGROUND = '#1a1a2e';
```

Used when a program has not chosen a background. The same value is the fallback in `templates/gallery-api.ts` (`FALLBACK_COLORS.background`).

## 7. Progress slots

```ts
export const PROGRESS_SLOT = { filled: 'filled', empty: 'empty' } as const;

export function progressSlots(
  filled: number,
  total: number,
): Array<'filled' | 'empty'> {
  const safeTotal = Math.max(0, Math.floor(total));
  const safeFilled = Math.min(Math.max(0, Math.floor(filled)), safeTotal);
  return [
    ...Array.from({ length: safeFilled }, () => 'filled' as const),
    ...Array.from({ length: safeTotal - safeFilled }, () => 'empty' as const),
  ];
}
```

`progressSlots()` clamps both arguments. Negative or fractional input cannot produce a negative-length array or a `filled` count above `total`. The result is always `filled` slots first, then `empty`. Stamp and progress glyphs are rendered by `ui/StampIcons`, not by characters.

## 8. Brand-mark exception

The only permitted literal colours anywhere in the wallet preview stack are official brand marks. The Google logo keeps its real colours (`#EA4335`, `#4285F4`, `#FBBC05`, `#34A853`) and is never recoloured to match a card palette. Those four hex values appear inline in `studio/StudioToolbar.tsx`, `studio/NotificationConfigPanel.tsx`, `studio/BackDesignTab.tsx`, and `studio/AdvancedTab.tsx` as the Google "G" path fills. This is artwork, not a design token. Every other hardcoded colour on a card must come from `design-system.ts`; dynamically applied studio colors are data and flow through `utils/colors.ts` (see §11).

## 9. Import contract

Preview and studio components must import palettes, type scale, radius, shadow and chrome from `@/components/wallet/design-system`. Do not re-declare a hex value that already exists as a token. If a new colour is required, add a token here first, then consume it.

## 10. Verification commands

```bash
cd frontend && npx vitest run src/components/wallet/__tests__/design-system.rules.test.ts
cd frontend && npx vitest run src/components/wallet/__tests__/contrast.test.ts
cd frontend && npm run typecheck
```

---

## 11. Dynamic studio colors and back-of-card preview

The previews do not render only design-system tokens: `AppleWalletPreview.tsx` and `GoogleWalletPreview.tsx` apply the tenant's wallet-studio palette to the card face. When studio colors are set, text/label/accent colors are derived for readability by `frontend/src/components/wallet/utils/colors.ts` — `ensureReadableText()` (minimum contrast ratio `MIN_TEXT_CONTRAST_RATIO = 4.5`) and `resolveReadableCardColors()` — with `utils/contrast.ts` (`contrastRatio`, `meetsWCAGAA`, `suggestContrastColor`) providing the measurement helpers. A user-chosen background therefore never produces unreadable copy.

The studio also renders a back-of-card preview on both platforms: `AppleWalletBackCard` (`AppleWalletPreview.tsx`) and `GoogleWalletBackCard` (`GoogleWalletPreview.tsx`), composed in `studio/StudioCanvas.tsx` via the `showBack` toggle in `studio/StudioToolbar.tsx`. Both show the same shared back content (`backContent.fields`), with Apple back fields de-duplicated by `(label, value)`.

---

## DOCUMENT APPROVAL

| Role | Name | Signature | Date | Decision |
|------|------|-----------|------|----------|
| Engineering Lead | — | — | 2026-09-30 | Approved |
| Product Owner | — | — | 2026-09-30 | Approved |
| Security Officer | — | — | — | Pending Review |

### Document Lifecycle

| State | Date | Actor | Notes |
|-------|------|-------|-------|
| Draft | 2026-09-30 | Engineering Lead | Initial draft of wallet design system documentation |
| Approved | 2026-09-30 | Engineering Lead | Document approved for use |

### Next Review Date

| Trigger | Date | Notes |
|---------|------|-------|
| Annual review | 2026-12-31 | End of year review cycle |
| Major release | — | Triggered by major platform release |

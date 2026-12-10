# Wallet Platform Surfaces & Image Effects — Binding Spec

Status: approved (owner, 2026-12-09) · Companion to the Design KB (Pillar C)
Scope: how Apple and Google pass surfaces differ, and how user-uploaded
images are treated so every asset looks intentionally designed.

---

## 1. Platform surfaces — Apple and Google are NOT the same

### 1.1 Apple PassKit (`storeCard` / `coupon` / `eventTicket` / `generic`)

**Front** — `pass.json` field groups (this is the face the user sees):

| Group | Role | Design rule | Enforced ceiling (`pass_engine/schema.py` `LIMITS`) |
|---|---|---|---|
| `headerFields` | top strip (member name / status) | 1–2 fields max | 3 |
| `primaryFields` | the hero value (balance, 3/10) | exactly 1, biggest type | 1 ("only the first primary field renders") |
| `secondaryFields` | supporting values | 1–2 | 4 (combined ≤ 4 with auxiliary on storeCard/coupon-mapped types) |
| `auxiliaryFields` | right-column stats | 1–2 | 4 (same combined cap) |
| `backFields` | **the reverse face** | see below | 8 |

The *design rule* column is art direction — how many slots look right on a card.
The *enforced ceiling* column is what the build actually accepts; where they
differ, `LIMITS` is the contract and the preview never shows more slots than
allowed.

**Back (`backFields[]`)** — Apple is the only platform with a real *flipped*
card. Rules:

- Free-form `label` + `value` rows; long text (terms & conditions) is welcome —
  PassKit wraps it.
- Links: `isLink` fields become tappable (`dataDetectorTypes`).
- Design limit: ≤ 8 rows total (`LIMITS.backFields = 8`, the terms block
  included). Unlimited (`max: 99`) is a PassKit allowance, not a design licence.
- Label colour `labelColor`, value `foregroundColor` — value text must clear
  ≥ 72% effective contrast on the back (light `backgroundColor` if specified).

**Images** (point sizes; @2x/@3x provided):

| Asset | Size | Treatment |
|---|---|---|
| icon | 29×29 pt | square, no transparency quirks |
| logo | 160×50 pt max | sits top-left, see effects §3 |
| strip | 375×~98 pt | full-bleed width, hard crop zone — **fade required** (§3) |
| thumbnail | 90×90 pt | rounded, used on front right |
| background | 180×220 pt (`eventTicket`) | scrim required (§3) |
| footerImage | 286×15 pt | barcode footer |

### 1.2 Google Wallet (`loyaltyCard` / `offer` / `giftCard`)

**There is no flip and no `backFields`.** Google's equivalent of "the back" is
the module stack rendered *below* the pass face on the detail screen:

| Module | Equivalent of | Rules |
|---|---|---|
| `textModulesData[]` | Apple `backFields` rows | `header` + `body`, one column |
| `infoModulesData[]` | secondary/auxiliary stats | two-column rows, optional "last updated" |
| `linksModuleData` | Apple link `backFields` | `uri` + localized `description` + icon |
| `imageModulesData[]` | detail images | image + localized description |
| `messages[]` | Apple change notifications | updates feed |

**Class-level identity:** `hexBackgroundColor` (single flat colour — Google has
no gradients on the pass itself), `heroImage` 1032×660, `logo` 660×660 square,
`wideLogo` (wide variant). Apple-style paths (`class.header[0]`, …) are invalid
on Google.

### 1.3 Canonical mapping (studio `backContent` → platforms)

| Studio `backContent` | Apple | Google |
|---|---|---|
| `fields[]` | `backFields[]` rows | `textModulesData[]` (+ `infoModulesData[]` rows when info module enabled) |
| `links[]` | link `backFields[]` | `linksModuleData.uris[]` |
| `detailImages[]` | back `image` rows | `imageModulesData[]` |
| `termsAndConditions` | final `backFields` row, full text | `textModulesData` "Términos" module |

One source of truth in the studio (`state.backContent`); each platform receives
its own shape. The preview of each platform must render *its own* surface —
Apple previews show the flipped back; Google previews show the module stack.

---

## 2. Image effects pipeline (user-uploaded assets)

**Principle:** the user uploads a raw image (logo, strip, background, hero,
detail). Loyallia treats it so it looks designed. Effects are **baked into the
image bytes at build time** (Pillow), and the preview replicates the identical
math as a CSS overlay — so what the studio shows is what the pass shows.

### 2.1 Effects per role

| Role | Effects (in order) |
|---|---|
| **Logo** | 1. trim whitespace → 2. pad to safe square (10% margin) → 3. contrast check vs card face; if effective contrast < 4.5:1, apply a **glass plate** (rounded-12, `rgba(255,255,255,0.86)` on dark faces / `rgba(0,0,0,0.06)` on light faces) behind the logo — never recolour the brand mark |
| **Strip** | 1. cover-crop to role ratio (Apple 375×98) → 2. **bottom 22% linear alpha fade to 0** ("gradient to transparency") so it melts into the card face → 3. optional 1px top highlight `rgba(255,255,255,0.12)` |
| **Background** | 1. cover-crop → 2. optional `blur(6px)` variant → 3. **scrim**: linear gradient of the face colour, `a_max = 0.85` over the bottom 60%, plus a global `0.25` darken pass when front text overlays it — computed so text keeps ≥ 72% contrast |
| **Hero (Google)** | 1. cover-crop 1032×660 → 2. bottom 18% fade to `hexBackgroundColor` |
| **Detail / thumbnail** | 1. rounded 12px corners with alpha → 2. 1px `rgba(255,255,255,0.14)` border on dark faces |

### 2.2 Shared formulas (single source of truth — Pillow and CSS)

Edge fade (strip bottom, hero bottom):

```
out_alpha(y) = 255 · (1 − clamp01((y − start) / (end − start)))
start = H · (1 − fade_ratio),  end = H
```

Scrim (background):

```
overlay alpha a(y) = a_max · clamp01((y − top) / (bottom − top))
top = H · 0.40,  bottom = H,  a_max = 0.85   (colour = face colour)
```

CSS mirror in previews (values above are substituted literally):

```css
/* strip */
-webkit-mask-image: linear-gradient(to bottom, #000 78%, transparent 100%);
/* background scrim */
background-image: linear-gradient(to bottom, rgba(FACE,0) 40%, rgba(FACE,0.85) 100%);
```

### 2.3 Image size enforcement (Apple/Google asset rules)

Uploads are normalised at save time: strip → 750×196 (@2x), logo → 320×100
box, hero → 1032×660, background → 360×440, thumbnail → 180×180. Formats PNG
(alpha preserved where a fade is baked) or JPEG for photos.

---

## 3. Corrections checklist (build order)

1. **`pass_engine/image_effects.py`** (new, Pillow): `trim_and_pad`,
   `fade_edge`, `apply_scrim`, `glass_plate`, `round_corners`,
   `normalize_to_role` — pure functions, fully unit-tested.
2. **Pass builders** consume the effects: Apple image assembly + Google
   `_build_class_images` / hero / wideLogo use the treated bytes.
3. **Preview parity**: `AppleWalletPreview` / `GoogleWalletPreview` /
   `StudioCanvas` apply the CSS mirrors (§2.2) over user images; Apple back
   face renders `backFields`; Google back renders the module stack
   (`textModules` + `infoModule` + `linksModule`) — never Apple rows.
4. **Validator (Pillar D)** checks role sizes + contrast after treatment.
5. Tests per module (backend in the api container; frontend vitest).
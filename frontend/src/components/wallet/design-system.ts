/**
 * Wallet card design system.
 *
 * Single source of truth for how a loyalty card looks on Apple Wallet and
 * Google Wallet. Every preview component must pull from here — no ad-hoc hex,
 * no `text-[8px]`, no `opacity-30` on text.
 *
 * Standards enforced by `__tests__/design-system.rules.test.ts`:
 * - Minimum 11px type anywhere on a card
 * - Minimum 72% effective contrast on text
 * - One gradient + one accent per card type
 */

export type CardTypeKey =
  | 'stamp'
  | 'cashback'
  | 'coupon'
  | 'vip_membership'
  | 'gift_certificate'
  | 'discount'
  | 'affiliate'
  | 'corporate_discount'
  | 'referral_pass'
  | 'multipass';

export interface CardPalette {
  /** CSS `background-image` value for the card face. */
  gradient: string;
  /** Solid fallback painted under the gradient. */
  base: string;
  /** Accent for progress, stamps and call-outs. */
  accent: string;
  /** Accent at low alpha, for chips and wells. */
  accentSoft: string;
  /** Text on the card face. */
  text: string;
  /** Secondary text — never below 0.72 effective contrast. */
  textMuted: string;
  /** Glass overlay used on the header strip. */
  glass: string;
}

const CARD_PALETTES: Record<CardTypeKey, CardPalette> = {
  /* ── Warm luxury — espresso depths into honey gold ────────────── */
  stamp: {
    gradient:
      'linear-gradient(155deg, #2B1A10 0%, #6B3F20 48%, #B07838 82%, #D9A055 100%)',
    base: '#2B1A10',
    accent: '#F2CD8B',
    accentSoft: 'rgba(242, 205, 139, 0.22)',
    text: '#FBF3E4',
    textMuted: 'rgba(251, 243, 228, 0.85)',
    glass: 'rgba(255, 255, 255, 0.14)',
  },
  /* ─ Fintech emerald — midnight into deep mint ──────────────────── */
  cashback: {
    gradient:
      'linear-gradient(155deg, #04231C 0%, #0B5540 50%, #12805C 84%, #1DA97B 100%)',
    base: '#04231C',
    accent: '#4BE3A8',
    accentSoft: 'rgba(75, 227, 168, 0.22)',
    text: '#E9FBF3',
    textMuted: 'rgba(233, 251, 243, 0.85)',
    glass: 'rgba(255, 255, 255, 0.14)',
  },
  /* ── Vibrant consumer — violet into magenta into coral ──────────── */
  coupon: {
    gradient:
      'linear-gradient(155deg, #3E1560 0%, #8E2A87 46%, #C93D7C 78%, #F0576F 100%)',
    base: '#3E1560',
    accent: '#FFC9E4',
    accentSoft: 'rgba(255, 201, 228, 0.24)',
    text: '#FDF1F8',
    textMuted: 'rgba(253, 241, 248, 0.85)',
    glass: 'rgba(255, 255, 255, 0.14)',
  },
  /* ── Luxury navy + brushed gold — the VIP face ──────────────────── */
  vip_membership: {
    gradient:
      'linear-gradient(155deg, #0A0F1C 0%, #131C2E 52%, #22304D 84%, #2F4166 100%)',
    base: '#0A0F1C',
    accent: '#E8C877',
    accentSoft: 'rgba(232, 200, 119, 0.22)',
    text: '#F4EEDC',
    textMuted: 'rgba(244, 238, 220, 0.85)',
    glass: 'rgba(255, 255, 255, 0.12)',
  },
  /* ── Gift warmth — ember into amber ────────────────────────────── */
  gift_certificate: {
    gradient:
      'linear-gradient(155deg, #5E2308 0%, #A85216 48%, #D8842C 82%, #F0B05A 100%)',
    base: '#5E2308',
    accent: '#FFE0B0',
    accentSoft: 'rgba(255, 224, 176, 0.24)',
    text: '#FFF4E2',
    textMuted: 'rgba(255, 244, 226, 0.85)',
    glass: 'rgba(255, 255, 255, 0.14)',
  },
  /* ── Bold crimson — confident discount energy ──────────────────── */
  discount: {
    gradient:
      'linear-gradient(155deg, #46091A 0%, #8E1B31 50%, #C23B4E 84%, #E46570 100%)',
    base: '#46091A',
    accent: '#FFC7C2',
    accentSoft: 'rgba(255, 199, 194, 0.24)',
    text: '#FDEEEC',
    textMuted: 'rgba(253, 238, 236, 0.85)',
    glass: 'rgba(255, 255, 255, 0.14)',
  },
  /* ── Clean modern fintech — ice white + emerald (light face) ────── */
  affiliate: {
    gradient:
      'linear-gradient(155deg, #FFFFFF 0%, #F1F7F4 52%, #E2EFE9 84%, #D3E8DF 100%)',
    base: '#F1F7F4',
    accent: '#0D9470',
    accentSoft: 'rgba(13, 148, 112, 0.14)',
    text: '#0B1220',
    textMuted: 'rgba(11, 18, 32, 0.72)',
    glass: 'rgba(255, 255, 255, 0.55)',
  },
  /* ── Graphite steel — quiet corporate authority ─────────────────── */
  corporate_discount: {
    gradient:
      'linear-gradient(155deg, #101418 0%, #222A34 52%, #35414F 84%, #46576A 100%)',
    base: '#101418',
    accent: '#A8BCCF',
    accentSoft: 'rgba(168, 188, 207, 0.22)',
    text: '#EFF3F7',
    textMuted: 'rgba(239, 243, 247, 0.85)',
    glass: 'rgba(255, 255, 255, 0.12)',
  },
  /* ── Teal lagoon — fresh referral energy ────────────────────────── */
  referral_pass: {
    gradient:
      'linear-gradient(155deg, #08262E 0%, #0F4A52 50%, #1A7A7E 84%, #2FB3AD 100%)',
    base: '#08262E',
    accent: '#9BE8DC',
    accentSoft: 'rgba(155, 232, 220, 0.22)',
    text: '#EAFBF8',
    textMuted: 'rgba(234, 251, 248, 0.85)',
    glass: 'rgba(255, 255, 255, 0.14)',
  },
  /* ── Electric violet — the anything-pass ───────────────────────── */
  multipass: {
    gradient:
      'linear-gradient(155deg, #190E33 0%, #2E1364 50%, #4A1D9E 84%, #6D34CE 100%)',
    base: '#190E33',
    accent: '#C9B2FF',
    accentSoft: 'rgba(201, 178, 255, 0.22)',
    text: '#F2EDFF',
    textMuted: 'rgba(242, 237, 255, 0.85)',
    glass: 'rgba(255, 255, 255, 0.14)',
  },
};

/**
 * Card type used for styling. Unknown values fall back to the brand-neutral
 * stamp palette so a bad `cardType` can never render as a blank card.
 */
export function getCardPalette(cardType: string | undefined): CardPalette {
  const key = (cardType ?? '') as CardTypeKey;
  return CARD_PALETTES[key] ?? CARD_PALETTES.stamp;
}

/**
 * Studio working-colour seed for a card type: the palette mapped onto the
 * studio's colour channels. `makeDefaultStateFor` seeds from this so an
 * uncustomized design renders at template quality, and the previews treat a
 * colour set still equal to this seed as "untouched" (palette gradient face
 * instead of a flat surface).
 */
export function getStudioSeedColors(cardType: string | undefined): {
  background: string;
  foreground: string;
  label: string;
  accent: string;
  centralBackground: string;
  stampAreaBackground: string;
} {
  const palette = getCardPalette(cardType);
  return {
    background: palette.base,
    foreground: palette.text,
    label: palette.textMuted,
    accent: palette.accent,
    centralBackground: '',
    stampAreaBackground: '',
  };
}

export const CARD_PALETTES_ALL = CARD_PALETTES;

/**
 * Type scale for cards. Anything smaller than `xs` is banned on a card —
 * it is unreadable at the rendered card width.
 */
export const CARD_TYPE_SCALE = {
  /** Overlines, field labels, timestamps. */
  xs: 'text-[11px]',
  /** Field values, secondary copy. */
  sm: 'text-[13px]',
  /** Body, program name. */
  md: 'text-[15px]',
  /** Card title, secondary hero. */
  lg: 'text-[20px]',
  /** Primary hero value (balance, 3/5, 15%). */
  xl: 'text-[28px]',
} as const;

/** Floor for any text on a card. Enforced by tests. */
export const MIN_CARD_FONT_PX = 11;

/** Layout rhythm — 4px base. */
export const CARD_SPACE = {
  xs: 'gap-1',
  sm: 'gap-2',
  md: 'gap-3',
  lg: 'gap-4',
  page: 'p-4',
} as const;

/** Radii. */
export const CARD_RADIUS = {
  /** Apple PassKit card corner. */
  apple: 'rounded-[18px]',
  /** Google Wallet pass corner. */
  google: 'rounded-[28px]',
  /** Chips and wells. */
  chip: 'rounded-lg',
  plate: 'rounded-2xl',
} as const;

/** Depth. */
export const CARD_SHADOW = {
  card: 'shadow-[0_10px_30px_-12px_rgba(0,0,0,0.45)]',
  lift: 'shadow-[0_18px_44px_-16px_rgba(0,0,0,0.55)]',
} as const;

/** Shared chrome. */
export const CARD_CHROME = {
  /** Frosted header strip over the gradient. */
  headerGlass: 'backdrop-blur-xl bg-white/[0.14] border-b border-white/15',
  /** Gloss sweep across the top of the card. */
  gloss: 'bg-gradient-to-b from-white/20 to-transparent',
  /** Ring used around logo plates. */
  logoRing: 'ring-2 ring-white/25',
  /** Barcode plate — white so scanners read it. */
  barcodePlate: 'bg-white rounded-xl px-3 py-2 shadow-inner',
} as const;

/**
 * Device chrome for the phone frames the card is previewed inside.
 *
 * These are the bezel, buttons and camera of the handset — not card
 * styling — but they are still design tokens so no component carries raw
 * hex. The only permitted literal colours anywhere are official brand
 * marks (e.g. the Google logo), which are artwork and must not be recoloured.
 */
export const DEVICE_CHROME = {
  /** iPhone body / bezel. */
  iphoneBody: '#151515',
  iphoneBezel: '#2d2d2d',
  iphoneSideButton: '#3a3a3a',
  iphoneCameraRing: '#1a1a1a',
  iphoneCameraDot: '#0a0a0a',
  iphoneScreen: '#000000',
  /** Android body / bezel. */
  androidBody: '#1b1b1b',
  androidBezel: '#2a2a2a',
  androidSideButton: '#3a3a3a',
  androidScreen: '#121212',
} as const;

/** Default card background when a program has not chosen one. */
export const DEFAULT_CARD_BACKGROUND = '#1a1a2e';

/** Build a bar of `filled / total` slot descriptors. */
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

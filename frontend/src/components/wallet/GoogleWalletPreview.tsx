/**
 * Google Wallet pass preview — Material 3 fidelity.
 *
 * Every visual token comes from `design-system.ts`: type scale (min 11px),
 * palette contrast (no dimmed text), radii, shadow and chrome. Layout keeps
 * Google pass-type behaviour for LoyaltyClass, OfferClass and GiftCardClass.
 */
import React from 'react';
import { Pixel7Frame } from './DeviceFrame';
import { BarcodeSvg } from './BarcodeRenderer';
import { CardTypeIcon, GOOGLE_WALLET_TYPES, CARD_TYPE_LABEL_KEYS } from '@/components/programs/constants';
import { useI18n } from '@/lib/i18n';
import { useOptionalAuth } from '@/lib/auth';
import { resolveLegacyTemplate, buildContext } from '@/components/wallet/apple-wallet-helpers';
import { visibleBackLinks } from '@/components/wallet/utils/back-content-defaults';
import { resolvePillSlot, isBlankField, resolveFieldDisplay, firstNonBlankField } from '@/components/wallet/utils/design-slots';
import { resolveHeroMetric } from '@/components/wallet/utils/hero-metric';
import { applyCropStyle, cropToStyle, type ImageCrop } from '@/components/wallet/utils/crop-style';
import { StampIcon, type StampShape, type StampGlyph } from '@/components/ui/StampIcons';
import { IconRenderer } from '@/components/wallet/IconRenderer';
import {
  autoForeground,
  ensureReadableText,
  isValidHex,
  resolveReadableCardColors,
  type StudioPaletteColors,
} from '@/components/wallet/utils/colors';
import type { CardTypeConfig } from '@/components/wallet/types/unified-state';
import type { InfoModuleData } from '@/lib/wallet-info-module';
import {
  getCardPalette,
  CARD_TYPE_SCALE,
  CARD_RADIUS,
  CARD_SHADOW,
  CARD_CHROME,
  CARD_SPACE,
  progressSlots,
  type CardPalette,
} from './design-system';
import {
  darkenOverlayCss,
  detailChromeCss,
  glassPlateCss,
  heroFadeCss,
  isDarkFace,
  scrimOverlayCss,
} from '@/components/wallet/image-effects';
import { useLogoGlassPlate } from '@/hooks/useLogoGlassPlate';
import { getStampGridColumns } from '@/components/wallet/preview-decorations';

interface PreviewGoogleFieldItem {
  id: string;
  fieldPath: string;
  label: string;
  displayName: string;
  value: string;
  dataType?: import('@/components/wallet/types/unified-field').FieldDataType;
}

interface PreviewGoogleFieldRow {
  id: string;
  type: 'oneItem' | 'twoItems' | 'threeItems';
  items: PreviewGoogleFieldItem[];
}

interface PreviewGoogleMessage {
  header: string;
  body: string;
}

interface PreviewGoogleIdentity {
  passType?: string;
  programName?: string;
  hexBackgroundColor?: string;
  messages?: PreviewGoogleMessage[];
}

/** Wallet design slice consumed by the Google preview. */
interface PreviewWalletDesign {
  googleProgramLogoUrl?: string;
  googleHeroImageUrl?: string;
  googleWideLogoUrl?: string;
  googleImageModuleUrl?: string;
  googleBackgroundUrl?: string;
  imageCrops?: {
    logo?: ImageCrop;
    strip?: ImageCrop;
    heroImage?: ImageCrop;
    wideLogo?: ImageCrop;
    imageModule?: ImageCrop;
    background?: ImageCrop;
  };
  googleRows?: PreviewGoogleFieldRow[];
  /**
   * The design's primary field in its raw form — a legacy fallback only. The
   * hero is decided by `googlePrimaryFieldCandidates` + `firstNonBlankField`,
   * falling back to this single field when no candidate list is passed, then
   * to the derived `cardTypeConfig` metric (WD-5).
   */
  googlePrimaryField?: PreviewGoogleFieldItem;
  /**
   * The design's primary-group fields visible on Google, in design order — the
   * hero's candidate list (`firstNonBlankField` picks the first non-blank, the
   * same field the Apple hero shows; WD-5 blank rule).
   */
  googlePrimaryFieldCandidates?: PreviewGoogleFieldItem[];
  /**
   * The design's header-group fields visible on Google, in design order — the
   * pill's candidate list (`resolvePillSlot` picks the first non-blank, the
   * same field the Apple pill shows).
   */
  googleHeaderBadgeCandidates?: PreviewGoogleFieldItem[];
  /**
   * The design's first header-group field (mapFieldsToHeaderBadge) — kept for
   * callers that need the raw first field; the pill itself resolves from
   * `googleHeaderBadgeCandidates`.
   */
  googleHeaderBadge?: PreviewGoogleFieldItem;
  google?: PreviewGoogleIdentity;
  googleAdvanced?: {
    messages?: PreviewGoogleMessage[];
    [key: string]: unknown;
  };
  /** User's wallet_studio palette — drives the card face and derived text. */
  studioColors?: StudioPaletteColors;
}

type GooglePassKind = 'LoyaltyClass' | 'OfferClass' | 'GiftCardClass' | 'GenericClass';

function resolvePassKind(cardType: string, override?: string): GooglePassKind {
  const raw = override ?? GOOGLE_WALLET_TYPES[cardType]?.type ?? 'GenericClass';
  if (raw === 'LoyaltyClass' || raw === 'OfferClass' || raw === 'GiftCardClass' || raw === 'GenericClass') {
    return raw;
  }
  return 'GenericClass';
}


interface ProgressMetric {
  filled: number;
  total: number;
  label: string;
  /** Stamp glyph shape (stamp cards); defaults to a circle. */
  shape?: StampShape;
  /** Filled-slot colour chosen in the studio (stamp cards). */
  stampColor?: string;
  /** Custom/icon-library glyph overrides (stamp cards, B.7.2). */
  emptyGlyph?: StampGlyph;
  filledGlyph?: StampGlyph;
  /** Column count from the configured `stampGridLayout` (stamp cards). */
  columns?: number;
}

/**
 * @description A configured positive integer, or null — never a fabricated
 * default (WD-5): missing, zero, negative or non-finite counts return null
 * and the meter is omitted rather than showing invented numbers.
 * @param {number | undefined} value - Configured slot count
 * @returns {number | null} A positive integer slot count, or null
 */
/** A configured positive integer, or null — never a fabricated default (WD-5). */
function positiveInt(value: number | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : null;
}

function resolveProgressMetric(
  cardType: string,
  passKind: GooglePassKind,
  cardTypeConfig: CardTypeConfig | undefined,
  t: (key: string) => string,
): ProgressMetric | null {
  // Gift cards show balance, not a collection meter.
  if (passKind === 'GiftCardClass' && cardType !== 'multipass') return null;
  switch (cardType) {
    case 'stamp': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'stamp' }> | undefined;
      // WD-5: no configured goal → no meter — never a fabricated slot count.
      const total = positiveInt(cfg?.stampsRequired);
      if (total == null) return null;
      return {
        filled: cfg?.stampsAtIssue ?? 0,
        total,
        label: t('wallet.preview.stampAccumulated'),
        shape: cfg?.stampShape ?? 'circle',
        stampColor: cfg?.stampColor,
        emptyGlyph: cfg?.stampIcon ? { icon: cfg.stampIcon, crop: cfg.stampIconCrop } : undefined,
        filledGlyph: cfg?.stampFilledIcon ? { icon: cfg.stampFilledIcon, crop: cfg.stampFilledIconCrop } : undefined,
        columns: getStampGridColumns(cfg?.stampGridLayout, total),
      };
    }
    case 'referral_pass': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'referral_pass' }> | undefined;
      // WD-5: no configured goal → no meter — never a fabricated "5".
      const total = positiveInt(cfg?.maxReferralsPerCustomer);
      if (total == null) return null;
      // Filled = referrals made — the preview state the designer sets
      // (`referralsMade`, default 0 on a fresh pass).
      const made = Math.min(Math.max(0, Math.floor(cfg?.referralsMade ?? 0)), total);
      return {
        filled: made,
        total,
        label: t('wallet.preview.defaultHeader.referral'),
      };
    }
    case 'multipass': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'multipass' }> | undefined;
      // WD-5: no configured bundle → no meter — never a fabricated "10".
      const total = positiveInt(cfg?.bundleSize);
      if (total == null) return null;
      // Filled = uses STILL on the card (the asset held), named exactly by the
      // "Usos restantes" label. `usesRemaining` is the designer's preview
      // state; a fresh card has all its uses left.
      const remaining = typeof cfg?.usesRemaining === 'number'
        ? Math.min(Math.max(0, Math.floor(cfg.usesRemaining)), total)
        : total;
      return {
        filled: remaining,
        total,
        label: t('wallet.preview.remainingUses'),
      };
    }
    case 'coupon': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'coupon' }> | undefined;
      // WD-5: no configured usage limit → no meter ("0 / 1" would invent the 1).
      const total = positiveInt(cfg?.usageLimitPerCustomer);
      if (total == null) return null;
      return {
        filled: 0,
        total,
        label: t('wallet.preview.uses'),
      };
    }
    default:
      return null;
  }
}

function ProgressSlots({ filled, total, label, palette, shape = 'circle', stampColor, emptyGlyph, filledGlyph, columns }: {
  filled: number;
  total: number;
  label: string;
  palette: CardPalette;
  shape?: StampShape;
  stampColor?: string;
  emptyGlyph?: StampGlyph;
  filledGlyph?: StampGlyph;
  /** Column count from the configured `stampGridLayout`; rows grow to fit. */
  columns?: number;
}) {
  // Google's live Wallet API renders loyalty points as a numeric value and has
  // no per-slot shape control — the shape/colour configuration is honoured
  // here in the studio preview (both faces), while the issued passes carry the
  // platform-native slot rendering (the Google class keeps the numeric
  // `loyaltyPoints` label; the backend pass builder has no per-slot shape or
  // colour support).
  // `total` is a configured goal (resolveProgressMetric omits the meter when
  // there is none) — the grid never fabricates slots (WD-5).
  const slots = progressSlots(filled, total);
  return (
    <div className={CARD_SPACE.sm} data-testid="google-progress">
      <p className={`${CARD_TYPE_SCALE.xs} font-semibold uppercase tracking-wider`} style={{ color: palette.textMuted }}>
        {label}
      </p>
      <div
        className={columns ? 'grid items-center justify-items-center gap-1.5' : 'flex flex-wrap items-center gap-1.5'}
        style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
        role="img"
        aria-label={`${label}: ${filled} / ${total}`}
      >
        {slots.map((slot, index) => {
          const glyph = slot === 'filled' ? filledGlyph : emptyGlyph;
          if (glyph?.icon) {
            return (
              <IconRenderer
                key={`${slot}-${index}`}
                iconId={glyph.icon}
                outline={slot !== 'filled'}
                className="w-5 h-5"
                style={{ color: slot === 'filled' ? (stampColor || palette.accent) : palette.accentSoft, ...cropToStyle(glyph.crop) }}
              />
            );
          }
          return (
            <StampIcon
              key={`${slot}-${index}`}
              shape={shape}
              filled={slot === 'filled'}
              filledColor={stampColor || palette.accent}
              emptyColor={palette.accentSoft}
              className="w-5 h-5"
            />
          );
        })}
      </div>
    </div>
  );
}

function MessageChips({ messages, palette, label }: {
  messages: PreviewGoogleMessage[];
  palette: CardPalette;
  label: string;
}) {
  if (messages.length === 0) return null;
  return (
    <div className={`flex flex-col ${CARD_SPACE.sm}`} data-testid="google-messages" aria-label={label}>
      {messages.map((message, index) => (
        <div
          key={`${message.header}-${index}`}
          className={`${CARD_RADIUS.chip} px-3 py-2`}
          style={{ background: palette.accentSoft }}
        >
          <p className={`${CARD_TYPE_SCALE.xs} font-semibold uppercase tracking-wide`} style={{ color: palette.accent }}>
            {message.header}
          </p>
          <p className={`${CARD_TYPE_SCALE.sm} leading-snug mt-0.5 line-clamp-2`} style={{ color: palette.text }}>
            {message.body}
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * Props for the GoogleWalletCard component.
 */
interface GoogleWalletCardProps {
  /** Program form data */
  form: {
    name: string;
    description: string;
    background_color: string;
    text_color: string;
    central_background?: string;
    /** B.7.3 stamp-area colour ("fondo debajo de los sellos"). */
    stamp_area_background?: string;
    card_type: string;
    strip_image_url?: string;
    label_color?: string;
    accent_color?: string;
    barcode_message?: string;
    barcode_alt_text?: string;
  };
  /** Selected card type option */
  selectedType?: { value: string; icon: string };
  /** Logo image URL preview */
  logoPreview?: string | null;
  /** Strip image URL preview */
  stripPreview?: string | null;
  /** Selected barcode type */
  barcodeType: string;
  /** Customer name for the preview */
  customerName?: string;
  /** Wallet design state */
  walletDesign?: PreviewWalletDesign;
  /** Card type configuration */
  cardTypeConfig?: CardTypeConfig;
  /** Render inside a device frame (default true). Set false for a naked card. */
  deviceFrame?: boolean;
  /** Device stage width in px (used when `deviceFrame` is true). */
  deviceWidth?: number;
}

/**
 * @description Resolve the Google card surface and the text colours that sit
 * on it. The user's wallet_studio palette (`studioColors`) drives the face;
 * any custom surface (studio colour or `google.hexBackgroundColor`) also gets
 * contrast-derived text/label/accent colours via `ensureReadableText` so copy
 * is never illegible. Without a custom surface the design-system palette and
 * gradient are used untouched.
 * @param {string} cardType - Card type key
 * @param {string} [hexBackgroundColor] - Explicit Google hex background
 * @param {StudioPaletteColors} [studioColors] - User's wallet_studio palette
 * @returns {{ palette: CardPalette; surfaceStyle: React.CSSProperties }} Surface + palette
 */
function resolveGoogleSurface(
  cardType: string,
  hexBackgroundColor?: string,
  studioColors?: StudioPaletteColors,
  formColors?: { text_color?: string; label_color?: string; accent_color?: string },
) {
  const basePalette = getCardPalette(cardType);
  // Configured colour chain (Apple parity — resolveAppleFace's
  // `form.accent_color` fallback): the studio palette wins, then the program
  // form's channels, then the card-type palette. The studio seeds ARE the
  // palette defaults, so an untouched design resolves exactly as before.
  const fallbackText = formColors?.text_color || basePalette.text;
  const fallbackLabel = formColors?.label_color || formColors?.text_color || basePalette.textMuted;
  const fallbackAccent = formColors?.accent_color || basePalette.accent;
  const user = resolveReadableCardColors(studioColors, {
    text: fallbackText,
    label: fallbackLabel,
    accent: fallbackAccent,
  });
  const bg = hexBackgroundColor?.trim() || user?.background || undefined;
  // Longhand only: the `background` shorthand wipes `backgroundImage` when the
  // surface flips between flat and gradient across rerenders (React warned).
  const surfaceStyle: React.CSSProperties = bg
    ? { backgroundColor: bg, backgroundImage: 'none' }
    : { backgroundColor: basePalette.base, backgroundImage: basePalette.gradient };
  const palette: CardPalette =
    bg && isValidHex(bg)
      ? {
          ...basePalette,
          text: ensureReadableText(bg, user?.text ?? fallbackText),
          textMuted: ensureReadableText(bg, user?.label ?? fallbackLabel),
          accent: ensureReadableText(bg, user?.accent ?? fallbackAccent),
        }
      : {
          // No contrast-math surface (no bg, or non-hex): keep the base
          // palette, but still honour the configured channels — the same
          // fallback branch Apple's resolveAppleFace uses.
          ...basePalette,
          text: formColors?.text_color || basePalette.text,
          textMuted: fallbackLabel,
          accent: fallbackAccent,
        };
  return { palette, surfaceStyle };
}

/**
 * @description Google Wallet card preview with hero band, hero value and barcode.
 * @param {GoogleWalletCardProps} props - Component props
 * @returns JSX.Element
 */
export function GoogleWalletCard({
  form, selectedType, logoPreview, stripPreview, barcodeType, customerName, walletDesign, cardTypeConfig, deviceFrame = true, deviceWidth,
}: GoogleWalletCardProps) {
  const { t } = useI18n();
  const hexBackgroundColor = walletDesign?.google?.hexBackgroundColor || form.background_color || undefined;
  const { palette, surfaceStyle } = resolveGoogleSurface(form.card_type, hexBackgroundColor, walletDesign?.studioColors, form);
  const heroImage = walletDesign?.googleHeroImageUrl || stripPreview || form.strip_image_url;
  const logoImage = walletDesign?.googleProgramLogoUrl || logoPreview;
  const backgroundImage = walletDesign?.googleBackgroundUrl;
  const wideLogoImage = walletDesign?.googleWideLogoUrl;
  const imageModuleImage = walletDesign?.googleImageModuleUrl;
  const crops = walletDesign?.imageCrops;
  // Image-effects mirror: the face colour used for the baked scrims/fades.
  const faceColor = typeof surfaceStyle.backgroundColor === 'string' ? surfaceStyle.backgroundColor : palette.base;
  const darkFace = isDarkFace(faceColor);
  const logoPlate = useLogoGlassPlate(logoImage, faceColor);
  const wideLogoPlate = useLogoGlassPlate(wideLogoImage, faceColor);
  const auth = useOptionalAuth();
  const ctx = buildContext(form, cardTypeConfig, customerName, t, auth?.user?.tenant_name);
  const passKind = resolvePassKind(form.card_type, walletDesign?.google?.passType);
  const programName = walletDesign?.google?.programName || form.name || t('wallet.preview.programName');
  const rawMessages = walletDesign?.google?.messages ?? walletDesign?.googleAdvanced?.messages ?? [];
  // WD-5 blank rule + token parity (utils/design-slots.ts): message text
  // resolves exactly like field values, and a chip with neither header nor
  // body is omitted — the Google export omits the same module.
  const messages: PreviewGoogleMessage[] = rawMessages
    .map((m) => ({
      header: resolveLegacyTemplate(m.header ?? '', ctx),
      body: resolveLegacyTemplate(m.body ?? '', ctx),
    }))
    .filter((m) => m.header.trim() !== '' || m.body.trim() !== '');
  // WD-5: "first" primary field means the first one that RENDERS — blank
  // fields are omitted before the slot assigns (utils/design-slots.ts), exactly
  // as the export omits them.
  const heroField = firstNonBlankField(
    walletDesign?.googlePrimaryFieldCandidates ??
      (walletDesign?.googlePrimaryField ? [walletDesign.googlePrimaryField] : []),
    ctx,
  );
  const hero = resolveHeroMetric(
    form.card_type,
    cardTypeConfig,
    ctx,
    t,
    heroField,
  );
  // WD §7.1 ordering — shared with the Apple face (utils/design-slots.ts):
  // the pill is the design's OWN header field when its resolved value is
  // non-blank (the same field Apple's pill shows), else a status/offer derived
  // from the designer's config, else no pill at all. It never repeats the
  // card-type label sitting under the program name.
  const badgeCandidates =
    walletDesign?.googleHeaderBadgeCandidates ??
    (walletDesign?.googleHeaderBadge ? [walletDesign.googleHeaderBadge] : []);
  const pillField = badgeCandidates.find((f) => !isBlankField(f.value, ctx));
  const pill = resolvePillSlot(badgeCandidates, form.card_type, cardTypeConfig, ctx, t);

  // B.7.3 stamp-area colour ("fondo debajo de los sellos") on the progress
  // zone: falls back to the central background, and yields entirely to a
  // loaded background image ("si hay imagen cargada en artes, la imagen se
  // prioriza").
  const decorationBackground =
    form.card_type === 'stamp' && !backgroundImage
      ? form.stamp_area_background || form.central_background || ''
      : '';
  const progress = resolveProgressMetric(form.card_type, passKind, cardTypeConfig, t);

  const googleRows = walletDesign?.googleRows;
  // The hero and the pill already print the design's primary and header fields
  // (resolveHeroMetric over the first non-blank primary candidate,
  // resolvePillSlot over googleHeaderBadgeCandidates). Printing them again in
  // the detail rows shows the same value twice on the face — Apple renders each
  // field group in its own zone and never repeats. The pass payload keeps
  // every field in `rows` (Google's textModulesData is its only home there);
  // this is a preview-face concern only.
  const hiddenIds = new Set(
    [heroField?.id, pillField?.id].filter(
      (id): id is string => Boolean(id)
    )
  );
  const visibleRows = (googleRows ?? [])
    .map((row) => ({
      ...row,
      // WD-5 blank rule (utils/design-slots.ts): a row whose resolved value is
      // blank is omitted — exactly what the Google export omits.
      items: row.items.filter((item) => !hiddenIds.has(item.id) && !isBlankField(item.value, ctx)),
    }))
    .filter((row) => row.items.length > 0);
  const hasCustomRows = visibleRows.length > 0;

  /**
   * Derived rows for a design the business has not personalised.
   *
   * WD-5: a row appears only when the value is designer input or real system
   * data. No sample codes ("REF-XXXX"), no fabricated figures ("$0.00", "5%"),
   * no invented tiers ("Bronze"), no hardcoded dates ("31/12/2025"), and the
   * label must mean exactly the number shown — a minimum purchase is not a
   * balance ("Saldo") and a bundle size is not remaining uses.
   *
   * WD §7.1 slot ownership: the rows never repeat what another slot owns —
   * the hero metric (stamp count, rate, offer, tier %, code, bundle size),
   * the pill (referral count), the title (program name / card name) or the
   * description block. A metric printed twice is the "overlap" this face is
   * graded on.
   */
  function buildDefaultRows(cardType: string, config: CardTypeConfig | undefined): Array<{ label: string; value: string }> {
    const rows: Array<{ label: string; value: string }> = [
      // WD-5: a member row only when a real customer is named — never an
      // invented "Cliente".
      ...(customerName ? [{ label: t('wallet.preview.member'), value: customerName }] : []),
    ];
    switch (cardType) {
      case 'stamp': {
        const cfg = config as Extract<CardTypeConfig, { cardType: 'stamp' }> | undefined;
        // The stamp metric is the hero's job (WD §7.1) — never repeated here.
        if (cfg?.rewardDescription?.trim()) {
          rows.push({ label: t('wallet.preview.reward'), value: cfg.rewardDescription });
        }
        break;
      }
      case 'cashback': {
        const cfg = config as Extract<CardTypeConfig, { cardType: 'cashback' }> | undefined;
        // The rate is the hero's job (WD §7.1) — never repeated here.
        // `minimumPurchase` is a threshold, not a balance — label it as one.
        const minPurchase = cfg?.minimumPurchase ?? 0;
        if (minPurchase > 0) {
          rows.push({ label: t('wallet.preview.minimumPurchase'), value: `${t('wallet.studio.currency.symbol')}${minPurchase.toFixed(2)}` });
        }
        break;
      }
      case 'coupon': {
        const cfg = config as Extract<CardTypeConfig, { cardType: 'coupon' }> | undefined;
        // The offer value is the hero's job (WD §7.1) — never repeated here.
        if (cfg?.usageLimitPerCustomer != null) {
          rows.push({ label: t('wallet.preview.uses'), value: `0 / ${cfg.usageLimitPerCustomer}` });
        }
        // Only a real configured end date — never a hardcoded calendar date.
        if (cfg?.couponEndDate) {
          rows.push({ label: t('wallet.preview.validUntil'), value: cfg.couponEndDate });
        }
        // Terms = the description block rendered under the rows — never twice.
        break;
      }
      case 'vip_membership': {
        // The membership name is the hero's job (WD §7.1) — never repeated here.
        break;
      }
      case 'referral_pass': {
        const cfg = config as Extract<CardTypeConfig, { cardType: 'referral_pass' }> | undefined;
        // The customer's code is the hero's job and the count is the pill's —
        // neither is repeated here (WD §7.1).
        if (cfg?.referrerReward?.trim()) {
          rows.push({ label: t('wallet.preview.reward'), value: cfg.referrerReward });
        }
        break;
      }
      case 'discount': {
        const firstTier = (config as Extract<CardTypeConfig, { cardType: 'discount' }>)?.tiers?.[0];
        // The current discount is the hero's job (WD §7.1) — never repeated here.
        if (firstTier?.tierName?.trim()) {
          rows.push({ label: t('wallet.preview.tier'), value: firstTier.tierName });
        }
        break;
      }
      case 'gift_certificate': {
        const denoms = (config as Extract<CardTypeConfig, { cardType: 'gift_certificate' }>)?.denominations ?? [];
        // Denominations are the card's face-value OPTIONS — the label names
        // them as exactly what they are (WD-5), never as a balance or value.
        if (denoms.length > 0) {
          rows.push({
            label: t('wallet.preview.denominations'),
            value: denoms.map((d) => `${t('wallet.studio.currency.symbol')}${d.toFixed(2)}`).join(' · '),
          });
        }
        break;
      }
      case 'affiliate': {
        // The affiliate's code is the hero's job and the program name is the
        // title — neither is repeated here (WD §7.1).
        break;
      }
      case 'corporate_discount': {
        const cfg = config as Extract<CardTypeConfig, { cardType: 'corporate_discount' }> | undefined;
        // The corporate rate is the hero's job (WD §7.1) — never repeated here.
        if (cfg?.companyName?.trim()) {
          rows.push({ label: t('wallet.preview.company'), value: cfg.companyName });
        }
        break;
      }
      case 'multipass': {
        // `bundleSize` is the hero's job (WD §7.1) — never repeated here.
        break;
      }
    }
    return rows;
  }
  const defaultRows = buildDefaultRows(form.card_type, cardTypeConfig);

  return (
    <Pixel7Frame chrome={deviceFrame} width={deviceWidth}>
      <div
        className={`${CARD_RADIUS.google} overflow-hidden flex flex-col ${CARD_SHADOW.card} relative`}
        style={{
          ...surfaceStyle,
          // Google Wallet pass surface 1032×660 hero band (image_effects.py binding).
          // Preview uses scaled real ratio: 360px wide (≈ 0.35×). The pass hugs
          // its content (mockup anatomy) — no phone-screen stretch.
          ...(deviceFrame
            ? { width: '100%', height: 'auto' }
            : {
                width: 360,
                maxWidth: '100%',
                minHeight: 480,
                height: 'auto',
                boxShadow: '0 16px 48px -12px rgba(0,0,0,0.5)',
              }),
        }}
        data-testid="google-wallet-card"
      >
        {backgroundImage && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 0 }} aria-hidden>
            <img
              src={backgroundImage}
              alt=""
              className="w-full h-full object-cover"
              style={applyCropStyle({ crop: crops?.background })}
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
            {/* Image-effects mirror (§2.1 background): darken pass + face scrim */}
            <div className="absolute inset-0" style={darkenOverlayCss()} />
            <div className="absolute inset-0" style={{ backgroundImage: scrimOverlayCss(faceColor) }} />
          </div>
        )}

        <div className={`relative z-10 flex flex-col ${CARD_SPACE.sm}`}>
          {/* Hero band — full-bleed top module (Google Wallet anatomy), flush to
              the card edges. With no hero image there is no band at all: the
              palette face IS the canvas (no floating gradient blob). */}
          {heroImage && (
            <div className="relative w-full shrink-0 overflow-hidden" data-testid="google-hero-image">
              {/* Hero band pinned to the engine's canonical role size
                  (1032×660 — ROLE_SIZES/"hero"): the strip upload is treated
                  to that box before it reaches Google, so the preview frames
                  the art exactly as the built pass ships it. */}
              <div className="relative w-full overflow-hidden" style={{ aspectRatio: '1032/660' }}>
                <img
                  src={heroImage}
                  alt={t('wallet.studio.images.hero')}
                  className="absolute inset-0 w-full h-full object-cover"
                  style={cropToStyle(crops?.heroImage ?? crops?.strip)}
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
                {/* Image-effects mirror (§2.1 hero): bottom 18% fade to hexBackgroundColor */}
                <div className="absolute inset-0" style={{ backgroundImage: heroFadeCss(faceColor) }} aria-hidden />
                <div className={`absolute inset-0 ${CARD_CHROME.gloss}`} aria-hidden />
              </div>

              {/* Logo chip overlapping the hero band bottom-left (Google anatomy) */}
              <div className="absolute left-4 -bottom-5 z-10">
                <div
                  className={`w-12 h-12 rounded-full overflow-hidden ${CARD_CHROME.logoRing} shadow-lg flex items-center justify-center`}
                  style={logoPlate ? glassPlateCss(darkFace) : { background: palette.glass }}
                >
                  {logoImage ? (
                    <img
                      src={logoImage}
                      alt={t('wallet.studio.images.logo')}
                      className="w-full h-full object-cover"
                      style={cropToStyle(crops?.logo)}
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <CardTypeIcon icon={selectedType?.icon || 'stamp'} className="w-6 h-6" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Program header (mockup anatomy: logo chip + brand + type + pill) */}
          <div className={`shrink-0 flex items-center gap-2.5 ${heroImage ? 'pt-7 px-4' : 'pt-4 px-4'}`}>
            {!heroImage && (
              <div
                className={`shrink-0 w-11 h-11 rounded-full overflow-hidden ${CARD_CHROME.logoRing} shadow flex items-center justify-center`}
                style={logoPlate ? glassPlateCss(darkFace) : { background: palette.glass }}
              >
                {logoImage ? (
                  <img
                    src={logoImage}
                    alt={t('wallet.studio.images.logo')}
                    className="w-full h-full object-cover"
                    style={cropToStyle(crops?.logo)}
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <CardTypeIcon icon={selectedType?.icon || 'stamp'} className="w-5 h-5" />
                  </div>
                )}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className={`${CARD_TYPE_SCALE.lg} font-bold leading-tight line-clamp-2 break-words`} style={{ color: palette.text }}>
                {programName}
              </p>
              <p className={`${CARD_TYPE_SCALE.xs} font-semibold uppercase tracking-wider line-clamp-2 break-words`} style={{ color: palette.textMuted }}>
                {t(CARD_TYPE_LABEL_KEYS[selectedType?.value ?? form.card_type]?.labelKey ?? 'wallet.preview.loyaltyProgram')}
              </p>
            </div>
            {pill && (
              <span
                data-testid="google-header-badge"
                className={`shrink-0 max-w-[42%] ${CARD_TYPE_SCALE.xs} font-black uppercase tracking-wider leading-none rounded-full px-2.5 py-1.5 line-clamp-2 break-words`}
                style={{ backgroundColor: palette.accent, color: autoForeground(palette.accent) }}
              >
                {pill.value}
              </span>
            )}
          </div>

          {/* Hero metric (mockup anatomy: big metric + small caps label).
              Omitted entirely when the design supplies no real value — an
              invented hero is worse than none (WD-5). */}
          {hero && (
            <div className="text-center shrink-0 px-4 pt-1" data-testid="google-hero-value">
              <p className={`${CARD_TYPE_SCALE.xl} font-extrabold leading-none`} style={{ color: palette.text }}>
                {hero.value}
              </p>
              <p className={`${CARD_TYPE_SCALE.xs} font-semibold uppercase tracking-wider mt-1.5`} style={{ color: palette.accent }}>
                {hero.label}
              </p>
            </div>
          )}

          {/* Progress meter = card-type decoration zone. Same contract as
              Apple's `apple-decoration` (AppleWalletPreview): the stamp/progress
              grid is what Google Wallet surfaces as structured loyalty points —
              shapes and filled cells are honoured here in the studio preview. */}
          <div
            className="shrink-0 mx-4"
            data-testid="google-decoration"
            style={decorationBackground ? { backgroundColor: decorationBackground, borderRadius: 12, padding: '8px 10px' } : undefined}
          >
            {progress && (
              <ProgressSlots
                filled={progress.filled}
                total={progress.total}
                label={progress.label}
                palette={palette}
                shape={progress.shape}
                stampColor={progress.stampColor}
                emptyGlyph={progress.emptyGlyph}
                filledGlyph={progress.filledGlyph}
                columns={progress.columns}
              />
            )}
          </div>

          {/* Message chips (Google Wallet `addMessage` / pass messages) */}
          <div className="mx-4">
            <MessageChips messages={messages} palette={palette} label={t('wallet.preview.messages')} />
          </div>

          {/* Wide logo */}
          {wideLogoImage && (
            <div className="shrink-0 mx-4">
              <div
                className={`w-full h-10 ${CARD_RADIUS.chip} overflow-hidden border border-white/15`}
                style={wideLogoPlate ? glassPlateCss(darkFace) : undefined}
              >
                <img
                  src={wideLogoImage}
                  alt={t('wallet.studio.images.wideLogo')}
                  className="w-full h-full object-contain"
                  style={cropToStyle(crops?.wideLogo)}
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              </div>
            </div>
          )}

          {/* Info fields — 2-column Material grid */}
          <div
            className="shrink-0 mx-4"
            data-testid="google-fields"
            style={form.central_background
              ? { background: form.central_background, borderRadius: 12, padding: '8px 10px' }
              : undefined}
          >
            {hasCustomRows ? (
              <div className={CARD_SPACE.sm}>
                {visibleRows.map((row, rIdx) => (
                  <div key={row.id}>
                    <div
                      className={`grid ${CARD_SPACE.sm} py-1`}
                      style={{ gridTemplateColumns: `repeat(${row.type === 'oneItem' ? 1 : row.type === 'twoItems' ? 2 : 3}, minmax(0, 1fr))` }}
                    >
                      {row.items.map((item) => (
                        <div key={item.id} className="min-w-0">
                          <p className={`${CARD_TYPE_SCALE.xs} font-semibold uppercase tracking-wider leading-none`} style={{ color: palette.textMuted }}>
                            {item.displayName || item.label || t('wallet.studio.fields.label')}
                          </p>
                          <p className={`${CARD_TYPE_SCALE.sm} font-semibold leading-snug mt-1 line-clamp-2`} style={{ color: palette.text }}>
                            {/* WD-5: blank items are filtered out above, so every
                                surviving value is real — no sample fallback. */}
                            {resolveFieldDisplay(item.value, item.dataType, ctx)}
                          </p>
                        </div>
                      ))}
                    </div>
                    {rIdx < visibleRows.length - 1 && <div className="h-px bg-white/15" />}
                  </div>
                ))}
              </div>
            ) : (
              <div className={`grid grid-cols-2 ${CARD_SPACE.sm}`}>
                {defaultRows.map((row, i) => (
                  <div key={`${row.label}-${i}`} className="min-w-0">
                    <p className={`${CARD_TYPE_SCALE.xs} font-semibold uppercase tracking-wider leading-none`} style={{ color: palette.textMuted }}>
                      {row.label}
                    </p>
                    <p className={`${CARD_TYPE_SCALE.sm} font-semibold leading-snug mt-1 line-clamp-2`} style={{ color: palette.text }}>
                      {row.value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {form.description && (
              <p className={`${CARD_TYPE_SCALE.sm} leading-snug mt-2 line-clamp-2`} style={{ color: palette.textMuted }}>
                {form.description}
              </p>
            )}
          </div>

          {/* Image module */}
          {imageModuleImage && (
            <div className="shrink-0 mx-4">
              <div className={`w-full ${CARD_RADIUS.plate} overflow-hidden border border-white/15`}>
                <img
                  src={imageModuleImage}
                  alt={t('wallet.studio.images.imageModule')}
                  className="w-full h-auto object-cover"
                  style={{ ...cropToStyle(crops?.imageModule), ...detailChromeCss(darkFace) }}
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              </div>
            </div>
          )}

          {/* Footer (mockup anatomy): hairline + compact barcode chip */}
          <div className="shrink-0 px-4 pt-2 pb-4">
            <div className="h-px w-full mb-2.5" style={{ background: `${palette.text}22` }} aria-hidden />
            <div className="flex items-end justify-between gap-3">
              <div className="flex-1 min-w-0">
                {(form.barcode_alt_text || form.barcode_message) && (
                  <p className={`${CARD_TYPE_SCALE.xs} font-mono tracking-wider leading-tight`} style={{ color: palette.textMuted }}>
                    {form.barcode_alt_text || form.barcode_message}
                  </p>
                )}
              </div>
              <div className="shrink-0 flex flex-col items-center gap-1" data-testid="google-barcode">
                <div className={`${CARD_RADIUS.chip} bg-white px-2.5 py-2 shadow-lg`}>
                  <BarcodeSvg
                    type={barcodeType}
                    size={barcodeType === 'code_128' || barcodeType === 'pdf417' ? 60 : 34}
                    message={form.barcode_message}
                  />
                </div>
                {/* B.7.4: branding line directly below the QR/barcode */}
                <span className={`${CARD_TYPE_SCALE.xs} font-medium tracking-wide text-zinc-500`} data-testid="powered-by-loyallia">
                  {t('wallet.preview.poweredBy')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Pixel7Frame>
  );
}

/* ── Google Wallet Back / Details View ─────────────────────────────── */

interface GoogleWalletBackCardProps {
  form: {
    name: string;
    description: string;
    background_color: string;
    text_color: string;
    card_type: string;
  };
  logoPreview?: string | null;
  walletDesign?: PreviewWalletDesign;
  cardTypeConfig?: CardTypeConfig;
  backFields?: Array<{ label: string; value: string }>;
  backLinks?: Array<{ type: string; url: string; label: string }>;
  /** Google info module rows (infoModuleData.labelValueRows) — INF-03. */
  infoModule?: InfoModuleData;
  deviceWidth?: number;
}

export function GoogleWalletBackCard({
  form, logoPreview, walletDesign, backFields, backLinks, infoModule, deviceWidth, deviceFrame = true,
}: GoogleWalletBackCardProps & { deviceFrame?: boolean }) {
  const { t } = useI18n();
  const hexBackgroundColor = walletDesign?.google?.hexBackgroundColor || form.background_color || undefined;
  const { palette, surfaceStyle } = resolveGoogleSurface(form.card_type, hexBackgroundColor, walletDesign?.studioColors, form);
  const logoImage = walletDesign?.googleProgramLogoUrl || logoPreview;
  // Image-effects mirror (§2.1 logo): glass plate behind low-contrast marks.
  const backFaceColor = typeof surfaceStyle.backgroundColor === 'string' ? surfaceStyle.backgroundColor : palette.base;
  const backDarkFace = isDarkFace(backFaceColor);
  const backLogoPlate = useLogoGlassPlate(logoImage, backFaceColor);

  return (
    <Pixel7Frame chrome={deviceFrame} width={deviceWidth}>
      <div
        className={`${CARD_RADIUS.google} overflow-hidden flex flex-col ${CARD_SHADOW.card} h-full`}
        style={{
          ...surfaceStyle,
          ...(deviceFrame
            ? {}
            : {
                width: 360,
                maxWidth: '100%',
                minHeight: 480,
                height: 'auto',
                boxShadow: '0 16px 48px -12px rgba(0,0,0,0.5)',
              }),
        }}
        data-testid="google-wallet-back-card"
      >
        {/* Header bar */}
        <div className={`px-4 py-3 flex items-center gap-2 shrink-0 border-b border-white/15 ${CARD_CHROME.headerGlass}`}>
          <svg className="w-4 h-4" style={{ color: palette.textMuted }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span className={`${CARD_TYPE_SCALE.md} font-semibold`} style={{ color: palette.text }}>
            {t('wallet.preview.details')}
          </span>
        </div>

        {/* Logo + name */}
        <div className="px-4 py-3 flex items-center gap-3 shrink-0 border-b border-white/15">
          <div
            className={`w-12 h-12 ${CARD_RADIUS.chip} overflow-hidden ${CARD_CHROME.logoRing} flex-shrink-0 flex items-center justify-center`}
            style={backLogoPlate ? glassPlateCss(backDarkFace) : { background: palette.glass }}
          >
            {logoImage ? (
              <img
                src={logoImage}
                alt={t('wallet.studio.images.logo')}
                className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            ) : (
              <span className={`${CARD_TYPE_SCALE.md} font-bold`} style={{ color: palette.text }}>
                {form.name?.charAt(0) || 'L'}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className={`${CARD_TYPE_SCALE.md} font-bold leading-tight line-clamp-2`} style={{ color: palette.text }}>
              {form.name || t('wallet.preview.programName')}
            </p>
            <p className={`${CARD_TYPE_SCALE.xs} font-semibold uppercase tracking-wider mt-0.5`} style={{ color: palette.textMuted }}>
              {t('wallet.preview.loyaltyProgram')}
            </p>
          </div>
        </div>

        {/* Details content */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {/* Info module (infoModuleData labelValueRows) — INF-03 */}
          {infoModule && infoModule.rows.length > 0 && (
            <div className="mb-4" data-testid="google-info-module">
              <p className={`${CARD_TYPE_SCALE.xs} font-bold uppercase tracking-wider mb-2`} style={{ color: palette.textMuted }}>
                {t('wallet.preview.info')}
              </p>
              <div className="space-y-2">
                {infoModule.rows.map((row, i) => (
                  <div key={i} className="grid grid-cols-2 gap-3">
                    {row.columns.map((col, j) => (
                      <div key={j} className="min-w-0">
                        <p className={`${CARD_TYPE_SCALE.xs} uppercase tracking-wider break-words`} style={{ color: palette.textMuted }}>
                          {col.label}
                        </p>
                        <p className={`${CARD_TYPE_SCALE.sm} leading-snug whitespace-pre-wrap break-words`} style={{ color: palette.text }}>
                          {col.value}
                        </p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              {infoModule.showLastUpdateTime && (
                <p className={`${CARD_TYPE_SCALE.xs} mt-3`} style={{ color: palette.textMuted }} data-testid="google-info-module-updated">
                  {t('wallet.preview.lastUpdatedAt', { date: new Date().toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' }) })}
                </p>
              )}
            </div>
          )}
          {backFields && backFields.some((f) => (f.value ?? '').trim() !== '') ? (
            <div className="space-y-4">
              {backFields.filter((f) => (f.value ?? '').trim() !== '').map((field, i) => (
                <div key={`${field.label}-${i}`}>
                  <div className="h-px bg-white/15 mb-3" />
                  <p className={`${CARD_TYPE_SCALE.xs} font-bold uppercase tracking-wider mb-1`} style={{ color: palette.textMuted }}>
                    {field.label}
                  </p>
                  <p className={`${CARD_TYPE_SCALE.sm} leading-relaxed whitespace-pre-wrap break-words`} style={{ color: palette.text }}>
                    {field.value}
                  </p>
                </div>
              ))}
            </div>
          ) : (!infoModule || infoModule.rows.length === 0) ? (
            <div className="h-full flex items-center justify-center text-center">
              <p className={`${CARD_TYPE_SCALE.sm}`} style={{ color: palette.textMuted }}>
                {t('wallet.preview.noBackFields')}
              </p>
            </div>
          ) : null}

          {visibleBackLinks(backLinks).length > 0 && (
            <>
              <div className="h-px bg-white/15 my-4" />
              <p className={`${CARD_TYPE_SCALE.xs} font-bold uppercase tracking-wider mb-2`} style={{ color: palette.textMuted }}>
                {t('wallet.preview.links')}
              </p>
              <div className={CARD_SPACE.sm}>
                {visibleBackLinks(backLinks).map((link, i) => (
                  <a
                    key={`${link.url}-${i}`}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex items-center gap-2 px-3 py-2 ${CARD_RADIUS.chip} border border-white/15 ${CARD_TYPE_SCALE.sm}`}
                    style={{ background: palette.accentSoft, color: palette.text }}
                  >
                    <span style={{ color: palette.accent }}>{getLinkIcon(link.type)}</span>
                    <span className="line-clamp-2">{link.label || link.url}</span>
                  </a>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Gesture nav pill */}
        <div className="flex justify-center pb-3 pt-1 shrink-0">
          <div className="w-28 h-[3px] bg-white rounded-full" />
        </div>
      </div>
    </Pixel7Frame>
  );
}

function getLinkIcon(type: string): React.ReactNode {
  const cls = 'w-3.5 h-3.5';
  switch (type) {
    case 'website':
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" /><path d="M2 12h20" /></svg>;
    case 'phone':
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" /></svg>;
    case 'email':
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></svg>;
    case 'instagram':
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect width="20" height="20" x="2" y="2" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" /></svg>;
    case 'facebook':
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>;
    default:
      return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>;
  }
}

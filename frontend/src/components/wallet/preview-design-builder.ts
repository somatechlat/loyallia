/**
 * Maps WalletPassStudioState → PreviewWalletDesign for Apple/Google previews.
 * Shared by StudioCanvas, TemplatePreviewModal, and program card preview.
 */

import type { WalletPassStudioState, BarcodeFormat } from '@/components/wallet/types/unified-state';
import { getStudioSeedColors } from '@/components/wallet/design-system';
import { mapFieldsToApple, mapFieldsToGoogleRows, mapFieldsToPrimaryHeroCandidates, mapFieldsToHeaderBadge, mapFieldsToHeaderBadgeCandidates } from '@/components/wallet/utils/field-mappers';

type TextAlignment =
  | 'PKTextAlignmentLeft'
  | 'PKTextAlignmentCenter'
  | 'PKTextAlignmentRight'
  | 'PKTextAlignmentNatural';

export function mapBarcodeFormat(format: BarcodeFormat): string {
  const mapping: Record<BarcodeFormat, string> = {
    QR_CODE: 'qr_code',
    AZTEC: 'aztec',
    PDF417: 'pdf417',
    CODE128: 'code_128',
    CODE39: 'code_39',
    CODABAR: 'codabar',
    EAN13: 'ean_13',
    ITF: 'interleaved_2_of_5',
    DATA_MATRIX: 'data_matrix',
  };
  return mapping[format] ?? 'qr_code';
}

/**
 * True while the face colours are still the card-type palette seed
 * (see `getStudioSeedColors`). Untouched colours mean the user has not chosen
 * a surface, so previews paint the full palette gradient; a customised colour
 * set becomes the explicit flat surface instead. Only the face channels
 * decide this — the decoration channels (`centralBackground`,
 * `stampAreaBackground`) never affect the face.
 */
function isUntouchedFace(
  colors: WalletPassStudioState['colors'],
  paletteKey: string | undefined,
): boolean {
  const seed = getStudioSeedColors(paletteKey);
  return (
    colors.background === seed.background &&
    colors.foreground === seed.foreground &&
    colors.label === seed.label &&
    colors.accent === seed.accent
  );
}

/**
 * The colour channels every preview builder must ship, in one place so the
 * studio, the review step and the template modal can never diverge.
 *
 * - `studioColors` is emitted only once the face colours are customised; an
 *   untouched seed lets the previews paint the full card-type palette
 *   gradient instead of a flat surface.
 * - `googleHexBackground` mirrors the same rule for the Google surface
 *   (`''` = no explicit surface → palette gradient), honouring an explicit
 *   `google.hexBackgroundColor` first.
 */
export function resolvePreviewColorChannels(
  colors: WalletPassStudioState['colors'],
  paletteKey: string | undefined,
  googleHexBackgroundColor: string,
): {
  studioColors:
    | {
        background: string;
        foreground: string;
        label: string;
        accent: string;
      }
    | undefined;
  googleHexBackground: string;
} {
  const untouchedFace = isUntouchedFace(colors, paletteKey);
  return {
    studioColors: untouchedFace
      ? undefined
      : {
          background: colors.background,
          foreground: colors.foreground,
          label: colors.label,
          accent: colors.accent,
        },
    googleHexBackground:
      googleHexBackgroundColor || (untouchedFace ? '' : colors.background),
  };
}

export function buildWalletDesignFromState(state: WalletPassStudioState) {
  // Hero parity: the Google face's big value must be the SAME field the Apple
  // hero shows (the design's first non-blank primary field, WD-5 blank rule),
  // never a divergent derived metric (see mapFieldsToPrimaryHeroCandidates).
  // `primaryHero` is only the raw first candidate (legacy fallback prop); the
  // previews resolve the actual hero from the candidate list + firstNonBlankField.
  const primaryHeroCandidates = mapFieldsToPrimaryHeroCandidates(state.fields, 'google');
  const primaryHero = primaryHeroCandidates[0];
  // Pill parity: the badge resolves from the same first non-blank header-group
  // field on both platforms (resolvePillSlot over the candidate list below),
  // falling back to the derived cardTypeConfig badge. `headerBadge` keeps the
  // pinned legacy shape (raw first candidate) for older consumers.
  const headerBadge = mapFieldsToHeaderBadge(state.fields, 'google');
  const appleFields = mapFieldsToApple(state.fields);
  // The additive mapper: custom fields keep their dynamic text-module rows.
  // The strict mapFieldsToGoogle silently dropped them — a preview that hides
  // user-entered data is the exact WD-5 failure this builder exists to prevent.
  const googleRows = mapFieldsToGoogleRows(state.fields);
  const colorChannels = resolvePreviewColorChannels(
    state.colors,
    state.cardType,
    state.google.hexBackgroundColor,
  );

  const mapField = (f: {
    key: string;
    label: string;
    value: string;
    changeMessage?: string;
    textAlignment?: string;
    attributedValue?: string;
  }) => ({
    key: f.key,
    label: f.label,
    value: f.value,
    changeMessage: f.changeMessage,
    textAlignment: f.textAlignment as TextAlignment,
    attributedValue: f.attributedValue,
  });

  return {
    provider: state.ui.platformView === 'google' ? 'google' : 'apple',
    appleLogoUrl: state.images.logo?.url ?? '',
    appleLogo2xUrl: state.images.logo2x?.url ?? '',
    appleStripUrl: state.images.strip?.url ?? '',
    appleStrip2xUrl: state.images.strip2x?.url ?? '',
    appleThumbnailUrl: state.images.thumbnail?.url ?? '',
    appleThumbnail2xUrl: state.images.thumbnail2x?.url ?? '',
    appleIconUrl: state.images.icon?.url ?? '',
    appleIcon2xUrl: state.images.icon2x?.url ?? '',
    appleBackgroundUrl: state.images.background?.url ?? '',
    googleProgramLogoUrl: state.images.logo?.url ?? '',
    googleHeroImageUrl: state.images.heroImage?.url ?? state.images.strip?.url ?? '',
    googleWideLogoUrl: state.images.wideLogo?.url ?? '',
    googleImageModuleUrl: state.images.imageModule?.url ?? '',
    googleBackgroundUrl: state.images.background?.url ?? '',
    imageCrops: {
      logo: state.images.logo?.crop,
      strip: state.images.strip?.crop,
      thumbnail: state.images.thumbnail?.crop,
      icon: state.images.icon?.crop,
      background: state.images.background?.crop,
      heroImage: state.images.heroImage?.crop ?? state.images.strip?.crop,
      wideLogo: state.images.wideLogo?.crop,
      imageModule: state.images.imageModule?.crop,
    },
    appleFields: {
      headerFields: appleFields.headerFields.map(mapField),
      primaryFields: appleFields.primaryFields.map(mapField),
      secondaryFields: appleFields.secondaryFields.map(mapField),
      auxiliaryFields: appleFields.auxiliaryFields.map(mapField),
      backFields: appleFields.backFields.map(mapField),
    },
    googleRows: googleRows.map((row) => ({
      id: row.id,
      type: row.type,
      items: row.items.map((item) => ({
        id: item.id,
        fieldPath: item.fieldPath,
        label: item.label,
        displayName: item.displayName,
        value: item.value,
        dataType: item.dataType,
      })),
    })),
    googlePrimaryField: primaryHero,
    googlePrimaryFieldCandidates: primaryHeroCandidates,
    googleHeaderBadge: headerBadge,
    // The pill's candidate list (first non-blank wins — WD-5), so the Google
    // and Apple faces badge the card with the same field whenever the field's
    // platform visibility flags agree (each list is filtered per platform).
    googleHeaderBadgeCandidates: mapFieldsToHeaderBadgeCandidates(state.fields, 'google'),
    // Palette channel consumed by the Apple face (resolveAppleFace) and the
    // Google surface text/label colours — see resolvePreviewColorChannels.
    studioColors: colorChannels.studioColors,
    // Per-card-type decoration (stamp grid, coupon layout, VIP styling) so the
    // review preview renders the configured layout instead of factory defaults.
    cardTypeConfig: state.cardTypeConfig,
    google: {
      passType: state.google.passType,
      programName: state.google.programName || state.name,
      hexBackgroundColor: colorChannels.googleHexBackground,
      messages: state.google.messages.map((m: { header: string; body: string }) => ({
        header: m.header,
        body: m.body,
      })),
    },
    googleAdvanced: {
      reviewStatus: state.google.reviewStatus,
      allowMultipleUsers: state.google.allowMultipleUsers,
      homepageUri: state.google.homepageUri ?? '',
      helpUri: state.google.helpUri ?? '',
      linksModuleUris: [],
      messages: state.google.messages.map((m: { header: string; body: string }) => ({
        header: m.header,
        body: m.body,
      })),
      notifyPreference: state.google.notifyPreference,
    },
  };
}

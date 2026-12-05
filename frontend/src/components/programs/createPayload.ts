/**
 * @description Program-create payload assembly shared by the wizard's full
 * submit and the "save as draft" path from the config step. Both paths must
 * persist the exact same shape so a draft resumed later keeps its design,
 * enrollment fields and type config.
 */
import { buildWalletDesignMetadata } from '@/components/wallet/serialization';
import { ensurePersistedFormFields } from '@/components/enroll/enrollFormFields';
import { normalizeCreditExpiryMeta } from '@/lib/credit-expiry';
import { CARD_TYPE_LABEL_KEYS } from '@/components/programs/constants';
import type { WalletPassStudioState } from '@/components/wallet/types/unified-state';

/** Translation function shape (matches `useI18n().t`). */
export type CreateTranslateFn = (key: string, vars?: Record<string, string | number>) => string;

/** Wizard form state consumed by the create payload. */
export interface ProgramCreateForm {
  name: string;
  internal_name: string;
  card_type: string;
  description: string;
  background_color: string;
  text_color: string;
  logo_url: string;
  strip_image_url: string;
  icon_url: string;
  barcode_type: string;
  locations: Array<{ lat: number; lng: number; name: string }>;
}

/** Result of assembling the create payload. */
export interface ProgramCreatePayloadResult {
  /** POST body for `programsApi.create`. */
  payload: Record<string, unknown>;
  /** CPN-05 display name stored on the program ("Type — Name"). */
  displayName: string;
}

/**
 * @description Build the `programsApi.create` body from wizard state. The
 * stored program name follows the CPN-05 convention (type label + typed name);
 * all designer images are mapped to the legacy program fields so passes and the
 * enrollment portal keep working.
 * @param {Object} args - Form, metadata, wallet design state and translate fn.
 * @returns {ProgramCreatePayloadResult} Create body and the stored display name.
 */
export function buildProgramCreatePayload(args: {
  form: ProgramCreateForm;
  meta: Record<string, unknown>;
  walletDesign: WalletPassStudioState;
  t: CreateTranslateFn;
}): ProgramCreatePayloadResult {
  const { form, meta, walletDesign, t } = args;
  const walletMetadata = buildWalletDesignMetadata(walletDesign);
  // Map designer images to legacy fields for backward compat. Only strip
  // blob:/data: URLs that were never uploaded to storage — permanent URLs
  // (/assets/..., https://...) are preserved as-is.
  const clean = (url: string) => (url.startsWith('blob:') || url.startsWith('data:') ? '' : url);
  // heroImage is a legacy alias for strip.
  const stripUrl = walletDesign.images.strip?.url || walletDesign.images.heroImage?.url || '';
  // Prepend the card type label to the program name (CPN-05 convention).
  const typeLabel = t(CARD_TYPE_LABEL_KEYS[form.card_type]?.labelKey ?? 'programs.cardTypes.stamp');
  const displayName = t('programs.new.namePattern', { type: typeLabel, name: form.name });
  return {
    displayName,
    payload: {
      ...form,
      name: displayName,
      logo_url: clean(walletDesign.images.logo?.url ?? ''),
      strip_image_url: clean(stripUrl),
      icon_url: clean(walletDesign.images.icon?.url ?? ''),
      metadata: {
        ...meta,
        // CBK-01: persist the explicit credit-expiry mode next to the legacy
        // days field (legacy rows without a mode keep working via days mapping).
        ...(form.card_type === 'cashback' ? normalizeCreditExpiryMeta(meta) : {}),
        // R9a: always persist form_fields (defaults when the user accepted them).
        form_fields: ensurePersistedFormFields(meta, (key: string) => t(key)),
        ...walletMetadata,
      },
    },
  };
}

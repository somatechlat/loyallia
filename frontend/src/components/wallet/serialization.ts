import type { WalletPassStudioState, CardType, Industry } from '@/components/wallet/types/unified-state';
import type { UnifiedField } from '@/components/wallet/types/unified-field';
import type { BackField } from '@/components/wallet/types/back-content';
import { DEFAULT_BARCODE } from '@/components/wallet/constants';
import { getStudioSeedColors } from '@/components/wallet/design-system';
import { getDefaultCardTypeConfig, STAMPS_REQUIRED_MAX, type CashbackCardConfig, type CouponCardConfig, type StampCardConfig } from '@/components/wallet/types/card-type-config';
import {
  getDefaultProgramNotifications,
  parseProgramNotifications,
  exportProgramNotifications,
} from '@/components/wallet/types/wallet-settings';
import { migrateLegacyTokens } from '@/components/wallet/types/pass-schema';
import { ensureWalletFields } from '@/components/wallet/seed-default-fields';
import {
  CREDIT_EXPIRY_DEFAULT_DAYS,
  creditExpiryMeta,
  isCreditExpiryMode,
  resolveCreditExpiryMode,
} from '@/lib/credit-expiry';

const CARD_TYPE_MAP: Record<string, CardType> = {
  stamp: 'stamp',
  cashback: 'cashback',
  coupon: 'coupon',
  affiliate: 'affiliate',
  discount: 'discount',
  gift_certificate: 'gift_certificate',
  vip_membership: 'vip_membership',
  corporate_discount: 'corporate_discount',
  referral_pass: 'referral_pass',
  multipass: 'multipass',
};

/* ── V2 serialization ─────────────────────────────────────────────────── */

/* ── Wizard ↔ studio config mirrors ──────────────────────────────────── */

/**
 * Mirrored settings between the wizard config step and the studio.
 *
 * The program wizard has two editing surfaces for the same settings: the
 * config step edits metadata root keys (`meta`, e.g. `credit_expiry_mode`) and
 * the wallet studio edits `cardTypeConfig` (e.g. `creditExpiryType`). Both
 * stores are kept in sync by the wizard (`mergeWizardMetaIntoCardTypeConfig` /
 * `wizardMetaFromCardTypeConfig`), and `buildWalletDesignMetadata` persists the
 * canonical `cardTypeConfig` values back to the metadata root keys the backend
 * reads. Mirrors:
 *
 *   cardTypeConfig.cashback.creditExpiryType   ↔ meta.credit_expiry_mode
 *   cardTypeConfig.cashback.creditExpiryDays   ↔ meta.credit_expiry_days
 *   cardTypeConfig.coupon.pushTitle            ↔ meta.push_title
 *   cardTypeConfig.coupon.pushMessage          ↔ meta.push_message
 *   cardTypeConfig.coupon.expiryReminder       ↔ meta.push_expiry_reminder
 *   cardTypeConfig.coupon.expiryReminderTitle  ↔ meta.push_reminder_title
 *   cardTypeConfig.coupon.expiryReminderMessage ↔ meta.push_reminder_message
 *   cardTypeConfig.stamp.stampsRequired         ↔ meta.stamps_required
 */

/** Stable id of the notification-only field carrying the coupon expiry reminder. */
export const COUPON_EXPIRY_REMINDER_FIELD_ID = 'coupon-expiry-reminder';

/** Lead time (days) of the coupon expiry reminder — the `beforeExpiry` window. */
const COUPON_EXPIRY_REMINDER_DAYS = 3;

/**
 * Cashback credit-expiry studio config from raw metadata root keys, normalized
 * to the config vocabulary. Legacy rows that only carry `credit_expiry_days`
 * map through `resolveCreditExpiryMode`.
 */
function cashbackExpiryConfigFromMeta(
  meta: Record<string, unknown>
): Pick<CashbackCardConfig, 'creditExpiryType' | 'creditExpiryDays'> {
  const mode = resolveCreditExpiryMode(meta.credit_expiry_days, meta.credit_expiry_mode);
  const days = typeof meta.credit_expiry_days === 'number' && Number.isFinite(meta.credit_expiry_days)
    ? meta.credit_expiry_days
    : undefined;
  return {
    creditExpiryType: mode,
    creditExpiryDays: days !== undefined && days >= 1 ? days : CREDIT_EXPIRY_DEFAULT_DAYS,
  };
}

/** Coupon push/reminder studio config from metadata root mirror keys. */
function couponPushConfigFromMeta(
  meta: Record<string, unknown>
): Partial<
  Pick<
    CouponCardConfig,
    'pushTitle' | 'pushMessage' | 'expiryReminder' | 'expiryReminderTitle' | 'expiryReminderMessage'
  >
> {
  const patch: Partial<
    Pick<
      CouponCardConfig,
      'pushTitle' | 'pushMessage' | 'expiryReminder' | 'expiryReminderTitle' | 'expiryReminderMessage'
    >
  > = {};
  if (typeof meta.push_title === 'string') patch.pushTitle = meta.push_title;
  if (typeof meta.push_message === 'string') patch.pushMessage = meta.push_message;
  if (typeof meta.push_expiry_reminder === 'boolean') patch.expiryReminder = meta.push_expiry_reminder;
  if (typeof meta.push_reminder_title === 'string') patch.expiryReminderTitle = meta.push_reminder_title;
  if (typeof meta.push_reminder_message === 'string') patch.expiryReminderMessage = meta.push_reminder_message;
  return patch;
}

/** Metadata-root mirror keys for the stored coupon push/reminder config. */
function couponPushMetaFromConfig(state: WalletPassStudioState): Record<string, unknown> {
  const cfg = state.cardTypeConfig as Partial<CouponCardConfig>;
  return {
    push_title: cfg.pushTitle ?? '',
    push_message: cfg.pushMessage ?? '',
    push_expiry_reminder: Boolean(cfg.expiryReminder),
    push_reminder_title: cfg.expiryReminderTitle ?? '',
    push_reminder_message: cfg.expiryReminderMessage ?? '',
  };
}

/**
 * @description Merge wizard config-step metadata into the studio card config.
 * The config step is authoritative for mirrored keys it explicitly carries
 * (including its type defaults), so a designer opened afterwards shows the
 * configured values instead of fresh studio defaults.
 * @param {WalletPassStudioState} design - Current studio state
 * @param {Record<string, unknown>} meta - Wizard config-step metadata
 * @returns {WalletPassStudioState} Design with mirrored keys folded in
 */
export function mergeWizardMetaIntoCardTypeConfig(
  design: WalletPassStudioState,
  meta: Record<string, unknown>
): WalletPassStudioState {
  let patch: Record<string, unknown> = {};
  if (design.cardType === 'cashback') {
    const hasMeta =
      meta.credit_expiry_mode !== undefined || meta.credit_expiry_days !== undefined;
    if (hasMeta) patch = cashbackExpiryConfigFromMeta(meta);
  } else if (design.cardType === 'coupon') {
    patch = couponPushConfigFromMeta(meta);
  } else if (design.cardType === 'stamp') {
    // STP-02: stamps-required is a single source mirrored across the wizard
    // config step and the studio StampTab. Clamp to the 30-stamp ceiling here
    // so a hand-edited draft can never exceed the cap.
    const required = meta.stamps_required;
    if (typeof required === 'number' && Number.isFinite(required)) {
      patch = {
        stampsRequired: Math.min(STAMPS_REQUIRED_MAX, Math.max(1, Math.round(required))),
      };
    }
  }
  const keys = Object.keys(patch);
  if (keys.length === 0) return design;
  const cfg = design.cardTypeConfig as unknown as Record<string, unknown>;
  const changed = keys.some((key) => cfg[key] !== patch[key]);
  if (!changed) return design;
  return {
    ...design,
    cardTypeConfig: { ...cfg, ...patch } as unknown as WalletPassStudioState['cardTypeConfig'],
  };
}

/**
 * @description Metadata-root mirror keys for the studio config values, so a
 * studio edit inside the wizard also updates the config-step metadata
 * (last-edit-wins across both surfaces).
 * @param {WalletPassStudioState} state - Current studio state
 * @returns {Record<string, unknown>} Partial metadata update
 */
export function wizardMetaFromCardTypeConfig(
  state: WalletPassStudioState
): Record<string, unknown> {
  if (state.cardType === 'cashback') {
    const cfg = state.cardTypeConfig as CashbackCardConfig;
    return creditExpiryMeta(cfg.creditExpiryType, cfg.creditExpiryDays);
  }
  if (state.cardType === 'coupon') {
    return couponPushMetaFromConfig(state);
  }
  if (state.cardType === 'stamp') {
    return stampRequiredMetaFromConfig(state);
  }
  return {};
}

/**
 * Cashback credit-expiry metadata-root pair for the stored studio config.
 * Mirrors `normalizeCreditExpiryMeta` semantics: 'unlimited' always persists
 * 0 days and defined modes clamp to a positive day count.
 */
function cashbackExpiryMetaFromConfig(state: WalletPassStudioState): Record<string, unknown> {
  const cfg = state.cardTypeConfig as Partial<CashbackCardConfig>;
  const mode = isCreditExpiryMode(cfg.creditExpiryType)
    ? cfg.creditExpiryType
    : resolveCreditExpiryMode(cfg.creditExpiryDays);
  const days =
    typeof cfg.creditExpiryDays === 'number' && Number.isFinite(cfg.creditExpiryDays)
      ? cfg.creditExpiryDays
      : undefined;
  return creditExpiryMeta(mode, days);
}

/**
 * Metadata-root mirror for the studio stamp config: `stamps_required` is the
 * key the program config step and the backend rewards payload read.
 */
function stampRequiredMetaFromConfig(state: WalletPassStudioState): Record<string, unknown> {
  const cfg = state.cardTypeConfig as Partial<StampCardConfig>;
  return typeof cfg.stampsRequired === 'number' && Number.isFinite(cfg.stampsRequired)
    ? { stamps_required: cfg.stampsRequired }
    : {};
}

/**
 * Notification-only studio field carrying the coupon expiry reminder.
 *
 * The `beforeExpiry` dispatch (Celery beat `wallet-expiry-warning-notifications`,
 * see `dispatch_expiry_warning_notifications`) reads per-field
 * `notifications.googleMessage` configs from `wallet_studio.fields` and warns
 * each active holder once per expiry window (resolved from
 * `metadata.coupon_end_date`). The reminder has no pass-visible representation,
 * so it rides a dedicated field that is hidden on both platforms (Apple and
 * Google builders skip `showOnApple`/`showOnGoogle: false` fields).
 */
function couponExpiryReminderField(cfg: CouponCardConfig): UnifiedField | null {
  if (!cfg.expiryReminder) return null;
  return {
    id: COUPON_EXPIRY_REMINDER_FIELD_ID,
    label: 'Coupon expiry reminder',
    value: '',
    fieldGroup: 'auxiliary',
    order: 0,
    isDynamic: false,
    showOnApple: false,
    showOnGoogle: false,
    dataType: 'text',
    appleOptions: {},
    googleOptions: { isPredefined: false },
    notifications: {
      googleMessage: {
        enabled: true,
        header: cfg.expiryReminderTitle.trim(),
        body: cfg.expiryReminderMessage.trim(),
        trigger: 'beforeExpiry',
        daysBeforeExpiry: COUPON_EXPIRY_REMINDER_DAYS,
      },
    },
    formatting: { isLink: false },
  };
}

/**
 * @description Parses wallet design state from program metadata (V2 only).
 * @param {Record<string, unknown>} metadata - Program metadata object
 * @returns {Partial<WalletPassStudioState>} Parsed wallet design state
 * @throws {Error} When legacy V1 `wallet_design` is present without a V2
 *   `wallet_studio` payload, or when `wallet_studio` carries an unknown version.
 */
export function parseWalletDesignFromMetadata(
  metadata: Record<string, unknown>
): Partial<WalletPassStudioState> {
  const v2 = metadata?.wallet_studio as Record<string, unknown> | undefined;
  if (v2) {
    return parseV2(v2, metadata);
  }

  if (metadata?.wallet_design) {
    throw new Error(
      'Legacy V1 wallet_design metadata is not supported. ' +
        'Re-save the design in the studio to migrate it to wallet_studio v2.'
    );
  }

  return {};
}

/**
 * Rewrite legacy `{legacy_id}` / bare ids inside a field to the namespaced
 * `{{namespace.leaf}}` vocabulary. Unknown placeholders are left alone.
 */
function migrateFieldTokens(field: UnifiedField): UnifiedField {
  const next: UnifiedField = { ...field, value: migrateLegacyTokens(field.value) };
  if (typeof field.dynamicTemplate === 'string') {
    next.dynamicTemplate = migrateLegacyTokens(field.dynamicTemplate);
  }
  return next;
}

/** Rewrite legacy tokens in back-of-pass fields. */
function migrateBackFieldTokens(field: BackField): BackField {
  return { ...field, value: migrateLegacyTokens(field.value) };
}

function parseV2(
  v2: Record<string, unknown>,
  metadata: Record<string, unknown>
): Partial<WalletPassStudioState> {
  const version = v2.version;
  if (version !== undefined && version !== 2) {
    throw new Error(
      `Unsupported wallet_studio version: ${String(version)}. Expected version 2.`
    );
  }

  const cardType = CARD_TYPE_MAP[String(v2.cardType)] || 'stamp';
  // The coupon expiry reminder rides a notification-only field; it is an
  // internal serialization artifact and never surfaces in studio state.
  const rawFields = ((v2.fields as WalletPassStudioState['fields']) || []).filter(
    (field) => field.id !== COUPON_EXPIRY_REMINDER_FIELD_ID
  );
  const rawBack = (v2.backContent as WalletPassStudioState['backContent']) || {
    fields: [],
    links: [],
    detailImages: [],
  };
  const rawCardTypeConfig = v2.cardTypeConfig as WalletPassStudioState['cardTypeConfig'] | undefined;
  // Defensive repair: a legacy wizard bug set `cardType` without rebuilding
  // `cardTypeConfig`, so cashback (and other) cards were stored with a stamp
  // config. Migrate instead of discarding: only a config that provably belongs
  // to a DIFFERENT known card type is rebuilt. Anything else (missing or
  // unknown discriminant) keeps the user's saved values over fresh defaults —
  // the old hard reset silently wiped design changes the user had saved.
  const mappedCfgType = rawCardTypeConfig
    ? CARD_TYPE_MAP[String(rawCardTypeConfig.cardType)]
    : undefined;
  const cardTypeConfig: WalletPassStudioState['cardTypeConfig'] =
    rawCardTypeConfig && mappedCfgType !== undefined && mappedCfgType !== cardType
      ? getDefaultCardTypeConfig(cardType)
      : rawCardTypeConfig
        ? { ...getDefaultCardTypeConfig(cardType), ...rawCardTypeConfig, cardType } as WalletPassStudioState['cardTypeConfig']
        : getDefaultCardTypeConfig(cardType);

  // HIGH-1 (credit-expiry dead store): the metadata-root pair
  // `credit_expiry_mode` / `credit_expiry_days` is the contract the backend
  // reads (cards.models). When present it wins over the stored studio config
  // so re-saving a legacy row keeps its effective behavior; when absent the
  // stored config survives and is written to the root pair on the next save.
  if (cardType === 'cashback' && (metadata.credit_expiry_mode !== undefined || metadata.credit_expiry_days !== undefined)) {
    Object.assign(cardTypeConfig, cashbackExpiryConfigFromMeta(metadata));
  }

  // HIGH-2 (coupon push store-and-forget): rows saved before the coupon push
  // module was wired only carry the wizard mirror keys at the metadata root.
  // Fill empty config values from those keys so the merchant's reviewed copy
  // comes alive on the next save (as `wallet_settings.notifications.onEnroll`
  // and the beforeExpiry reminder) without clobbering newer studio edits.
  if (cardType === 'coupon') {
    const cfg = cardTypeConfig as CouponCardConfig;
    const legacy = couponPushConfigFromMeta(metadata);
    if (!cfg.pushTitle && legacy.pushTitle) cfg.pushTitle = legacy.pushTitle;
    if (!cfg.pushMessage && legacy.pushMessage) cfg.pushMessage = legacy.pushMessage;
    if (!cfg.expiryReminder && legacy.expiryReminder) cfg.expiryReminder = true;
    if (!cfg.expiryReminderTitle && legacy.expiryReminderTitle) cfg.expiryReminderTitle = legacy.expiryReminderTitle;
    if (!cfg.expiryReminderMessage && legacy.expiryReminderMessage) cfg.expiryReminderMessage = legacy.expiryReminderMessage;
  }

  return {
    version: 2,
    id: String(v2.id || crypto.randomUUID()),
    name: String(v2.name || ''),
    cardType,
    industry: (v2.industry as Industry) || 'generic',
    // Missing colours mean the design was never customized: seed the card-type
    // palette so previews paint the designed gradient, not generic chrome.
    colors: (v2.colors as WalletPassStudioState['colors']) || { ...getStudioSeedColors(cardType) },
    images: (v2.images as WalletPassStudioState['images']) || {},
    fields: rawFields.map(migrateFieldTokens),
    cardTypeConfig,
    barcode: (v2.barcode as WalletPassStudioState['barcode']) || { ...DEFAULT_BARCODE },
    backContent: {
      ...rawBack,
      fields: (rawBack.fields ?? []).map(migrateBackFieldTokens),
    },
    programNotifications: parseProgramNotifications(
      v2.programNotifications ??
        (metadata.wallet_settings as Record<string, unknown> | undefined)?.notifications
    ),
    ...(v2.apple ? { apple: v2.apple as WalletPassStudioState['apple'] } : {}),
    ...(v2.google ? { google: v2.google as WalletPassStudioState['google'] } : {}),
  };
}

/**
 * @description Builds wallet design metadata from a V2 design state object.
 * @param {WalletPassStudioState} state - Wallet design state
 * @returns {Record<string, unknown>} Metadata object for storage
 */
export function buildWalletDesignMetadata(
  state: WalletPassStudioState
): Record<string, unknown> {
  const programNotifications = state.programNotifications ?? getDefaultProgramNotifications();
  const isCoupon = state.cardType === 'coupon';
  const couponCfg = isCoupon ? (state.cardTypeConfig as CouponCardConfig) : undefined;
  // Never persist the notification-only reminder field as user content: strip a
  // stale copy (e.g. hand-edited metadata) before re-adding it from config.
  const visibleFields = ensureWalletFields(state.fields, state.cardType).filter(
    (field) => field.id !== COUPON_EXPIRY_REMINDER_FIELD_ID
  );
  const reminderField = couponCfg ? couponExpiryReminderField(couponCfg) : null;
  return {
    // STP-02: stamps-required is a single source of truth in the studio
    // cardTypeConfig; persist it at the metadata root (the key the program
    // config step and the backend read) so every save path stays aligned.
    ...(state.cardType === 'stamp' ? stampRequiredMetaFromConfig(state) : {}),
    // HIGH-1: persist the cashback credit-expiry contract at the metadata root
    // (cards.models reads `credit_expiry_mode` / `credit_expiry_days`). The
    // studio `cardTypeConfig` is the single source of truth for these values,
    // so its editor is no longer a dead store.
    ...(state.cardType === 'cashback' ? cashbackExpiryMetaFromConfig(state) : {}),
    // HIGH-2: mirror the coupon push module at the metadata root (wizard
    // review + legacy readers) so the copy survives every save path.
    ...(isCoupon ? couponPushMetaFromConfig(state) : {}),
    wallet_studio: {
      version: state.version,
      id: state.id,
      name: state.name,
      cardType: state.cardType,
      industry: state.industry,
      colors: state.colors,
      images: state.images,
      // Never persist an empty field list — seed type defaults so Apple/Google
      // generation and previews stay aligned with the designer.
      fields: reminderField ? [...visibleFields, reminderField] : visibleFields,
      cardTypeConfig: state.cardTypeConfig,
      barcode: state.barcode,
      backContent: state.backContent,
      apple: state.apple,
      google: state.google,
      programNotifications,
    },
    wallet_settings: {
      notifications: exportProgramNotifications(
        programNotifications,
        couponCfg
          ? { pushTitle: couponCfg.pushTitle ?? '', pushMessage: couponCfg.pushMessage ?? '' }
          : undefined
      ),
    },
    wallet_provider: 'both',
  };
}

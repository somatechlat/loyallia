/**
 * Program-level notification settings (wallet_settings.notifications).
 *
 * These fire on wallet-pass lifecycle events — enroll, redeem, value change —
 * and are distinct from per-field change messages.
 *
 * Default copy lives in the i18n catalog (Spanish as source of truth).
 * Pure-TS modules cannot call `t()`, so defaults store catalog key names and
 * React components resolve them via `useI18n().t()`.
 */

export interface ProgramNotificationSettings {
  onEnroll: {
    enabled: boolean;
    requireConsent: boolean;
    apple: boolean;
    google: boolean;
    message: string;
  };
  onRedeem: {
    enabled: boolean;
    apple: boolean;
    google: boolean;
    header: string;
    body: string;
  };
  onValueChange: {
    enabled: boolean;
  };
}

/** Catalog keys for default program-notification copy. */
export const PROGRAM_NOTIFICATION_DEFAULT_KEYS = {
  onEnrollMessage: 'wallet.studio.programNotifications.defaultEnrollMessage',
  onRedeemHeader: 'wallet.studio.programNotifications.defaultRedeemHeader',
  onRedeemBody: 'wallet.studio.programNotifications.defaultRedeemBody',
} as const;

/**
 * Defaults: onEnroll is opt-in, the other events are on.
 * Copy fields hold catalog keys; resolve with `t()` before display. For the
 * backend export use `exportProgramNotifications`, which turns catalog-key
 * defaults back into empty copy so the backend falls back to its own localized
 * catalog (WALLET_NOTIF_ENROLL_* / WALLET_NOTIF_REDEEM_*) instead of pushing
 * the raw key.
 */
export function getDefaultProgramNotifications(): ProgramNotificationSettings {
  return {
    onEnroll: {
      enabled: false,
      requireConsent: true,
      apple: true,
      google: true,
      message: PROGRAM_NOTIFICATION_DEFAULT_KEYS.onEnrollMessage,
    },
    onRedeem: {
      enabled: true,
      apple: true,
      google: true,
      header: PROGRAM_NOTIFICATION_DEFAULT_KEYS.onRedeemHeader,
      body: PROGRAM_NOTIFICATION_DEFAULT_KEYS.onRedeemBody,
    },
    onValueChange: {
      enabled: true,
    },
  };
}

function asRecord(raw: unknown): Record<string, unknown> {
  return raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

/**
 * Tolerant parse of stored program notifications. Merges any missing fields
 * onto the defaults so partial/legacy payloads stay loadable.
 */
export function parseProgramNotifications(raw: unknown): ProgramNotificationSettings {
  const defaults = getDefaultProgramNotifications();
  const root = asRecord(raw);
  const onEnroll = asRecord(root.onEnroll);
  const onRedeem = asRecord(root.onRedeem);
  const onValueChange = asRecord(root.onValueChange);

  return {
    onEnroll: {
      enabled: asBoolean(onEnroll.enabled, defaults.onEnroll.enabled),
      requireConsent: asBoolean(onEnroll.requireConsent, defaults.onEnroll.requireConsent),
      apple: asBoolean(onEnroll.apple, defaults.onEnroll.apple),
      google: asBoolean(onEnroll.google, defaults.onEnroll.google),
      message: asString(onEnroll.message, defaults.onEnroll.message),
    },
    onRedeem: {
      enabled: asBoolean(onRedeem.enabled, defaults.onRedeem.enabled),
      apple: asBoolean(onRedeem.apple, defaults.onRedeem.apple),
      google: asBoolean(onRedeem.google, defaults.onRedeem.google),
      header: asString(onRedeem.header, defaults.onRedeem.header),
      body: asString(onRedeem.body, defaults.onRedeem.body),
    },
    onValueChange: {
      enabled: asBoolean(onValueChange.enabled, defaults.onValueChange.enabled),
    },
  };
}

/* ── Backend export contract ─────────────────────────────────────────── */

/** Shape persisted to `wallet_settings.notifications` (backend contract). */
export interface ExportedNotificationSettings {
  onEnroll: {
    enabled: boolean;
    requireConsent: boolean;
    apple: boolean;
    google: boolean;
    header: string;
    message: string;
  };
  onRedeem: {
    enabled: boolean;
    apple: boolean;
    google: boolean;
    header: string;
    body: string;
  };
  onValueChange: { enabled: boolean };
}

/** Coupon push-module copy folded into the enroll notification at save. */
export interface CouponEnrollCopy {
  pushTitle: string;
  pushMessage: string;
}

/** Catalog-key copy defaults export as empty copy (backend catalog fallback). */
function exportCopy(value: string, catalogDefault: string): string {
  return value === catalogDefault ? '' : value;
}

/**
 * @description Normalize studio notification settings into the backend
 * `wallet_settings.notifications` contract. Catalog-key copy defaults export
 * as empty strings so the backend resolves its own localized templates
 * (`WALLET_NOTIF_ENROLL_*` / `WALLET_NOTIF_REDEEM_*`) instead of receiving raw
 * i18n keys, and the coupon push module copy is folded into the enroll event:
 * it is the coupon-specific "coupon saved" message and filling the module is
 * the opt-in that enables the event.
 * @param {ProgramNotificationSettings} settings - Studio notification state
 * @param {CouponEnrollCopy} [coupon] - Coupon push-module copy (coupon cards only)
 * @returns {ExportedNotificationSettings} Backend-facing notification config
 */
export function exportProgramNotifications(
  settings: ProgramNotificationSettings,
  coupon?: CouponEnrollCopy
): ExportedNotificationSettings {
  let header = '';
  let message = exportCopy(
    settings.onEnroll.message,
    PROGRAM_NOTIFICATION_DEFAULT_KEYS.onEnrollMessage
  );
  let enabled = settings.onEnroll.enabled;
  if (coupon) {
    const pushTitle = coupon.pushTitle.trim();
    const pushMessage = coupon.pushMessage.trim();
    if (pushTitle || pushMessage) {
      enabled = true;
      header = pushTitle;
      if (pushMessage) message = pushMessage;
    }
  }
  return {
    onEnroll: {
      enabled,
      requireConsent: settings.onEnroll.requireConsent,
      apple: settings.onEnroll.apple,
      google: settings.onEnroll.google,
      header,
      message,
    },
    onRedeem: {
      enabled: settings.onRedeem.enabled,
      apple: settings.onRedeem.apple,
      google: settings.onRedeem.google,
      header: exportCopy(settings.onRedeem.header, PROGRAM_NOTIFICATION_DEFAULT_KEYS.onRedeemHeader),
      body: exportCopy(settings.onRedeem.body, PROGRAM_NOTIFICATION_DEFAULT_KEYS.onRedeemBody),
    },
    onValueChange: { enabled: settings.onValueChange.enabled },
  };
}

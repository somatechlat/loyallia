/**
 * Credit-expiry mode mapping and conversion (CBK-01).
 *
 * Metadata contract stored on the card (`metadata` JSON):
 * - `credit_expiry_mode`: 'unlimited' | 'defined_period' | 'defined_at_issue'
 * - `credit_expiry_days`: number of days. Stored as 0 when the mode is
 *   'unlimited'; for 'defined_at_issue' it keeps its meaning of "days after
 *   issuance" (the credit expires N days after the card/pass is issued).
 *
 * Backward compatibility: legacy rows only carry `credit_expiry_days`, where
 * 0 maps to 'unlimited' and > 0 maps to 'defined_period' with those days.
 * All functions here are pure so the mapping is unit-testable.
 */

/** Explicit credit-expiry modes persisted as `credit_expiry_mode`. */
export type CreditExpiryMode = 'unlimited' | 'defined_period' | 'defined_at_issue';

/** All valid `credit_expiry_mode` values. */
export const CREDIT_EXPIRY_MODES: readonly CreditExpiryMode[] = [
  'unlimited',
  'defined_period',
  'defined_at_issue',
];

/** Days used when a defined mode has no valid positive day count (matches the wizard default). */
export const CREDIT_EXPIRY_DEFAULT_DAYS = 365;

/** Narrow an unknown metadata value to a valid credit-expiry mode. */
export function isCreditExpiryMode(value: unknown): value is CreditExpiryMode {
  return typeof value === 'string' && (CREDIT_EXPIRY_MODES as readonly string[]).includes(value);
}

/**
 * Resolve the effective credit-expiry mode from stored metadata.
 *
 * Explicit `credit_expiry_mode` wins. Legacy rows (no mode) map:
 * days 0 => 'unlimited', days > 0 => 'defined_period'.
 */
export function resolveCreditExpiryMode(
  creditExpiryDays: unknown,
  creditExpiryMode?: unknown
): CreditExpiryMode {
  if (isCreditExpiryMode(creditExpiryMode)) return creditExpiryMode;
  const days = typeof creditExpiryDays === 'number' && Number.isFinite(creditExpiryDays)
    ? creditExpiryDays
    : CREDIT_EXPIRY_DEFAULT_DAYS;
  return days > 0 ? 'defined_period' : 'unlimited';
}

/**
 * Build the metadata pair to persist for a chosen mode.
 *
 * - 'unlimited' always persists `credit_expiry_days` as 0 (legacy-compatible).
 * - 'defined_at_issue' keeps `credit_expiry_days` meaning "days after issuance".
 * - 'defined_period' persists the day count as given.
 */
export function creditExpiryMeta(
  mode: CreditExpiryMode,
  creditExpiryDays?: number
): { credit_expiry_mode: CreditExpiryMode; credit_expiry_days: number } {
  if (mode === 'unlimited') return { credit_expiry_mode: mode, credit_expiry_days: 0 };
  const days = typeof creditExpiryDays === 'number' && Number.isFinite(creditExpiryDays)
    ? Math.trunc(creditExpiryDays)
    : 0;
  return {
    credit_expiry_mode: mode,
    credit_expiry_days: days >= 1 ? days : CREDIT_EXPIRY_DEFAULT_DAYS,
  };
}

/**
 * Normalize raw card metadata into the explicit credit-expiry pair.
 * Used on save so every cashback row persists `credit_expiry_mode` explicitly,
 * including rows edited from legacy drafts that never stored one.
 */
export function normalizeCreditExpiryMeta(meta: Record<string, unknown>): {
  credit_expiry_mode: CreditExpiryMode;
  credit_expiry_days: number;
} {
  return creditExpiryMeta(
    resolveCreditExpiryMode(meta.credit_expiry_days, meta.credit_expiry_mode),
    typeof meta.credit_expiry_days === 'number' ? meta.credit_expiry_days : undefined
  );
}

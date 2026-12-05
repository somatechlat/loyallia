/**
 * Unit tests for the credit-expiry mode mapping/conversion (CBK-01).
 *
 * Covers the backward-compatible mapping (credit_expiry_days 0 => 'unlimited',
 * > 0 => 'defined_period') and the metadata pair persisted per mode.
 */
import { describe, it, expect } from 'vitest';
import {
  CREDIT_EXPIRY_DEFAULT_DAYS,
  CREDIT_EXPIRY_MODES,
  creditExpiryMeta,
  isCreditExpiryMode,
  normalizeCreditExpiryMeta,
  resolveCreditExpiryMode,
} from '@/lib/credit-expiry';

describe('isCreditExpiryMode', () => {
  it('accepts the three explicit modes', () => {
    for (const mode of CREDIT_EXPIRY_MODES) {
      expect(isCreditExpiryMode(mode)).toBe(true);
    }
  });

  it('rejects unknown values and non-strings', () => {
    expect(isCreditExpiryMode('bogus')).toBe(false);
    expect(isCreditExpiryMode(0)).toBe(false);
    expect(isCreditExpiryMode(undefined)).toBe(false);
  });
});

describe('resolveCreditExpiryMode', () => {
  it('maps legacy days 0 to unlimited', () => {
    expect(resolveCreditExpiryMode(0)).toBe('unlimited');
    expect(resolveCreditExpiryMode(0, undefined)).toBe('unlimited');
    expect(resolveCreditExpiryMode(0, 'bogus')).toBe('unlimited');
  });

  it('maps legacy days > 0 to defined_period with those days', () => {
    expect(resolveCreditExpiryMode(200)).toBe('defined_period');
    expect(resolveCreditExpiryMode(1)).toBe('defined_period');
  });

  it('defaults to defined_period when days are missing', () => {
    expect(resolveCreditExpiryMode(undefined)).toBe('defined_period');
    expect(resolveCreditExpiryMode('not-a-number')).toBe('defined_period');
  });

  it('prefers the explicit mode over the legacy days mapping', () => {
    expect(resolveCreditExpiryMode(0, 'defined_at_issue')).toBe('defined_at_issue');
    expect(resolveCreditExpiryMode(365, 'unlimited')).toBe('unlimited');
  });
});

describe('creditExpiryMeta', () => {
  it('persists days as 0 for unlimited', () => {
    expect(creditExpiryMeta('unlimited', 200)).toEqual({
      credit_expiry_mode: 'unlimited',
      credit_expiry_days: 0,
    });
    expect(creditExpiryMeta('unlimited', 0)).toEqual({
      credit_expiry_mode: 'unlimited',
      credit_expiry_days: 0,
    });
  });

  it('keeps the day count for defined_period', () => {
    expect(creditExpiryMeta('defined_period', 90)).toEqual({
      credit_expiry_mode: 'defined_period',
      credit_expiry_days: 90,
    });
  });

  it('keeps days meaning "days after issuance" for defined_at_issue', () => {
    expect(creditExpiryMeta('defined_at_issue', 30)).toEqual({
      credit_expiry_mode: 'defined_at_issue',
      credit_expiry_days: 30,
    });
  });

  it('falls back to the default days when a defined mode has no valid day count', () => {
    expect(creditExpiryMeta('defined_period', 0)).toEqual({
      credit_expiry_mode: 'defined_period',
      credit_expiry_days: CREDIT_EXPIRY_DEFAULT_DAYS,
    });
    expect(creditExpiryMeta('defined_at_issue', undefined)).toEqual({
      credit_expiry_mode: 'defined_at_issue',
      credit_expiry_days: CREDIT_EXPIRY_DEFAULT_DAYS,
    });
    expect(creditExpiryMeta('defined_period', Number.NaN)).toEqual({
      credit_expiry_mode: 'defined_period',
      credit_expiry_days: CREDIT_EXPIRY_DEFAULT_DAYS,
    });
  });

  it('truncates fractional day counts', () => {
    expect(creditExpiryMeta('defined_period', 10.9).credit_expiry_days).toBe(10);
  });
});

describe('normalizeCreditExpiryMeta', () => {
  it('persists the explicit mode for legacy rows', () => {
    expect(normalizeCreditExpiryMeta({ credit_expiry_days: 200 })).toEqual({
      credit_expiry_mode: 'defined_period',
      credit_expiry_days: 200,
    });
    expect(normalizeCreditExpiryMeta({ credit_expiry_days: 0 })).toEqual({
      credit_expiry_mode: 'unlimited',
      credit_expiry_days: 0,
    });
  });

  it('keeps consistent pairs for explicit modes', () => {
    expect(
      normalizeCreditExpiryMeta({ credit_expiry_mode: 'unlimited', credit_expiry_days: 200 })
    ).toEqual({ credit_expiry_mode: 'unlimited', credit_expiry_days: 0 });
    expect(
      normalizeCreditExpiryMeta({ credit_expiry_mode: 'defined_at_issue', credit_expiry_days: 45 })
    ).toEqual({ credit_expiry_mode: 'defined_at_issue', credit_expiry_days: 45 });
    expect(
      normalizeCreditExpiryMeta({ credit_expiry_mode: 'defined_period', credit_expiry_days: 0 })
    ).toEqual({ credit_expiry_mode: 'defined_period', credit_expiry_days: CREDIT_EXPIRY_DEFAULT_DAYS });
  });
});

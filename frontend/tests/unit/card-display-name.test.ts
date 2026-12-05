/**
 * Unit tests for the card naming display convention (CPN-05):
 * "Card Type — Custom Name". Display-only — never touches stored names.
 */
import { describe, it, expect } from 'vitest';
import { formatCardDisplayName } from '@/lib/card-display-name';

describe('formatCardDisplayName', () => {
  it('joins type label and name with an em dash surrounded by spaces', () => {
    expect(formatCardDisplayName('cashback', 'Navidad 2026', 'Cashback')).toBe('Cashback — Navidad 2026');
  });

  it('returns just the type label when the name is empty', () => {
    expect(formatCardDisplayName('cashback', '', 'Cashback')).toBe('Cashback');
    expect(formatCardDisplayName('cashback', '   ', 'Cashback')).toBe('Cashback');
    expect(formatCardDisplayName('cashback', '', '')).toBe('cashback');
  });

  it('trims surrounding whitespace on both parts', () => {
    expect(formatCardDisplayName('cashback', '  Verano  ', '  Cashback ')).toBe('Cashback — Verano');
  });

  it('falls back to the raw card type when the type label is empty', () => {
    expect(formatCardDisplayName('gift_certificate', 'Regalos', '')).toBe('gift_certificate — Regalos');
    expect(formatCardDisplayName('', 'Regalos', '')).toBe('Regalos');
  });

  it('returns an empty string when everything is empty', () => {
    expect(formatCardDisplayName('', '', '')).toBe('');
  });

  it('uses the em dash character (U+2014) with spaces', () => {
    expect(formatCardDisplayName('coupon', 'Name', 'Coupon')).toBe('Coupon \u2014 Name');
  });
});

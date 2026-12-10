/**
 * Field value formatting must never destroy the designer's own data.
 *
 * WD-5: a preview value is what the business entered, or real system data.
 * `parseFloat('25,50 €')` returns 25, so blindly re-formatting a currency field
 * silently rewrote "25,50 €" as "$25.00" — the business's own figure lost on
 * both platforms. Values that already carry formatting pass through verbatim;
 * plain numbers are the only thing reformatted.
 */

import { describe, it, expect } from 'vitest';

import { formatFieldValue } from '@/components/wallet/utils/field-formatting';

const OPTS = { locale: 'en-US', currency: 'USD' };

describe('formatFieldValue — currency', () => {
  it('preserves a pre-formatted value verbatim', () => {
    expect(formatFieldValue('25,50 €', 'currency', OPTS)).toBe('25,50 €');
    expect(formatFieldValue('$1.234,56', 'currency', OPTS)).toBe('$1.234,56');
    expect(formatFieldValue('GRATIS', 'currency', OPTS)).toBe('GRATIS');
  });

  it('preserves a Spanish decimal value with no symbol', () => {
    // "25,50" is display text the business typed — not a 25.
    expect(formatFieldValue('25,50', 'currency', OPTS)).toBe('25,50');
  });

  it('formats a plain number as currency', () => {
    expect(formatFieldValue('25.5', 'currency', OPTS)).toBe('$25.50');
    expect(formatFieldValue('0', 'currency', OPTS)).toBe('$0.00');
    expect(formatFieldValue('1200', 'currency', OPTS)).toBe('$1,200.00');
  });

  it('does not clip a large figure to a shorter number', () => {
    // parseFloat('1.234,56') → 1 before the fix: the business's figure silently
    // lost. Guard both the decimal and the thousands forms.
    expect(formatFieldValue('1234.5', 'currency', OPTS)).toBe('$1,234.50');
    expect(formatFieldValue('1,234.56', 'currency', OPTS)).toBe('$1,234.56');
    expect(formatFieldValue('1.234,56', 'currency', OPTS)).toBe('1.234,56');
  });
});

describe('formatFieldValue — number', () => {
  it('preserves non-numeric display text', () => {
    expect(formatFieldValue('25,50', 'number', OPTS)).toBe('25,50');
    expect(formatFieldValue('10 visitas', 'number', OPTS)).toBe('10 visitas');
    expect(formatFieldValue('3/10', 'number', OPTS)).toBe('3/10');
  });

  it('formats a plain number', () => {
    expect(formatFieldValue('1200', 'number', { locale: 'en-US' })).toBe('1,200');
    expect(formatFieldValue('42', 'number', { locale: 'en-US' })).toBe('42');
  });
});

describe('formatFieldValue — text and empty', () => {
  it('returns text unchanged', () => {
    expect(formatFieldValue('Tarjeta de Sellos — Ganga', 'text', OPTS)).toBe('Tarjeta de Sellos — Ganga');
    expect(formatFieldValue('', 'text', OPTS)).toBe('');
  });
});

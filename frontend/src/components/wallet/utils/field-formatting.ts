/**
 * Field value formatting utilities for Wallet Pass Studio previews.
 *
 * Formats values based on dataType for consistent display across
 * Apple and Google wallet previews.
 */

import type { FieldDataType } from '@/components/wallet/types/unified-field';

const DEFAULT_LOCALE = typeof navigator !== 'undefined' ? navigator.language : 'es-ES';
const DEFAULT_CURRENCY = 'USD';

/**
 * Parse a value as a plain number ONLY when the string is unambiguous.
 *
 * `parseFloat('25,50 €')` returns 25 and `parseFloat('25,50')` returns 25,
 * silently destroying a value the business already wrote for display. So the
 * only values reformatted are unambiguous plain numbers — optional sign, digits
 * and an optional dot decimal, or US thousands (`1,234.56`). Anything else
 * (currency symbols, letters, a comma decimal, `3/10`) is display text and
 * passes through verbatim (WD-5: the preview shows the designer's own data).
 */
function parsePlainNumber(value: string): number | null {
  const raw = value.trim();
  if (!raw) return null;
  const isPlain = /^[+-]?\d+(?:\.\d+)?$/.test(raw);
  const isUsThousands = /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(raw);
  if (!isPlain && !isUsThousands) return null;
  const n = Number(raw.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

export function formatFieldValue(
  value: string,
  dataType: FieldDataType,
  options?: { locale?: string; currency?: string }
): string {
  if (!value) return value;

  const locale = options?.locale || DEFAULT_LOCALE;
  const currency = options?.currency || DEFAULT_CURRENCY;

  switch (dataType) {
    case 'date': {
      try {
        const d = new Date(value);
        if (isNaN(d.getTime())) return value;
        return d.toLocaleDateString(locale, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      } catch {
        return value;
      }
    }
    case 'number': {
      const n = parsePlainNumber(value);
      if (n === null) return value;
      return n.toLocaleString(locale);
    }
    case 'currency': {
      const c = parsePlainNumber(value);
      if (c === null) return value;
      return c.toLocaleString(locale, {
        style: 'currency',
        currency,
      });
    }
    case 'phone': {
      // Simple phone formatting for display
      const digits = value.replace(/\D/g, '');
      if (digits.length === 10) {
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
      }
      return value;
    }
    case 'email':
    case 'url':
    case 'text':
    default:
      return value;
  }
}

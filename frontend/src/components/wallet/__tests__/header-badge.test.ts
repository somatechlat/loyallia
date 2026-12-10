/**
 * Header status badge + stamp grid columns (WD-5 data binding, mockup anatomy).
 *
 * The approved mockups put a status/offer badge in the header pill ("★ VIP",
 * "ORO", "−25 %", "★ 6 DE 10") — never the card-type label, which already
 * reads under the program name. The badge value is derived from the designer's
 * own configuration.
 */

import { describe, it, expect } from 'vitest';

import { resolveHeaderBadgeValue, resolveHeaderBadgeLabel } from '@/components/wallet/utils/header-badge';
import { getStampGridColumns } from '@/components/wallet/preview-decorations';
import type { CardTypeConfig } from '@/components/wallet/types/card-type-config';

const t = (key: string) => key;

describe('resolveHeaderBadgeValue', () => {
  it('derives the stamp badge from the user\'s own numbers', () => {
    const cfg: CardTypeConfig = {
      cardType: 'stamp',
      stampsRequired: 10,
      stampsAtIssue: 3,
      rewardDescription: 'Café gratis',
      stampType: 'visit',
      consumptionPerStamp: 0,
      stampExpiry: 'unlimited',
      dailyStampLimit: 0,
      birthdayStamps: 0,
      stampShape: 'circle',
      stampIcon: '',
      stampFilledIcon: '',
      stampColor: '',
      stampGridLayout: '5x2',
    };
    expect(resolveHeaderBadgeValue('stamp', cfg, t)).toBe('3/10');
  });

  it('derives the coupon badge from discount type and value', () => {
    const cfg = {
      cardType: 'coupon',
      discountType: 'percentage',
      discountValue: 25,
    } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('coupon', cfg, t)).toBe('25%');
  });

  it('never returns the card-type label as the badge', () => {
    const label = resolveHeaderBadgeLabel('stamp', t);
    expect(label).toBe('wallet.preview.defaultHeader.stamp');
    const cfg = {
      cardType: 'stamp',
      stampsRequired: 10,
      stampsAtIssue: 3,
    } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('stamp', cfg, t)).not.toBe(label);
    expect(resolveHeaderBadgeValue('stamp', cfg, t)).not.toContain('stamp');
  });

  it('returns an empty badge for unknown types instead of inventing copy', () => {
    expect(resolveHeaderBadgeValue('unknown_type', undefined, t)).toBe('');
  });

  it('falls back to zero-state numbers when config is missing (never blank card)', () => {
    expect(resolveHeaderBadgeValue('stamp', undefined, t)).toBe('0/10');
  });
});

describe('getStampGridColumns', () => {
  it('maps each named layout to its column rhythm', () => {
    expect(getStampGridColumns('5x2', 10)).toBe(5);
    expect(getStampGridColumns('3x3', 9)).toBe(3);
    expect(getStampGridColumns('4x4', 16)).toBe(4);
    expect(getStampGridColumns('6x2', 12)).toBe(6);
  });

  it('lets rows grow so no configured slot is dropped', () => {
    // 12 stamps on a 5-column rhythm renders 5×3 — never 10 slots.
    expect(getStampGridColumns('5x2', 12)).toBe(5);
  });

  it('caps dynamic layouts at 10 columns', () => {
    expect(getStampGridColumns('dynamic', 30)).toBe(10);
    expect(getStampGridColumns('dynamic', 3)).toBe(3);
  });

  it('returns undefined without a layout (legacy wrapping)', () => {
    expect(getStampGridColumns(undefined, 10)).toBeUndefined();
  });
});

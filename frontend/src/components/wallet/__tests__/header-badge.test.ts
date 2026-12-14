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
    expect(resolveHeaderBadgeValue('stamp', cfg, t)).toBe('3 / 10');
  });

  it('derives the coupon badge from discount type and value', () => {
    const cfg = {
      cardType: 'coupon',
      discountType: 'percentage',
      discountValue: 25,
    } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('coupon', cfg, t)).toBe('25%');
  });

  it('derives the cashback badge from the RATE, not the minimum purchase', () => {
    // The mockup pairs rate → badge ("5% BACK") and balance → hero. The badge
    // used to show `minimumPurchase` ("$60.00"), an unlabelled figure that
    // means "minimum purchase" while its label said "Saldo" (balance).
    const cfg = {
      cardType: 'cashback',
      cashbackPercentage: 10,
      minimumPurchase: 60,
      creditExpiryDays: 365,
      creditExpiryType: 'unlimited',
      coinIcon: '',
      tierBadge: '',
      progressRingColor: '',
    } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('cashback', cfg, t)).toBe('10%');
    // And the label must say "rate", never "balance".
    expect(resolveHeaderBadgeLabel('cashback', t)).toBe('wallet.preview.defaultHeader.cashbackRate');
    expect(resolveHeaderBadgeLabel('cashback', t)).not.toBe('wallet.preview.defaultHeader.cashback');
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

  it('omits the badge when config is missing — never invents numbers (WD-5)', () => {
    // "0 / 10" with no config would invent the 10: the goal is the user's
    // number, and with no cardTypeConfig there is no number to show. The pill
    // is omitted rather than filled with invented copy (WD §7.1 rule 3).
    expect(resolveHeaderBadgeValue('stamp', undefined, t)).toBe('');
  });

  it('never invents a gift denomination — the value is the hero\'s job', () => {
    // The denomination chip contradicted cards whose real hero said "75 €"
    // while the pill read "$50.00" (denominations[0]). No status → no badge.
    const cfg = {
      cardType: 'gift_certificate',
      denominations: [50, 75],
    } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('gift_certificate', cfg, t)).toBe('');
  });

  it('never invents a discount tier name', () => {
    // The old fallback printed a fabricated "Bronze" tier (WD-5).
    const cfg = { cardType: 'discount', tiers: [] } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('discount', cfg, t)).toBe('');
    const withTier = {
      cardType: 'discount',
      tiers: [{ tierName: 'Oro', threshold: 100, discountPercentage: 15 }],
    } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('discount', withTier, t)).toBe('Oro');
  });

  it('badges VIP with the membership level, never the card-type name', () => {
    // Mockup language: "★ ORO" — the level is the status.
    const cfg = { cardType: 'vip_membership', memberBadgeStyle: 'gold' } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('vip_membership', cfg, t)).toBe('wallet.studio.vip.badgeGold');
    expect(resolveHeaderBadgeValue('vip_membership', cfg, t)).not.toBe('wallet.preview.vip');
  });

  it('multipass badge counts uses LEFT and the label says exactly that', () => {
    // The badge used to read "10/10" (bundleSize over itself) beside a hero
    // claiming "6 / 10" — two disagreeing fractions on one face.
    const cfg = {
      cardType: 'multipass',
      bundleSize: 10,
      usesRemaining: 4,
    } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('multipass', cfg, t)).toBe('4 / 10');
    expect(resolveHeaderBadgeLabel('multipass', t)).toBe('wallet.preview.remainingUses');
  });

  it('referral badge counts referrals made against the cap', () => {
    const cfg = {
      cardType: 'referral_pass',
      maxReferralsPerCustomer: 12,
      referralsMade: 6,
    } as unknown as CardTypeConfig;
    expect(resolveHeaderBadgeValue('referral_pass', cfg, t)).toBe('6 / 12');
  });

  it('omits the badge when a config rate is unset instead of inventing one', () => {
    expect(resolveHeaderBadgeValue('cashback', { cardType: 'cashback' } as unknown as CardTypeConfig, t)).toBe('');
    expect(resolveHeaderBadgeValue('coupon', { cardType: 'coupon' } as unknown as CardTypeConfig, t)).toBe('');
    expect(resolveHeaderBadgeValue('corporate_discount', { cardType: 'corporate_discount' } as unknown as CardTypeConfig, t)).toBe('');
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

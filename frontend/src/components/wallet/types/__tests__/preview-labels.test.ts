/**
 * WD-5 export-parity golden: the label strings the hero/pill resolvers print.
 *
 * `golden/preview-labels.json` pins each frontend i18n key to its Spanish and
 * English string. This test keeps the shipped locale catalogs byte-identical
 * to that golden; `backend/tests/test_preview_slots_parity.py` pins the backend
 * message catalog to the SAME file through
 * `backend/apps/customers/pass_engine/preview_slots.py` (`LABEL_MESSAGE_CODES`).
 * A label printed on an exported pass is therefore byte-identical to the
 * preview's — the golden is the single source both sides are checked against.
 *
 * Why a golden and not a shared import: the two sides cannot share code, so
 * they share a fixture. The i18n resolver falls back to the KEY when a string
 * is missing, which would put `wallet.studio.vip.badgeGold` on a real pass —
 * exactly the failure this file catches.
 */

import { describe, it, expect } from 'vitest';

interface GoldenLabels {
  labels: Record<string, { es: string; en: string }>;
}

describe('WD-5 preview-labels golden', () => {
  it('every golden label is byte-identical in the shipped locale catalogs', async () => {
    const golden = (await import('./golden/preview-labels.json')).default as GoldenLabels;
    const es = (await import('@/lib/i18n/locales/es.json')).default as Record<string, string>;
    const en = (await import('@/lib/i18n/locales/en.json')).default as Record<string, string>;

    const keys = Object.keys(golden.labels);
    expect(keys.length).toBeGreaterThan(0);

    for (const key of keys) {
      const goldenEntry = golden.labels[key];
      expect(es[key], `es.json is missing or drifted for ${key}`).toBe(goldenEntry.es);
      expect(en[key], `en.json is missing or drifted for ${key}`).toBe(goldenEntry.en);
    }
  });

  it('covers every resolver-owned label key (hero, pill, VIP badge, currency symbol)', async () => {
    const golden = (await import('./golden/preview-labels.json')).default as GoldenLabels;

    // The exact keys the resolvers pass to `t()`:
    //   utils/hero-metric.ts, utils/header-badge.ts, utils/design-slots.ts.
    const resolverKeys = [
      'wallet.studio.currency.symbol',
      'wallet.preview.stampAccumulated',
      'wallet.preview.defaultHeader.cashbackRate',
      'wallet.preview.defaultHeader.stamp',
      'wallet.preview.defaultHeader.coupon',
      'wallet.preview.defaultHeader.vip',
      'wallet.preview.defaultHeader.referral',
      'wallet.preview.defaultHeader.discount',
      'wallet.preview.defaultHeader.gift',
      'wallet.preview.defaultHeader.affiliate',
      'wallet.preview.defaultHeader.corporate',
      'wallet.preview.offer',
      'wallet.preview.currentDiscount',
      'wallet.preview.membership',
      'wallet.preview.referralCode',
      'wallet.preview.passesIncluded',
      'wallet.preview.affiliateCode',
      'wallet.preview.corporateDiscount',
      'wallet.preview.remainingUses',
      'wallet.studio.vip.badgeGold',
      'wallet.studio.vip.badgeSilver',
      'wallet.studio.vip.badgePlatinum',
      'wallet.studio.vip.badgeBronze',
    ];

    for (const key of resolverKeys) {
      expect(golden.labels[key], `golden is missing resolver key ${key}`).toBeDefined();
    }
  });
});

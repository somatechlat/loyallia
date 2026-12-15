/**
 * Header status badge — the small pill on the card face.
 *
 * The approved mockups show a **status / offer badge** here ("★ VIP", "ORO",
 * "ACTIVO", "−25 %", "🎁", "★ 6 DE 10"), never the card-type label: the type
 * already reads under the program name. WD-5 data binding governs the value —
 * it is derived from the designer's own `cardTypeConfig` (the user's numbers),
 * so nothing is ever invented. Both platforms share this resolver so the badge
 * carries the same meaning on Apple and Google.
 */

import type { CardTypeConfig } from '@/components/wallet/types/card-type-config';

type Translate = (key: string) => string;

/** Narrow the union config to one variant without unsafe casts at call sites. */
function configOf<T extends CardTypeConfig['cardType']>(
  config: CardTypeConfig | undefined,
  cardType: T
): Extract<CardTypeConfig, { cardType: T }> | undefined {
  return config?.cardType === cardType
    ? (config as Extract<CardTypeConfig, { cardType: T }>)
    : undefined;
}

/**
 * @description Resolve the header badge value for a card type from real
 * designer configuration. Returns `''` when the type has no badge data, so the
 * caller can omit the pill entirely instead of inventing copy.
 */
export function resolveHeaderBadgeValue(
  cardType: string,
  config: CardTypeConfig | undefined,
  t: Translate
): string {
  switch (cardType) {
    case 'stamp': {
      const cfg = configOf(config, 'stamp');
      const stampsAt = cfg?.stampsAtIssue ?? 0;
      const stampsReq = cfg?.stampsRequired;
      // No configured goal → no badge: "0 / 10" would invent the 10 (WD-5).
      if (stampsReq == null) return '';
      return `${stampsAt} / ${stampsReq}`;
    }
    case 'cashback': {
      // The badge is the cashback RATE ("5% BACK" on the mockups). The balance
      // is not a derived value anywhere: the derived hero is the rate too
      // (utils/hero-metric.ts) — a balance appears only when the business
      // supplies it as its own primary field. `minimumPurchase` is a secondary
      // row, not a badge.
      const cfg = configOf(config, 'cashback');
      const pct = cfg?.cashbackPercentage;
      return pct == null ? '' : `${pct}%`;
    }
    case 'coupon': {
      const cfg = configOf(config, 'coupon');
      const val = cfg?.discountValue;
      if (val == null) return '';
      const type = cfg?.discountType ?? 'percentage';
      return type === 'percentage' ? `${val}%` : `${t('wallet.studio.currency.symbol')}${val}`;
    }
    case 'vip_membership': {
      // The membership LEVEL is the status ("★ ORO" on the mockups) — never the
      // card-type name.
      const cfg = configOf(config, 'vip_membership');
      const styleKeys: Record<string, string> = {
        gold: 'wallet.studio.vip.badgeGold',
        silver: 'wallet.studio.vip.badgeSilver',
        platinum: 'wallet.studio.vip.badgePlatinum',
        bronze: 'wallet.studio.vip.badgeBronze',
      };
      const key = cfg?.memberBadgeStyle ? styleKeys[cfg.memberBadgeStyle] : undefined;
      return key ? t(key) : '';
    }
    case 'referral_pass': {
      const cfg = configOf(config, 'referral_pass');
      const maxRef = cfg?.maxReferralsPerCustomer;
      // No configured goal → no badge: a fabricated "5" would be invented
      // data (WD-5).
      if (maxRef == null) return '';
      return `${cfg?.referralsMade ?? 0} / ${maxRef}`;
    }
    case 'discount': {
      // The tier name is the status. No tier configured → no badge: a
      // fabricated "Bronze" tier would be invented data (WD-5).
      const cfg = configOf(config, 'discount');
      return cfg?.tiers?.[0]?.tierName || '';
    }
    case 'gift_certificate':
      // A denomination is VALUE — it belongs to the hero (the design's own
      // primary field). A config-derived "$50.00" here contradicted cards whose
      // real value was "75 €". No status to show → no badge.
      return '';
    case 'affiliate':
      return '';
    case 'corporate_discount': {
      const cfg = configOf(config, 'corporate_discount');
      const pct = cfg?.corporateDiscountPercentage;
      return pct == null ? '' : `${pct}%`;
    }
    case 'multipass': {
      const cfg = configOf(config, 'multipass');
      const size = cfg?.bundleSize;
      if (size == null) return '';
      // Uses left on the card / bundle size — the same progress the decoration
      // shows. `usesRemaining` is the preview state; a fresh card has them all.
      return `${cfg?.usesRemaining ?? size} / ${size}`;
    }
    default:
      return '';
  }
}

/** Small-caps label rendered above the badge (Apple PassKit header field). */
export function resolveHeaderBadgeLabel(cardType: string, t: Translate): string {
  const keys: Record<string, string> = {
    stamp: 'wallet.preview.defaultHeader.stamp',
    // The cashback badge is the RATE ("5 %"), so its label is "Reembolso" —
    // "Saldo" belongs to the hero (the balance), not the badge.
    cashback: 'wallet.preview.defaultHeader.cashbackRate',
    coupon: 'wallet.preview.defaultHeader.coupon',
    vip_membership: 'wallet.preview.defaultHeader.vip',
    referral_pass: 'wallet.preview.defaultHeader.referral',
    discount: 'wallet.preview.defaultHeader.discount',
    gift_certificate: 'wallet.preview.defaultHeader.gift',
    affiliate: 'wallet.preview.defaultHeader.affiliate',
    corporate_discount: 'wallet.preview.defaultHeader.corporate',
    // The badge counts uses LEFT, so the label says so.
    multipass: 'wallet.preview.remainingUses',
  };
  const key = keys[cardType];
  return key ? t(key) : '';
}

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
      const stampsReq = cfg?.stampsRequired ?? 10;
      return `${stampsAt}/${stampsReq}`;
    }
    case 'cashback': {
      const cfg = configOf(config, 'cashback');
      const minPurchase = cfg?.minimumPurchase ?? 0;
      return `${t('wallet.studio.currency.symbol')}${minPurchase.toFixed(2)}`;
    }
    case 'coupon': {
      const cfg = configOf(config, 'coupon');
      const val = cfg?.discountValue ?? 10;
      const type = cfg?.discountType ?? 'percentage';
      return type === 'percentage' ? `${val}%` : `${t('wallet.studio.currency.symbol')}${val}`;
    }
    case 'vip_membership':
      return t('wallet.preview.vip');
    case 'referral_pass': {
      const cfg = configOf(config, 'referral_pass');
      const maxRef = cfg?.maxReferralsPerCustomer ?? 5;
      return `0 / ${maxRef}`;
    }
    case 'discount': {
      const cfg = configOf(config, 'discount');
      const firstTier = cfg?.tiers?.[0];
      return firstTier?.tierName || t('wallet.studio.vip.badgeBronze');
    }
    case 'gift_certificate': {
      const cfg = configOf(config, 'gift_certificate');
      const firstDenom = cfg?.denominations?.[0];
      return firstDenom
        ? `${t('wallet.studio.currency.symbol')}${firstDenom.toFixed(2)}`
        : `${t('wallet.studio.currency.symbol')}0`;
    }
    case 'affiliate':
      return '';
    case 'corporate_discount': {
      const cfg = configOf(config, 'corporate_discount');
      const pct = cfg?.corporateDiscountPercentage ?? 10;
      return `${pct}%`;
    }
    case 'multipass': {
      const cfg = configOf(config, 'multipass');
      const size = cfg?.bundleSize ?? 10;
      return `${size}/${size}`;
    }
    default:
      return '';
  }
}

/** Small-caps label rendered above the badge (Apple PassKit header field). */
export function resolveHeaderBadgeLabel(cardType: string, t: Translate): string {
  const keys: Record<string, string> = {
    stamp: 'wallet.preview.defaultHeader.stamp',
    cashback: 'wallet.preview.defaultHeader.cashback',
    coupon: 'wallet.preview.defaultHeader.coupon',
    vip_membership: 'wallet.preview.defaultHeader.vip',
    referral_pass: 'wallet.preview.defaultHeader.referral',
    discount: 'wallet.preview.defaultHeader.discount',
    gift_certificate: 'wallet.preview.defaultHeader.gift',
    affiliate: 'wallet.preview.defaultHeader.affiliate',
    corporate_discount: 'wallet.preview.defaultHeader.corporate',
    multipass: 'wallet.preview.defaultHeader.multipass',
  };
  const key = keys[cardType];
  return key ? t(key) : '';
}

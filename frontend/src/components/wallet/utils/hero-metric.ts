/**
 * Hero metric resolution (WD-5 / WD §7.1).
 *
 * Single source of truth for "what is the big number on the card face",
 * shared by the Google designer preview and the wizard mini preview so the
 * two surfaces can never disagree:
 *
 *  1. the design's own first primary-group field (the business's data);
 *  2. a `cardTypeConfig`-derived metric labelled to mean exactly the number
 *     shown;
 *  3. no hero at all — empty is omitted, never invented.
 */

import type { CardTypeConfig } from '@/components/wallet/types/unified-state';
import type { FieldDataType } from '@/components/wallet/types/unified-field';
import { resolveLegacyTemplate } from '@/components/wallet/apple-wallet-helpers';
import { formatFieldValue } from '@/components/wallet/utils/field-formatting';

export interface HeroMetric {
  value: string;
  label: string;
}

/** Minimal field shape the hero resolver needs. */
export interface HeroField {
  label: string;
  displayName?: string;
  value: string;
  dataType?: FieldDataType;
}

export function resolveHeroMetric(
  cardType: string,
  cardTypeConfig: CardTypeConfig | undefined,
  ctx: Record<string, string | undefined>,
  t: (key: string) => string,
  primaryField?: HeroField,
): HeroMetric | undefined {
  const symbol = t('wallet.studio.currency.symbol');
  // WD-5 ordering: the user's own primary field is the hero. Only fall back to
  // a cardTypeConfig-derived metric when the design defines no primary field,
  // so Apple and Google can never disagree about the card's headline value.
  if (primaryField) {
    return {
      value: formatFieldValue(
        resolveLegacyTemplate(primaryField.value, ctx),
        primaryField.dataType ?? 'text'
      ),
      label: primaryField.displayName || primaryField.label,
    };
  }
  // A Google GiftCardClass headline is a balance. Show one only when the
  // context carries a real balance — never a fabricated "0.00".
  switch (cardType) {
    case 'stamp': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'stamp' }> | undefined;
      const at = cfg?.stampsAtIssue ?? 0;
      const req = cfg?.stampsRequired ?? 10;
      return { value: `${at}/${req}`, label: t('wallet.preview.defaultHeader.stamp') };
    }
    case 'cashback': {
      // Derived fallback (no user primary field): the RATE is the only headline
      // number the config actually carries — a balance is runtime customer data
      // the business has not supplied, so it must not be invented. When the
      // business does define a primary field (their real balance), that wins
      // via `googlePrimaryField`.
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'cashback' }> | undefined;
      const pct = cfg?.cashbackPercentage ?? 5;
      return {
        value: `${pct}%`,
        label: t('wallet.preview.defaultHeader.cashbackRate'),
      };
    }
    case 'coupon': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'coupon' }> | undefined;
      const val = cfg?.discountValue ?? 10;
      const type = cfg?.discountType ?? 'percentage';
      return {
        value: type === 'percentage' ? `${val}%` : `${symbol}${val.toFixed(2)}`,
        label: t('wallet.preview.offer'),
      };
    }
    case 'discount': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'discount' }> | undefined;
      const firstTier = cfg?.tiers?.[0];
      const pct = firstTier?.discountPercentage ?? (ctx.discount_percentage ? Number(ctx.discount_percentage) : undefined);
      // No configured tier and no system value → omit, never invent a rate.
      if (pct == null) return undefined;
      return { value: `${pct}%`, label: t('wallet.preview.currentDiscount') };
    }
    case 'gift_certificate': {
      // Denominations are purchasable OPTIONS ("50 · 75 · 100"), not the card's
      // value — no config number can be labelled as THE value. The hero comes
      // from the business's own primary field (above); with none, it is
      // omitted rather than invented. The options appear as a labelled row.
      return undefined;
    }
    case 'vip_membership': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'vip_membership' }> | undefined;
      return {
        value: cfg?.membershipName || t('wallet.studio.vip.defaultName'),
        label: t('wallet.preview.membership'),
      };
    }
    case 'referral_pass': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'referral_pass' }> | undefined;
      const maxRef = cfg?.maxReferralsPerCustomer ?? 5;
      return { value: `${cfg?.referralsMade ?? 0}/${maxRef}`, label: t('wallet.preview.defaultHeader.referral') };
    }
    case 'multipass': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'multipass' }> | undefined;
      const size = cfg?.bundleSize;
      // `bundleSize` is the number of passes INCLUDED, not the number left —
      // the label must say so (a remaining-uses count is runtime data).
      if (size == null) return undefined;
      return { value: String(size), label: t('wallet.preview.passesIncluded') };
    }
    case 'affiliate': {
      // `affiliateCodePattern` is a generation format, not a displayable code —
      // printing it shows braces on the card. Only the affiliate's real code
      // (system data) may be the hero.
      const code = ctx.affiliate_code;
      if (!code) return undefined;
      return { value: code, label: t('wallet.preview.affiliateCode') };
    }
    case 'corporate_discount': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'corporate_discount' }> | undefined;
      return {
        value: `${cfg?.corporateDiscountPercentage ?? 10}%`,
        label: t('wallet.preview.corporateDiscount'),
      };
    }
    default:
      // No cardType match means no configured headline value — there is
      // nothing real to show, so there is no hero (WD-5: omit, never invent).
      return undefined;
  }
}


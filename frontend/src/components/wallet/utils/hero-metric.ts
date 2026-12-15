/**
 * Hero metric resolution (WD-5 / WD §7.1).
 *
 * Single source of truth for "the face's one big value", shared by the Apple
 * preview, the Google preview and the wizard mini preview — and mirrored
 * byte-for-byte by the export builders
 * (`backend/apps/customers/pass_engine/preview_slots.py`; the parity tests pin
 * both sides) — so no two surfaces can ever disagree about the card's
 * headline value:
 *
 *  1. the design's own first primary-group field (the business's data) —
 *     skipped when its resolved value is blank, exactly like every other
 *     field (WD-5 blank rule, `utils/design-slots.ts`);
 *  2. a `cardTypeConfig`-derived metric, labelled so the label means exactly
 *     the number shown (WD §7.1): stamp → `stampsAtIssue / stampsRequired`
 *     (*Sellos acumulados*), cashback → `cashbackPercentage` (*Reembolso*),
 *     coupon → `discountValue` (*Oferta*), discount → first tier percentage
 *     (*Descuento actual*), corporate → percentage, multipass → `bundleSize`
 *     (*Pases incluidos*), VIP → `membershipName`, referral/affiliate → the
 *     customer's real code (system data);
 *  3. no hero at all — empty is omitted, never invented. With no
 *    `cardTypeConfig` there is no metric; a sample code, a `0.00` balance or a
 *    relabelled number is invented data and forbidden.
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

/**
 * WD-5 strict code sourcing: the customer's real code (system data), or
 * `undefined`. `buildContext` seeds `ctx.referral_code`/`ctx.affiliate_code`
 * with the configured generation pattern (`referralCodePattern` /
 * `affiliateCodePattern`) so field templates can preview it — but a pattern
 * is a format ("REF-{name}-{number}"), not a displayable code (printing it
 * shows braces on the card), so it never becomes a hero or a chip. The export
 * mirrors this rule (`backend/apps/customers/pass_engine/preview_slots.py`,
 * `_real_code` + the system-data-only hero context).
 */
export function resolveCustomerCode(
  code: string | undefined,
  pattern: string | undefined
): string | undefined {
  const value = (code ?? '').trim();
  const format = (pattern ?? '').trim();
  if (!value || value === format) return undefined;
  return value;
}

export function resolveHeroMetric(
  cardType: string,
  cardTypeConfig: CardTypeConfig | undefined,
  ctx: Record<string, string | undefined>,
  t: (key: string) => string,
  primaryField?: HeroField,
): HeroMetric | undefined {
  const symbol = t('wallet.studio.currency.symbol');
  // WD-5 ordering: the user's own primary field is the hero — when its
  // RESOLVED value is non-blank. A token that resolves to no data is the same
  // "no data" case as no field at all, so it falls through to the derived
  // metric instead of rendering a label over an empty body.
  if (primaryField) {
    const value = formatFieldValue(
      resolveLegacyTemplate(primaryField.value, ctx),
      primaryField.dataType ?? 'text'
    );
    if (value.trim() !== '') {
      return {
        value,
        label: primaryField.displayName || primaryField.label,
      };
    }
  }
  // Derived fallback: a metric from the user's own cardTypeConfig, labelled to
  // mean exactly the number shown (WD §7.1). No config, no metric: the hero is
  // omitted — never a fabricated number.
  switch (cardType) {
    case 'stamp': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'stamp' }> | undefined;
      if (!cfg) return undefined;
      const at = cfg.stampsAtIssue ?? 0;
      const req = cfg.stampsRequired;
      if (req == null) return undefined;
      return { value: `${at} / ${req}`, label: t('wallet.preview.stampAccumulated') };
    }
    case 'cashback': {
      // Derived fallback (no user primary field): the RATE is the only headline
      // number the config actually carries — a balance is runtime customer data
      // the business has not supplied, so it must not be invented. When the
      // business does define a primary field (their real balance), that wins
      // above.
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'cashback' }> | undefined;
      const pct = cfg?.cashbackPercentage;
      if (pct == null) return undefined;
      return {
        value: `${pct}%`,
        label: t('wallet.preview.defaultHeader.cashbackRate'),
      };
    }
    case 'coupon': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'coupon' }> | undefined;
      const val = cfg?.discountValue;
      if (val == null) return undefined;
      const type = cfg?.discountType ?? 'percentage';
      return {
        value: type === 'percentage' ? `${val}%` : `${symbol}${val.toFixed(2)}`,
        label: t('wallet.preview.offer'),
      };
    }
    case 'discount': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'discount' }> | undefined;
      const pct = cfg?.tiers?.[0]?.discountPercentage;
      // No configured tier → omit, never invent a rate (WD-5).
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
      const name = cfg?.membershipName?.trim();
      // No configured name → omit; a default "Membresía VIP" would be invented
      // copy (WD-5).
      if (!name) return undefined;
      return { value: name, label: t('wallet.preview.membership') };
    }
    case 'referral_pass': {
      // WD-5 strict code sourcing: only the customer's real code (system data)
      // may be the hero — `referralCodePattern` is a generation format
      // ("REF-{name}-{number}"), not a displayable code (printing it shows
      // braces on the card). `buildContext` seeds the ctx key with the pattern,
      // so `resolveCustomerCode` screens it out.
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'referral_pass' }> | undefined;
      const code = resolveCustomerCode(ctx.referral_code, cfg?.referralCodePattern);
      if (!code) return undefined;
      return { value: code, label: t('wallet.preview.referralCode') };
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
      // WD-5 strict code sourcing: only the affiliate's real code (system
      // data) may be the hero — `affiliateCodePattern` is a generation
      // format, not a displayable code. `buildContext` seeds the ctx key with
      // the pattern, so `resolveCustomerCode` screens it out.
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'affiliate' }> | undefined;
      const code = resolveCustomerCode(ctx.affiliate_code, cfg?.affiliateCodePattern);
      if (!code) return undefined;
      return { value: code, label: t('wallet.preview.affiliateCode') };
    }
    case 'corporate_discount': {
      const cfg = cardTypeConfig as Extract<CardTypeConfig, { cardType: 'corporate_discount' }> | undefined;
      const pct = cfg?.corporateDiscountPercentage;
      if (pct == null) return undefined;
      return {
        value: `${pct}%`,
        label: t('wallet.preview.corporateDiscount'),
      };
    }
    default:
      // Unmapped card type: nothing real to show, so there is no hero
      // (WD-5: omit, never invent).
      return undefined;
  }
}

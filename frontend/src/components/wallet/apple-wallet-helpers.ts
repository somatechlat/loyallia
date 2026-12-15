/**
 * Helper types and functions for Apple Wallet preview components.
 *
 * Extracted from AppleWalletPreview.tsx to keep each file under the 650-line limit.
 */

import type { FieldDataType } from '@/components/wallet/types/unified-field';
import type { CardTypeConfig } from '@/components/wallet/types/unified-state';
import type { ImageCrop } from '@/components/wallet/utils/crop-style';
import { resolveOccasionLabel } from '@/components/wallet/studio/tabs/GiftTab';

export interface PreviewAppleField {
  key: string;
  label: string;
  value: string;
  dataType?: FieldDataType;
  changeMessage?: string;
  textAlignment?: 'PKTextAlignmentLeft' | 'PKTextAlignmentCenter' | 'PKTextAlignmentRight' | 'PKTextAlignmentNatural';
  attributedValue?: string;
}

/** Non-destructive crops keyed by image role, paired with the *Url fields. */
interface PreviewImageCrops {
  logo?: ImageCrop;
  strip?: ImageCrop;
  thumbnail?: ImageCrop;
  icon?: ImageCrop;
  background?: ImageCrop;
  heroImage?: ImageCrop;
  wideLogo?: ImageCrop;
  imageModule?: ImageCrop;
}

export interface PreviewWalletDesign {
  appleLogoUrl?: string;
  appleLogo2xUrl?: string;
  appleStripUrl?: string;
  appleStrip2xUrl?: string;
  appleThumbnailUrl?: string;
  appleThumbnail2xUrl?: string;
  appleIconUrl?: string;
  appleIcon2xUrl?: string;
  appleBackgroundUrl?: string;
  imageCrops?: PreviewImageCrops;
  appleFields?: {
    headerFields?: PreviewAppleField[];
    primaryFields?: PreviewAppleField[];
    secondaryFields?: PreviewAppleField[];
    auxiliaryFields?: PreviewAppleField[];
    backFields?: PreviewAppleField[];
  };
}

/** Pass-schema `{{namespace.leaf}}` → flat preview context key map. */
const SCHEMA_TOKEN_TO_CTX_KEY: Record<string, string> = {
  'customer.name': 'customer_name',
  'customer.first_name': 'first_name',
  'customer.last_name': 'last_name',
  'customer.email': 'email',
  'customer.phone': 'phone_number',
  'customer.visit_count': 'visit_count',
  'customer.purchase_total': 'purchase_total',
  'membership.id': 'membership_id',
  'membership.tier': 'membership_tier',
  'membership.tier_name': 'membership_tier',
  'stamp.count': 'stamp_count',
  'stamp.total': 'stamps_required',
  'stamp.display': 'stamp_display',
  'loyalty.points_balance': 'loyalty_points',
  'cashback.balance': 'cashback_balance',
  'cashback.earned': 'cashback_balance',
  'cashback.percentage': 'cashback_percentage',
  'coupon.discount_amount': 'discount_percentage',
  'coupon.used_count': 'coupon_redemption_count',
  'coupon.remaining_uses': 'remaining_uses',
  'gift.balance': 'gift_balance',
  'program.name': 'program_name',
  'program.card_name': 'card_name',
  'program.reward_description': 'reward_description',
  'program.description': 'description',
  'merchant.name': 'business_name',
  'merchant.company_name': 'company_name',
  'referral.code': 'referral_code',
  'referral.count': 'referral_count',
  'referral.friend_name': 'friend_name',
  'session.count': 'session_count',
  'pass.qr_code': 'qr_code',
  'pass.barcode_data': 'barcode_data',
  'pass.last_message': 'last_message',
  'pass.expiration_date': 'expiration_date',
  'pass.current_date': 'current_date',
  'pass.enrolled_date': 'enrolled_date',
  'discount.percentage': 'discount_percentage',
  'discount.tier': 'discount_tier',
  'multipass.remaining_uses': 'multipass_remaining',
  'affiliate.code': 'affiliate_code',
};

function snakeToCamelLeaf(leaf: string): string {
  return leaf.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
}

/**
 * Own-key context lookup (prototype-safe). Mirrors the backend resolver's
 * `_own_get` (`preview_slots.py`): only the context's OWN keys count, so a
 * token like `{constructor}` or `{__proto__}` resolves to no data — never
 * engine internals rendered on a card.
 */
function ownCtxHit(ctx: Record<string, string | undefined>, key: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(ctx, key) ? ctx[key] : undefined;
}

/**
 * Resolve pass-schema `{{namespace.leaf}}` tokens AND legacy single-brace
 * `{name}` placeholders against the flat preview context.
 *
 * Designer fields use `{{program.name}}` / `{{stamp.count}}`; older templates
 * use `{program_name}`. Both must render as real preview values, never as raw
 * tokens on the card.
 */
export function resolveLegacyTemplate(
  value: string,
  ctx: Record<string, string | undefined>
): string {
  if (!value || typeof value !== 'string') return value ?? '';

  // 1) Pass-schema tokens: {{namespace.leaf}}
  let out = value.replace(/\{\{\s*([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\s*\}\}/g, (_m, ns: string, leaf: string) => {
    const mapKey = `${ns}.${leaf}`;
    const flatKey = ownCtxHit(SCHEMA_TOKEN_TO_CTX_KEY, mapKey)
      ?? ownCtxHit(SCHEMA_TOKEN_TO_CTX_KEY, `${ns}.${snakeToCamelLeaf(leaf)}`)
      ?? `${ns}_${leaf}`;
    const hit = ownCtxHit(ctx, flatKey) ?? ownCtxHit(ctx, `${ns}_${leaf}`) ?? ownCtxHit(ctx, snakeToCamelLeaf(flatKey));
    return hit != null && hit !== '' ? String(hit) : '';
  });

  // 2) Legacy single-brace {key}
  out = out.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const hit = ownCtxHit(ctx, key);
    return hit != null && hit !== '' ? String(hit) : '';
  });

  return out;
}

export function resolveValidityDisplay(
  config: CardTypeConfig | undefined,
  t: (key: string) => string
): string {
  // WD-5 data binding: the validity shown is derived from the designer's own
  // configuration (or today + the configured term) — never a hardcoded date.
  const fmt = (d: Date) =>
    `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  const plusDays = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return fmt(d);
  };
  if (config) {
    switch (config.cardType) {
      case 'coupon':
        return config.couponEndDate || plusDays(365);
      case 'gift_certificate':
        return plusDays(config.expiryDays ?? 365);
      case 'vip_membership':
        return config.validityPeriod === 'lifetime'
          ? t('wallet.preview.lifetime')
          : plusDays(config.validityPeriod === 'annual' ? 365 : 30);
      default:
        break;
    }
  }
  return plusDays(365);
}

export function buildContext(
  form: { name: string; description: string; card_type: string },
  cardTypeConfig: CardTypeConfig | undefined,
  customerName: string | undefined,
  t: (key: string) => string,
  businessName?: string
): Record<string, string | undefined> {
  // Default fallback values — synced with backend _resolve_v2_dynamic_value tokens.
  // DATA-BINDING RULE (WD-5): identity and content values come from the
  // designer input (form.*, cardTypeConfig) or real system data (businessName,
  // customerName), with neutral i18n literal fallbacks when neither exists
  // ("Cliente", "Empresa", "Términos y condiciones" — zero-state, not data).
  // Invented placeholder identity ("Loyallia Rewards", "0000 0000 0000", fake
  // branches) is forbidden. Metric zero-state defaults below ("0.00", "10",
  // the sample tier list) are the approved mockup standard, not system data —
  // the derived hero never promotes them (utils/hero-metric.ts omits instead).
  const brand = (form.name || '').trim();
  const business = (businessName || '').trim() || t('wallet.preview.company');
  const defaults: Record<string, string | undefined> = {
    // A named customer (system data) wins; otherwise the designer's program
    // name (user input) is the face of the card — as in the approved mockups.
    customer_name: customerName || brand || t('wallet.preview.customer'),
    first_name: customerName?.split(' ')[0] || '',
    last_name: customerName?.split(' ').slice(1).join(' ') || '',
    email: '',
    program_name: brand || t('wallet.preview.programName'),
    card_name: brand || '',
    business_name: business,
    tenant_name: business,
    merchant_name: business,
    description: form.description || '',
    stamp_count: '0',
    stamps_required: '10',
    reward_description: t('wallet.preview.reward'),
    cashback_balance: '0.00',
    cashback_percentage: '5',
    membership_tier: t('wallet.studio.vip.defaultName'),
    referral_code: '',
    referral_count: '0',
    referrals_made: '0',
    discount_percentage: '5',
    discount_tier: t('wallet.studio.vip.badgeBronze'),
    current_tier: t('wallet.studio.vip.badgeBronze'),
    gift_balance: '0.00',
    balance: '0.00',
    points: '0',
    affiliate_code: '',
    enrolled_date: new Date().toISOString().slice(0, 10),
    benefits: t('wallet.studio.vip.perks'),
    company_name: t('wallet.preview.company'),
    corporate_discount: '10',
    coupon_usage: '0 / 1',
    coupon_redemption_count: '0',
    coupon_end_date: resolveValidityDisplay(cardTypeConfig, t),
    coupon_terms: (form as { terms_conditions?: string }).terms_conditions || '',
    usage_limit: '1',
    referrer_reward: t('wallet.preview.reward'),
    multipass_remaining: '10',
    bundle_remaining: '10',
    bundle_size: '10',
    bundle_price: '0.00',
    stamp_display: '0 / 10',
    perks: t('wallet.studio.vip.perks'),
    expiry_days: '365',
    tiers_list: `${t('wallet.studio.vip.badgeBronze')} 5%, ${t('wallet.studio.vip.badgeSilver')} 10%, ${t('wallet.studio.vip.badgeGold')} 15%`,
    qr_code: '',
    account_id: '',
    last_message: '',
    phone_number: '',
    visit_count: '0',
    purchase_total: '',
    membership_id: '',
    loyalty_points: '0',
    remaining_uses: '0',
    session_count: '0',
    friend_name: '',
    expiration_date: '',
    current_date: new Date().toISOString().slice(0, 10),
    barcode_data: '',
    // Card-info runtime fields (INF-01/INF-02) — bound to designer input or
    // real system data; demo metrics follow the approved mockup standard.
    terms: (form as { terms_conditions?: string }).terms_conditions || t('wallet.preview.terms'),
    expiry: resolveValidityDisplay(cardTypeConfig, t),
    next_reward: t('wallet.preview.reward'),
    points_to_next_reward: '0',
    points_balance: '0',
    total_visits: '0',
    reward_levels: `${t('wallet.studio.vip.badgeBronze')} 5%, ${t('wallet.studio.vip.badgeSilver')} 10%, ${t('wallet.studio.vip.badgeGold')} 15%`,
    reward_level_descriptions: `${t('wallet.studio.vip.badgeBronze')}: 5%, ${t('wallet.studio.vip.badgeSilver')}: 10%, ${t('wallet.studio.vip.badgeGold')}: 15%`,
    locations: '',
    issuer_info: business,
    serial_number: '',
    created_by: business,
    last_updated: new Date().toISOString().slice(0, 10),
    referral_share: '',
  };

  if (!cardTypeConfig) return defaults;

  const cfg = cardTypeConfig;
  switch (cfg.cardType) {
    case 'stamp': {
      const stampsReq = cfg.stampsRequired ?? 10;
      const stampsAt = cfg.stampsAtIssue ?? 0;
      return {
        ...defaults,
        stamp_count: String(stampsAt),
        stamps_required: String(stampsReq),
        stamp_display: `${stampsAt} / ${stampsReq}`,
        reward_description: cfg.rewardDescription || defaults.reward_description,
      };
    }
    case 'cashback': {
      const pct = cfg.cashbackPercentage ?? 5;
      const minPurchase = cfg.minimumPurchase ?? 0;
      return {
        ...defaults,
        cashback_percentage: String(pct),
        cashback_balance: `${t('wallet.studio.currency.symbol')}${minPurchase.toFixed(2)}`,
        membership_tier: cfg.tierName || defaults.membership_tier,
      };
    }
    case 'coupon': {
      const val = cfg.discountValue ?? 10;
      const limit = cfg.usageLimitPerCustomer ?? 1;
      return {
        ...defaults,
        discount_percentage: String(val),
        coupon_usage: `0 / ${limit}`,
        coupon_end_date: cfg.couponEndDate || defaults.coupon_end_date,
        coupon_terms: cfg.couponDescription || form.description || defaults.coupon_terms,
        offer_tag: cfg.offerTag || '',
      };
    }
    case 'vip_membership': {
      return {
        ...defaults,
        membership_tier: cfg.membershipName || defaults.membership_tier,
        perks: cfg.perks?.join(', ') || defaults.perks,
        expiry_days: cfg.validityPeriod === 'lifetime' ? t('wallet.preview.lifetime') : String(cfg.validityPeriod === 'annual' ? 365 : 30),
      };
    }
    case 'discount': {
      const firstTier = cfg.tiers?.[0];
      return {
        ...defaults,
        discount_percentage: firstTier ? String(firstTier.discountPercentage) : defaults.discount_percentage,
        discount_tier: firstTier?.tierName || defaults.discount_tier,
        tiers_list: cfg.tiers?.map((t) => `${t.tierName} ${t.discountPercentage}%`).join(', ') || defaults.tiers_list,
      };
    }
    case 'gift_certificate': {
      const firstDenom = cfg.denominations?.[0];
      return {
        ...defaults,
        gift_balance: firstDenom ? `${t('wallet.studio.currency.symbol')}${firstDenom.toFixed(2)}` : defaults.gift_balance,
        expiry_days: String(cfg.expiryDays ?? 365),
        occasion: cfg.occasion ? resolveOccasionLabel(cfg.occasion, t) : '',
      };
    }
    case 'affiliate': {
      return {
        ...defaults,
        // Pattern seeded so field templates can preview the format; it is a
        // generation format, never a code — hero/chip sourcing screens it out
        // (resolveCustomerCode, utils/hero-metric.ts).
        affiliate_code: cfg.affiliateCodePattern || defaults.affiliate_code,
        benefits: cfg.benefitsDescription || defaults.benefits,
        referral_banner: cfg.referralBannerText || '',
      };
    }
    case 'corporate_discount': {
      return {
        ...defaults,
        corporate_discount: String(cfg.corporateDiscountPercentage ?? 10),
        company_name: cfg.companyName || defaults.company_name,
      };
    }
    case 'referral_pass': {
      const maxRef = cfg.maxReferralsPerCustomer ?? 5;
      return {
        ...defaults,
        // Pattern seeded so field templates can preview the format; it is a
        // generation format, never a code — hero/chip sourcing screens it out
        // (resolveCustomerCode, utils/hero-metric.ts).
        referral_code: cfg.referralCodePattern || defaults.referral_code,
        referrals_made: `0 / ${maxRef}`,
        referrer_reward: cfg.referrerReward || defaults.referrer_reward,
        referee_reward: cfg.refereeReward || '',
      };
    }
    case 'multipass': {
      return {
        ...defaults,
        multipass_remaining: String(cfg.bundleSize ?? 10),
        bundle_size: String(cfg.bundleSize ?? 10),
        bundle_price: cfg.bundlePrice ? `${t('wallet.studio.currency.symbol')}${cfg.bundlePrice.toFixed(2)}` : defaults.bundle_price,
        pass_type_label: cfg.passTypeLabel || '',
      };
    }
    default:
      return defaults;
  }
}

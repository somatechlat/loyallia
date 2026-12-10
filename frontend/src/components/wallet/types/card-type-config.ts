/**
 * Card-type-specific configuration types for the Wallet Pass Studio.
 */

import type { CardType, ImageAsset } from './unified-state';
import { getCardPalette } from '../design-system';

/**
 * Maximum stamps required for a reward (STP-02) — the client caps a stamp
 * card at 30 stamps. Shared by the wizard config step, the studio StampTab
 * and the meta↔config mirror so every surface enforces the same ceiling.
 */
export const STAMPS_REQUIRED_MAX = 30;

export interface StampCardConfig {
  cardType: 'stamp';
  stampsRequired: number;
  rewardDescription: string;
  stampType: 'visit' | 'consumption';
  consumptionPerStamp: number;
  stampExpiry: 'unlimited' | number;
  stampStartDate?: string;
  stampEndDate?: string;
  stampsAtIssue: number;
  dailyStampLimit: number;
  birthdayStamps: number;
  /** Visual customization: shape of each stamp */
  stampShape: 'circle' | 'square' | 'star' | 'heart' | 'diamond' | 'hexagon';
  /** Visual customization: icon ID for empty stamp (resolved by IconRenderer) */
  stampIcon: string;
  /** Visual customization: icon ID for filled stamp (resolved by IconRenderer) */
  stampFilledIcon: string;
  /** Crop/transform for a custom PNG empty-stamp glyph (non-destructive, preview art). */
  stampIconCrop?: NonNullable<ImageAsset['crop']>;
  /** Crop/transform for a custom PNG filled-stamp glyph (non-destructive, preview art). */
  stampFilledIconCrop?: NonNullable<ImageAsset['crop']>;
  /** Visual customization: color of filled stamps */
  stampColor: string;
  /** Visual customization: grid layout for stamp display */
  stampGridLayout: '3x3' | '4x4' | '5x2' | '6x2' | 'dynamic';
}

export interface CashbackCardConfig {
  cardType: 'cashback';
  cashbackPercentage: number;
  minimumPurchase: number;
  creditExpiryDays: number;
  /** Credit expiry type: unlimited, defined period, or defined at issue */
  creditExpiryType: 'unlimited' | 'defined_period' | 'defined_at_issue';
  /** Tier name label */
  tierName?: string;
  /** Visual customization: coin icon URL */
  coinIcon: string;
  /** Visual customization: tier badge graphic URL */
  tierBadge: string;
  /** Visual customization: progress ring color */
  progressRingColor: string;
}

export interface CouponCardConfig {
  cardType: 'coupon';
  discountType: 'fixed_amount' | 'percentage';
  discountValue: number;
  usageLimitPerCustomer: number;
  couponDescription: string;
  specialPromotionText: string;
  couponExpiry: 'unlimited' | number;
  couponStartDate?: string;
  couponEndDate?: string;
  /** Header of the automatic "coupon saved" notification (wallet_settings.notifications.onEnroll.header). */
  pushTitle: string;
  /** Message of the automatic "coupon saved" notification (onEnroll.message). */
  pushMessage: string;
  /** Send a reminder a few days before the coupon expires (beforeExpiry dispatch). */
  expiryReminder: boolean;
  /** Header of the expiry reminder push. */
  expiryReminderTitle: string;
  /** Body of the expiry reminder push. */
  expiryReminderMessage: string;
  /** Visual customization: style of the cut/separation line */
  cutLineStyle: 'dashed' | 'dotted' | 'solid' | 'zigzag';
  /** Visual customization: style of the discount badge */
  discountBadgeStyle: 'pill' | 'banner' | 'circle' | 'tag';
  /** Visual customization: offer tag text or label */
  offerTag: string;
}

export interface AffiliateCardConfig {
  cardType: 'affiliate';
  affiliateCodePattern: string;
  benefitsDescription: string;
  /** Visual customization: partner logo image URL */
  partnerLogoUrl?: string;
  /** Visual customization: referral chain icon URL */
  referralChainIcon?: string;
  /** Visual customization: ambassador badge icon URL */
  ambassadorBadge?: string;
  /** Visual customization: badge accent color */
  badgeColor: string;
  /** Visual customization: banner text for referral section */
  referralBannerText: string;
}

export interface DiscountCardConfig {
  cardType: 'discount';
  tiers: Array<{
    tierName: string;
    threshold: number;
    discountPercentage: number;
  }>;
  /** Visual customization: icons for each tier badge */
  tierBadgeIcons: string[];
  /** Visual customization: progress bar accent color */
  progressBarColor: string;
  /** Visual customization: percentage display style */
  percentageDisplayStyle?: 'compact' | 'expanded' | 'badge';
  /** Visual customization: banner text for discount section */
  discountBannerText: string;
}

export interface GiftCertificateCardConfig {
  cardType: 'gift_certificate';
  denominations: number[];
  expiryDays: number;
  /** Visual customization: gift box graphic URL */
  boxGraphic: string;
  /** Visual customization: ribbon accent color */
  ribbonColor: string;
  /** Occasion for the gift */
  occasion?: string;
  /** Visual customization: denomination badge style or text */
  denominationBadge: string;
}

export interface VipMembershipCardConfig {
  cardType: 'vip_membership';
  membershipName: string;
  monthlyFee: number;
  annualFee: number;
  validityPeriod: 'monthly' | 'annual' | 'lifetime';
  perks: string[];
  /** Visual customization: crown or VIP icon URL */
  crownIcon: string;
  /** Visual customization: style of the membership badge */
  memberBadgeStyle: 'gold' | 'silver' | 'platinum' | 'bronze';
  /** Visual customization: icons for each benefit in the list */
  benefitsListIcons: string[];
}

export interface CorporateDiscountCardConfig {
  cardType: 'corporate_discount';
  corporateDiscountPercentage: number;
  companyName: string;
  employeeIdRequired: boolean;
  /** Visual customization: company logo image URL */
  companyLogoUrl?: string;
  /** Visual customization: building icon URL */
  buildingIcon?: string;
  /** Visual customization: department badge icon URL */
  departmentBadge?: string;
  /** Visual customization: badge visual style */
  badgeStyle: 'corporate' | 'standard' | 'minimal';
  /** Visual customization: ID badge accent color */
  idBadgeColor: string;
  /** Show security seal */
  securitySeal?: boolean;
}

export interface ReferralPassCardConfig {
  cardType: 'referral_pass';
  referrerReward: string;
  refereeReward: string;
  maxReferralsPerCustomer: number;
  referralCodePattern: string;
  /**
   * Referrals made so far — the preview's progress state. Defaults to 0
   * (a fresh pass). Real referral counts are runtime data.
   */
  referralsMade?: number;
  /** Visual customization: referral icon URL */
  referralIcon?: string;
  /** Visual customization: share button color */
  shareButtonColor: string;
  /** Visual customization: reward badge icon URL */
  rewardBadgeIcon: string;
  /** Visual customization: placeholder avatar graphic URL */
  friendAvatarPlaceholder: string;
}

export interface MultipassCardConfig {
  cardType: 'multipass';
  bundleSize: number;
  bundlePrice: number;
  passTypeLabel: string;
  /**
   * Uses left on the card — the preview's progress state. With no value the
   * card is fresh (all `bundleSize` uses remaining). Real redemption counts are
   * runtime data; this is the state the designer previews.
   */
  usesRemaining?: number;
  /** Visual customization: ticket graphic URL */
  ticketGraphic: string;
  /** Visual customization: punch or check icon URL */
  punchIcon: string;
  /** Visual customization: style of the bundle badge */
  bundleBadgeStyle: 'numeric' | 'visual' | 'minimal';
  /** Visual customization: used/remaining indicator style */
  indicatorStyle?: 'numeric' | 'visual' | 'minimal';
}

export type CardTypeConfig =
  | StampCardConfig
  | CashbackCardConfig
  | CouponCardConfig
  | AffiliateCardConfig
  | DiscountCardConfig
  | GiftCertificateCardConfig
  | VipMembershipCardConfig
  | CorporateDiscountCardConfig
  | ReferralPassCardConfig
  | MultipassCardConfig;

export function getDefaultCardTypeConfig(cardType: CardType): CardTypeConfig {
  switch (cardType) {
    case 'stamp':
      return {
        cardType: 'stamp',
        stampsRequired: 10,
        rewardDescription: '',
        stampType: 'visit',
        consumptionPerStamp: 1,
        stampExpiry: 'unlimited',
        stampsAtIssue: 0,
        dailyStampLimit: 1,
        birthdayStamps: 0,
        stampShape: 'circle',
        stampIcon: '',
        stampFilledIcon: '',
        stampColor: getCardPalette('stamp').accent,
        stampGridLayout: '5x2',
      };
    case 'cashback':
      return {
        cardType: 'cashback',
        cashbackPercentage: 5,
        minimumPurchase: 0,
        creditExpiryDays: 365,
        creditExpiryType: 'defined_period' as const,
        coinIcon: '',
        tierBadge: '',
        progressRingColor: getCardPalette('cashback').accent,
      };
    case 'coupon':
      return {
        cardType: 'coupon',
        discountType: 'percentage',
        discountValue: 10,
        usageLimitPerCustomer: 1,
        couponDescription: '',
        specialPromotionText: '',
        couponExpiry: 'unlimited',
        pushTitle: '',
        pushMessage: '',
        expiryReminder: false,
        expiryReminderTitle: '',
        expiryReminderMessage: '',
        cutLineStyle: 'dashed',
        discountBadgeStyle: 'pill',
        offerTag: '',
      };
    case 'affiliate':
      return {
        cardType: 'affiliate',
        affiliateCodePattern: '',
        benefitsDescription: '',
        partnerLogoUrl: '',
        badgeColor: getCardPalette('affiliate').accent,
        referralBannerText: '',
      };
    case 'discount':
      return {
        cardType: 'discount',
        tiers: [],
        tierBadgeIcons: [],
        progressBarColor: getCardPalette('discount').accent,
        discountBannerText: '',
      };
    case 'gift_certificate':
      return {
        cardType: 'gift_certificate',
        denominations: [],
        expiryDays: 365,
        boxGraphic: '',
        ribbonColor: getCardPalette('gift_certificate').accent,
        denominationBadge: '',
      };
    case 'vip_membership':
      return {
        cardType: 'vip_membership',
        membershipName: '',
        monthlyFee: 0,
        annualFee: 0,
        validityPeriod: 'monthly',
        perks: [],
        crownIcon: '',
        memberBadgeStyle: 'gold',
        benefitsListIcons: [],
      };
    case 'corporate_discount':
      return {
        cardType: 'corporate_discount',
        corporateDiscountPercentage: 10,
        companyName: '',
        employeeIdRequired: true,
        companyLogoUrl: '',
        badgeStyle: 'corporate',
        idBadgeColor: getCardPalette('corporate_discount').accent,
      };
    case 'referral_pass':
      return {
        cardType: 'referral_pass',
        referrerReward: '',
        refereeReward: '',
        maxReferralsPerCustomer: 5,
        referralCodePattern: '',
        shareButtonColor: getCardPalette('referral_pass').accent,
        rewardBadgeIcon: '',
        friendAvatarPlaceholder: '',
      };
    case 'multipass':
      return {
        cardType: 'multipass',
        bundleSize: 10,
        bundlePrice: 0,
        passTypeLabel: '',
        ticketGraphic: '',
        punchIcon: '',
        bundleBadgeStyle: 'numeric',
      };
    default:
      // Exhaustiveness check
      throw new Error(`Unknown card type: ${cardType as string}`);
  }
}

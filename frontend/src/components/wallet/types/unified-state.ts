/**
 * Unified v2 state model for the Wallet Pass Studio.
 * Replaces the split Apple/Google v1 model with a single source of truth.
 */

import type {
  UnifiedField,
  FieldGroup,
  LinkType,
  FieldNotifications,
} from './unified-field';

import type {
  BackField,
  BackLink,
  DetailImage,
  BackContent,
} from './back-content';

import type { CardTypeConfig } from './card-type-config';
import type { PassStyleOption } from './pass-schema';
import type { ProgramNotificationSettings } from './wallet-settings';
import type { StudioToolId } from '@/components/wallet/studio/tools';

/** Apple pass style. Single definition is PASS_STYLE_OPTIONS in pass-schema. */
export type PassStyle = PassStyleOption;
export type {
  UnifiedField,
  FieldGroup,
  LinkType,
  FieldNotifications,
};

// Re-export all back-content types
export type {
  BackField,
  BackLink,
  DetailImage,
  BackContent,
};

// Re-export all card-type config types
export type { CardTypeConfig };

// Re-export program notification settings
export type { ProgramNotificationSettings };

export type CardType =
  | 'stamp'
  | 'cashback'
  | 'coupon'
  | 'affiliate'
  | 'discount'
  | 'gift_certificate'
  | 'vip_membership'
  | 'corporate_discount'
  | 'referral_pass'
  | 'multipass';

export type Industry =
  | 'food'
  | 'retail'
  | 'services'
  | 'health'
  | 'entertainment'
  | 'transport'
  | 'education'
  | 'technology'
  | 'generic';

export type BarcodeFormat =
  | 'QR_CODE'
  | 'AZTEC'
  | 'PDF417'
  | 'CODE128'
  | 'CODE39'
  | 'CODABAR'
  | 'EAN13'
  | 'ITF'
  | 'DATA_MATRIX';

export type PlatformView = 'both' | 'apple' | 'google';

export type GooglePassType = 'LoyaltyClass' | 'OfferClass' | 'GiftCardClass' | 'GenericClass';

export interface ImageAsset {
  url: string;
  width: number;
  height: number;
  /**
   * Non-destructive crop/transform applied in previews and export.
   * Offsets are fractions of the render box (0 = centred, 0.25 = shifted a
   * quarter of the box right/down) so the same crop lands identically in the
   * crop editor, both preview faces and the baked pass assets at any size.
   */
  crop?: {
    zoom: number;
    offsetX: number;
    offsetY: number;
    rotate: number;
    flipH: boolean;
    flipV: boolean;
  };
}

export interface BarcodeConfig {
  format: BarcodeFormat;
  message: string;
  messageEncoding: string;
  altText?: string;
}

interface NFCConfig {
  enabled: boolean;
  message?: string;
  requiresAuthentication: boolean;
  encryptionPublicKey?: string;
}

export interface LocationConfig {
  id: string;
  latitude: number;
  longitude: number;
  altitude?: number;
  relevantText?: string;
}

export interface BeaconConfig {
  id: string;
  uuid: string;
  major: number;
  minor: number;
  relevantText?: string;
}

export interface AppleSpecificConfig {
  passStyle: PassStyle;
  description: string;
  organizationName: string;
  appLaunchURL?: string;
  nfc: NFCConfig;
  locations: LocationConfig[];
  beacons: BeaconConfig[];
  suppressStripShine: boolean;
  sharingProhibited: boolean;
  voided: boolean;
  expirationDate?: string;
}

/**
 * Google Wallet info module (infoModuleData) presentation settings — INF-03.
 *
 * The module content is the shared card-info field selection (the same
 * designer toggles that feed the Apple back fields); these options only
 * control how Google renders those label/value rows.
 */
interface GoogleInfoModuleConfig {
  /** Emit the card-info fields as infoModuleData rows on the Google pass. */
  enabled: boolean;
  /** Show the pass' last update timestamp under the rows (showLastUpdateTime). */
  showLastUpdateTime: boolean;
}

export interface GoogleSpecificConfig {
  passType: GooglePassType;
  programName: string;
  hexBackgroundColor: string;
  heroImage?: ImageAsset;
  smartTapRedemptionValue?: string;
  groupingId?: string;
  reviewStatus: 'UNDER_REVIEW' | 'approved' | 'rejected';
  allowMultipleUsers: 'ONE_USER_ALL_DEVICES' | 'ONE_USER_ONE_DEVICE' | 'MULTIPLE_USERS';
  homepageUri?: string;
  helpUri?: string;
  messages: Array<{ header: string; body: string }>;
  notifyPreference: boolean;
  /**
   * Info module settings (INF-03). Absent on states saved before INF-03 —
   * those keep the legacy text-module rendering until the merchant opts in.
   */
  infoModule?: GoogleInfoModuleConfig;
}

export interface WalletColors {
  background: string;
  foreground: string;
  label: string;
  accent: string;
  /** Background color for the central content area (coupon strip, cashback zone). Empty = use card background. */
  centralBackground?: string;
  /**
   * Stamp-card area background — "fondo debajo de los sellos" (B.7.3).
   * Empty = fall back to `centralBackground`. Not painted when a background
   * image is uploaded: the image takes priority over the color.
   */
  stampAreaBackground?: string;
}

export interface WalletImages {
  logo?: ImageAsset;
  logo2x?: ImageAsset;
  logo3x?: ImageAsset;
  /** Apple iOS 27+ primary logo (30pt tall, 30–126pt wide). */
  primaryLogo?: ImageAsset;
  /** Apple event ticket secondary logo (12×12 – 12×135pt, iOS 18+). */
  secondaryLogo?: ImageAsset;
  strip?: ImageAsset;
  strip2x?: ImageAsset;
  strip3x?: ImageAsset;
  thumbnail?: ImageAsset;
  thumbnail2x?: ImageAsset;
  icon?: ImageAsset;
  icon2x?: ImageAsset;
  heroImage?: ImageAsset;
  wideLogo?: ImageAsset;
  imageModule?: ImageAsset;
  background?: ImageAsset; // Apple event ticket background (blurred)
  /** Apple poster styles background artwork (unblurred, iOS 27+). */
  backgroundArtwork?: ImageAsset;
  /** Apple airline boarding footer strip (iOS 26+). */
  footer?: ImageAsset;
}

export type ActiveTab = StudioToolId;

export interface WalletPassStudioState {
  version: 2;
  id: string;
  name: string;

  cardType: CardType;
  industry: Industry;

  colors: WalletColors;
  images: WalletImages;

  fields: UnifiedField[];
  cardTypeConfig: CardTypeConfig;

  barcode: BarcodeConfig;
  backContent: BackContent;

  apple: AppleSpecificConfig;
  google: GoogleSpecificConfig;

  /** Program-level enroll/redeem/value-change notifications. */
  programNotifications: ProgramNotificationSettings;

  ui: {
    activeTab: ActiveTab;
    platformView: PlatformView;
    showBack: boolean;
    /** Draw the device chrome around previews (iPhone/Pixel shell). */
    showDeviceFrame: boolean;
    zoom: number;
    showGrid?: boolean;
    appliedTemplateId?: string;
    isModified: boolean;
  };
}

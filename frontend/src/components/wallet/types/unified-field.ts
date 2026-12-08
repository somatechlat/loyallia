/**
 * Field-related types for the Wallet Pass Studio unified v2 model.
 */

export type FieldGroup = 'header' | 'primary' | 'secondary' | 'auxiliary' | 'back';

type TextAlignment =
  | 'PKTextAlignmentLeft'
  | 'PKTextAlignmentCenter'
  | 'PKTextAlignmentRight'
  | 'PKTextAlignmentNatural';

type DateStyle =
  | 'PKDateStyleNone'
  | 'PKDateStyleShort'
  | 'PKDateStyleMedium'
  | 'PKDateStyleLong'
  | 'PKDateStyleFull';

type TimeStyle =
  | 'PKTimeStyleNone'
  | 'PKTimeStyleShort'
  | 'PKTimeStyleMedium'
  | 'PKTimeStyleLong'
  | 'PKTimeStyleFull';

type NumberStyle =
  | 'PKNumberStyleDecimal'
  | 'PKNumberStylePercent'
  | 'PKNumberStyleScientific'
  | 'PKNumberStyleSpellOut';

export type LinkType = 'website' | 'email' | 'phone' | 'map' | 'social';

export type FieldDataType = 'text' | 'date' | 'number' | 'currency' | 'url' | 'phone' | 'email';

interface AppleFieldOptions {
  textAlignment?: TextAlignment;
  dateStyle?: DateStyle;
  timeStyle?: TimeStyle;
  numberStyle?: NumberStyle;
  currencyCode?: string;
  attributedValue?: string;
}

interface GoogleFieldOptions {
  isPredefined: boolean;
  predefinedPath?: string;
  textModulesId?: string;
}

interface AppleChangeMessageConfig {
  enabled: boolean;
  message: string;
}

export interface GoogleMessageConfig {
  enabled: boolean;
  header: string;
  body: string;
  trigger: 'onChange' | 'scheduled' | 'beforeExpiry';
  daysBeforeExpiry?: number;
  durationDays?: number;
  /** ISO datetime used when `trigger === 'scheduled'`. */
  scheduledAt?: string;
}

export interface FieldNotifications {
  appleChangeMessage?: AppleChangeMessageConfig;
  googleMessage?: GoogleMessageConfig;
}

interface FieldFormatting {
  isLink: boolean;
  linkUrl?: string;
  linkType?: LinkType;
}

export interface UnifiedField {
  id: string;
  label: string;
  value: string;
  fieldGroup: FieldGroup;
  order: number;
  showOnApple: boolean;
  showOnGoogle: boolean;
  isDynamic: boolean;
  dynamicTemplate?: string;
  dataType: FieldDataType;
  appleOptions: AppleFieldOptions;
  googleOptions: GoogleFieldOptions;
  notifications: FieldNotifications;
  formatting: FieldFormatting;
}

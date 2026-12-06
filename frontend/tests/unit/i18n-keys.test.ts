/**
 * i18n key-existence gate for dynamic `t()` families in the Wallet Designer.
 *
 * Dynamic key building (`t(\`wallet.studio.cashback.expiry${...}\`)`) leaks raw
 * keys into the UI when a locale entry is missing. This test enumerates every
 * key those families can produce and asserts both locales carry them.
 */
import { describe, it, expect } from 'vitest';
import es from '@/lib/i18n/locales/es.json';
import en from '@/lib/i18n/locales/en.json';

const locales: Array<[string, Record<string, string>]> = [
  ['es', es as Record<string, string>],
  ['en', en as Record<string, string>],
];

/** Every key a dynamic `t()` site in the wallet studio can request. */
const DYNAMIC_KEY_FAMILIES: Record<string, string[]> = {
  'wallet.studio.cashback.expiry*': [
    'wallet.studio.cashback.expiryUnlimited',
    'wallet.studio.cashback.expiryDefined',
    'wallet.studio.cashback.expiryAtIssue',
    'wallet.studio.cashback.expiryType',
    'wallet.studio.cashback.expiryDays',
    'wallet.studio.cashback.expiryDaysAfterIssue',
  ],
  'programs.cardTypes.*': [
    'programs.cardTypes.stamp',
    'programs.cardTypes.cashback',
    'programs.cardTypes.coupon',
    'programs.cardTypes.affiliate',
    'programs.cardTypes.discount',
    'programs.cardTypes.gift_certificate',
    'programs.cardTypes.vip_membership',
    'programs.cardTypes.corporate_discount',
    'programs.cardTypes.referral_pass',
    'programs.cardTypes.multipass',
  ],
  'wallet.studio.group.{group}.title|subtitle': [
    'wallet.studio.group.header.title',
    'wallet.studio.group.header.subtitle',
    'wallet.studio.group.primary.title',
    'wallet.studio.group.primary.subtitle',
    'wallet.studio.group.secondary.title',
    'wallet.studio.group.secondary.subtitle',
    'wallet.studio.group.auxiliary.title',
    'wallet.studio.group.auxiliary.subtitle',
    'wallet.studio.group.back.title',
    'wallet.studio.group.back.subtitle',
    'wallet.studio.group.add.header',
    'wallet.studio.group.add.primary',
    'wallet.studio.group.add.secondary',
    'wallet.studio.group.add.auxiliary',
    'wallet.studio.group.add.back',
    'wallet.studio.group.add',
  ],
  'wallet.studio.backDesign.cardInfo.*': [
    'wallet.studio.backDesign.cardInfo.terms',
    'wallet.studio.backDesign.cardInfo.expiry',
    'wallet.studio.backDesign.cardInfo.nextReward',
    'wallet.studio.backDesign.cardInfo.pointsToNextReward',
    'wallet.studio.backDesign.cardInfo.pointsBalance',
    'wallet.studio.backDesign.cardInfo.totalVisits',
    'wallet.studio.backDesign.cardInfo.rewardLevels',
    'wallet.studio.backDesign.cardInfo.rewardLevelDescriptions',
    'wallet.studio.backDesign.cardInfo.locations',
    'wallet.studio.backDesign.cardInfo.companyName',
    'wallet.studio.backDesign.cardInfo.issuer',
    'wallet.studio.backDesign.cardInfo.serialNumber',
    'wallet.studio.backDesign.cardInfo.createdBy',
    'wallet.studio.backDesign.cardInfo.lastUpdated',
    'wallet.studio.backDesign.cardInfo.referralShare',
  ],
  'wallet.studio.fieldValidation.*': [
    'wallet.studio.fieldValidation.combinedLimitWarning',
    'wallet.studio.fieldValidation.fieldLabelRequired',
    'wallet.studio.fieldValidation.fieldValueRequired',
    'wallet.studio.fieldValidation.groupExceedsLimit',
    'wallet.studio.fieldValidation.tooManyFrontFields',
    'wallet.studio.fieldValidation.googleRowMaxItems',
    'wallet.studio.fieldValidation.unknownDynamicTemplate',
  ],
  'wallet.studio.overlay.*': [
    'wallet.studio.overlay.title',
    'wallet.studio.overlay.back',
    'wallet.studio.overlay.close',
    'wallet.studio.overlay.done',
    'wallet.studio.overlay.escHint',
  ],
  'wallet.studio.summary.*': [
    'wallet.studio.summary.title',
    'wallet.studio.summary.description',
    'wallet.studio.summary.open',
    'wallet.studio.summary.edit',
    'wallet.studio.summary.empty',
    'wallet.studio.summary.customized',
    'wallet.studio.summary.platform',
  ],
  // CashbackRewardsConfig + cashback-rewards.ts build these keys dynamically
  // (`DISPLAY_PREFIX + \`pointsLifetime.${unit}\``, `ERRORS_PREFIX + error.key`).
  'programs.cashbackRewards.pointsLifetime.*': [
    'programs.cashbackRewards.pointsLifetime.permanent',
    'programs.cashbackRewards.pointsLifetime.days',
    'programs.cashbackRewards.pointsLifetime.months',
    'programs.cashbackRewards.pointsLifetime.years',
    'programs.cashbackRewards.happyHour.active',
    'programs.cashbackRewards.tier.multiplier',
  ],
  'programs.cashbackRewards.errors.*': [
    'programs.cashbackRewards.errors.pointsLifetime.valueRequired',
    'programs.cashbackRewards.errors.pointsLifetime.unitRequired',
    'programs.cashbackRewards.errors.happyHours.daysRequired',
    'programs.cashbackRewards.errors.happyHours.daysUnique',
    'programs.cashbackRewards.errors.happyHours.daysRange',
    'programs.cashbackRewards.errors.happyHours.timeFormat',
    'programs.cashbackRewards.errors.happyHours.timeOrder',
    'programs.cashbackRewards.errors.happyHours.multiplierRange',
    'programs.cashbackRewards.errors.happyHours.labelTooLong',
    'programs.cashbackRewards.errors.happyHours.tooMany',
    'programs.cashbackRewards.errors.happyHours.overlap',
    'programs.cashbackRewards.errors.tiers.count',
    'programs.cashbackRewards.errors.tiers.nameRequired',
    'programs.cashbackRewards.errors.tiers.nameTooLong',
    'programs.cashbackRewards.errors.tiers.nameUnique',
    'programs.cashbackRewards.errors.tiers.thresholdInvalid',
    'programs.cashbackRewards.errors.tiers.thresholdOrder',
    'programs.cashbackRewards.errors.tiers.multiplierRange',
    'programs.cashbackRewards.errors.tiers.benefitsTooLong',
  ],
};

describe('i18n dynamic key families', () => {
  for (const [family, keys] of Object.entries(DYNAMIC_KEY_FAMILIES)) {
    for (const [lang, dict] of locales) {
      it(`${lang} has every key in ${family}`, () => {
        const missing = keys.filter((k) => typeof dict[k] !== 'string' || dict[k].length === 0);
        expect(missing, `missing in ${lang}: ${missing.join(', ')}`).toEqual([]);
      });
    }
  }

  for (const [lang, dict] of locales) {
    it(`${lang} has no raw-key leak placeholders (wallet.studio.*)`, () => {
      const leaked = Object.entries(dict)
        .filter(([k, v]) => k.startsWith('wallet.studio.') && (v === k || v === ''))
        .map(([k]) => k);
      expect(leaked).toEqual([]);
    });
  }
});

/* ── Locale parity (MEDIUM-1) ─────────────────────────────────────────── */

/**
 * Flatten a locale file into its leaf paths. The files mix flat dotted keys
 * ("a.b.c": "...") and nested objects ({ a: { b: { c: "..." } } }); both are
 * valid for `getNestedValue`, so parity is checked on the resolved paths.
 */
function leafPaths(obj: Record<string, unknown>, prefix = '', out = new Set<string>()): Set<string> {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      leafPaths(value as Record<string, unknown>, path, out);
    } else {
      out.add(path);
    }
  }
  return out;
}

describe('i18n locale parity', () => {
  const esPaths = leafPaths(es as Record<string, unknown>);
  const enPaths = leafPaths(en as Record<string, unknown>);

  it('en has every es leaf key', () => {
    const missing = [...esPaths].filter((k) => !enPaths.has(k)).sort();
    expect(missing, `missing in en: ${missing.join(', ')}`).toEqual([]);
  });

  it('es has every en leaf key', () => {
    const missing = [...enPaths].filter((k) => !esPaths.has(k)).sort();
    expect(missing, `missing in es: ${missing.join(', ')}`).toEqual([]);
  });
});

/* ── Password policy copy (MEDIUM-2) ──────────────────────────────────── */

/**
 * Password minimum-length copy must interpolate `{min}` (fed from
 * `PASSWORD_MIN_LENGTH`) so the UI can never advertise a stale minimum
 * (it previously hard-coded 12 in some strings and 8 in others while the
 * enforced policy is 12 everywhere).
 */
describe('i18n password minimum copy', () => {
  const MIN_LENGTH_KEYS = [
    'auth.resetPassword.newPasswordPlaceholder',
    'dashboard.profile.newPasswordPlaceholder',
    'superadmin.tenants.detail.newPasswordPlaceholder',
  ];

  for (const [lang, dict] of locales) {
    it(`${lang} interpolates {min} in password minimum copy`, () => {
      for (const key of MIN_LENGTH_KEYS) {
        expect(typeof dict[key], `missing in ${lang}: ${key}`).toBe('string');
        expect(dict[key], `${lang}:${key} must interpolate {min}`).toContain('{min}');
      }
    });
  }
});

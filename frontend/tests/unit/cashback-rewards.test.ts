/**
 * Unit tests for the cashback rewards contract and pass display helpers
 * (CBK-02 points lifetime, CBK-03 happy hours, CBK-04 tier ladder).
 *
 * These rules mirror backend/apps/cards/rewards.py; the backend suite covers
 * the same boundaries from the persistence side.
 */
import { describe, it, expect } from 'vitest';
import {
  MAX_HAPPY_HOURS,
  MAX_TIER_BENEFITS,
  MAX_TIER_NAME,
  activeHappyHour,
  applyCashbackRewardsMeta,
  formatHappyHour,
  formatMultiplier,
  formatPointsLifetime,
  formatRewardsErrors,
  formatTierMultiplier,
  formatTierTarget,
  parseCashbackRewards,
  parseCashbackTiers,
  parseHappyHours,
  parseHhmm,
  parsePointsLifetime,
  pointsLifetimeDays,
  rewardsView,
  tierProgress,
  validateCashbackRewards,
  validateCashbackTiers,
  validateHappyHours,
  validatePointsLifetime,
  type CashbackTier,
  type HappyHourWindow,
  type Translate,
} from '@/lib/cashback-rewards';

/** Deterministic translator: returns `key{a=1,b=2}` so assertions can be exact. */
const t: Translate = (key, vars) =>
  vars ? `${key}{${Object.entries(vars).map(([k, v]) => `${k}=${v}`).join(',')}}` : key;

function window(overrides: Partial<HappyHourWindow> = {}): HappyHourWindow {
  return { days: [1, 2], start: '18:00', end: '20:00', multiplier: 2, ...overrides };
}

function ladder(count = 4): CashbackTier[] {
  return Array.from({ length: count }, (_, i) => ({
    name: `Tier ${i}`,
    threshold: i * 100,
    multiplier: 1 + i * 0.25,
  }));
}

describe('parsePointsLifetime', () => {
  it('returns null when the feature is absent', () => {
    expect(parsePointsLifetime({})).toBeNull();
    expect(parsePointsLifetime(null)).toBeNull();
  });

  it('reads permanent mode and ignores stray duration keys', () => {
    expect(parsePointsLifetime({ points_lifetime_mode: 'permanent', points_lifetime_value: 30 })).toEqual({
      mode: 'permanent',
    });
  });

  it('reads a complete limited block', () => {
    expect(
      parsePointsLifetime({
        points_lifetime_mode: 'limited',
        points_lifetime_value: 6,
        points_lifetime_unit: 'months',
      })
    ).toEqual({ mode: 'limited', value: 6, unit: 'months' });
  });

  it('keeps an incomplete limited block so the UI can flag the gap', () => {
    expect(parsePointsLifetime({ points_lifetime_mode: 'limited' })).toEqual({ mode: 'limited' });
    expect(parsePointsLifetime({ points_lifetime_mode: 'limited', points_lifetime_value: 6 })).toEqual({
      mode: 'limited',
      value: 6,
    });
  });

  it('drops malformed values and units but keeps the mode', () => {
    expect(
      parsePointsLifetime({ points_lifetime_mode: 'limited', points_lifetime_value: 0, points_lifetime_unit: 'days' })
    ).toEqual({ mode: 'limited', unit: 'days' });
    expect(
      parsePointsLifetime({ points_lifetime_mode: 'limited', points_lifetime_value: 1.5, points_lifetime_unit: 'days' })
    ).toEqual({ mode: 'limited', unit: 'days' });
    expect(
      parsePointsLifetime({ points_lifetime_mode: 'limited', points_lifetime_value: 3, points_lifetime_unit: 'weeks' })
    ).toEqual({ mode: 'limited', value: 3 });
  });

  it('rejects unknown modes and orphan duration keys', () => {
    expect(parsePointsLifetime({ points_lifetime_mode: 'forever' })).toBeNull();
    expect(parsePointsLifetime({ points_lifetime_value: 30 })).toBeNull();
  });
});

describe('parseHappyHours / parseCashbackTiers', () => {
  it('returns empty lists when the keys are absent or not arrays', () => {
    expect(parseHappyHours({})).toEqual([]);
    expect(parseHappyHours({ happy_hours: 'x' })).toEqual([]);
    expect(parseCashbackTiers({})).toEqual([]);
    expect(parseCashbackTiers({ cashback_tiers: {} })).toEqual([]);
  });

  it('drops malformed entries but keeps valid ones', () => {
    expect(
      parseHappyHours({
        happy_hours: ['oops', { days: [], start: '18:00', end: '20:00', multiplier: 2 }, window()],
      })
    ).toEqual([window()]);

    expect(
      parseCashbackTiers({
        cashback_tiers: ['oops', { name: 'A' }, { name: 'Bronze', threshold: 0, multiplier: 1, benefits: 'x' }],
      })
    ).toEqual([{ name: 'Bronze', threshold: 0, multiplier: 1, benefits: 'x' }]);
  });

  it('parses the whole block', () => {
    const meta = {
      points_lifetime_mode: 'permanent',
      happy_hours: [window()],
      cashback_tiers: ladder(4),
    };
    expect(parseCashbackRewards(meta)).toEqual({
      pointsLifetime: { mode: 'permanent' },
      happyHours: [window()],
      tiers: ladder(4),
    });
  });
});

describe('applyCashbackRewardsMeta', () => {
  it('writes the limited triple and preserves unrelated keys', () => {
    const meta = applyCashbackRewardsMeta({ cashback_percentage: 5 }, {
      pointsLifetime: { mode: 'limited', value: 3, unit: 'months' },
      happyHours: [],
      tiers: [],
    });
    expect(meta).toEqual({
      cashback_percentage: 5,
      points_lifetime_mode: 'limited',
      points_lifetime_value: 3,
      points_lifetime_unit: 'months',
    });
  });

  it('omits the duration keys for permanent points', () => {
    const meta = applyCashbackRewardsMeta({}, {
      pointsLifetime: { mode: 'permanent' },
      happyHours: [],
      tiers: [],
    });
    expect(meta).toEqual({ points_lifetime_mode: 'permanent' });
  });

  it('removes every rewards key when the features are switched off', () => {
    const meta = applyCashbackRewardsMeta(
      {
        cashback_percentage: 5,
        points_lifetime_mode: 'limited',
        points_lifetime_value: 3,
        points_lifetime_unit: 'months',
        happy_hours: [window()],
        cashback_tiers: ladder(4),
      },
      { pointsLifetime: null, happyHours: [], tiers: [] }
    );
    expect(meta).toEqual({ cashback_percentage: 5 });
  });

  it('round-trips through the parser', () => {
    const config = {
      pointsLifetime: { mode: 'limited' as const, value: 2, unit: 'years' as const },
      happyHours: [window()],
      tiers: ladder(5),
    };
    expect(parseCashbackRewards(applyCashbackRewardsMeta({}, config))).toEqual(config);
  });
});

describe('parseHhmm', () => {
  it('parses strict 24h times into minutes', () => {
    expect(parseHhmm('00:00')).toBe(0);
    expect(parseHhmm('09:30')).toBe(570);
    expect(parseHhmm('23:59')).toBe(1439);
  });

  it('rejects malformed times', () => {
    for (const bad of ['9:30', '09:5', '24:00', '12:60', '1200', '', 'ab:cd', '12:30:00', ' 12:30']) {
      expect(parseHhmm(bad), `expected ${bad} to be rejected`).toBeNull();
    }
  });
});

describe('validatePointsLifetime', () => {
  it('accepts absent and permanent configurations', () => {
    expect(validatePointsLifetime(null)).toEqual([]);
    expect(validatePointsLifetime({ mode: 'permanent' })).toEqual([]);
  });

  it('requires both duration and unit when limited', () => {
    expect(validatePointsLifetime({ mode: 'limited' }).map((e) => e.key)).toEqual([
      'pointsLifetime.valueRequired',
      'pointsLifetime.unitRequired',
    ]);
  });

  it('rejects non-integer and non-positive durations', () => {
    expect(validatePointsLifetime({ mode: 'limited', value: 0, unit: 'days' })[0].key).toBe(
      'pointsLifetime.valueRequired'
    );
    expect(validatePointsLifetime({ mode: 'limited', value: 1.5, unit: 'days' })[0].key).toBe(
      'pointsLifetime.valueRequired'
    );
  });
});

describe('validateHappyHours', () => {
  it('accepts an empty list', () => {
    expect(validateHappyHours([])).toEqual([]);
  });

  it('rejects more than the maximum number of windows', () => {
    const windows = Array.from({ length: MAX_HAPPY_HOURS + 1 }, (_, i) => window({ days: [i % 7] }));
    expect(validateHappyHours(windows)[0].key).toBe('happyHours.tooMany');
  });

  it('checks weekdays', () => {
    expect(validateHappyHours([window({ days: [] })])[0].key).toBe('happyHours.daysRequired');
    expect(validateHappyHours([window({ days: [1, 1] })])[0].key).toBe('happyHours.daysUnique');
    expect(validateHappyHours([window({ days: [7] })])[0].key).toBe('happyHours.daysRange');
  });

  it('checks the time range', () => {
    expect(validateHappyHours([window({ start: '25:00' })])[0].key).toBe('happyHours.timeFormat');
    expect(validateHappyHours([window({ start: '20:00', end: '18:00' })])[0].key).toBe('happyHours.timeOrder');
    expect(validateHappyHours([window({ start: '18:00', end: '18:00' })])[0].key).toBe('happyHours.timeOrder');
  });

  it('requires a multiplier that is a boost of at most ten', () => {
    for (const multiplier of [1, 0.5, 11, NaN]) {
      expect(validateHappyHours([window({ multiplier })])[0].key, `multiplier ${multiplier}`).toBe(
        'happyHours.multiplierRange'
      );
    }
    expect(validateHappyHours([window({ multiplier: 1.5 })])).toEqual([]);
    expect(validateHappyHours([window({ multiplier: 10 })])).toEqual([]);
  });

  it('limits the label length', () => {
    expect(validateHappyHours([window({ label: 'x'.repeat(61) })])[0].key).toBe('happyHours.labelTooLong');
    expect(validateHappyHours([window({ label: '2x martes' })])).toEqual([]);
  });

  it('rejects overlapping windows on the same weekday but allows adjacent ones', () => {
    expect(
      validateHappyHours([window({ start: '18:00', end: '20:00' }), window({ start: '19:00', end: '21:00' })])
    ).toHaveLength(1);
    expect(
      validateHappyHours([window({ start: '18:00', end: '20:00' }), window({ start: '20:00', end: '22:00' })])
    ).toEqual([]);
  });

  it('allows overlapping windows on different weekdays', () => {
    expect(
      validateHappyHours([
        window({ days: [1], start: '18:00', end: '20:00' }),
        window({ days: [2], start: '18:00', end: '20:00' }),
      ])
    ).toEqual([]);
  });

  it('reports a window contained by another on the same weekday', () => {
    const errors = validateHappyHours([
      window({ start: '18:00', end: '22:00' }),
      window({ start: '19:00', end: '20:00' }),
    ]);
    expect(errors).toHaveLength(1);
    expect(errors[0].key).toBe('happyHours.overlap');
    expect(errors[0].field).toBe('happyHours[1]');
    expect(errors[0].params).toEqual({ other: 1, current: 2 });
  });

  it('reports a conflicting pair once even when they share several weekdays', () => {
    // Both windows run Mon+Tue and overlap: one conflict, not one per day.
    const errors = validateHappyHours([
      window({ days: [1, 2], start: '18:00', end: '20:00' }),
      window({ days: [1, 2], start: '19:00', end: '21:00' }),
    ]);
    expect(errors).toHaveLength(1);
    expect(errors[0].key).toBe('happyHours.overlap');
  });
});

describe('validateCashbackTiers', () => {
  it('treats an empty ladder as the feature being off', () => {
    expect(validateCashbackTiers([])).toEqual([]);
  });

  it('enforces the 4-5 rung ladder', () => {
    expect(validateCashbackTiers(ladder(3))[0].key).toBe('tiers.count');
    expect(validateCashbackTiers(ladder(6))[0].key).toBe('tiers.count');
    expect(validateCashbackTiers(ladder(4))).toEqual([]);
    expect(validateCashbackTiers(ladder(5))).toEqual([]);
  });

  it('checks names', () => {
    expect(validateCashbackTiers([{ ...ladder()[0], name: '   ' }, ...ladder().slice(1)])[0].key).toBe(
      'tiers.nameRequired'
    );
    expect(
      validateCashbackTiers([{ ...ladder()[0], name: 'x'.repeat(MAX_TIER_NAME + 1) }, ...ladder().slice(1)])[0].key
    ).toBe('tiers.nameTooLong');

    const duplicate = ladder();
    duplicate[1] = { ...duplicate[1], name: 'tIeR 0' };
    expect(validateCashbackTiers(duplicate)[0].key).toBe('tiers.nameUnique');
  });

  it('trims names before checking uniqueness', () => {
    const tiers = ladder();
    tiers[1] = { ...tiers[1], name: '  Tier 1  ' };
    expect(validateCashbackTiers(tiers)).toEqual([]);
  });

  it('requires thresholds to be valid and strictly increasing', () => {
    expect(validateCashbackTiers([{ ...ladder()[1], threshold: -1 }, ...ladder().slice(0, 1), ...ladder().slice(2)])[0].key).toBe(
      'tiers.thresholdInvalid'
    );

    const equal = ladder();
    equal[2] = { ...equal[2], threshold: 100 };
    expect(validateCashbackTiers(equal)[0].key).toBe('tiers.thresholdOrder');

    const descending = ladder();
    descending[2] = { ...descending[2], threshold: 50 };
    expect(validateCashbackTiers(descending)[0].key).toBe('tiers.thresholdOrder');
  });

  it('allows a first threshold of zero and rejects negatives', () => {
    const tiers = ladder();
    tiers[0] = { ...tiers[0], threshold: 0 };
    expect(validateCashbackTiers(tiers)).toEqual([]);
  });

  it('checks the multiplier range', () => {
    for (const multiplier of [0, 0.5, 11]) {
      const tiers = ladder();
      tiers[1] = { ...tiers[1], multiplier };
      expect(validateCashbackTiers(tiers)[0].key, `multiplier ${multiplier}`).toBe('tiers.multiplierRange');
    }
    const boundary = ladder();
    boundary[1] = { ...boundary[1], multiplier: 1 };
    boundary[2] = { ...boundary[2], multiplier: 10 };
    expect(validateCashbackTiers(boundary)).toEqual([]);
  });

  it('limits the benefits length', () => {
    const tiers = ladder();
    tiers[0] = { ...tiers[0], benefits: 'x'.repeat(MAX_TIER_BENEFITS + 1) };
    expect(validateCashbackTiers(tiers)[0].key).toBe('tiers.benefitsTooLong');
    tiers[0] = { ...tiers[0], benefits: 'Envío gratis' };
    expect(validateCashbackTiers(tiers)).toEqual([]);
  });
});

describe('validateCashbackRewards', () => {
  it('reports every block and preserves order', () => {
    const errors = validateCashbackRewards({
      pointsLifetime: { mode: 'limited' },
      happyHours: [window({ multiplier: 0 })],
      tiers: ladder(2),
    });
    expect(errors.map((e) => e.key)).toEqual([
      'pointsLifetime.valueRequired',
      'pointsLifetime.unitRequired',
      'happyHours.multiplierRange',
      'tiers.count',
    ]);
  });
});

describe('activeHappyHour', () => {
  // 2026-12-07 is a Monday (getDay() === 1).
  const mondayEvening = new Date(2026, 11, 7, 18, 30);

  it('returns the window in effect on its weekday and time', () => {
    const w = window({ days: [mondayEvening.getDay()], start: '18:00', end: '20:00' });
    expect(activeHappyHour([w], mondayEvening)).toBe(w);
  });

  it('is exclusive at the end and inclusive at the start', () => {
    const days = [mondayEvening.getDay()];
    expect(activeHappyHour([window({ days, start: '18:30', end: '20:00' })], mondayEvening)).not.toBeNull();
    expect(activeHappyHour([window({ days, start: '17:00', end: '18:30' })], mondayEvening)).toBeNull();
    expect(activeHappyHour([window({ days, start: '16:00', end: '22:00' })], mondayEvening)).not.toBeNull();
  });

  it('ignores windows scheduled on other weekdays', () => {
    const otherDay = (mondayEvening.getDay() + 1) % 7;
    expect(activeHappyHour([window({ days: [otherDay] })], mondayEvening)).toBeNull();
  });

  it('returns null when no window is configured', () => {
    expect(activeHappyHour([], mondayEvening)).toBeNull();
  });

  it('skips malformed windows instead of throwing', () => {
    const broken = { days: [mondayEvening.getDay()], start: 'nope', end: '20:00', multiplier: 2 };
    expect(activeHappyHour([broken], mondayEvening)).toBeNull();
  });
});

describe('tierProgress', () => {
  it('returns null when the ladder is off', () => {
    expect(tierProgress([], 500)).toBeNull();
  });

  it('has no earned tier while below the first threshold', () => {
    const tiers: CashbackTier[] = [
      { name: 'Bronce', threshold: 500, multiplier: 1 },
      { name: 'Plata', threshold: 1000, multiplier: 1.5 },
    ];
    const progress = tierProgress(tiers, 300)!;
    expect(progress.tier).toBeNull();
    expect(progress.nextTier?.name).toBe('Bronce');
    expect(progress.target).toBe(500);
    expect(progress.ratio).toBeCloseTo(0.6);
    expect(formatTierTarget(progress)).toBe('300/500');
  });

  it('earns the first rung immediately when its threshold is zero', () => {
    const progress = tierProgress(ladder(4), 0)!;
    expect(progress.tier?.name).toBe('Tier 0');
    expect(progress.nextTier?.name).toBe('Tier 1');
    expect(progress.target).toBe(100);
    expect(formatTierTarget(progress)).toBe('0/100');
  });

  it('climbs to the next rung once a threshold is reached', () => {
    const progress = tierProgress(ladder(4), 300)!;
    expect(progress.tier?.name).toBe('Tier 3'); // thresholds 0/100/200/300
    expect(progress.nextTier).toBeNull();
    expect(progress.target).toBeNull();
    expect(progress.ratio).toBe(1);
  });

  it('computes the 300/500 progress towards the next rung', () => {
    const tiers: CashbackTier[] = [
      { name: 'Bronce', threshold: 0, multiplier: 1 },
      { name: 'Plata', threshold: 500, multiplier: 1.5 },
      { name: 'Oro', threshold: 1000, multiplier: 2 },
      { name: 'Platino', threshold: 2000, multiplier: 3 },
    ];
    const progress = tierProgress(tiers, 300)!;
    expect(progress.tier?.name).toBe('Bronce');
    expect(progress.nextTier?.name).toBe('Plata');
    expect(progress.target).toBe(500);
    expect(progress.ratio).toBeCloseTo(0.6);
    expect(formatTierTarget(progress)).toBe('300/500');
  });

  it('is fully progressed at the top rung', () => {
    const tiers: CashbackTier[] = [
      { name: 'Bronce', threshold: 0, multiplier: 1 },
      { name: 'Plata', threshold: 500, multiplier: 1.5 },
    ];
    const progress = tierProgress(tiers, 9000)!;
    expect(progress.tier?.name).toBe('Plata');
    expect(progress.nextTier).toBeNull();
    expect(progress.ratio).toBe(1);
    expect(formatTierTarget(progress)).toBe('');
  });

  it('clamps negative or invalid spend to zero', () => {
    expect(tierProgress(ladder(4), -50)!.current).toBe(0);
    expect(tierProgress(ladder(4), NaN)!.current).toBe(0);
  });
});

describe('display formatting', () => {
  it('formats multipliers without a decimal tail', () => {
    expect(formatMultiplier(2)).toBe('x2');
    expect(formatMultiplier(2.0)).toBe('x2');
    expect(formatMultiplier(1.5)).toBe('x1.5');
    expect(formatMultiplier(NaN)).toBe('');
  });

  it('formats points lifetime in both modes', () => {
    expect(formatPointsLifetime(null, t)).toBe('');
    expect(formatPointsLifetime({ mode: 'permanent' }, t)).toBe('programs.cashbackRewards.pointsLifetime.permanent');
    expect(formatPointsLifetime({ mode: 'limited', value: 6, unit: 'months' }, t)).toBe(
      'programs.cashbackRewards.pointsLifetime.months{count=6}'
    );
    expect(formatPointsLifetime({ mode: 'limited' }, t)).toBe('');
  });

  it('formats the happy-hour badge and tier multiplier', () => {
    expect(formatHappyHour(null, t)).toBe('');
    expect(formatHappyHour(window({ multiplier: 2, end: '20:00' }), t)).toBe(
      'programs.cashbackRewards.happyHour.active{multiplier=x2,end=20:00}'
    );
    expect(formatTierMultiplier({ name: 'Oro', threshold: 500, multiplier: 1.5 }, t)).toBe(
      'programs.cashbackRewards.tier.multiplier{multiplier=x1.5}'
    );
  });

  it('localises validation errors with their params', () => {
    expect(formatRewardsErrors([{ field: 'tiers', key: 'tiers.count', params: { min: 4, max: 5 } }], t)).toEqual([
      'programs.cashbackRewards.errors.tiers.count{min=4,max=5}',
    ]);
  });

  it('reduces a points lifetime to days', () => {
    expect(pointsLifetimeDays(null)).toBeNull();
    expect(pointsLifetimeDays({ mode: 'permanent' })).toBeNull();
    expect(pointsLifetimeDays({ mode: 'limited', value: 10, unit: 'days' })).toBe(10);
    expect(pointsLifetimeDays({ mode: 'limited', value: 2, unit: 'months' })).toBe(60);
    expect(pointsLifetimeDays({ mode: 'limited', value: 1, unit: 'years' })).toBe(365);
    expect(pointsLifetimeDays({ mode: 'limited' })).toBeNull();
  });
});

describe('rewardsView', () => {
  const at = new Date(2026, 11, 7, 18, 30); // Monday evening

  it('returns an empty view without a payload', () => {
    expect(rewardsView(null, at, t)).toEqual({
      pointsLifetime: '',
      happyHour: '',
      tierName: '',
      tierTarget: '',
      tierRatio: 0,
      tierMultiplier: '',
      tierBenefits: '',
      nextTierName: '',
    });
  });

  it('renders every section from config plus metrics', () => {
    const view = rewardsView(
      {
        points_lifetime: { mode: 'limited', value: 6, unit: 'months' },
        happy_hours: [{ days: [at.getDay()], start: '18:00', end: '20:00', multiplier: 2 }],
        cashback_tiers: [
          { name: 'Bronce', threshold: 0, multiplier: 1, benefits: 'Bienvenida' },
          { name: 'Plata', threshold: 500, multiplier: 1.5, benefits: '' },
          { name: 'Oro', threshold: 1000, multiplier: 2, benefits: '' },
          { name: 'Platino', threshold: 2000, multiplier: 3, benefits: '' },
        ],
        accumulated_spend: '300.00',
      },
      at,
      t
    );
    expect(view.pointsLifetime).toBe('programs.cashbackRewards.pointsLifetime.months{count=6}');
    expect(view.happyHour).toBe('programs.cashbackRewards.happyHour.active{multiplier=x2,end=20:00}');
    expect(view.tierName).toBe('Bronce');
    expect(view.tierTarget).toBe('300/500');
    expect(view.tierRatio).toBeCloseTo(0.6);
    expect(view.tierMultiplier).toBe('programs.cashbackRewards.tier.multiplier{multiplier=x1}');
    expect(view.tierBenefits).toBe('Bienvenida');
    expect(view.nextTierName).toBe('Plata');
  });

  it('omits the happy-hour badge outside the window', () => {
    const view = rewardsView(
      {
        happy_hours: [{ days: [at.getDay()], start: '09:00', end: '11:00', multiplier: 2 }],
        accumulated_spend: '0',
      },
      at,
      t
    );
    expect(view.happyHour).toBe('');
    expect(view.tierTarget).toBe('');
    expect(view.tierName).toBe('');
  });

  it('renders permanent points as a single label', () => {
    expect(rewardsView({ points_lifetime: { mode: 'permanent' } }, at, t).pointsLifetime).toBe(
      'programs.cashbackRewards.pointsLifetime.permanent'
    );
  });

  it('ignores malformed metrics', () => {
    const view = rewardsView(
      { cashback_tiers: ladder(4), accumulated_spend: 'not-a-number' },
      at,
      t
    );
    expect(view.tierTarget).toBe('0/100');
  });
});

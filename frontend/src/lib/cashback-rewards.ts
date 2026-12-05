/**
 * Cashback rewards configuration and pass display (CBK-02 / CBK-03 / CBK-04).
 *
 * Three features share one metadata block on the card:
 *
 * - **CBK-02 — Points lifetime.** Points either never expire (`permanent`) or
 *   expire after `points_lifetime_value` days/months/years (`limited`).
 *   Stored as `points_lifetime_mode` + `points_lifetime_value` +
 *   `points_lifetime_unit`.
 * - **CBK-03 — Happy hours.** Weekly windows (weekday set + `HH:MM` range)
 *   that multiply points. Stored as `happy_hours`.
 * - **CBK-04 — Cashback tiers.** A 4-5 entry ladder with name, accumulated
 *   spend threshold, points multiplier and optional benefits. Stored as
 *   `cashback_tiers` (NOT `tiers`, which names the discount card's
 *   `{tier_name, threshold, discount_percentage}` array).
 *
 * These rules mirror `backend/apps/cards/rewards.py` exactly; the backend
 * validates on save and the forms validate inline so the merchant sees the
 * error before the round trip. All functions here are pure so they are
 * unit-testable.
 *
 * The same module renders the customer-facing pass view from the public pass
 * payload (`rewards` on `/api/v1/pass/public/{id}/`): active happy-hour
 * multiplier and the `300/500` tier progress. The backend ships raw config
 * plus the member's metrics; the maths and the localised strings live here so
 * there is a single implementation of the display rules.
 */

// --------------------------------------------------------------------------- //
// Types
// --------------------------------------------------------------------------- //

/** CBK-02: whether points are permanent or expire after a duration. */
export type PointsLifetimeMode = 'permanent' | 'limited';

/** CBK-02: the unit `points_lifetime_value` is expressed in. */
export type PointsLifetimeUnit = 'days' | 'months' | 'years';

export interface PointsLifetime {
  mode: PointsLifetimeMode;
  /** Only present for `mode: 'limited'`. */
  value?: number;
  unit?: PointsLifetimeUnit;
}

/** CBK-03: one weekly promotion window. */
export interface HappyHourWindow {
  /** Weekdays the window applies to. 0 = Sunday .. 6 = Saturday. */
  days: number[];
  /** Inclusive start, strict `HH:MM` 24h. */
  start: string;
  /** Exclusive end, strict `HH:MM` 24h. Must be after `start`. */
  end: string;
  /** Points multiplier, greater than 1 and at most 10. */
  multiplier: number;
  /** Optional merchant-authored label, max 60 chars. */
  label?: string;
}

/** CBK-04: one rung of the cashback tier ladder. */
export interface CashbackTier {
  name: string;
  /** Accumulated spend needed to reach this tier. Must strictly increase. */
  threshold: number;
  /** Points multiplier at this tier, 1-10. */
  multiplier: number;
  /** Optional merchant-authored benefits text, max 200 chars. */
  benefits?: string;
}

/** The three features as the config UI manipulates them. */
export interface CashbackRewardsConfig {
  pointsLifetime: PointsLifetime | null;
  happyHours: HappyHourWindow[];
  tiers: CashbackTier[];
}

/** A validation failure pointing at an i18n key plus its interpolation args. */
export interface RewardsError {
  /** Dotted path within the rewards config, e.g. `happyHours[0].start`. */
  field: string;
  /** Locale key under `programs.cashbackRewards.errors.*`. */
  key: string;
  params?: Record<string, string | number>;
}

/**
 * Shape of the `rewards` block returned by the public pass endpoint.
 * Values are merchant config verbatim plus the member's metrics as decimal
 * strings, exactly as `apps.cards.rewards.build_rewards_payload` emits them.
 */
export interface RewardsPayload {
  points_lifetime?: { mode: PointsLifetimeMode; value?: number; unit?: PointsLifetimeUnit };
  happy_hours?: Array<{ days: number[]; start: string; end: string; multiplier: number; label?: string }>;
  cashback_tiers?: Array<{ name: string; threshold: number; multiplier: number; benefits?: string }>;
  /** The member's accumulated spend at the business (`Customer.total_spent`). */
  accumulated_spend?: string;
}

// --------------------------------------------------------------------------- //
// Limits — mirrored from backend/apps/cards/rewards.py
// --------------------------------------------------------------------------- //

export const POINTS_LIFETIME_MODES: readonly PointsLifetimeMode[] = ['permanent', 'limited'];
export const POINTS_LIFETIME_UNITS: readonly PointsLifetimeUnit[] = ['days', 'months', 'years'];
export const MAX_HAPPY_HOURS = 10;
export const MAX_HAPPY_HOUR_LABEL = 60;
export const MIN_TIERS = 4;
export const MAX_TIERS = 5;
export const MAX_TIER_NAME = 40;
export const MAX_TIER_BENEFITS = 200;

/** Days per unit used when a duration must be reduced to a single day count. */
const DAYS_PER_UNIT: Record<PointsLifetimeUnit, number> = { days: 1, months: 30, years: 365 };

// --------------------------------------------------------------------------- //
// Metadata parsing
// --------------------------------------------------------------------------- //

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isPointsLifetimeMode(value: unknown): value is PointsLifetimeMode {
  return typeof value === 'string' && (POINTS_LIFETIME_MODES as readonly string[]).includes(value);
}

export function isPointsLifetimeUnit(value: unknown): value is PointsLifetimeUnit {
  return typeof value === 'string' && (POINTS_LIFETIME_UNITS as readonly string[]).includes(value);
}

/**
 * Read `points_lifetime_*` from stored metadata.
 *
 * Returns `null` when the block is absent or carries an unknown mode. A
 * `limited` block is returned even when incomplete — the config UI must stay
 * where the merchant left it and flag the gap, never silently fall back to
 * `permanent` and drop their setting on the next save.
 */
export function parsePointsLifetime(meta: Record<string, unknown> | null | undefined): PointsLifetime | null {
  if (!isRecord(meta)) return null;
  const mode = meta.points_lifetime_mode;
  if (!isPointsLifetimeMode(mode)) return null;
  if (mode === 'permanent') return { mode };
  const value = meta.points_lifetime_value;
  const unit = meta.points_lifetime_unit;
  return {
    mode,
    value: isFiniteNumber(value) && Number.isInteger(value) && value > 0 ? value : undefined,
    unit: isPointsLifetimeUnit(unit) ? unit : undefined,
  };
}

/** Read `happy_hours` from stored metadata, dropping malformed entries. */
export function parseHappyHours(meta: Record<string, unknown> | null | undefined): HappyHourWindow[] {
  if (!isRecord(meta) || !Array.isArray(meta.happy_hours)) return [];
  const windows: HappyHourWindow[] = [];
  for (const entry of meta.happy_hours) {
    if (!isRecord(entry)) continue;
    const days = Array.isArray(entry.days) ? entry.days.filter((d): d is number => Number.isInteger(d)) : [];
    if (days.length === 0) continue;
    if (typeof entry.start !== 'string' || typeof entry.end !== 'string') continue;
    if (!isFiniteNumber(entry.multiplier)) continue;
    windows.push({
      days,
      start: entry.start,
      end: entry.end,
      multiplier: entry.multiplier,
      label: typeof entry.label === 'string' ? entry.label : undefined,
    });
  }
  return windows;
}

/** Read `cashback_tiers` from stored metadata, dropping malformed entries. */
export function parseCashbackTiers(meta: Record<string, unknown> | null | undefined): CashbackTier[] {
  if (!isRecord(meta) || !Array.isArray(meta.cashback_tiers)) return [];
  const tiers: CashbackTier[] = [];
  for (const entry of meta.cashback_tiers) {
    if (!isRecord(entry)) continue;
    if (typeof entry.name !== 'string') continue;
    if (!isFiniteNumber(entry.threshold) || !isFiniteNumber(entry.multiplier)) continue;
    tiers.push({
      name: entry.name,
      threshold: entry.threshold,
      multiplier: entry.multiplier,
      benefits: typeof entry.benefits === 'string' ? entry.benefits : undefined,
    });
  }
  return tiers;
}

/** Read the whole rewards block from stored card metadata. */
export function parseCashbackRewards(meta: Record<string, unknown> | null | undefined): CashbackRewardsConfig {
  return {
    pointsLifetime: parsePointsLifetime(meta),
    happyHours: parseHappyHours(meta),
    tiers: parseCashbackTiers(meta),
  };
}

/**
 * Merge a rewards config into card metadata.
 *
 * Feature-off states are removed outright rather than set to `null`, so the
 * persisted block never carries keys the backend contract treats as
 * "configured but empty".
 */
export function applyCashbackRewardsMeta(
  meta: Record<string, unknown>,
  rewards: CashbackRewardsConfig
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...meta };
  for (const key of ['points_lifetime_mode', 'points_lifetime_value', 'points_lifetime_unit', 'happy_hours', 'cashback_tiers']) {
    delete next[key];
  }

  const lifetime = rewards.pointsLifetime;
  if (lifetime) {
    next.points_lifetime_mode = lifetime.mode;
    if (lifetime.mode === 'limited') {
      // Incomplete values are left out rather than stored as `undefined`, so
      // the saved block never carries keys the backend contract rejects.
      if (lifetime.value !== undefined) next.points_lifetime_value = lifetime.value;
      if (lifetime.unit !== undefined) next.points_lifetime_unit = lifetime.unit;
    }
  }
  if (rewards.happyHours.length > 0) next.happy_hours = rewards.happyHours;
  if (rewards.tiers.length > 0) next.cashback_tiers = rewards.tiers;
  return next;
}

// --------------------------------------------------------------------------- //
// Inline validation (mirrors backend/apps/cards/rewards.py)
// --------------------------------------------------------------------------- //

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Parse a strict `HH:MM` into minutes since midnight, or `null`. */
export function parseHhmm(value: string): number | null {
  const match = HHMM.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function validateHappyHourWindow(window: HappyHourWindow, index: number): RewardsError[] {
  const field = `happyHours[${index}]`;
  const errors: RewardsError[] = [];

  const uniqueDays = new Set(window.days);
  if (window.days.length === 0) {
    errors.push({ field: `${field}.days`, key: 'happyHours.daysRequired' });
  } else if (uniqueDays.size !== window.days.length) {
    errors.push({ field: `${field}.days`, key: 'happyHours.daysUnique' });
  } else if (window.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    errors.push({ field: `${field}.days`, key: 'happyHours.daysRange' });
  }

  const start = parseHhmm(window.start);
  const end = parseHhmm(window.end);
  if (start === null || end === null) {
    errors.push({ field: `${field}.start`, key: 'happyHours.timeFormat' });
  } else if (end <= start) {
    errors.push({ field: `${field}.end`, key: 'happyHours.timeOrder' });
  }

  if (!isFiniteNumber(window.multiplier) || window.multiplier <= 1 || window.multiplier > 10) {
    errors.push({ field: `${field}.multiplier`, key: 'happyHours.multiplierRange' });
  }

  const label = window.label ?? '';
  if (label.length > MAX_HAPPY_HOUR_LABEL) {
    errors.push({
      field: `${field}.label`,
      key: 'happyHours.labelTooLong',
      params: { max: MAX_HAPPY_HOUR_LABEL },
    });
  }
  return errors;
}

/** Validate the happy-hours list, including per-weekday overlap. */
export function validateHappyHours(windows: HappyHourWindow[]): RewardsError[] {
  if (windows.length > MAX_HAPPY_HOURS) {
    return [{ field: 'happyHours', key: 'happyHours.tooMany', params: { max: MAX_HAPPY_HOURS } }];
  }
  const errors: RewardsError[] = [];
  windows.forEach((window, index) => errors.push(...validateHappyHourWindow(window, index)));

  // Two promotions at the same moment make the effective multiplier ambiguous,
  // so ranges may not overlap within the same weekday. Adjacent ranges are fine.
  // A pair sharing several weekdays is reported once: the merchant fixes the
  // window, not the weekday.
  const perWeekday = new Map<number, Array<{ start: number; end: number; index: number }>>();
  windows.forEach((window, index) => {
    const start = parseHhmm(window.start);
    const end = parseHhmm(window.end);
    if (start === null || end === null || end <= start) return;
    for (const day of new Set(window.days)) {
      if (!Number.isInteger(day) || day < 0 || day > 6) continue;
      const list = perWeekday.get(day) ?? [];
      list.push({ start, end, index });
      perWeekday.set(day, list);
    }
  });

  const reported = new Set<string>();
  for (const intervals of perWeekday.values()) {
    intervals.sort((a, b) => a.start - b.start);
    for (let i = 0; i < intervals.length; i += 1) {
      const left = intervals[i];
      if (!left) continue;
      for (let j = i + 1; j < intervals.length; j += 1) {
        const right = intervals[j];
        if (!right || right.start >= left.end) continue;
        const pair = `${left.index}:${right.index}`;
        if (reported.has(pair)) continue;
        reported.add(pair);
        errors.push({
          field: `happyHours[${right.index}]`,
          key: 'happyHours.overlap',
          params: { other: left.index + 1, current: right.index + 1 },
        });
      }
    }
  }
  return errors;
}

/** Validate the CBK-02 points-lifetime block. */
export function validatePointsLifetime(lifetime: PointsLifetime | null): RewardsError[] {
  if (!lifetime) return [];
  if (lifetime.mode === 'permanent') return [];
  const errors: RewardsError[] = [];
  if (!isFiniteNumber(lifetime.value) || !Number.isInteger(lifetime.value) || lifetime.value <= 0) {
    errors.push({ field: 'pointsLifetime.value', key: 'pointsLifetime.valueRequired' });
  }
  if (!isPointsLifetimeUnit(lifetime.unit)) {
    errors.push({ field: 'pointsLifetime.unit', key: 'pointsLifetime.unitRequired' });
  }
  return errors;
}

/** Validate the CBK-04 tier ladder. */
export function validateCashbackTiers(tiers: CashbackTier[]): RewardsError[] {
  if (tiers.length === 0) return []; // feature off
  if (tiers.length < MIN_TIERS || tiers.length > MAX_TIERS) {
    return [{ field: 'tiers', key: 'tiers.count', params: { min: MIN_TIERS, max: MAX_TIERS } }];
  }

  const errors: RewardsError[] = [];
  const seen = new Set<string>();
  let previous: number | null = null;

  tiers.forEach((tier, index) => {
    const field = `tiers[${index}]`;
    const name = tier.name.trim();
    if (name.length === 0) {
      errors.push({ field: `${field}.name`, key: 'tiers.nameRequired' });
    } else if (name.length > MAX_TIER_NAME) {
      errors.push({ field: `${field}.name`, key: 'tiers.nameTooLong', params: { max: MAX_TIER_NAME } });
    } else {
      const normalized = name.toLocaleLowerCase();
      if (seen.has(normalized)) {
        errors.push({ field: `${field}.name`, key: 'tiers.nameUnique' });
      }
      seen.add(normalized);
    }

    if (!isFiniteNumber(tier.threshold) || tier.threshold < 0) {
      errors.push({ field: `${field}.threshold`, key: 'tiers.thresholdInvalid' });
    } else if (previous !== null && tier.threshold <= previous) {
      errors.push({
        field: `${field}.threshold`,
        key: 'tiers.thresholdOrder',
        params: { previous },
      });
    } else {
      previous = tier.threshold;
    }

    if (!isFiniteNumber(tier.multiplier) || tier.multiplier < 1 || tier.multiplier > 10) {
      errors.push({ field: `${field}.multiplier`, key: 'tiers.multiplierRange' });
    }

    const benefits = tier.benefits ?? '';
    if (benefits.length > MAX_TIER_BENEFITS) {
      errors.push({
        field: `${field}.benefits`,
        key: 'tiers.benefitsTooLong',
        params: { max: MAX_TIER_BENEFITS },
      });
    }
  });
  return errors;
}

/** Validate every rewards block at once. */
export function validateCashbackRewards(config: CashbackRewardsConfig): RewardsError[] {
  return [
    ...validatePointsLifetime(config.pointsLifetime),
    ...validateHappyHours(config.happyHours),
    ...validateCashbackTiers(config.tiers),
  ];
}

// --------------------------------------------------------------------------- //
// Display: pass view model
// --------------------------------------------------------------------------- //

/**
 * The window in effect at `at`, or `null` outside every window.
 *
 * Evaluated on the viewer's local wall clock: happy hours are a
 * business-hours concept and the member reads the pass where they are.
 */
export function activeHappyHour(windows: HappyHourWindow[], at: Date): HappyHourWindow | null {
  const weekday = at.getDay();
  const minutes = at.getHours() * 60 + at.getMinutes();
  for (const window of windows) {
    if (!window.days.includes(weekday)) continue;
    const start = parseHhmm(window.start);
    const end = parseHhmm(window.end);
    if (start === null || end === null) continue;
    if (minutes >= start && minutes < end) return window;
  }
  return null;
}

export interface TierProgress {
  /** The earned tier, or `null` while below the first threshold. */
  tier: CashbackTier | null;
  /** The tier being progressed towards, or `null` at the top of the ladder. */
  nextTier: CashbackTier | null;
  /** Accumulated spend used as the progress metric. */
  current: number;
  /** Threshold of `nextTier`, or `null` at the top of the ladder. */
  target: number | null;
  /** Progress towards `target`, clamped to 0-1. Always 1 at the top tier. */
  ratio: number;
}

/**
 * Resolve which ladder rung `current` sits on and what is left to climb.
 *
 * The earned tier is the highest one whose threshold has been reached; the
 * displayed `current/target` pair is the spend against the *next* threshold,
 * which is what "300/500" means to the member.
 */
export function tierProgress(tiers: CashbackTier[], current: number): TierProgress | null {
  if (tiers.length === 0) return null;
  const spend = isFiniteNumber(current) && current > 0 ? current : 0;

  let earnedIndex = -1;
  for (let i = 0; i < tiers.length; i += 1) {
    const rung = tiers[i];
    if (rung && spend >= rung.threshold) earnedIndex = i;
  }

  const earned: CashbackTier | null = earnedIndex >= 0 ? (tiers[earnedIndex] ?? null) : null;
  const nextTier: CashbackTier | null = tiers[earnedIndex + 1] ?? null;
  const target = nextTier ? nextTier.threshold : null;
  const previousThreshold = earned ? earned.threshold : 0;
  const ratio =
    target === null
      ? 1
      : target > previousThreshold
        ? Math.min(1, Math.max(0, (spend - previousThreshold) / (target - previousThreshold)))
        : 0;

  return {
    tier: earned,
    nextTier,
    current: spend,
    target,
    ratio,
  };
}

/**
 * Format the ladder progress as `current/target`, e.g. `300/500`.
 * Returns an empty string when there is nothing to progress towards.
 */
export function formatTierTarget(progress: TierProgress): string {
  if (progress.target === null) return '';
  return `${Math.round(progress.current)}/${Math.round(progress.target)}`;
}

/**
 * Format a multiplier the way the pass shows it: `x2`, `x1.5`.
 * Trailing zeros are trimmed so `2.0` and `2` render identically.
 */
export function formatMultiplier(multiplier: number): string {
  if (!isFiniteNumber(multiplier)) return '';
  // `String` already renders 2.0 as "2" and keeps 1.5 as "1.5".
  return `x${String(multiplier)}`;
}

/** Reduce a CBK-02 duration to a day count, or `null` when permanent/absent. */
export function pointsLifetimeDays(lifetime: PointsLifetime | null): number | null {
  if (!lifetime || lifetime.mode !== 'limited') return null;
  if (!isFiniteNumber(lifetime.value) || !Number.isInteger(lifetime.value) || lifetime.value <= 0) return null;
  const factor = lifetime.unit ? DAYS_PER_UNIT[lifetime.unit] : undefined;
  return factor === undefined ? null : lifetime.value * factor;
}

// --------------------------------------------------------------------------- //
// Display: localised strings
// --------------------------------------------------------------------------- //

/** Minimal translation signature, compatible with `useI18n().t`. */
export type Translate = (key: string, vars?: Record<string, string | number>) => string;

const ERRORS_PREFIX = 'programs.cashbackRewards.errors.';
const DISPLAY_PREFIX = 'programs.cashbackRewards.';

/** Localise a list of validation errors, preserving order. */
export function formatRewardsErrors(errors: RewardsError[], t: Translate): string[] {
  return errors.map((error) => t(ERRORS_PREFIX + error.key, error.params));
}

/** Human-readable CBK-02 duration, e.g. "Puntos permanentes" or "6 meses". */
export function formatPointsLifetime(lifetime: PointsLifetime | null, t: Translate): string {
  if (!lifetime) return '';
  if (lifetime.mode === 'permanent') return t(DISPLAY_PREFIX + 'pointsLifetime.permanent');
  // An incomplete `limited` block would render as a promise the backend would
  // reject on the next save, so it renders as "not configured" instead.
  if (!isFiniteNumber(lifetime.value) || !isPointsLifetimeUnit(lifetime.unit)) return '';
  return t(DISPLAY_PREFIX + `pointsLifetime.${lifetime.unit}`, { count: lifetime.value });
}

/** Badge text for the happy hour in effect, or an empty string when none is. */
export function formatHappyHour(window: HappyHourWindow | null, t: Translate): string {
  if (!window) return '';
  return t(DISPLAY_PREFIX + 'happyHour.active', {
    multiplier: formatMultiplier(window.multiplier),
    end: window.end,
  });
}

/** `x2 en puntos` style text for a tier rung. */
export function formatTierMultiplier(tier: CashbackTier, t: Translate): string {
  return t(DISPLAY_PREFIX + 'tier.multiplier', { multiplier: formatMultiplier(tier.multiplier) });
}

export interface RewardsView {
  pointsLifetime: string;
  happyHour: string;
  tierName: string;
  tierTarget: string;
  /** Progress towards the next tier, 0-1. Always 1 at the top rung. */
  tierRatio: number;
  tierMultiplier: string;
  tierBenefits: string;
  nextTierName: string;
}

/**
 * Render the whole customer-facing rewards view from a pass payload.
 *
 * Everything is computed from the merchant config plus the member's metrics,
 * so the view is correct without any accrual engine: the happy hour is pure
 * wall-clock arithmetic and the tier progress compares spend to thresholds.
 */
export function rewardsView(payload: RewardsPayload | null | undefined, at: Date, t: Translate): RewardsView {
  const empty: RewardsView = {
    pointsLifetime: '',
    happyHour: '',
    tierName: '',
    tierTarget: '',
    tierRatio: 0,
    tierMultiplier: '',
    tierBenefits: '',
    nextTierName: '',
  };
  if (!payload) return empty;

  const rawLifetime = payload.points_lifetime;
  const lifetime: PointsLifetime | null =
    rawLifetime && isPointsLifetimeMode(rawLifetime.mode)
      ? rawLifetime.mode === 'permanent'
        ? { mode: 'permanent' }
        : { mode: 'limited', value: rawLifetime.value, unit: rawLifetime.unit }
      : null;

  const windows = parseHappyHours({ happy_hours: payload.happy_hours ?? [] });
  const tiers = parseCashbackTiers({ cashback_tiers: payload.cashback_tiers ?? [] });
  // `accumulated_spend` is `Customer.total_spent`, kept current by every
  // redemption. A missing or unparseable value degrades to zero progress.
  const spend = Number.parseFloat(payload.accumulated_spend ?? '0');
  const progress = tierProgress(tiers, Number.isFinite(spend) ? spend : 0);

  return {
    pointsLifetime: formatPointsLifetime(lifetime, t),
    happyHour: formatHappyHour(activeHappyHour(windows, at), t),
    tierName: progress?.tier?.name ?? '',
    tierTarget: progress ? formatTierTarget(progress) : '',
    tierRatio: progress?.ratio ?? 0,
    tierMultiplier: progress?.tier ? formatTierMultiplier(progress.tier, t) : '',
    tierBenefits: progress?.tier?.benefits ?? '',
    nextTierName: progress?.nextTier?.name ?? '',
  };
}

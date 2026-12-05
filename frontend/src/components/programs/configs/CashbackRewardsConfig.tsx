'use client';

/**
 * CashbackRewardsConfig — CBK-02 points lifetime, CBK-03 happy hours and
 * CBK-04 cashback tiers.
 *
 * Extracted from `SmallConfigs.tsx` per LYL-C-FE-002 (mega-component
 * decomposition): three feature sections with their own editors belong in
 * their own module, not in the small-configs barrel.
 *
 * The block is persisted through `applyCashbackRewardsMeta`, which owns the
 * snake_case metadata contract (`points_lifetime_*`, `happy_hours`,
 * `cashback_tiers`) and removes keys when a feature is switched off, so the
 * saved block never carries "configured but empty" markers.
 */
import React from 'react';
import { useI18n } from '@/lib/i18n';
import { NumberInput } from '@/components/ui/NumberInput';
import {
  MAX_HAPPY_HOURS,
  MAX_TIERS,
  MIN_TIERS,
  applyCashbackRewardsMeta,
  formatMultiplier,
  formatRewardsErrors,
  parseCashbackRewards,
  validateCashbackRewards,
  type CashbackTier,
  type HappyHourWindow,
  type PointsLifetime,
  type PointsLifetimeUnit,
  type RewardsError,
} from '@/lib/cashback-rewards';
import type { ConfigProps } from './types';

const WEEKDAY_KEYS = [
  'programs.cashbackRewards.weekdays.sun',
  'programs.cashbackRewards.weekdays.mon',
  'programs.cashbackRewards.weekdays.tue',
  'programs.cashbackRewards.weekdays.wed',
  'programs.cashbackRewards.weekdays.thu',
  'programs.cashbackRewards.weekdays.fri',
  'programs.cashbackRewards.weekdays.sat',
] as const;

const LIFETIME_UNIT_OPTIONS: ReadonlyArray<{ value: PointsLifetimeUnit; labelKey: string }> = [
  { value: 'days', labelKey: 'programs.cashbackRewards.units.days' },
  { value: 'months', labelKey: 'programs.cashbackRewards.units.months' },
  { value: 'years', labelKey: 'programs.cashbackRewards.units.years' },
];

/** Field-level error text, or `null` when the field has no error. */
function findFieldError(
  errors: RewardsError[],
  field: string,
  t: (key: string, vars?: Record<string, string | number>) => string
): string | null {
  const error = errors.find((e) => e.field === field);
  return error ? (formatRewardsErrors([error], t)[0] ?? null) : null;
}

/** Section heading + optional help text shared by the three blocks. */
function RewardsSection({
  title,
  help,
  children,
  action,
}: {
  title: string;
  help?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-surface-200 dark:border-surface-700 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-surface-900 dark:text-white">{title}</h3>
          {help ? <p className="text-xs text-surface-500 dark:text-surface-400 mt-1">{help}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function FieldError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="text-xs text-red-600 dark:text-red-400 mt-1">{message}</p>;
}

// --------------------------------------------------------------------------- //
// CBK-02 — points lifetime
// --------------------------------------------------------------------------- //

function PointsLifetimeSection({
  lifetime,
  onChange,
  errors,
}: {
  lifetime: PointsLifetime | null;
  onChange: (next: PointsLifetime | null) => void;
  errors: RewardsError[];
}) {
  const { t } = useI18n();
  const mode = lifetime?.mode ?? 'permanent';
  const valueError = findFieldError(errors, 'pointsLifetime.value', t);
  const unitError = findFieldError(errors, 'pointsLifetime.unit', t);

  return (
    <RewardsSection
      title={t('programs.cashbackRewards.pointsLifetime.title')}
      help={t('programs.cashbackRewards.pointsLifetime.help')}
    >
      <div className="flex flex-wrap gap-2">
        {(['permanent', 'limited'] as const).map((option) => (
          <label
            key={option}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 cursor-pointer text-sm transition-all ${
              mode === option
                ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 text-surface-900 dark:text-white'
                : 'border-surface-200 dark:border-surface-700 text-surface-600 dark:text-surface-300'
            }`}
          >
            <input
              type="radio"
              name="points_lifetime_mode"
              value={option}
              checked={mode === option}
              onChange={() => onChange(option === 'permanent' ? { mode: 'permanent' } : { mode: 'limited', value: 30, unit: 'days' })}
              className="accent-brand-500"
              data-testid={`points-lifetime-mode-${option}`}
            />
            {t(
              option === 'permanent'
                ? 'programs.cashbackRewards.pointsLifetime.permanentOption'
                : 'programs.cashbackRewards.pointsLifetime.limitedOption'
            )}
          </label>
        ))}
      </div>

      {mode === 'limited' && lifetime ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label">{t('programs.cashbackRewards.pointsLifetime.value')}</label>
            <NumberInput
              integer
              min={1}
              className="input"
              value={lifetime.value ?? null}
              onValueChange={(v) => onChange({ ...lifetime, value: v ?? undefined })}
              data-testid="points-lifetime-value-input"
            />
            <FieldError message={valueError} />
          </div>
          <div>
            <label className="label">{t('programs.cashbackRewards.pointsLifetime.unit')}</label>
            <select
              className="input"
              value={lifetime.unit ?? ''}
              onChange={(e) => onChange({ ...lifetime, unit: e.target.value as PointsLifetimeUnit })}
              data-testid="points-lifetime-unit-select"
            >
              <option value="" disabled>
                {t('programs.cashbackRewards.pointsLifetime.unitPlaceholder')}
              </option>
              {LIFETIME_UNIT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
            <FieldError message={unitError} />
          </div>
        </div>
      ) : null}
    </RewardsSection>
  );
}

// --------------------------------------------------------------------------- //
// CBK-03 — happy hours
// --------------------------------------------------------------------------- //

function HappyHourRow({
  window,
  index,
  onChange,
  onRemove,
  canRemove,
  errors,
}: {
  window: HappyHourWindow;
  index: number;
  onChange: (next: HappyHourWindow) => void;
  onRemove: () => void;
  canRemove: boolean;
  errors: RewardsError[];
}) {
  const { t } = useI18n();
  const daysError = findFieldError(errors, `happyHours[${index}].days`, t);
  const startError = findFieldError(errors, `happyHours[${index}].start`, t);
  const endError = findFieldError(errors, `happyHours[${index}].end`, t);
  const multiplierError = findFieldError(errors, `happyHours[${index}].multiplier`, t);
  const labelError = findFieldError(errors, `happyHours[${index}].label`, t);
  // Window-level error: two windows overlapping on the same weekday.
  const windowError = findFieldError(errors, `happyHours[${index}]`, t);

  const toggleDay = (day: number) => {
    const days = window.days.includes(day)
      ? window.days.filter((d) => d !== day)
      : [...window.days, day].sort((a, b) => a - b);
    onChange({ ...window, days });
  };

  return (
    <div className="rounded-xl border border-surface-200 dark:border-surface-700 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-surface-500 dark:text-surface-400">
          {t('programs.cashbackRewards.happyHours.windowLabel', { n: index + 1 })}
        </span>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="text-xs text-red-600 dark:text-red-400 hover:underline"
            data-testid={`remove-happy-hour-${index}`}
          >
            {t('programs.cashbackRewards.happyHours.remove')}
          </button>
        ) : null}
      </div>

      <div>
        <span className="label">{t('programs.cashbackRewards.happyHours.days')}</span>
        <div className="flex flex-wrap gap-1.5 mt-1">
          {WEEKDAY_KEYS.map((key, day) => (
            <label
              key={key}
              className={`px-2.5 py-1.5 rounded-lg text-xs cursor-pointer border transition-all ${
                window.days.includes(day)
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 text-surface-900 dark:text-white'
                  : 'border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400'
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={window.days.includes(day)}
                onChange={() => toggleDay(day)}
                data-testid={`happy-hour-${index}-day-${day}`}
              />
              {t(key)}
            </label>
          ))}
        </div>
        <FieldError message={daysError} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <label className="label">{t('programs.cashbackRewards.happyHours.start')}</label>
          <input
            type="time"
            className="input"
            value={window.start}
            onChange={(e) => onChange({ ...window, start: e.target.value })}
            data-testid={`happy-hour-${index}-start`}
          />
          <FieldError message={startError} />
        </div>
        <div>
          <label className="label">{t('programs.cashbackRewards.happyHours.end')}</label>
          <input
            type="time"
            className="input"
            value={window.end}
            onChange={(e) => onChange({ ...window, end: e.target.value })}
            data-testid={`happy-hour-${index}-end`}
          />
          <FieldError message={endError} />
        </div>
        <div>
          <label className="label">{t('programs.cashbackRewards.happyHours.multiplier')}</label>
          <NumberInput
            min={1.01}
            max={10}
            step={0.5}
            className="input"
            value={window.multiplier}
            onValueChange={(v) => onChange({ ...window, multiplier: v ?? 2 })}
            data-testid={`happy-hour-${index}-multiplier`}
          />
          <FieldError message={multiplierError} />
        </div>
      </div>

      <div>
        <label className="label">{t('programs.cashbackRewards.happyHours.label')}</label>
        <input
          type="text"
          className="input"
          maxLength={60}
          value={window.label ?? ''}
          onChange={(e) => onChange({ ...window, label: e.target.value || undefined })}
          placeholder={formatMultiplier(window.multiplier)}
          data-testid={`happy-hour-${index}-label`}
        />
        <FieldError message={labelError} />
      </div>

      <FieldError message={windowError} />
    </div>
  );
}

function HappyHoursSection({
  windows,
  onChange,
  errors,
}: {
  windows: HappyHourWindow[];
  onChange: (next: HappyHourWindow[]) => void;
  errors: RewardsError[];
}) {
  const { t } = useI18n();
  const listError = findFieldError(errors, 'happyHours', t);

  return (
    <RewardsSection
      title={t('programs.cashbackRewards.happyHours.title')}
      help={t('programs.cashbackRewards.happyHours.help')}
      action={
        windows.length < MAX_HAPPY_HOURS ? (
          <button
            type="button"
            onClick={() =>
              onChange([
                ...windows,
                { days: [1, 2, 3, 4, 5], start: '18:00', end: '20:00', multiplier: 2 },
              ])
            }
            className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline whitespace-nowrap"
            data-testid="add-happy-hour"
          >
            {t('programs.cashbackRewards.happyHours.add')}
          </button>
        ) : null
      }
    >
      {windows.length === 0 ? (
        <p className="text-xs text-surface-500 dark:text-surface-400" data-testid="happy-hours-empty">
          {t('programs.cashbackRewards.happyHours.empty')}
        </p>
      ) : (
        <div className="space-y-3">
          {windows.map((window, index) => (
            <HappyHourRow
              key={index}
              window={window}
              index={index}
              errors={errors}
              canRemove
              onChange={(next) => onChange(windows.map((w, i) => (i === index ? next : w)))}
              onRemove={() => onChange(windows.filter((_, i) => i !== index))}
            />
          ))}
        </div>
      )}
      <FieldError message={listError} />
    </RewardsSection>
  );
}

// --------------------------------------------------------------------------- //
// CBK-04 — tiers
// --------------------------------------------------------------------------- //

function TierRow({
  tier,
  index,
  onChange,
  onRemove,
  canRemove,
  errors,
}: {
  tier: CashbackTier;
  index: number;
  onChange: (next: CashbackTier) => void;
  onRemove: () => void;
  canRemove: boolean;
  errors: RewardsError[];
}) {
  const { t } = useI18n();
  const nameError = findFieldError(errors, `tiers[${index}].name`, t);
  const thresholdError = findFieldError(errors, `tiers[${index}].threshold`, t);
  const multiplierError = findFieldError(errors, `tiers[${index}].multiplier`, t);
  const benefitsError = findFieldError(errors, `tiers[${index}].benefits`, t);

  return (
    <div className="rounded-xl border border-surface-200 dark:border-surface-700 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-surface-500 dark:text-surface-400">
          {t('programs.cashbackRewards.tiers.levelLabel', { n: index + 1 })}
        </span>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="text-xs text-red-600 dark:text-red-400 hover:underline"
            data-testid={`remove-tier-${index}`}
          >
            {t('programs.cashbackRewards.tiers.remove')}
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="label">{t('programs.cashbackRewards.tiers.name')}</label>
          <input
            type="text"
            className="input"
            maxLength={40}
            value={tier.name}
            onChange={(e) => onChange({ ...tier, name: e.target.value })}
            data-testid={`tier-${index}-name`}
          />
          <FieldError message={nameError} />
        </div>
        <div>
          <label className="label">{t('programs.cashbackRewards.tiers.threshold')}</label>
          <NumberInput
            min={0}
            step={1}
            className="input"
            value={tier.threshold}
            onValueChange={(v) => onChange({ ...tier, threshold: v ?? 0 })}
            data-testid={`tier-${index}-threshold`}
          />
          <FieldError message={thresholdError} />
        </div>
        <div>
          <label className="label">{t('programs.cashbackRewards.tiers.multiplier')}</label>
          <NumberInput
            min={1}
            max={10}
            step={0.25}
            className="input"
            value={tier.multiplier}
            onValueChange={(v) => onChange({ ...tier, multiplier: v ?? 1 })}
            data-testid={`tier-${index}-multiplier`}
          />
          <FieldError message={multiplierError} />
        </div>
      </div>

      <div>
        <label className="label">{t('programs.cashbackRewards.tiers.benefits')}</label>
        <input
          type="text"
          className="input"
          maxLength={200}
          value={tier.benefits ?? ''}
          onChange={(e) => onChange({ ...tier, benefits: e.target.value || undefined })}
          data-testid={`tier-${index}-benefits`}
        />
        <FieldError message={benefitsError} />
      </div>
    </div>
  );
}

function TiersSection({
  tiers,
  onChange,
  errors,
}: {
  tiers: CashbackTier[];
  onChange: (next: CashbackTier[]) => void;
  errors: RewardsError[];
}) {
  const { t } = useI18n();
  const countError = findFieldError(errors, 'tiers', t);
  const enabled = tiers.length > 0;

  /** Seed a 4-rung ladder the merchant can rename and re-price. */
  const enable = () => {
    onChange(
      Array.from({ length: MIN_TIERS }, (_, i) => ({
        name: t('programs.cashbackRewards.tiers.defaultName', { n: i + 1 }),
        threshold: i * 500,
        multiplier: 1 + i * 0.5,
      }))
    );
  };

  return (
    <RewardsSection
      title={t('programs.cashbackRewards.tiers.title')}
      help={t('programs.cashbackRewards.tiers.help')}
      action={
        enabled ? (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-xs text-surface-500 dark:text-surface-400 hover:underline whitespace-nowrap"
            data-testid="disable-tiers"
          >
            {t('programs.cashbackRewards.tiers.disable')}
          </button>
        ) : (
          <button
            type="button"
            onClick={enable}
            className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline whitespace-nowrap"
            data-testid="enable-tiers"
          >
            {t('programs.cashbackRewards.tiers.enable')}
          </button>
        )
      }
    >
      {!enabled ? (
        <p className="text-xs text-surface-500 dark:text-surface-400" data-testid="tiers-empty">
          {t('programs.cashbackRewards.tiers.empty')}
        </p>
      ) : (
        <div className="space-y-3">
          {tiers.map((tier, index) => (
            <TierRow
              key={index}
              tier={tier}
              index={index}
              errors={errors}
              canRemove={tiers.length > MIN_TIERS}
              onChange={(next) => onChange(tiers.map((ti, i) => (i === index ? next : ti)))}
              onRemove={() => onChange(tiers.filter((_, i) => i !== index))}
            />
          ))}
          {tiers.length < MAX_TIERS ? (
            <button
              type="button"
              onClick={() =>
                onChange([
                  ...tiers,
                  {
                    name: t('programs.cashbackRewards.tiers.defaultName', { n: tiers.length + 1 }),
                    threshold: (tiers[tiers.length - 1]?.threshold ?? -500) + 500,
                    multiplier: 1,
                  },
                ])
              }
              className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
              data-testid="add-tier"
            >
              {t('programs.cashbackRewards.tiers.add')}
            </button>
          ) : null}
        </div>
      )}
      <FieldError message={countError} />
    </RewardsSection>
  );
}

// --------------------------------------------------------------------------- //
// Composite
// --------------------------------------------------------------------------- //

/**
 * @description Cashback rewards configuration (CBK-02 / CBK-03 / CBK-04).
 * @param {ConfigProps} props - Program metadata and setter
 * @returns JSX.Element
 */
export const CashbackRewardsConfig = React.memo(function CashbackRewardsConfig({ meta, setMeta }: ConfigProps) {
  const rewards = parseCashbackRewards(meta);
  const errors = validateCashbackRewards(rewards);

  // Write through the shared contract so the metadata block always matches
  // what the backend validator accepts, including key removal on feature-off.
  const persist = React.useCallback(
    (next: Parameters<typeof applyCashbackRewardsMeta>[1]) => {
      setMeta((prev) => applyCashbackRewardsMeta(prev, next));
    },
    [setMeta]
  );

  return (
    <div className="space-y-4" data-testid="cashback-rewards-config">
      <PointsLifetimeSection
        lifetime={rewards.pointsLifetime}
        errors={errors}
        onChange={(pointsLifetime) => persist({ ...rewards, pointsLifetime })}
      />
      <HappyHoursSection
        windows={rewards.happyHours}
        errors={errors}
        onChange={(happyHours) => persist({ ...rewards, happyHours })}
      />
      <TiersSection
        tiers={rewards.tiers}
        errors={errors}
        onChange={(tiers) => persist({ ...rewards, tiers })}
      />
    </div>
  );
});

/**
 * Cashback card configuration tab.
 */

'use client';

import React, { useCallback, useMemo } from 'react';
import type { CashbackCardConfig } from '@/components/wallet/types/card-type-config';
import { IconPicker } from '@/components/wallet/studio/IconPicker';
import { NumberInput } from '@/components/ui/NumberInput';
import { useI18n } from '@/lib/i18n';

export interface CashbackTabProps {
  config: CashbackCardConfig;
  onChange: (config: Partial<CashbackCardConfig>) => void;
}

/**
 * Explicit label keys — never build i18n keys with template strings.
 * A missing key renders as the raw key in the UI (the exact leak we hit).
 */
const CREDIT_EXPIRY_OPTIONS: ReadonlyArray<{
  value: CashbackCardConfig['creditExpiryType'];
  labelKey: string;
}> = [
  { value: 'unlimited', labelKey: 'wallet.studio.cashback.expiryUnlimited' },
  { value: 'defined_period', labelKey: 'wallet.studio.cashback.expiryDefined' },
  { value: 'defined_at_issue', labelKey: 'wallet.studio.cashback.expiryAtIssue' },
];

export function CashbackTab({ config, onChange }: CashbackTabProps) {
  const { t } = useI18n();
  const handleNumberChange = useCallback(
    (field: keyof CashbackCardConfig, min: number, max: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = parseFloat(e.target.value);
      if (!Number.isNaN(value) && value >= min && value <= max) {
        onChange({ [field]: value } as Partial<CashbackCardConfig>);
      }
    },
    [onChange]
  );

  const handleTextChange = useCallback(
    (field: keyof CashbackCardConfig) => (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange({ [field]: e.target.value } as Partial<CashbackCardConfig>);
    },
    [onChange]
  );

  const percentage = useMemo(() => {
    return Math.max(0, Math.min(100, config.cashbackPercentage));
  }, [config.cashbackPercentage]);

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">{t('wallet.studio.cashback.title')}</h3>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.cashback.percentage')}</label>
        <div className="flex items-center gap-2">
          <input type="range" min={0} max={100} value={percentage} onChange={handleNumberChange('cashbackPercentage', 0, 100)} className="flex-1 h-1.5" data-testid="cashback-percentage-slider" />
          <NumberInput min={0} max={100} value={percentage} onValueChange={(v) => v !== null && onChange({ cashbackPercentage: v })} className="w-12 px-1.5 py-0.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 text-center" data-testid="cashback-percentage-input" />
          <span className="text-xs text-neutral-500">%</span>
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.cashback.expiryType')}</label>
        <div className="flex gap-1">
          {CREDIT_EXPIRY_OPTIONS.map((opt) => (
            <button key={opt.value} type="button" onClick={() => onChange({ creditExpiryType: opt.value })} className={`flex-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${config.creditExpiryType === opt.value ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700' : 'border-neutral-200 text-neutral-600'}`} data-testid={`credit-expiry-type-${opt.value}`}>
              {t(opt.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {(config.creditExpiryType === 'defined_period' || config.creditExpiryType === 'defined_at_issue') && (
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
            {config.creditExpiryType === 'defined_at_issue'
              ? t('wallet.studio.cashback.expiryDaysAfterIssue')
              : t('wallet.studio.cashback.expiryDays')}
          </label>
          <NumberInput min={1} max={9999} value={config.creditExpiryDays} onValueChange={(v) => v !== null && onChange({ creditExpiryDays: v })} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" data-testid="credit-expiry-input" />
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.cashback.minPurchase')}</label>
          <NumberInput min={0} max={999999} value={config.minimumPurchase} onValueChange={(v) => v !== null && onChange({ minimumPurchase: v })} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" data-testid="minimum-purchase-input" />
        </div>
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.cashback.tierName')}</label>
          <input type="text" value={config.tierName ?? ''} onChange={handleTextChange('tierName')} placeholder={t('wallet.studio.cashback.tierNamePlaceholder')} maxLength={50} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" data-testid="tier-name-input" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.cashback.progressRingColor')}</label>
          <div className="flex items-center gap-2">
            <input type="color" value={config.progressRingColor} onChange={(e) => onChange({ progressRingColor: e.target.value })} className="w-7 h-7 rounded-md border border-neutral-300 dark:border-neutral-700 cursor-pointer p-0 overflow-hidden" data-testid="progress-ring-color-input" />
            <span className="text-[10px] font-mono text-neutral-500">{config.progressRingColor}</span>
          </div>
        </div>
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.cashback.tierBadge')}</label>
          <div data-testid="icon-picker-tierBadge"><IconPicker value={config.tierBadge} onChange={(iconId) => onChange({ tierBadge: iconId })} category="badge" /></div>
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.cashback.coinIcon')}</label>
        <div data-testid="icon-picker-coinIcon"><IconPicker value={config.coinIcon} onChange={(iconId) => onChange({ coinIcon: iconId })} category="finance" /></div>
      </div>
    </div>
  );
}

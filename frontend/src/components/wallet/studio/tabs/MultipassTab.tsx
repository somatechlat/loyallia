/**
 * Multipass configuration tab.
 */

'use client';

import React, { useCallback } from 'react';
import type { MultipassCardConfig } from '@/components/wallet/types/card-type-config';
import { IconPicker } from '@/components/wallet/studio/IconPicker';
import { NumberInput } from '@/components/ui/NumberInput';
import { useI18n } from '@/lib/i18n';

export interface MultipassTabProps {
  config: MultipassCardConfig;
  onChange: (config: Partial<MultipassCardConfig>) => void;
}

const INDICATOR_STYLES: Array<{ value: NonNullable<MultipassCardConfig['indicatorStyle']>; labelKey: string }> = [
  { value: 'numeric', labelKey: 'wallet.studio.multipass.numeric' },
  { value: 'visual', labelKey: 'wallet.studio.multipass.visual' },
  { value: 'minimal', labelKey: 'wallet.studio.multipass.minimal' },
];

export function MultipassTab({ config, onChange }: MultipassTabProps) {
  const { t } = useI18n();
  const handleTextChange = useCallback(
    (field: keyof MultipassCardConfig) => (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange({ [field]: e.target.value } as Partial<MultipassCardConfig>);
    },
    [onChange]
  );

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
        {t('wallet.studio.multipass.title')}
      </h3>

      <div className="space-y-1">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.multipass.bundleSize')}
        </label>
        <NumberInput
          min={1}
          max={100}
          value={config.bundleSize}
          onValueChange={(v) => v !== null && onChange({ bundleSize: v })}
          className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          data-testid="bundle-size-input"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.multipass.usesRemaining')}
        </label>
        <NumberInput
          min={0}
          max={config.bundleSize}
          value={config.usesRemaining ?? config.bundleSize}
          onValueChange={(v) => v !== null && onChange({ usesRemaining: Math.min(v, config.bundleSize) })}
          className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          data-testid="uses-remaining-input"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.multipass.bundlePrice')}
        </label>
        <NumberInput
          min={0}
          max={999999}
          value={config.bundlePrice}
          onValueChange={(v) => v !== null && onChange({ bundlePrice: v })}
          className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          data-testid="bundle-price-input"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.multipass.passLabel')}
        </label>
        <input
          type="text"
          value={config.passTypeLabel}
          onChange={handleTextChange('passTypeLabel')}
          placeholder={t('wallet.studio.multipass.passPlaceholder')}
          maxLength={50} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          data-testid="pass-label-input"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.multipass.ticketIcon')}
        </label>
        <div data-testid="icon-picker-ticketGraphic">
        <IconPicker
          value={config.ticketGraphic}
          onChange={(iconId) => onChange({ ticketGraphic: iconId })}
          category="transport"
        />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.multipass.punchIcon')}
        </label>
        <div data-testid="icon-picker-punchIcon">
        <IconPicker
          value={config.punchIcon}
          onChange={(iconId) => onChange({ punchIcon: iconId })}
          category="stamp"
        />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.multipass.bundleBadgeStyle')}
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(['numeric', 'visual', 'minimal'] as const).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => onChange({ bundleBadgeStyle: style })}
              className={`px-2 py-1 rounded-lg border text-xs font-medium transition-colors ${
                config.bundleBadgeStyle === style
                  ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-500'
              }`}
              data-testid={`badge-style-${style}`}
            >
              {style === 'numeric' ? t('wallet.studio.multipass.numeric') : style === 'visual' ? t('wallet.studio.multipass.visual') : t('wallet.studio.multipass.minimal')}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.multipass.indicatorStyle')}
        </label>
        <div className="grid grid-cols-3 gap-2">
          {INDICATOR_STYLES.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ indicatorStyle: opt.value })}
              className={`px-2 py-1 rounded-lg border text-xs font-medium transition-colors ${
                config.indicatorStyle === opt.value
                  ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-500'
              }`}
              data-testid={`indicator-style-${opt.value}`}
            >
              {t(opt.labelKey)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

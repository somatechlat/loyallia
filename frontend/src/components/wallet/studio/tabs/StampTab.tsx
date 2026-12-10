/**
 * Stamp card configuration tab.
 */

'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import type { StampCardConfig } from '@/components/wallet/types/card-type-config';
import { STAMPS_REQUIRED_MAX } from '@/components/wallet/types/card-type-config';
import { IconPicker } from '@/components/wallet/studio/IconPicker';
import { NumberInput } from '@/components/ui/NumberInput';
import Tooltip from '@/components/ui/Tooltip';
import { uploadFile } from '@/lib/upload';
import { ImageCropEditor } from '@/components/wallet/studio/ImageCropEditor';

export interface StampTabProps {
  config: StampCardConfig;
  onChange: (config: Partial<StampCardConfig>) => void;
}

const SHAPE_OPTIONS: Array<{ value: StampCardConfig['stampShape']; labelKey: string }> = [
  { value: 'circle', labelKey: 'wallet.studio.stamp.circle' },
  { value: 'square', labelKey: 'wallet.studio.stamp.square' },
  { value: 'star', labelKey: 'wallet.studio.stamp.star' },
  { value: 'heart', labelKey: 'wallet.studio.stamp.heart' },
  { value: 'diamond', labelKey: 'wallet.studio.stamp.diamond' },
  { value: 'hexagon', labelKey: 'wallet.studio.stamp.hexagon' },
];

function ShapePreview({ shape, color }: { shape: StampCardConfig['stampShape']; color: string }) {
  const paths: Record<StampCardConfig['stampShape'], string> = {
    circle: 'M12 12 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0',
    square: 'M2 2 h20 v20 h-20 z',
    star: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
    heart: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
    diamond: 'M12 2l10 10-10 10L2 12z',
    hexagon: 'M21 16.5l-9 5.2-9-5.2v-9l9-5.2 9 5.2z',
  };
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill={color} stroke={color} strokeWidth="1.5">
      <path d={paths[shape]} />
    </svg>
  );
}

/** Custom stamp glyphs are tiny on the pass art — one weight budget for both slots. */
const CUSTOM_STAMP_ICON_MAX_MB = 1;

function isCustomStampIcon(value: string): boolean {
  return value.startsWith('http') || value.startsWith('/') || value.startsWith('data:');
}

/**
 * One stamp-glyph slot: generic icon library OR a custom PNG upload with the
 * non-destructive crop menu (client B.7.2 — "subir su propio diseño de sello
 * ... con el menu de recorte"). PNG-only and weight-checked at the UI level.
 */
function StampIconField({
  label,
  value,
  crop,
  testId,
  pickerTestId,
  onChange,
  onCropChange,
}: {
  label: string;
  value: string;
  crop?: NonNullable<StampCardConfig['stampIconCrop']>;
  testId: string;
  pickerTestId: string;
  onChange: (value: string) => void;
  onCropChange: (crop: NonNullable<StampCardConfig['stampIconCrop']>) => void;
}) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const isCustom = isCustomStampIcon(value);

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setError(null);
      const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
      if (!isPng) {
        setError(t('wallet.studio.stamp.customIconPngOnly'));
        return;
      }
      if (file.size > CUSTOM_STAMP_ICON_MAX_MB * 1024 * 1024) {
        setError(t('wallet.studio.stamp.customIconTooBig', { maxSize: CUSTOM_STAMP_ICON_MAX_MB }));
        return;
      }
      setUploading(true);
      try {
        const url = await uploadFile(file, false);
        if (!url) throw new Error('UPLOAD_FAILED');
        onChange(url);
      } catch (err: unknown) {
        console.error('[StampTab] Custom stamp icon upload failed:', err);
        setError(t('wallet.studio.upload.uploadError'));
      } finally {
        setUploading(false);
      }
    },
    [onChange, t]
  );

  return (
    <div className="space-y-1" data-testid={testId}>
      <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{label}</label>
      <div data-testid={pickerTestId}>
        <IconPicker value={isCustom ? '' : value} onChange={onChange} category="stamp" />
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-[10px] font-medium text-neutral-700 dark:text-neutral-300 hover:border-blue-400 transition-colors disabled:opacity-50"
          data-testid={`${testId}-upload`}
        >
          {uploading ? t('wallet.studio.upload.uploading') : t('wallet.studio.stamp.customIconUpload')}
        </button>
        {isCustom && (
          <>
            <button
              type="button"
              onClick={() => setShowEditor((v) => !v)}
              className="px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-[10px] font-medium text-neutral-700 dark:text-neutral-300 hover:border-blue-400 transition-colors"
              data-testid={`${testId}-crop-toggle`}
            >
              {showEditor ? t('wallet.studio.upload.closeEditor') : t('wallet.studio.upload.editImage')}
            </button>
            <button
              type="button"
              onClick={() => {
                onChange('');
                setShowEditor(false);
              }}
              className="px-2 py-1 rounded-md border border-rose-200 dark:border-rose-800 text-[10px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors"
              data-testid={`${testId}-remove`}
            >
              {t('wallet.studio.stamp.customIconRemove')}
            </button>
          </>
        )}
      </div>
      <p className="text-[9px] text-neutral-400 dark:text-neutral-500 font-mono">{t('wallet.studio.stamp.customIconGuide')}</p>
      {isCustom && showEditor && (
        <ImageCropEditor
          imageUrl={value}
          aspectRatio="1"
          initialState={crop}
          onChange={(next) => onCropChange(next)}
          dimensionGuide={t('wallet.studio.stamp.customIconGuide')}
        />
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,.png"
        className="hidden"
        disabled={uploading}
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && <p className="text-[10px] text-rose-500 dark:text-rose-400">{error}</p>}
    </div>
  );
}

export function StampTab({ config, onChange }: StampTabProps) {
  const { t } = useI18n();
  const handleTextChange = useCallback(
    (field: keyof StampCardConfig) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange({ [field]: e.target.value } as Partial<StampCardConfig>);
    },
    [onChange]
  );

  const handleShapeChange = useCallback(
    (shape: StampCardConfig['stampShape']) => {
      onChange({ stampShape: shape });
    },
    [onChange]
  );

  const handleStampTypeChange = useCallback(
    (stampType: StampCardConfig['stampType']) => {
      onChange({ stampType });
    },
    [onChange]
  );

  const validationErrors = useMemo(() => {
    const errors: string[] = [];
    if (config.stampsAtIssue > config.stampsRequired) {
      errors.push(t('wallet.studio.validation.stampsAtIssueExceeds'));
    }
    if (config.stampStartDate && config.stampEndDate && config.stampStartDate > config.stampEndDate) {
      errors.push(t('wallet.studio.validation.startDateAfterEnd'));
    }
    return errors;
  }, [config.stampsAtIssue, config.stampsRequired, config.stampStartDate, config.stampEndDate, t]);

  const handleGridLayoutChange = useCallback(
    (layout: StampCardConfig['stampGridLayout']) => {
      onChange({ stampGridLayout: layout });
    },
    [onChange]
  );

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
        {t('wallet.studio.stamp.configTitle')}
      </h3>

      {/* Stamps required — prominent first field */}
      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.stampsRequired')}</label>
        <NumberInput integer min={1} max={STAMPS_REQUIRED_MAX} value={config.stampsRequired} onValueChange={(v) => v !== null && onChange({ stampsRequired: v })} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" data-testid="stamps-required-input" />
      </div>

      {validationErrors.length > 0 && (
        <div className="space-y-0.5">
          {validationErrors.map((err, i) => (
            <p key={i} className="text-[10px] text-red-500 dark:text-red-400">{err}</p>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.stampsAtIssue')}</label>
          <NumberInput integer min={0} max={20} value={config.stampsAtIssue} onValueChange={(v) => v !== null && onChange({ stampsAtIssue: v })} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" data-testid="stamps-at-issue-input" />
        </div>
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.dailyLimit')}</label>
          <NumberInput integer min={0} max={100} value={config.dailyStampLimit} onValueChange={(v) => v !== null && onChange({ dailyStampLimit: v })} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" data-testid="daily-stamp-limit-input" />
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.reward')}</label>
        <input type="text" value={config.rewardDescription} onChange={handleTextChange('rewardDescription')} placeholder={t('wallet.studio.stamp.rewardPlaceholder')} maxLength={100} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" data-testid="reward-description-input" />
      </div>

      {/* Expiry */}
      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.expiry')}</label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onChange({ stampExpiry: 'unlimited' })}
            className={`flex-1 px-2 py-1 rounded-md border text-xs font-medium transition-colors ${
              config.stampExpiry === 'unlimited'
                ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-500'
            }`}
            data-testid="stamp-expiry-unlimited"
          >
            {t('wallet.studio.stamp.unlimited')}
          </button>
          <div className="flex-1 flex items-center gap-2 px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700">
            <NumberInput
              integer
              min={1}
              max={9999}
              value={typeof config.stampExpiry === 'number' ? config.stampExpiry : null}
              onValueChange={(v) => {
                if (v !== null) {
                  onChange({ stampExpiry: v });
                }
              }}
              placeholder={t('wallet.studio.stamp.daysPlaceholder')}
              className="w-full text-xs text-neutral-800 dark:text-neutral-100 bg-transparent focus:outline-none"
              data-testid="stamp-expiry-days-input"
            />
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400 whitespace-nowrap">{t('wallet.studio.stamp.days')}</span>
          </div>
        </div>
      </div>

      {/* Start/End dates */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.startDate')}</label>
          <input
            type="date"
            value={config.stampStartDate ?? ''}
            onChange={(e) => onChange({ stampStartDate: e.target.value || undefined })}
            className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            data-testid="stamp-start-date-input"
          />
        </div>
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.endDate')}</label>
          <input
            type="date"
            value={config.stampEndDate ?? ''}
            onChange={(e) => onChange({ stampEndDate: e.target.value || undefined })}
            className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            data-testid="stamp-end-date-input"
          />
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.shape')}</label>
        <div className="grid grid-cols-6 gap-1">
          {SHAPE_OPTIONS.map((opt) => (
            <button key={opt.value} type="button" onClick={() => handleShapeChange(opt.value)} className={`flex flex-col items-center gap-0.5 p-1 rounded-md border transition-colors ${config.stampShape === opt.value ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20' : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-400'}`} data-testid={`shape-option-${opt.value}`}>
              <ShapePreview shape={opt.value} color={config.stampColor} />
              <span className="text-[9px] text-neutral-600 dark:text-neutral-400">{t(opt.labelKey)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.color')}</label>
          <div className="flex items-center gap-2">
            <input type="color" value={config.stampColor} onChange={(e) => onChange({ stampColor: e.target.value })} className="w-7 h-7 rounded-md border border-neutral-300 dark:border-neutral-700 cursor-pointer p-0 overflow-hidden" data-testid="stamp-color-input" />
            <span className="text-[10px] font-mono text-neutral-500">{config.stampColor}</span>
          </div>
        </div>
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.birthday')}</label>
          <NumberInput integer min={0} max={20} value={config.birthdayStamps} onValueChange={(v) => v !== null && onChange({ birthdayStamps: v })} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" data-testid="birthday-stamps-input" />
        </div>
      </div>

      <StampIconField
        label={t('wallet.studio.stamp.emptyIcon')}
        value={config.stampIcon}
        crop={config.stampIconCrop}
        testId="stamp-icon-field"
        pickerTestId="icon-picker-stampIcon"
        onChange={(iconId) => onChange({ stampIcon: iconId })}
        onCropChange={(crop) => onChange({ stampIconCrop: crop })}
      />

      <StampIconField
        label={t('wallet.studio.stamp.filledIcon')}
        value={config.stampFilledIcon}
        crop={config.stampFilledIconCrop}
        testId="stamp-filled-icon-field"
        pickerTestId="icon-picker-stampFilledIcon"
        onChange={(iconId) => onChange({ stampFilledIcon: iconId })}
        onCropChange={(crop) => onChange({ stampFilledIconCrop: crop })}
      />

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.layout')}</label>
          <div className="grid grid-cols-5 gap-1">
            {([
              { value: '3x3' as const, label: t('wallet.studio.stamp.grid3x3') },
              { value: '4x4' as const, label: t('wallet.studio.stamp.grid4x4') },
              { value: '5x2' as const, label: t('wallet.studio.stamp.grid5x2') },
              { value: '6x2' as const, label: t('wallet.studio.stamp.grid6x2') },
              { value: 'dynamic' as const, label: t('wallet.studio.stamp.dynamic') },
            ]).map((opt) => (
              <button key={opt.value} type="button" onClick={() => handleGridLayoutChange(opt.value)} className={`px-1 py-1 rounded-md border text-[10px] font-medium transition-colors ${config.stampGridLayout === opt.value ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700' : 'border-neutral-200 text-neutral-600'}`} data-testid={`layout-${opt.value}`}>
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.type')}</label>
          <div className="flex gap-1">
            <button type="button" onClick={() => handleStampTypeChange('visit')} className={`flex-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${config.stampType === 'visit' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700' : 'border-neutral-200 text-neutral-600'}`} data-testid="stamp-type-visit">{t('wallet.studio.stamp.visit')}</button>
            <button type="button" onClick={() => handleStampTypeChange('consumption')} className={`flex-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${config.stampType === 'consumption' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700' : 'border-neutral-200 text-neutral-600'}`} data-testid="stamp-type-consumption">{t('wallet.studio.stamp.consumption')}</button>
          </div>
          {/* Floating info per option (client B.6.1) — same copy as the wizard config step. */}
          <div className="flex gap-1">
            <div className="flex-1 flex items-start gap-1" data-testid="stamp-type-visit-info">
              <Tooltip text={t('programs.stampConfig.visitTooltip')} position="bottom" size={12} />
              <span className="text-[9px] text-neutral-400 dark:text-neutral-500 leading-tight">{t('programs.stampConfig.visitExample')}</span>
            </div>
            <div className="flex-1 flex items-start gap-1" data-testid="stamp-type-consumption-info">
              <Tooltip text={t('programs.stampConfig.consumptionTooltip')} position="bottom" size={12} />
              <span className="text-[9px] text-neutral-400 dark:text-neutral-500 leading-tight">{t('programs.stampConfig.consumptionExample')}</span>
            </div>
          </div>
        </div>
      </div>

      {config.stampType === 'consumption' && (
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('wallet.studio.stamp.consumptionPerStamp')}</label>
          <NumberInput integer min={1} max={9999} value={config.consumptionPerStamp} onValueChange={(v) => v !== null && onChange({ consumptionPerStamp: v })} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" data-testid="consumption-per-stamp-input" />
        </div>
      )}
    </div>
  );
}

/**
 * Coupon card configuration tab.
 */

'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { CouponCardConfig } from '@/components/wallet/types/card-type-config';
import { NumberInput } from '@/components/ui/NumberInput';
import EmojiPickerButton from '@/components/ui/EmojiPickerButton';
import InfoTooltip from '@/components/ui/InfoTooltip';
import { CharCounter } from '@/components/wallet/studio/CharCounter';
import { PUSH_MESSAGE_MAX_LENGTH, PUSH_TITLE_MAX_LENGTH } from '@/lib/push-notification-limits';
import { useI18n } from '@/lib/i18n';

export interface CouponTabProps {
  config: CouponCardConfig;
  onChange: (config: Partial<CouponCardConfig>) => void;
}

const CUT_LINE_OPTIONS: Array<{ value: CouponCardConfig['cutLineStyle']; labelKey: string }> = [
  { value: 'dashed', labelKey: 'wallet.studio.coupon.dashed' },
  { value: 'dotted', labelKey: 'wallet.studio.coupon.dotted' },
  { value: 'solid', labelKey: 'wallet.studio.coupon.solid' },
  { value: 'zigzag', labelKey: 'wallet.studio.coupon.zigzag' },
];

const BADGE_STYLE_OPTIONS: Array<{ value: CouponCardConfig['discountBadgeStyle']; labelKey: string }> = [
  { value: 'pill', labelKey: 'wallet.studio.coupon.pill' },
  { value: 'banner', labelKey: 'wallet.studio.coupon.banner' },
  { value: 'circle', labelKey: 'wallet.studio.coupon.circle' },
  { value: 'tag', labelKey: 'wallet.studio.coupon.tag' },
];

/** Merchant-typed copy of the push module, edited as one draft. */
interface PushModuleDraft {
  pushTitle: string;
  pushMessage: string;
  expiryReminderTitle: string;
  expiryReminderMessage: string;
}

/** Client-enforced text limits per push module field. */
const PUSH_FIELD_LIMITS: Record<keyof PushModuleDraft, number> = {
  pushTitle: PUSH_TITLE_MAX_LENGTH,
  pushMessage: PUSH_MESSAGE_MAX_LENGTH,
  expiryReminderTitle: PUSH_TITLE_MAX_LENGTH,
  expiryReminderMessage: PUSH_MESSAGE_MAX_LENGTH,
};

/** Draft view of the push-module copy stored in the card config. */
function pushDraftFromConfig(config: CouponCardConfig): PushModuleDraft {
  return {
    pushTitle: config.pushTitle ?? '',
    pushMessage: config.pushMessage ?? '',
    expiryReminderTitle: config.expiryReminderTitle ?? '',
    expiryReminderMessage: config.expiryReminderMessage ?? '',
  };
}

function CutLinePreview({ style }: { style: CouponCardConfig['cutLineStyle'] }) {
  const dashArray = {
    dashed: '8 4',
    dotted: '2 4',
    solid: 'none',
    zigzag: 'none',
  }[style];

  if (style === 'zigzag') {
    return (
      <svg height="12" width="100%" viewBox="0 0 200 12" preserveAspectRatio="none">
        <polyline
          points="0,6 10,0 20,6 30,0 40,6 50,0 60,6 70,0 80,6 90,0 100,6 110,0 120,6 130,0 140,6 150,0 160,6 170,0 180,6 190,0 200,6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-neutral-400 dark:text-neutral-500"
        />
      </svg>
    );
  }

  return (
    <svg height="12" width="100%">
      <line
        x1="0"
        y1="6"
        x2="100%"
        y2="6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray={dashArray}
        className="text-neutral-400 dark:text-neutral-500"
      />
    </svg>
  );
}

export function CouponTab({ config, onChange }: CouponTabProps) {
  const { t } = useI18n();
  const handleTextChange = useCallback(
    (field: keyof CouponCardConfig) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange({ [field]: e.target.value } as Partial<CouponCardConfig>);
    },
    [onChange]
  );

  const handleDiscountTypeChange = useCallback(
    (discountType: CouponCardConfig['discountType']) => {
      onChange({ discountType });
    },
    [onChange]
  );

  /* Push notification module — draft/commit so the explicit "Guardar" button
     reflects a real state change (client spec: certainty that the push text
     was saved). The draft covers the whole module copy (title, message and
     expiry-reminder copy) and is committed to the card config only on save.
     The expiry-reminder toggle is a mode switch and commits at once, seeding
     the reminder copy from localized defaults the first time it is enabled. */
  const [pushDraft, setPushDraft] = useState<PushModuleDraft>(() => pushDraftFromConfig(config));
  const [pushCommitted, setPushCommitted] = useState<PushModuleDraft>(() => pushDraftFromConfig(config));
  const [pushSaved, setPushSaved] = useState(false);
  const pushDirty = (Object.keys(pushDraft) as Array<keyof PushModuleDraft>).some(
    (key) => pushDraft[key] !== pushCommitted[key]
  );

  useEffect(() => {
    // External config updates (e.g. template presets) win over clean fields;
    // locally edited (unsaved) fields keep the merchant's draft.
    const next = pushDraftFromConfig(config);
    setPushDraft((draft) => {
      const merged = { ...next };
      for (const key of Object.keys(next) as Array<keyof PushModuleDraft>) {
        if (draft[key] !== pushCommitted[key]) merged[key] = draft[key];
      }
      return merged;
    });
    setPushCommitted(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.pushTitle, config.pushMessage, config.expiryReminderTitle, config.expiryReminderMessage]);

  const handlePushDraftChange = useCallback(
    (field: keyof PushModuleDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setPushDraft((d) => ({ ...d, [field]: e.target.value.slice(0, PUSH_FIELD_LIMITS[field]) }));
      setPushSaved(false);
    },
    []
  );

  const handlePushEmoji = useCallback((field: keyof PushModuleDraft, emoji: string) => {
    setPushDraft((d) => ({ ...d, [field]: (d[field] + emoji).slice(0, PUSH_FIELD_LIMITS[field]) }));
    setPushSaved(false);
  }, []);

  const handlePushSave = useCallback(() => {
    // Commit only the fields that actually changed so the config patch stays
    // minimal and last-edit-wins across the wizard mirrors.
    const changed: Partial<CouponCardConfig> = {};
    if (pushDraft.pushTitle !== pushCommitted.pushTitle) changed.pushTitle = pushDraft.pushTitle;
    if (pushDraft.pushMessage !== pushCommitted.pushMessage) changed.pushMessage = pushDraft.pushMessage;
    if (pushDraft.expiryReminderTitle !== pushCommitted.expiryReminderTitle) {
      changed.expiryReminderTitle = pushDraft.expiryReminderTitle;
    }
    if (pushDraft.expiryReminderMessage !== pushCommitted.expiryReminderMessage) {
      changed.expiryReminderMessage = pushDraft.expiryReminderMessage;
    }
    if (Object.keys(changed).length > 0) onChange(changed);
    setPushCommitted(pushDraft);
    setPushSaved(true);
  }, [onChange, pushDraft, pushCommitted]);

  const handleReminderToggle = useCallback(
    (checked: boolean) => {
      const patch: Partial<CouponCardConfig> = { expiryReminder: checked };
      if (checked) {
        // Seed the reminder copy with localized defaults the merchant can edit:
        // the reminder is delivered as literal text (the dispatch has no
        // templating), so it always starts from real copy, never from a key.
        if (!config.expiryReminderTitle && !pushDraft.expiryReminderTitle) {
          patch.expiryReminderTitle = t('wallet.studio.coupon.reminderTitleDefault');
        }
        if (!config.expiryReminderMessage && !pushDraft.expiryReminderMessage) {
          patch.expiryReminderMessage = t('wallet.studio.coupon.reminderMessageDefault');
        }
      }
      onChange(patch);
    },
    [onChange, config.expiryReminderTitle, config.expiryReminderMessage, pushDraft.expiryReminderTitle, pushDraft.expiryReminderMessage, t]
  );

  const validationErrors = useMemo(() => {
    const errors: string[] = [];
    if (config.couponStartDate && config.couponEndDate && config.couponStartDate > config.couponEndDate) {
      errors.push(t('wallet.studio.validation.startDateAfterEnd'));
    }
    return errors;
  }, [config.couponStartDate, config.couponEndDate, t]);

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
        {t('wallet.studio.coupon.title')}
      </h3>

      {validationErrors.length > 0 && (
        <div className="space-y-0.5">
          {validationErrors.map((err, i) => (
            <p key={i} className="text-[10px] text-red-500 dark:text-red-400">{err}</p>
          ))}
        </div>
      )}

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.coupon.discountType')}
        </label>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => handleDiscountTypeChange('percentage')}
            className={`flex-1 px-2 py-1 rounded-md border text-xs font-medium transition-colors ${
              config.discountType === 'percentage'
                ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-500'
            }`}
            data-testid="discount-type-percentage"
          >
            {t('wallet.studio.coupon.percentage')}
          </button>
          <button
            type="button"
            onClick={() => handleDiscountTypeChange('fixed_amount')}
            className={`flex-1 px-2 py-1 rounded-md border text-xs font-medium transition-colors ${
              config.discountType === 'fixed_amount'
                ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-500'
            }`}
            data-testid="discount-type-fixed"
          >
            {t('wallet.studio.coupon.fixedAmount')}
          </button>
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.coupon.discountValue')}
        </label>
        <div className="flex items-center gap-2">
          <NumberInput
            min={0}
            max={config.discountType === 'percentage' ? 100 : 999999}
            value={config.discountValue}
            onValueChange={(v) => v !== null && onChange({ discountValue: v })}
            className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            data-testid="discount-value-input"
          />
          <span className="text-xs text-neutral-500 dark:text-neutral-400 w-8">
            {config.discountType === 'percentage' ? '%' : t('wallet.studio.currency.symbol')}
          </span>
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.coupon.usageLimit')}
        </label>
        <NumberInput
          min={1}
          max={999}
          value={config.usageLimitPerCustomer}
          onValueChange={(v) => v !== null && onChange({ usageLimitPerCustomer: v })}
          className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          data-testid="usage-limit-input"
        />
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.coupon.description')}
        </label>
        <textarea
          value={config.couponDescription}
          onChange={handleTextChange('couponDescription')}
          rows={3}
          maxLength={500}
          className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
          data-testid="coupon-description-input"
        />
      </div>

      {/* Push module — "Notificación automática al guardar el cupón":
          message sent automatically when the customer saves the coupon. */}
      <div className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/40 p-2.5 space-y-2" data-testid="coupon-push-module">
        <div className="flex items-center gap-1.5">
          <h4 className="text-[11px] font-semibold text-neutral-800 dark:text-neutral-100">
            {t('wallet.studio.coupon.pushModuleTitle')}
          </h4>
          <InfoTooltip explanation={t('wallet.studio.coupon.pushSectionHelp')} label="wallet.studio.coupon.pushModuleTitle" />
        </div>
        <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
          {t('wallet.studio.coupon.pushModuleDescription')}
        </p>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <label htmlFor="coupon-push-title" className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
              {t('wallet.studio.coupon.pushTitle')}
            </label>
            <span className="text-[9px] font-medium text-neutral-400 dark:text-neutral-500 uppercase">
              {t('wallet.studio.coupon.pushOptional')}
            </span>
            <InfoTooltip explanation={t('wallet.studio.coupon.pushTitleHelp')} label="wallet.studio.coupon.pushTitle" />
          </div>
          <div className="flex items-center gap-1.5">
            <input
              id="coupon-push-title"
              type="text"
              value={pushDraft.pushTitle}
              onChange={handlePushDraftChange('pushTitle')}
              placeholder={t('wallet.studio.coupon.pushTitlePlaceholder')}
              maxLength={PUSH_TITLE_MAX_LENGTH}
              className="flex-1 px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              data-testid="push-title-input"
            />
            <EmojiPickerButton onEmojiSelect={(emoji) => handlePushEmoji('pushTitle', emoji)} className="shrink-0" />
          </div>
          <CharCounter count={pushDraft.pushTitle.length} max={PUSH_TITLE_MAX_LENGTH} testId="push-title-count" />
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <label htmlFor="coupon-push-message" className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
              {t('wallet.studio.coupon.pushMessage')}
            </label>
            <span className="text-[9px] font-medium text-neutral-400 dark:text-neutral-500 uppercase">
              {t('wallet.studio.coupon.pushOptional')}
            </span>
            <InfoTooltip explanation={t('wallet.studio.coupon.pushFieldHelp')} label="wallet.studio.coupon.pushMessage" />
          </div>
          <div className="flex items-center gap-1.5">
            <input
              id="coupon-push-message"
              type="text"
              value={pushDraft.pushMessage}
              onChange={handlePushDraftChange('pushMessage')}
              placeholder={t('wallet.studio.coupon.pushPlaceholder')}
              maxLength={PUSH_MESSAGE_MAX_LENGTH}
              className="flex-1 px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              data-testid="push-message-input"
            />
            <EmojiPickerButton onEmojiSelect={(emoji) => handlePushEmoji('pushMessage', emoji)} className="shrink-0" />
          </div>
          <CharCounter count={pushDraft.pushMessage.length} max={PUSH_MESSAGE_MAX_LENGTH} testId="push-message-count" />
        </div>

        {/* Expiry reminder — rides the beforeExpiry dispatch (3 days). */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <input
              id="studio-push-expiry-reminder"
              type="checkbox"
              checked={config.expiryReminder}
              onChange={(e) => handleReminderToggle(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-neutral-300 dark:border-neutral-600 text-blue-600 focus:ring-blue-500"
              data-testid="push-expiry-reminder-toggle"
            />
            <label htmlFor="studio-push-expiry-reminder" className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
              {t('wallet.studio.coupon.reminderToggle')}
            </label>
            <InfoTooltip explanation={t('wallet.studio.coupon.reminderToggleHelp')} label="wallet.studio.coupon.reminderToggle" />
          </div>
          {config.expiryReminder && (
            <div className="space-y-1 pl-5">
              <div className="flex items-center gap-1.5">
                <label htmlFor="coupon-reminder-title" className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                  {t('wallet.studio.coupon.reminderTitle')}
                </label>
                <InfoTooltip explanation={t('wallet.studio.coupon.reminderCopyHelp')} label="wallet.studio.coupon.reminderMessage" />
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  id="coupon-reminder-title"
                  type="text"
                  value={pushDraft.expiryReminderTitle}
                  onChange={handlePushDraftChange('expiryReminderTitle')}
                  placeholder={t('wallet.studio.coupon.reminderTitlePlaceholder')}
                  maxLength={PUSH_TITLE_MAX_LENGTH}
                  className="flex-1 px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  data-testid="push-reminder-title-input"
                />
                <EmojiPickerButton onEmojiSelect={(emoji) => handlePushEmoji('expiryReminderTitle', emoji)} className="shrink-0" />
              </div>
              <CharCounter count={pushDraft.expiryReminderTitle.length} max={PUSH_TITLE_MAX_LENGTH} testId="push-reminder-title-count" />
              <div className="flex items-center gap-1.5">
                <textarea
                  id="coupon-reminder-message"
                  value={pushDraft.expiryReminderMessage}
                  onChange={handlePushDraftChange('expiryReminderMessage')}
                  placeholder={t('wallet.studio.coupon.reminderMessagePlaceholder')}
                  maxLength={PUSH_MESSAGE_MAX_LENGTH}
                  rows={2}
                  className="flex-1 px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  data-testid="push-reminder-message-input"
                />
                <EmojiPickerButton onEmojiSelect={(emoji) => handlePushEmoji('expiryReminderMessage', emoji)} className="shrink-0" />
              </div>
              <CharCounter count={pushDraft.expiryReminderMessage.length} max={PUSH_MESSAGE_MAX_LENGTH} testId="push-reminder-message-count" />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handlePushSave}
            disabled={!pushDirty}
            className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-[10px] font-medium transition-colors"
            data-testid="push-message-save"
          >
            {t('wallet.studio.coupon.pushSave')}
          </button>
          {pushSaved && !pushDirty && (
            <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400" data-testid="push-message-saved">
              ✓ {t('wallet.studio.coupon.pushSaved')}
            </span>
          )}
          {pushDirty && (
            <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400" data-testid="push-message-dirty">
              {t('wallet.studio.coupon.pushUnsaved')}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.coupon.promoText')}
        </label>
        <input
          type="text"
          value={config.specialPromotionText}
          onChange={handleTextChange('specialPromotionText')}
          placeholder={t('wallet.studio.coupon.promoPlaceholder')}
          maxLength={200} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          data-testid="promotion-text-input"
        />
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.coupon.expiry')}
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onChange({ couponExpiry: 'unlimited' })}
            className={`flex-1 px-2 py-1 rounded-md border text-xs font-medium transition-colors ${
              config.couponExpiry === 'unlimited'
                ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-500'
            }`}
            data-testid="expiry-unlimited"
          >
            {t('wallet.studio.coupon.unlimited')}
          </button>
          <div className="flex-1 flex items-center gap-2 px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700">
            <NumberInput
              integer
              min={1}
              max={9999}
              value={typeof config.couponExpiry === 'number' ? config.couponExpiry : null}
              onValueChange={(v) => {
                if (v !== null) {
                  onChange({ couponExpiry: v });
                }
              }}
              placeholder={t('wallet.studio.coupon.daysPlaceholder')}
              className="w-full text-xs text-neutral-800 dark:text-neutral-100 bg-transparent focus:outline-none"
              data-testid="expiry-days-input"
            />
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400 whitespace-nowrap">{t('wallet.studio.coupon.days')}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
            {t('wallet.studio.coupon.startDate')}
          </label>
          <input
            type="date"
            value={config.couponStartDate ?? ''}
            onChange={(e) => onChange({ couponStartDate: e.target.value || undefined })}
            className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            data-testid="coupon-start-date-input"
          />
        </div>
        <div className="space-y-0.5">
          <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
            {t('wallet.studio.coupon.endDate')}
          </label>
          <input
            type="date"
            value={config.couponEndDate ?? ''}
            onChange={(e) => onChange({ couponEndDate: e.target.value || undefined })}
            className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            data-testid="coupon-end-date-input"
          />
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.coupon.cutLineStyle')}
        </label>
        <div className="grid grid-cols-2 gap-2">
          {CUT_LINE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ cutLineStyle: opt.value })}
              className={`flex flex-col items-center gap-0.5 p-1 rounded-md border transition-colors ${
                config.cutLineStyle === opt.value
                  ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500'
              }`}
              data-testid={`cut-line-${opt.value}`}
            >
              <CutLinePreview style={opt.value} />
              <span className="text-[10px] text-neutral-600 dark:text-neutral-400">{t(opt.labelKey)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.coupon.badgeStyle')}
        </label>
        <div className="grid grid-cols-2 gap-2">
          {BADGE_STYLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ discountBadgeStyle: opt.value })}
              className={`px-2 py-1 rounded-md border text-xs font-medium transition-colors ${
                config.discountBadgeStyle === opt.value
                  ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-500'
              }`}
              data-testid={`badge-style-${opt.value}`}
            >
              {t(opt.labelKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-0.5">
        <label className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
          {t('wallet.studio.coupon.offerTag')}
        </label>
        <input
          type="text"
          value={config.offerTag}
          onChange={handleTextChange('offerTag')}
          placeholder={t('wallet.studio.coupon.offerPlaceholder')}
          maxLength={50} className="w-full px-2 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          data-testid="offer-tag-input"
        />
      </div>
    </div>
  );
}

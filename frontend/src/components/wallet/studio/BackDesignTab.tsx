/**
 * Back-of-pass design tab for Wallet Pass Studio.
 *
 * SRS-003 Section 8.7 — Back fields, quick links, app link, detail images.
 */

'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { buildContext, resolveLegacyTemplate } from '@/components/wallet/apple-wallet-helpers';
import { useI18n } from '@/lib/i18n';
import { buildInfoModuleRows } from '@/lib/wallet-info-module';
import type {
  BackContent,
  BackField,
  BackLink,
  LinkType,
  AppleSpecificConfig,
  GoogleSpecificConfig,
  DetailImage,
} from '@/components/wallet/types/unified-state';

export interface BackDesignTabProps {
  backContent: BackContent;
  onUpdateBackContent: (backContent: Partial<BackContent>) => void;
  appleConfig: AppleSpecificConfig;
  googleConfig: GoogleSpecificConfig;
  onUpdateGoogleConfig: (config: Partial<GoogleSpecificConfig>) => void;
}

/* ── Inline SVG Icons ──────────────────────────────────────────────── */

function PlusIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

function DragHandleIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="12" r="1" />
      <circle cx="9" cy="5" r="1" />
      <circle cx="9" cy="19" r="1" />
      <circle cx="15" cy="12" r="1" />
      <circle cx="15" cy="5" r="1" />
      <circle cx="15" cy="19" r="1" />
    </svg>
  );
}

function TrashIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function LinkIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function AppIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
      <path d="M12 18h.01" />
    </svg>
  );
}

function ImageIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

/* ── Helpers ──────────────────────────────────────────────────────── */

function createEmptyBackField(order: number): BackField {
  return {
    id: `back-field-${crypto.randomUUID()}`,
    label: '',
    value: '',
    isLink: false,
    order,
  };
}

function createEmptyBackLink(): BackLink {
  return {
    id: `back-link-${crypto.randomUUID()}`,
    type: 'website',
    url: '',
    label: '',
  };
}

function createEmptyDetailImage(): DetailImage {
  return {
    url: '',
    width: 0,
    height: 0,
  };
}

const LINK_TYPE_OPTIONS: { value: LinkType; labelKey: string }[] = [
  { value: 'website', labelKey: 'wallet.studio.backDesign.linkType.web' },
  { value: 'email', labelKey: 'wallet.studio.backDesign.linkType.email' },
  { value: 'phone', labelKey: 'wallet.studio.backDesign.linkType.phone' },
  { value: 'social', labelKey: 'wallet.studio.backDesign.linkType.social' },
  { value: 'map', labelKey: 'wallet.studio.backDesign.linkType.map' },
];

const QUICK_LINK_DEFAULTS: { type: LinkType; labelKey: string; defaultUrl: string }[] = [
  { type: 'website', labelKey: 'wallet.studio.backDesign.quickLink.website', defaultUrl: 'https://' },
  { type: 'phone', labelKey: 'wallet.studio.backDesign.quickLink.phone', defaultUrl: '' },
  { type: 'email', labelKey: 'wallet.studio.backDesign.quickLink.email', defaultUrl: '' },
  { type: 'social', labelKey: 'wallet.studio.backDesign.quickLink.instagram', defaultUrl: '' },
  { type: 'social', labelKey: 'wallet.studio.backDesign.quickLink.facebook', defaultUrl: '' },
];

/** Card-info field catalog (INF-01/INF-02) — designer toggles which runtime fields show. */
const CARD_INFO_FIELDS = [
  { id: 'terms', labelKey: 'wallet.studio.backDesign.cardInfo.terms' },
  { id: 'expiry', labelKey: 'wallet.studio.backDesign.cardInfo.expiry' },
  { id: 'next_reward', labelKey: 'wallet.studio.backDesign.cardInfo.nextReward' },
  { id: 'points_to_next_reward', labelKey: 'wallet.studio.backDesign.cardInfo.pointsToNextReward' },
  { id: 'points_balance', labelKey: 'wallet.studio.backDesign.cardInfo.pointsBalance' },
  { id: 'total_visits', labelKey: 'wallet.studio.backDesign.cardInfo.totalVisits' },
  { id: 'reward_levels', labelKey: 'wallet.studio.backDesign.cardInfo.rewardLevels' },
  { id: 'reward_level_descriptions', labelKey: 'wallet.studio.backDesign.cardInfo.rewardLevelDescriptions' },
  { id: 'locations', labelKey: 'wallet.studio.backDesign.cardInfo.locations' },
  { id: 'company_name', labelKey: 'wallet.studio.backDesign.cardInfo.companyName' },
  { id: 'issuer_info', labelKey: 'wallet.studio.backDesign.cardInfo.issuer' },
  { id: 'serial_number', labelKey: 'wallet.studio.backDesign.cardInfo.serialNumber' },
  { id: 'created_by', labelKey: 'wallet.studio.backDesign.cardInfo.createdBy' },
  { id: 'last_updated', labelKey: 'wallet.studio.backDesign.cardInfo.lastUpdated' },
  { id: 'referral_share', labelKey: 'wallet.studio.backDesign.cardInfo.referralShare' },
];

/* ── Sub-components ───────────────────────────────────────────────── */

function BackFieldRow({
  field,
  onUpdate,
  onDelete,
}: {
  field: BackField;
  onUpdate: (updated: BackField) => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();

  const handleLabelChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onUpdate({ ...field, label: e.target.value });
    },
    [field, onUpdate]
  );

  const handleValueChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onUpdate({ ...field, value: e.target.value });
    },
    [field, onUpdate]
  );

  const handleToggleLink = useCallback(() => {
    onUpdate({ ...field, isLink: !field.isLink, linkUrl: field.isLink ? undefined : field.linkUrl ?? '' });
  }, [field, onUpdate]);

  const handleLinkUrlChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onUpdate({ ...field, linkUrl: e.target.value });
    },
    [field, onUpdate]
  );

  const handleLinkTypeChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      onUpdate({ ...field, linkType: e.target.value as LinkType });
    },
    [field, onUpdate]
  );

  return (
    <div className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 p-3 space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="flex-shrink-0 text-neutral-300 dark:text-neutral-600 cursor-grab active:cursor-grabbing" aria-label={t('wallet.studio.backDesign.dragToReorder')}>
          <DragHandleIcon className="w-4 h-4" />
        </div>
        <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {t('wallet.studio.backDesign.field')} {field.order + 1}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {/* Apple badge */}
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300">
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" /></svg>
            Apple
          </span>
          {/* Google badge */}
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300">
            <svg className="w-3 h-3" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.5 12.23c0-.86-.08-1.69-.22-2.48H12v4.7h6.45c-.28 1.48-1.1 2.73-2.34 3.57l3.78 2.93c2.2-2.03 3.61-5.02 3.61-8.72z" /><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.92l-3.78-2.93c-1.02.68-2.32 1.08-4.15 1.08-3.08 0-5.74-1.26-7.46-3.29L1.4 18.28C3.37 22.1 7.39 24.67 12 24z" /><path fill="#FBBC05" d="M5.17 9.3L1.4 6.38C.51 8.17 0 10.18 0 12.33c0 2.15.51 4.16 1.4 5.95l3.78-2.92c-.46-1.36-.73-2.8-.73-4.31 0-1.51.27-2.95.73-4.31l-.01.57z" /><path fill="#EA4335" d="M12 5.04c1.67 0 3.17.58 4.35 1.71l3.25-3.26C17.51 1.18 14.96 0 12 0 7.39 0 3.37 2.6 1.4 6.38l3.77 2.92C6.26 6.3 8.92 5.04 12 5.04z" /></svg>
            Google
          </span>
          <button
            type="button"
            onClick={onDelete}
            className="p-1 rounded text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all focus:outline-none focus:ring-2 focus:ring-red-500"
            aria-label={t('wallet.studio.backDesign.deleteField')}
            title={t('wallet.studio.backDesign.deleteField')}
          >
            <TrashIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="block text-[10px] font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
            {t('wallet.studio.backDesign.label')}
          </label>
          <input
            type="text"
            value={field.label}
            onChange={handleLabelChange}
            placeholder={t('wallet.studio.backDesign.labelPlaceholder')}
            maxLength={50}
            className="w-full px-2.5 py-1.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            data-testid={`back-field-label-${field.id}`}
          />
        </div>
        <div className="space-y-1">
          <label className="block text-[10px] font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
            {t('wallet.studio.backDesign.value')}
          </label>
          <input
            type="text"
            value={field.value}
            onChange={handleValueChange}
            placeholder={t('wallet.studio.backDesign.valuePlaceholder')}
            maxLength={200}
            className="w-full px-2.5 py-1.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            data-testid={`back-field-value-${field.id}`}
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={field.isLink}
            onChange={handleToggleLink}
            className="w-4 h-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-xs text-neutral-700 dark:text-neutral-300">{t('wallet.studio.backDesign.isLink')}</span>
        </label>
      </div>

      {field.isLink && (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="block text-[10px] font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
              {t('wallet.studio.backDesign.urlLabel')}
            </label>
            <input
              type="text"
              value={field.linkUrl ?? ''}
              onChange={handleLinkUrlChange}
              placeholder="https://..."
              maxLength={500}
              className="w-full px-2.5 py-1.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              data-testid={`back-field-linkurl-${field.id}`}
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[10px] font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
              {t('wallet.studio.backDesign.type')}
            </label>
            <select
              value={field.linkType ?? 'website'}
              onChange={handleLinkTypeChange}
              className="w-full px-2.5 py-1.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {LINK_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.labelKey)}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Main Component ───────────────────────────────────────────────── */

export function BackDesignTab({ backContent, onUpdateBackContent, appleConfig: _appleConfig, googleConfig, onUpdateGoogleConfig }: BackDesignTabProps) {
  const { t } = useI18n();
  const [appLinkEnabled, setAppLinkEnabled] = useState(Boolean(backContent.appLink));

  /* ── Back Fields ────────────────────────────────────────────────── */

  const handleAddBackField = useCallback(() => {
    const newField = createEmptyBackField(backContent.fields.length);
    onUpdateBackContent({ fields: [...backContent.fields, newField] });
  }, [backContent.fields, onUpdateBackContent]);

  const handleUpdateBackField = useCallback(
    (updated: BackField) => {
      onUpdateBackContent({ fields: backContent.fields.map((f) => (f.id === updated.id ? updated : f)) });
    },
    [backContent.fields, onUpdateBackContent]
  );

  const handleDeleteBackField = useCallback(
    (fieldId: string) => {
      const remaining = backContent.fields.filter((f) => f.id !== fieldId);
      const reordered = remaining.map((f, idx) => ({ ...f, order: idx }));
      onUpdateBackContent({ fields: reordered });
    },
    [backContent.fields, onUpdateBackContent]
  );

  /* ── Quick Links ────────────────────────────────────────────────── */

  const handleToggleQuickLink = useCallback(
    (labelKey: string, checked: boolean) => {
      const label = t(labelKey);
      if (checked) {
        const existing = backContent.links.find((l) => l.label === label);
        if (existing) return;
        const defaults = QUICK_LINK_DEFAULTS.find((d) => d.labelKey === labelKey);
        const newLink: BackLink = {
          id: `back-link-${crypto.randomUUID()}`,
          type: defaults?.type ?? 'website',
          url: defaults?.defaultUrl ?? '',
          label,
        };
        onUpdateBackContent({ links: [...backContent.links, newLink] });
      } else {
        onUpdateBackContent({ links: backContent.links.filter((l) => l.label !== label) });
      }
    },
    [backContent.links, onUpdateBackContent, t]
  );

  const handleUpdateQuickLinkUrl = useCallback(
    (label: string, url: string) => {
      onUpdateBackContent({
        links: backContent.links.map((l) => (l.label === label ? { ...l, url } : l)),
      });
    },
    [backContent.links, onUpdateBackContent]
  );

  const handleAddCustomLink = useCallback(() => {
    const newLink = createEmptyBackLink();
    onUpdateBackContent({ links: [...backContent.links, newLink] });
  }, [backContent.links, onUpdateBackContent]);

  const handleDeleteCustomLink = useCallback(
    (linkId: string) => {
      onUpdateBackContent({ links: backContent.links.filter((l) => l.id !== linkId) });
    },
    [backContent.links, onUpdateBackContent]
  );

  /* ── App Link ───────────────────────────────────────────────────── */

  const handleToggleAppLink = useCallback(
    (enabled: boolean) => {
      setAppLinkEnabled(enabled);
      if (!enabled) {
        onUpdateBackContent({ appLink: undefined });
      } else {
        onUpdateBackContent({ appLink: { iosAppLink: '', androidAppPackage: '', androidAppLink: '' } });
      }
    },
    [onUpdateBackContent]
  );

  const handleUpdateAppLink = useCallback(
    (patch: Partial<NonNullable<BackContent['appLink']>>) => {
      onUpdateBackContent({ appLink: { ...backContent.appLink, ...patch } });
    },
    [backContent.appLink, onUpdateBackContent]
  );

  /* ── Detail Images ──────────────────────────────────────────────── */

  const handleAddDetailImage = useCallback(() => {
    const newImage = createEmptyDetailImage();
    onUpdateBackContent({ detailImages: [...(backContent.detailImages ?? []), newImage] });
  }, [backContent.detailImages, onUpdateBackContent]);

  const handleUpdateDetailImage = useCallback(
    (index: number, patch: Partial<DetailImage>) => {
      const images = [...(backContent.detailImages ?? [])];
      images[index] = { ...images[index]!, ...patch };
      onUpdateBackContent({ detailImages: images });
    },
    [backContent.detailImages, onUpdateBackContent]
  );

  const handleDeleteDetailImage = useCallback(
    (index: number) => {
      const images = [...(backContent.detailImages ?? [])];
      images.splice(index, 1);
      onUpdateBackContent({ detailImages: images });
    },
    [backContent.detailImages, onUpdateBackContent]
  );

  const sortedFields = [...backContent.fields].sort((a, b) => a.order - b.order);

  const quickLinkLabels = QUICK_LINK_DEFAULTS.map((d) => t(d.labelKey));
  const customLinks = backContent.links.filter((l) => !quickLinkLabels.includes(l.label));

  /* ── Card Info Fields (runtime fields toggled by designer) ─────── */

  const handleToggleCardInfo = useCallback((fieldId: string, checked: boolean) => {
    if (checked) {
      // The catalog holds the display label key — the raw id is snake_case
      // (`points_to_next_reward`) while the i18n keys are camelCase.
      const catalog = CARD_INFO_FIELDS.find((f) => f.id === fieldId);
      const label = t(catalog?.labelKey ?? `wallet.studio.backDesign.cardInfo.${fieldId}`);
      const newField: BackField = {
        id: `card-info-${fieldId}`,
        label,
        value: `{${fieldId}}`,
        isLink: fieldId === 'locations' || fieldId === 'referral_share',
        order: backContent.fields.length,
      };
      onUpdateBackContent({ fields: [...backContent.fields, newField] });
    } else {
      onUpdateBackContent({ fields: backContent.fields.filter((f) => f.id !== `card-info-${fieldId}`) });
    }
  }, [backContent.fields, onUpdateBackContent, t]);

  /* ── Google info module (INF-03) ───────────────────────────────── */

  const infoModule = googleConfig.infoModule;
  const infoModuleEnabled = infoModule?.enabled ?? false;

  const handleToggleInfoModule = useCallback(
    (enabled: boolean) => {
      onUpdateGoogleConfig({
        infoModule: {
          enabled,
          showLastUpdateTime: googleConfig.infoModule?.showLastUpdateTime ?? true,
        },
      });
    },
    [googleConfig.infoModule, onUpdateGoogleConfig]
  );

  const handleToggleShowLastUpdateTime = useCallback(
    (showLastUpdateTime: boolean) => {
      onUpdateGoogleConfig({
        infoModule: {
          enabled: googleConfig.infoModule?.enabled ?? true,
          showLastUpdateTime,
        },
      });
    },
    [googleConfig.infoModule, onUpdateGoogleConfig]
  );

  /**
   * Enabled card-info fields in designer order, paired two per row — mirrors
   * the Google infoModuleData.labelValueRows layout the pass builder emits.
   * Values render with sample data, like the phone previews do.
   */
  const infoModuleRows = useMemo(() => {
    const previewCtx = buildContext({ name: '', description: '', card_type: '' }, undefined, undefined, t);
    return buildInfoModuleRows(backContent.fields, (v) => resolveLegacyTemplate(v, previewCtx));
  }, [backContent.fields, t]);

  return (
    <div className="space-y-2">
      {/* Card Information Section */}
      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-2.5 space-y-2">
        <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg> {t('wallet.studio.backDesign.cardInfo')}
        </h3>
        <p className="text-[10px] text-neutral-500 dark:text-neutral-400">{t('wallet.studio.backDesign.cardInfoHint')}</p>
        <div className="grid grid-cols-2 gap-1">
          {CARD_INFO_FIELDS.map((infoField) => {
            const isActive = backContent.fields.some((f) => f.id === `card-info-${infoField.id}`);
            return (
              <label key={infoField.id} className="flex items-center gap-1.5 cursor-pointer py-0.5">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => handleToggleCardInfo(infoField.id, e.target.checked)}
                  className="w-3 h-3 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-[10px] text-neutral-700 dark:text-neutral-300">{t(infoField.labelKey)}</span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Google Info Module (INF-03) — Android counterpart of the card info */}
      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-2.5 space-y-2">
        <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.5 12.23c0-.86-.08-1.69-.22-2.48H12v4.7h6.45c-.28 1.48-1.1 2.73-2.34 3.57l3.78 2.93c2.2-2.03 3.61-5.02 3.61-8.72z" /><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.92l-3.78-2.93c-1.02.68-2.32 1.08-4.15 1.08-3.08 0-5.74-1.26-7.46-3.29L1.4 18.28C3.37 22.1 7.39 24.67 12 24z" /><path fill="#FBBC05" d="M5.17 9.3L1.4 6.38C.51 8.17 0 10.18 0 12.33c0 2.15.51 4.16 1.4 5.95l3.78-2.92c-.46-1.36-.73-2.8-.73-4.31 0-1.51.27-2.95.73-4.31l-.01.57z" /><path fill="#EA4335" d="M12 5.04c1.67 0 3.17.58 4.35 1.71l3.25-3.26C17.51 1.18 14.96 0 12 0 7.39 0 3.37 2.6 1.4 6.38l3.77 2.92C6.26 6.3 8.92 5.04 12 5.04z" /></svg>
          {t('wallet.studio.backDesign.googleInfoModule.title')}
        </h3>
        <p className="text-[10px] text-neutral-500 dark:text-neutral-400">{t('wallet.studio.backDesign.googleInfoModule.enableHint')}</p>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={infoModuleEnabled}
            onChange={(e) => handleToggleInfoModule(e.target.checked)}
            className="w-3.5 h-3.5 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
            data-testid="google-info-module-toggle"
          />
          <span className="text-xs text-neutral-700 dark:text-neutral-300">{t('wallet.studio.backDesign.googleInfoModule.enable')}</span>
        </label>
        {infoModuleEnabled && (
          <div className="space-y-2 pt-1.5 border-t border-neutral-200 dark:border-neutral-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={infoModule?.showLastUpdateTime ?? true}
                onChange={(e) => handleToggleShowLastUpdateTime(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
                data-testid="google-info-module-last-update"
              />
              <span className="text-xs text-neutral-700 dark:text-neutral-300">{t('wallet.studio.backDesign.googleInfoModule.showLastUpdateTime')}</span>
            </label>
            <div data-testid="google-info-module-rows">
              <p className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-1">
                {t('wallet.studio.backDesign.googleInfoModule.rowsPreview')}
              </p>
              {infoModuleRows.length === 0 ? (
                <p className="text-[10px] text-neutral-400 dark:text-neutral-500">{t('wallet.studio.backDesign.googleInfoModule.emptyRows')}</p>
              ) : (
                <div className="space-y-1">
                  {infoModuleRows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-2">
                      {row.columns.map((col, colIdx) => (
                        <div key={colIdx} className="rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/50 px-2 py-1">
                          <p className="text-[9px] font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider truncate">{col.label}</p>
                          <p className="text-[10px] text-neutral-800 dark:text-neutral-200 truncate">{col.value}</p>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-2.5 space-y-2">
        <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5 text-neutral-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" /></svg> {t('wallet.studio.backDesign.backFields')}
        </h3>
        <div className="space-y-1.5">
          {sortedFields.length === 0 ? (
            <div className="text-center py-2 text-xs text-neutral-400 dark:text-neutral-500">{t('wallet.studio.backDesign.noFields')}</div>
          ) : (
            sortedFields.map((field) => (
              <BackFieldRow key={field.id} field={field} onUpdate={handleUpdateBackField} onDelete={() => handleDeleteBackField(field.id)} />
            ))
          )}
        </div>
        <button type="button" onClick={handleAddBackField} className="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-dashed border-neutral-300 dark:border-neutral-600 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors" aria-label={t('wallet.studio.backDesign.addField')}>
          <PlusIcon className="w-3 h-3" /> {t('wallet.studio.backDesign.addField')}
        </button>
      </section>

      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-2.5 space-y-2">
        <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <LinkIcon className="w-3.5 h-3.5" /> {t('wallet.studio.backDesign.quickLinks')}
        </h3>
        <div className="space-y-1.5">
          {QUICK_LINK_DEFAULTS.map((defaults) => {
            const label = t(defaults.labelKey);
            const link = backContent.links.find((l) => l.label === label);
            const checked = Boolean(link);
            const checkboxId = `quick-link-${defaults.labelKey.replace(/\./g, '-')}`;
            return (
              <div key={defaults.labelKey} className="flex items-center gap-2">
                <input id={checkboxId} type="checkbox" checked={checked} onChange={(e) => handleToggleQuickLink(defaults.labelKey, e.target.checked)} className="w-3.5 h-3.5 rounded border-neutral-300 text-blue-600 focus:ring-blue-500" />
                <div className="flex-1">
                  <label htmlFor={checkboxId} className="block text-[10px] font-medium text-neutral-500 dark:text-neutral-400">{label}</label>
                  <input type="text" value={link?.url ?? ''} onChange={(e) => handleUpdateQuickLinkUrl(label, e.target.value)} disabled={!checked} placeholder={defaults.defaultUrl || 'URL'} className="w-full px-2 py-1 text-xs rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50" />
                </div>
              </div>
            );
          })}
        </div>
        {customLinks.length > 0 && (
          <div className="space-y-1 pt-1 border-t border-neutral-200 dark:border-neutral-700">
            <h4 className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400">{t('wallet.studio.backDesign.custom')}</h4>
            {customLinks.map((link) => (
              <div key={link.id} className="flex items-center gap-1">
                <input type="text" value={link.label} onChange={(e) => { onUpdateBackContent({ links: backContent.links.map((l) => (l.id === link.id ? { ...l, label: e.target.value } : l)) }); }} placeholder={t('wallet.studio.backDesign.name')} className="flex-1 px-2 py-1 text-xs rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <input type="text" value={link.url} onChange={(e) => { onUpdateBackContent({ links: backContent.links.map((l) => (l.id === link.id ? { ...l, url: e.target.value } : l)) }); }} placeholder="https://" className="flex-1 px-2 py-1 text-xs rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <button type="button" onClick={() => handleDeleteCustomLink(link.id)} className="p-1 rounded text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all" aria-label={t('common.delete')}><TrashIcon className="w-3 h-3" /></button>
              </div>
            ))}
          </div>
        )}
        <button type="button" onClick={handleAddCustomLink} className="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-dashed border-neutral-300 dark:border-neutral-600 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
          <PlusIcon className="w-3 h-3" /> {t('wallet.studio.backDesign.addLink')}
        </button>
      </section>

      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-2.5 space-y-2">
        <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <AppIcon className="w-3.5 h-3.5" /> {t('wallet.studio.backDesign.appLink')}
        </h3>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={appLinkEnabled} onChange={(e) => handleToggleAppLink(e.target.checked)} className="w-3.5 h-3.5 rounded border-neutral-300 text-blue-600 focus:ring-blue-500" />
          <span className="text-xs text-neutral-700 dark:text-neutral-300">{t('wallet.studio.backDesign.openInApp')}</span>
        </label>
        {appLinkEnabled && (
          <div className="space-y-1.5 pt-1.5 border-t border-neutral-200 dark:border-neutral-700">
            <input type="text" value={backContent.appLink?.iosAppLink ?? ''} onChange={(e) => handleUpdateAppLink({ iosAppLink: e.target.value })} placeholder="https://apps.apple.com/..." className="w-full px-2 py-1 text-xs rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500" />
            <input type="text" value={backContent.appLink?.androidAppPackage ?? ''} onChange={(e) => handleUpdateAppLink({ androidAppPackage: e.target.value })} placeholder="com.app (Android package)" className="w-full px-2 py-1 text-xs rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        )}
      </section>

      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-2.5 space-y-2">
        <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5" /> {t('wallet.studio.backDesign.detailImages')} <span className="px-1 py-0 rounded text-[9px] bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300">Google</span>
        </h3>
        <div className="space-y-1">
          {(backContent.detailImages ?? []).map((image, index) => (
            <div key={index} className="flex items-center gap-1">
              <input type="text" value={image.url} onChange={(e) => handleUpdateDetailImage(index, { url: e.target.value })} placeholder="https://..." className="flex-1 px-2 py-1 text-xs rounded-md border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <button type="button" onClick={() => handleDeleteDetailImage(index)} className="p-1 rounded text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"><TrashIcon className="w-3 h-3" /></button>
            </div>
          ))}
        </div>
        <button type="button" onClick={handleAddDetailImage} className="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-md border border-dashed border-neutral-300 dark:border-neutral-600 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
          <PlusIcon className="w-3 h-3" /> {t('wallet.studio.backDesign.addField')}
        </button>
      </section>
    </div>
  );
}

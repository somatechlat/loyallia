'use client';

import { useState } from 'react';
import { useI18n } from '@/lib/i18n';

/**
 * Data shape for a subscription plan.
 */
export interface PlanData {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_monthly: number;
  price_annual: number;
  max_locations: number;
  max_users: number;
  max_customers: number;
  max_programs: number;
  max_notifications_month: number;
  max_transactions_month: number;
  max_whatsapp_accounts: number;
  max_whatsapp_day: number;
  max_emails_month: number;
  max_sms_day: number;
  max_wallet_pushes_month: number;
  max_automations: number;
  max_automation_executions_day: number;
  max_ai_queries_month: number;
  max_api_calls_day: number;
  max_exports_month: number;
  /** AI ceiling: no role may be granted a mode above this. */
  ai_level: 'off' | 'restricted' | 'full';
  features: string[];
  status: 'draft' | 'published' | 'archived';
  is_active: boolean;
  is_featured: boolean;
  trial_days: number;
  sort_order: number;
}

/**
 * Predefined feature options available for subscription plans.
 */
export const PREDEFINED_FEATURES = [
  { id: 'whatsapp_campaigns', icon: 'phone' },
  { id: 'sms_campaigns', icon: 'message' },
  { id: 'email_campaigns', icon: 'mail' },
  { id: 'wallet_campaigns', icon: 'wallet' },
  { id: 'geo_fencing', icon: 'map' },
  { id: 'automation', icon: 'zap' },
  { id: 'advanced_analytics', icon: 'chart' },
  { id: 'ai_assistant', icon: 'bot' },
  { id: 'agent_api', icon: 'plug' },
  { id: 'priority_support', icon: 'star' },
  { id: 'custom_branding', icon: 'palette' },
  { id: 'data_export', icon: 'upload' },
] as const;

/**
 * Default empty plan data for creating new plans.
 */
export const emptyPlan: PlanData = {
  id: '',
  name: '',
  slug: '',
  description: '',
  price_monthly: 0,
  price_annual: 0,
  max_locations: 1,
  max_users: 3,
  max_customers: 500,
  max_programs: 1,
  max_notifications_month: 1000,
  max_transactions_month: 5000,
  max_whatsapp_accounts: 1,
  max_whatsapp_day: 0,
  max_emails_month: 0,
  max_sms_day: 0,
  max_wallet_pushes_month: 0,
  max_automations: 0,
  max_automation_executions_day: 0,
  max_ai_queries_month: 0,
  max_api_calls_day: 0,
  max_exports_month: 0,
  ai_level: 'off',
  features: [],
  status: 'draft',
  is_active: true,
  is_featured: false,
  trial_days: 14,
  sort_order: 0,
};

/**
 * @description Read-only info row with label and value.
 * @param {Object} props - Component props
 * @param {string} props.label - Label text
 * @param {string} props.value - Value text
 * @returns JSX.Element
 */
export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold text-surface-400 uppercase tracking-wider mb-0.5">{label}</p>
      <p className="text-sm text-surface-800 dark:text-surface-100 font-medium">{value}</p>
    </div>
  );
}

/**
 * @description Reusable form input field with label.
 * @param {Object} props - Component props
 * @param {string} props.label - Field label
 * @param {string} props.value - Input value
 * @param {(v: string) => void} props.onChange - Change handler
 * @param {string} [props.placeholder] - Input placeholder
 * @param {string} [props.type='text'] - Input type
 * @param {boolean} [props.disabled] - Whether the input is disabled
 * @returns JSX.Element
 */
export function FormField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-surface-500 mb-1 block">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full px-3 py-2 rounded-xl border border-surface-200 dark:border-surface-700 bg-white/60 backdrop-blur-sm text-sm text-surface-800 dark:text-surface-100 placeholder:text-surface-300 focus:outline-none focus:ring-2 focus:ring-brand-400/40 focus:border-brand-300 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      />
    </div>
  );
}

/**
 * @description Tag input for selecting and managing plan features.
 * @param {Object} props - Component props
 * @param {string[]} props.features - Selected feature IDs
 * @param {(f: string[]) => void} props.onChange - Features change handler
 * @returns JSX.Element
 */
export function FeatureTagInput({ features, onChange }: { features: string[]; onChange: (f: string[]) => void }) {
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const add = () => {
    if (input && !features.includes(input)) onChange([...features, input]);
    setInput('');
  };
  const remove = (i: number) => onChange(features.filter((_, j) => j !== i));
  const predefinedFeatures = PREDEFINED_FEATURES.map((f) => ({
    id: f.id,
    label: t(`superadmin.planFeatures.${f.id}`),
  }));
  const availableFeatures = predefinedFeatures.filter((f) => !features.includes(f.id));

  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {features.map((f, i) => {
          const preset = predefinedFeatures.find((p) => p.id === f);
          const label = preset ? preset.label : f;
          return (
            <span key={i} className="inline-flex items-center gap-1 bg-brand-50 text-brand-700 text-xs font-medium px-2.5 py-1 rounded-lg border border-brand-200">
              {label}
              <button type="button" onClick={() => remove(i)} className="text-brand-400 hover:text-red-500 transition-colors">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          );
        })}
        {features.length === 0 && <span className="text-xs text-surface-300 italic">{t('superadmin.plans.modal.noExtraFeatures')}</span>}
      </div>
      <div className="flex gap-2">
        <select
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 px-3 py-2 rounded-xl border border-surface-200 dark:border-surface-700 bg-white/60 backdrop-blur-sm text-sm text-surface-800 dark:text-surface-100 focus:outline-none focus:ring-2 focus:ring-brand-400/40 focus:border-brand-300 transition-all"
        >
          <option value="">{t('superadmin.plans.modal.selectFeature')}</option>
          {availableFeatures.map((f) => (
            <option key={f.id} value={f.id}>{f.label}</option>
          ))}
        </select>
        <button type="button" onClick={add} disabled={!input} className="px-3 py-2 bg-brand-500 hover:bg-brand-600 disabled:bg-surface-200 text-white disabled:text-surface-400 rounded-xl text-sm font-semibold transition-all">
          {t('superadmin.plans.modal.addFeature')}
        </button>
      </div>
    </div>
  );
}

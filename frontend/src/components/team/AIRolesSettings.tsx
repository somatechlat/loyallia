/**
 * AI access-by-role settings card for the team page.
 *
 * Plan+role AI gating (docs/plans/2026-12-08-ai-plan-role-gating.md):
 * every role defaults to OFF — the OWNER grants each role an AI mode here.
 * Options never exceed the plan's ai_level ceiling, and STAFF is capped at
 * "restricted". The backend re-validates everything; this is the UX layer.
 */

'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { useI18n } from '@/lib/i18n';
import { usePlan } from '@/hooks/usePlan';

type AIMode = 'off' | 'restricted' | 'full';

const LEVELS: Record<AIMode, number> = { off: 0, restricted: 1, full: 2 };
const MODES: AIMode[] = ['off', 'restricted', 'full'];
const ROLES = ['OWNER', 'MANAGER', 'STAFF'] as const;

const MODE_LABEL_KEYS: Record<AIMode, string> = {
  off: 'team.aiSettings.modeOff',
  restricted: 'team.aiSettings.modeRestricted',
  full: 'team.aiSettings.modeFull',
};

const MODE_LEVEL_LABEL_KEYS: Record<AIMode, string> = {
  off: 'superadmin.plans.modal.aiLevelOff',
  restricted: 'superadmin.plans.modal.aiLevelRestricted',
  full: 'superadmin.plans.modal.aiLevelFull',
};

export function AIRolesSettings() {
  const { t } = useI18n();
  const { aiLevel } = usePlan();
  const [modes, setModes] = useState<Record<string, AIMode>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/api/v1/tenants/me/ai-settings/')
      .then(({ data }) => {
        const next: Record<string, AIMode> = {};
        for (const row of data?.roles ?? []) next[row.role] = row.ai_mode;
        setModes(next);
      })
      .catch(() => toast.error(t('team.aiSettings.loadError')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount
  }, []);

  const ceiling = LEVELS[aiLevel as AIMode] ?? 0;

  const allowedModes = (role: string): AIMode[] => {
    // STAFF is hard-capped at "restricted" on top of the plan ceiling.
    const cap = role === 'STAFF' ? LEVELS.restricted : LEVELS.full;
    return MODES.filter((m) => LEVELS[m] <= Math.min(ceiling, cap));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/api/v1/tenants/me/ai-settings/', {
        roles: ROLES.map((role) => ({ role, ai_mode: modes[role] ?? 'off' })),
      });
      toast.success(t('team.aiSettings.saved'));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('team.aiSettings.saveError');
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className="rounded-2xl border border-surface-200 dark:border-white/[0.06] bg-white dark:bg-surface-900 p-6"
      data-testid="ai-roles-settings"
    >
      <h2 className="text-lg font-bold text-surface-900 dark:text-white">{t('team.aiSettings.title')}</h2>
      <p className="text-sm text-surface-500 mt-1">{t('team.aiSettings.subtitle')}</p>
      <p className="text-xs text-surface-400 mt-1">
        {t('team.aiSettings.planCeiling', { level: t(MODE_LEVEL_LABEL_KEYS[(aiLevel as AIMode) in MODE_LEVEL_LABEL_KEYS ? (aiLevel as AIMode) : 'off']) })}
      </p>

      {loading ? (
        <div className="flex justify-center py-6"><div className="spinner w-6 h-6" /></div>
      ) : (
        <div className="mt-4 space-y-3">
          {ROLES.map((role) => (
            <div
              key={role}
              className="flex items-center justify-between gap-4"
              data-testid={`ai-settings-row-${role}`}
            >
              <label htmlFor={`ai-mode-${role}`} className="text-sm font-medium text-surface-700 dark:text-surface-200">
                {t(`team.roles.${role}`)}
                {role === 'STAFF' && (
                  <span className="block text-[11px] font-normal text-surface-400">{t('team.aiSettings.staffCap')}</span>
                )}
              </label>
              <select
                id={`ai-mode-${role}`}
                value={modes[role] ?? 'off'}
                onChange={(e) => setModes((prev) => ({ ...prev, [role]: e.target.value as AIMode }))}
                className="px-3 py-2 text-sm rounded-lg border border-surface-200 dark:border-white/[0.08] bg-white dark:bg-surface-800 text-surface-800 dark:text-surface-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                {allowedModes(role).map((mode) => (
                  <option key={mode} value={mode}>
                    {t(MODE_LABEL_KEYS[mode])}
                  </option>
                ))}
              </select>
            </div>
          ))}

          <div className="pt-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="btn-primary disabled:opacity-50"
              data-testid="ai-settings-save"
            >
              {saving ? t('team.aiSettings.saving') : t('team.aiSettings.save')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

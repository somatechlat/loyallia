'use client';

/**
 * LocationPlanNotice — plan-limit upgrade prompt for location surfaces (STP-03).
 *
 * Shown on the locations (sites) page and the card-creation locations step
 * when the business has reached its plan's location limit. Mirrors the backend
 * rule in `check_plan_limit` (see lib/location-plan.ts): a plan without
 * locations prompts immediately, otherwise the prompt appears at the limit.
 *
 * The "$10 per additional location" add-on from the client request is a
 * pending decision — until it exists, the only path forward is upgrading the
 * plan, so the CTA routes to /billing/upgrade.
 */
import React from 'react';
import { usePlan } from '@/hooks/usePlan';
import { useI18n } from '@/lib/i18n';
import { locationPlanState } from '@/lib/location-plan';

export interface LocationPlanNoticeProps {
  /**
   * Live location count. Surfaces that already load the location list pass
   * their own length so the prompt updates without a plan refetch; others
   * fall back to the plan context usage.
   */
  used?: number;
}

export function LocationPlanNotice({ used }: LocationPlanNoticeProps) {
  const { t } = useI18n();
  const { limits, usage, isLoading, error } = usePlan();

  if (isLoading || error) return null;

  const state = locationPlanState(used ?? usage['locations'] ?? 0, limits['locations']);
  if (!state.showUpgradePrompt) return null;

  return (
    <div
      className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex items-center gap-3"
      data-testid="location-plan-notice"
      role="status"
    >
      <svg className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
      <p className="text-sm text-amber-800 dark:text-amber-200 flex-1" data-testid="location-plan-copy">
        {state.planExcludesLocations
          ? t('locations.plan.notIncluded')
          : t('locations.plan.limitReached', { used: state.used, limit: state.limit })}
      </p>
      <a
        href="/billing/upgrade"
        className="btn-primary whitespace-nowrap text-sm px-4 py-2"
        data-testid="location-plan-upgrade"
      >
        {t('locations.plan.upgrade')}
      </a>
    </div>
  );
}

export default LocationPlanNotice;

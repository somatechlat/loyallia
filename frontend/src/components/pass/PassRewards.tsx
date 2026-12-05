'use client';

/**
 * PassRewards — customer-facing rewards block on the public pass page.
 *
 * Renders the CBK-02/03/04 configuration the merchant set up: points
 * lifetime, the happy-hour multiplier in effect right now, and the cashback
 * tier ladder with `current/target` progress.
 *
 * The happy-hour badge is evaluated on the viewer's local wall clock and
 * refreshed every minute, so it appears and disappears as the window opens and
 * closes without a reload ("real-time multiplier display on pass").
 */
import React from 'react';
import { useI18n } from '@/lib/i18n';
import { rewardsView, type RewardsPayload } from '@/lib/cashback-rewards';

/** Refresh cadence for the happy-hour badge: once a minute is enough, since
 *  windows are expressed to the minute. */
const REFRESH_MS = 60_000;

function hasContent(view: ReturnType<typeof rewardsView>): boolean {
  return Boolean(view.pointsLifetime || view.happyHour || view.tierName || view.tierTarget);
}

export function PassRewards({ rewards }: { rewards?: RewardsPayload | null }) {
  const { t } = useI18n();
  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const id = setInterval(() => setNow(new Date()), REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  const view = rewardsView(rewards ?? null, now, t);
  if (!hasContent(view)) return null;

  return (
    <section className="mt-6" data-testid="pass-rewards">
      <p className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-2.5">
        {t('pass.rewards.title')}
      </p>

      <div className="rounded-2xl border border-surface-200 dark:border-surface-700 divide-y divide-surface-200 dark:divide-surface-700">
        {view.pointsLifetime ? (
          <p className="px-4 py-3 text-sm text-surface-700 dark:text-surface-200" data-testid="pass-rewards-lifetime">
            {view.pointsLifetime}
          </p>
        ) : null}

        {view.happyHour ? (
          <p
            className="px-4 py-3 text-sm font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20"
            data-testid="pass-rewards-happy-hour"
          >
            {view.happyHour}
          </p>
        ) : null}

        {view.tierName || view.tierTarget ? (
          <div className="px-4 py-3 space-y-2" data-testid="pass-rewards-tier">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="text-[9px] uppercase tracking-widest text-surface-400">
                  {t('pass.rewards.tier')}
                </p>
                <p className="text-sm font-semibold text-surface-900 dark:text-white">{view.tierName}</p>
              </div>
              {view.tierTarget ? (
                <p className="text-sm font-mono tabular-nums text-surface-700 dark:text-surface-200" data-testid="pass-rewards-progress">
                  {view.tierTarget}
                </p>
              ) : null}
            </div>

            {view.tierTarget ? (
              <div
                className="h-1.5 rounded-full bg-surface-200 dark:bg-surface-700 overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(view.tierRatio * 100)}
              >
                <div
                  className="h-full rounded-full bg-brand-500 transition-all"
                  style={{ width: `${Math.round(view.tierRatio * 100)}%` }}
                />
              </div>
            ) : null}

            <div className="flex items-baseline justify-between gap-3">
              {view.tierMultiplier ? (
                <p className="text-xs text-surface-500 dark:text-surface-400">{view.tierMultiplier}</p>
              ) : null}
              {view.nextTierName ? (
                <p className="text-xs text-surface-500 dark:text-surface-400">
                  {t('pass.rewards.next')}: {view.nextTierName}
                </p>
              ) : null}
            </div>

            {view.tierBenefits ? (
              <p className="text-xs text-surface-500 dark:text-surface-400">{view.tierBenefits}</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

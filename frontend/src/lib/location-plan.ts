/**
 * Plan-limit state for the business's locations (STP-03 / gap §29).
 *
 * Mirrors `check_plan_limit` in backend/common/plan_enforcement.py:
 * - a limit of 0 (or less) means the plan does not include locations at all
 *   (the backend answers PLAN_FEATURE_UNAVAILABLE), so an upgrade is needed
 *   even with zero locations;
 * - otherwise the business may create locations while `used < limit`.
 *
 * The paid "$10 per additional location" add-on from the client request is a
 * pending decision (no payment flow exists yet), so reaching the limit always
 * routes to plan upgrade.
 */

/** Result of comparing current location usage against the plan limit. */
export interface LocationPlanState {
  /** Effective plan limit (0 when the plan excludes locations). */
  limit: number;
  /** Current location count (clamped to a non-negative integer). */
  used: number;
  /** How many more locations can be created (0 when blocked). */
  remaining: number;
  /** The plan has no locations included (limit <= 0). */
  planExcludesLocations: boolean;
  /** No more locations can be created — at limit or excluded. */
  atLimit: boolean;
  /** The upgrade prompt should be shown. */
  showUpgradePrompt: boolean;
}

/**
 * Compare location usage against the plan limit.
 *
 * `limit` is `number | null | undefined` so callers can pass the plan context
 * value directly: an absent key means "plan data unknown" and never prompts.
 */
export function locationPlanState(
  used: number,
  limit: number | null | undefined
): LocationPlanState {
  const safeUsed = Number.isFinite(used) ? Math.max(0, Math.floor(used)) : 0;
  if (limit === null || limit === undefined || !Number.isFinite(limit)) {
    return {
      limit: 0,
      used: safeUsed,
      remaining: Infinity,
      planExcludesLocations: false,
      atLimit: false,
      showUpgradePrompt: false,
    };
  }
  const safeLimit = Math.floor(limit);
  const planExcludesLocations = safeLimit <= 0;
  const atLimit = planExcludesLocations || safeUsed >= safeLimit;
  return {
    limit: safeLimit,
    used: safeUsed,
    remaining: planExcludesLocations ? 0 : Math.max(0, safeLimit - safeUsed),
    planExcludesLocations,
    atLimit,
    showUpgradePrompt: atLimit,
  };
}

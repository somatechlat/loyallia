/**
 * Unit tests for the location plan-limit helper (STP-03 / gap §29).
 *
 * Locks the frontend semantics of `check_plan_limit`: limit <= 0 means the
 * plan excludes locations entirely, unknown limits never prompt, and the
 * upgrade prompt appears exactly when no more locations can be created.
 */
import { describe, it, expect } from 'vitest';
import { locationPlanState } from '@/lib/location-plan';

describe('locationPlanState', () => {
  it('does not prompt while under the limit', () => {
    const state = locationPlanState(2, 5);
    expect(state).toEqual({
      limit: 5,
      used: 2,
      remaining: 3,
      planExcludesLocations: false,
      atLimit: false,
      showUpgradePrompt: false,
    });
  });

  it('prompts exactly at the limit', () => {
    const state = locationPlanState(5, 5);
    expect(state.atLimit).toBe(true);
    expect(state.showUpgradePrompt).toBe(true);
    expect(state.remaining).toBe(0);
  });

  it('prompts when over the limit', () => {
    const state = locationPlanState(7, 5);
    expect(state.showUpgradePrompt).toBe(true);
    expect(state.remaining).toBe(0);
  });

  it('prompts when the plan excludes locations (limit <= 0)', () => {
    for (const limit of [0, -1]) {
      const state = locationPlanState(0, limit);
      expect(state.planExcludesLocations).toBe(true);
      expect(state.atLimit).toBe(true);
      expect(state.showUpgradePrompt).toBe(true);
      expect(state.remaining).toBe(0);
    }
  });

  it('never prompts when the limit is unknown', () => {
    for (const limit of [null, undefined, Number.NaN]) {
      const state = locationPlanState(3, limit);
      expect(state.showUpgradePrompt).toBe(false);
      expect(state.atLimit).toBe(false);
      expect(state.remaining).toBe(Infinity);
    }
  });

  it('clamps used to a non-negative integer', () => {
    expect(locationPlanState(-4, 5).used).toBe(0);
    expect(locationPlanState(2.7, 5).used).toBe(2);
    expect(locationPlanState(Number.NaN, 5).used).toBe(0);
    expect(locationPlanState(Number.POSITIVE_INFINITY, 5).used).toBe(0);
  });

  it('floors fractional plan limits like the integer DB column', () => {
    const state = locationPlanState(2, 5.9);
    expect(state.limit).toBe(5);
    expect(state.remaining).toBe(3);
  });
});

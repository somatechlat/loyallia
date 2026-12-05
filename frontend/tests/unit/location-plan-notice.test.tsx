/**
 * Unit tests for the location plan-limit upgrade prompt (STP-03 / gap §29).
 *
 * Locks when the prompt appears (at limit, plan without locations, never on
 * unknown/loading/error plan data), the "$10 add-on is a pending decision"
 * routing to /billing/upgrade, and the live `used` override.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { LocationPlanNotice } from '@/components/locations/LocationPlanNotice';

const planMock = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/usePlan', () => ({
  usePlan: () => planMock(),
}));

function planResponse(overrides: Record<string, unknown> = {}) {
  return {
    planName: 'Starter',
    features: [],
    limits: { locations: 5 },
    usage: { locations: 2 },
    isLoading: false,
    error: null,
    ...overrides,
  };
}

function renderNotice(used?: number) {
  render(
    <I18nProvider>
      <LocationPlanNotice used={used} />
    </I18nProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LocationPlanNotice', () => {
  it('renders nothing while under the limit', () => {
    planMock.mockReturnValue(planResponse());
    renderNotice();
    expect(screen.queryByTestId('location-plan-notice')).toBeNull();
  });

  it('shows the upgrade prompt at the limit with the usage copy', () => {
    planMock.mockReturnValue(planResponse({ usage: { locations: 5 } }));
    renderNotice();
    expect(screen.getByTestId('location-plan-notice')).toBeTruthy();
    expect(screen.getByTestId('location-plan-copy').textContent).toContain('5');
  });

  it('routes the CTA to the plan upgrade flow', () => {
    planMock.mockReturnValue(planResponse({ usage: { locations: 5 } }));
    renderNotice();
    const link = screen.getByTestId('location-plan-upgrade');
    expect(link.getAttribute('href')).toBe('/billing/upgrade');
  });

  it('prompts immediately when the plan excludes locations', () => {
    planMock.mockReturnValue(planResponse({ limits: { locations: 0 }, usage: { locations: 0 } }));
    renderNotice();
    expect(screen.getByTestId('location-plan-notice')).toBeTruthy();
    expect(screen.getByTestId('location-plan-copy').textContent).toBe(
      'Tu plan actual no incluye ubicaciones. Mejora tu plan para añadir ubicaciones.'
    );
  });

  it('renders nothing while the plan is loading or failed', () => {
    planMock.mockReturnValue(planResponse({ isLoading: true, usage: { locations: 9 } }));
    renderNotice();
    expect(screen.queryByTestId('location-plan-notice')).toBeNull();

    cleanup();
    planMock.mockReturnValue(planResponse({ error: new Error('offline'), usage: { locations: 9 } }));
    renderNotice();
    expect(screen.queryByTestId('location-plan-notice')).toBeNull();
  });

  it('renders nothing when the locations limit is unknown', () => {
    planMock.mockReturnValue(planResponse({ limits: {}, usage: { locations: 9 } }));
    renderNotice();
    expect(screen.queryByTestId('location-plan-notice')).toBeNull();
  });

  it('prefers the live used override over plan usage', () => {
    planMock.mockReturnValue(planResponse({ usage: { locations: 0 } }));
    renderNotice(5);
    expect(screen.getByTestId('location-plan-notice')).toBeTruthy();
    expect(screen.getByTestId('location-plan-copy').textContent).toContain('5');
  });
});

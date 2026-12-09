/**
 * Unit tests for the AIRolesSettings card (team page, OWNER only).
 *
 * Plan+role AI gating: every role defaults to OFF, options never exceed the
 * plan's ai_level ceiling, and STAFF is capped at "restricted".
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

const apiGet = vi.fn();
const apiPut = vi.fn();
vi.mock('@/lib/api', () => ({
  default: {
    get: (...args: unknown[]) => apiGet(...args),
    put: (...args: unknown[]) => apiPut(...args),
  },
}));
vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), loading: vi.fn() },
}));

// Plan ceiling comes from usePlan (backend's answer).
const planState = vi.hoisted(() => ({
  planName: '',
  features: [] as string[],
  limits: {} as Record<string, number>,
  usage: {} as Record<string, number>,
  aiLevel: 'full',
  aiMode: 'full',
  canUseAIChat: true,
  canUseAIGeneration: true,
  hasFeature: () => true,
  getLimit: () => 0,
  getUsage: () => 0,
  isAtLimit: () => false,
  isLoading: false,
  error: null,
  refetch: () => {},
}));
vi.mock('@/hooks/usePlan', () => ({ usePlan: () => planState }));

import { I18nProvider } from '@/lib/i18n';
import { AIRolesSettings } from '@/components/team/AIRolesSettings';

function renderCard() {
  return render(
    <I18nProvider>
      <AIRolesSettings />
    </I18nProvider>
  );
}

function settingsResponse(overrides: Record<string, string> = {}) {
  return {
    data: {
      ai_level: 'full',
      roles: [
        { role: 'OWNER', ai_mode: overrides.OWNER ?? 'off' },
        { role: 'MANAGER', ai_mode: overrides.MANAGER ?? 'off' },
        { role: 'STAFF', ai_mode: overrides.STAFF ?? 'off' },
      ],
    },
  };
}

describe('AIRolesSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    planState.aiLevel = 'full';
    apiGet.mockResolvedValue(settingsResponse());
    apiPut.mockResolvedValue({ data: {} });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders one row per role, all off by default', async () => {
    renderCard();
    await waitFor(() => {
      expect(screen.getByTestId('ai-settings-row-OWNER')).toBeInTheDocument();
    });
    expect(screen.getByTestId('ai-settings-row-MANAGER')).toBeInTheDocument();
    expect(screen.getByTestId('ai-settings-row-STAFF')).toBeInTheDocument();
    for (const role of ['OWNER', 'MANAGER', 'STAFF']) {
      const select = screen.getByLabelText(
        role === 'STAFF' ? /personal/i : new RegExp(role === 'OWNER' ? 'propietario' : 'gerente', 'i')
      ) as HTMLSelectElement;
      expect(select.value).toBe('off');
    }
  });

  it('saves every role on submit', async () => {
    renderCard();
    await waitFor(() => {
      expect(screen.getByTestId('ai-settings-row-OWNER')).toBeInTheDocument();
    });
    const managerSelect = screen.getByLabelText(/gerente/i) as HTMLSelectElement;
    fireEvent.change(managerSelect, { target: { value: 'restricted' } });
    fireEvent.click(screen.getByTestId('ai-settings-save'));
    await waitFor(() => {
      expect(apiPut).toHaveBeenCalledWith('/api/v1/tenants/me/ai-settings/', {
        roles: [
          { role: 'OWNER', ai_mode: 'off' },
          { role: 'MANAGER', ai_mode: 'restricted' },
          { role: 'STAFF', ai_mode: 'off' },
        ],
      });
    });
  });

  it('never offers full mode for STAFF', async () => {
    renderCard();
    await waitFor(() => {
      expect(screen.getByTestId('ai-settings-row-STAFF')).toBeInTheDocument();
    });
    const staffSelect = screen.getByLabelText(/personal/i) as HTMLSelectElement;
    const values = Array.from(staffSelect.options).map((o) => o.value);
    expect(values).toEqual(['off', 'restricted']);
  });

  it('caps every role at the plan ceiling', async () => {
    planState.aiLevel = 'restricted';
    renderCard();
    await waitFor(() => {
      expect(screen.getByTestId('ai-settings-row-OWNER')).toBeInTheDocument();
    });
    for (const label of [/propietario/i, /gerente/i, /personal/i]) {
      const select = screen.getByLabelText(label) as HTMLSelectElement;
      const values = Array.from(select.options).map((o) => o.value);
      expect(values).toEqual(['off', 'restricted']);
    }
  });

  it('shows only the off option when the plan ceiling is off', async () => {
    planState.aiLevel = 'off';
    renderCard();
    await waitFor(() => {
      expect(screen.getByTestId('ai-settings-row-OWNER')).toBeInTheDocument();
    });
    const ownerSelect = screen.getByLabelText(/propietario/i) as HTMLSelectElement;
    const values = Array.from(ownerSelect.options).map((o) => o.value);
    expect(values).toEqual(['off']);
  });

  it('surfaces the granted modes from the backend', async () => {
    apiGet.mockResolvedValue(settingsResponse({ OWNER: 'full', MANAGER: 'restricted' }));
    renderCard();
    await waitFor(() => {
      expect(screen.getByTestId('ai-settings-row-OWNER')).toBeInTheDocument();
    });
    const ownerSelect = screen.getByLabelText(/propietario/i) as HTMLSelectElement;
    const managerSelect = screen.getByLabelText(/gerente/i) as HTMLSelectElement;
    expect(ownerSelect.value).toBe('full');
    expect(managerSelect.value).toBe('restricted');
  });
});

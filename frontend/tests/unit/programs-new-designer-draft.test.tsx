/**
 * Create-wizard designer draft persistence (FIX F1).
 *
 * "Guardar" and every close path (Back / Esc / Listo) must write the CURRENT
 * design to the crash-restore draft stores (the wizard draft via persistDraft
 * and the studio key via persistSessionState) so a quick exit + re-entry
 * restores the LATEST design. SPA navigation fires no beforeunload, so the
 * 30s autosave alone can leave the draft behind the last edit.
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import { I18nProvider } from '@/lib/i18n';
import NewProgramPage from '@/app/(dashboard)/programs/new/page';
import type { WalletPassStudioState } from '@/components/wallet/types/unified-state';

const PROGRAM_NEW_DRAFT = 'program-new-draft';
const RECOVERY_KEY = 'wallet-studio-session-recovery';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/programs/new',
}));

vi.mock('@/lib/api', () => ({
  programsApi: { create: vi.fn(), get: vi.fn(), update: vi.fn() },
  walletTemplatesApi: { create: vi.fn(), list: vi.fn() },
  centralizedApi: { get: vi.fn(), post: vi.fn() },
}));

vi.mock('@/hooks/usePlan', () => ({
  usePlan: () => ({
    planName: 'Starter',
    features: [],
    limits: { locations: 5 },
    usage: { locations: 1 },
    isLoading: false,
    error: null,
  }),
}));

// The IDE shell is pinned elsewhere (studio-save.test.tsx); here it is stubbed
// so the WIZARD's persist wiring is the unit under test.
vi.mock('@/components/wallet/studio/WalletStudio', () => ({
  WalletStudio: (props: Record<string, unknown>) => {
    const initialState = props.initialState as WalletPassStudioState;
    const edited = (): WalletPassStudioState => ({
      ...initialState,
      colors: { ...initialState.colors, accent: '#B45309' },
    });
    return (
      <div>
        <button data-testid="stub-edit" onClick={() => (props.onChange as (s: WalletPassStudioState) => void)?.(edited())}>
          edit
        </button>
        <button data-testid="stub-save" onClick={() => (props.onSave as (s: WalletPassStudioState) => void)?.(edited())}>
          save
        </button>
      </div>
    );
  },
}));

function openWizard() {
  const view = render(
    <I18nProvider>
      <NewProgramPage />
    </I18nProvider>,
  );
  fireEvent.click(view.container.querySelector('#card-type-stamp')!);
  fireEvent.click(view.container.querySelector('#wizard-next')!); // step 0 → 1
  fireEvent.click(view.container.querySelector('#wizard-next')!); // step 1 → 2
  fireEvent.click(screen.getByTestId('open-wallet-designer'));
  return view;
}

function storedAccent(key: string): string | undefined {
  const raw = localStorage.getItem(key);
  if (!raw) return undefined;
  // Wizard draft: { state: { walletDesign } }. Studio key: { state: studioState }.
  const parsed = JSON.parse(raw) as {
    state?: { walletDesign?: WalletPassStudioState; colors?: { accent?: string } };
  };
  return parsed.state?.walletDesign?.colors?.accent ?? parsed.state?.colors?.accent;
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('create wizard — designer draft persistence', () => {
  it('Guardar writes the current design to both crash-restore stores', () => {
    openWizard();
    fireEvent.click(screen.getByTestId('stub-save'));

    expect(storedAccent(PROGRAM_NEW_DRAFT)).toBe('#B45309');
    expect(storedAccent(RECOVERY_KEY)).toBe('#B45309');
  });

  it('close without save (Back) still writes the latest edits to both stores', () => {
    openWizard();
    fireEvent.click(screen.getByTestId('stub-edit'));
    fireEvent.click(screen.getByTestId('wallet-designer-back'));

    expect(storedAccent(PROGRAM_NEW_DRAFT)).toBe('#B45309');
    expect(storedAccent(RECOVERY_KEY)).toBe('#B45309');
    // and the designer is closed
    expect(screen.queryByTestId('wallet-designer-overlay')).toBeNull();
  });

  it('close via Escape writes the latest edits too', () => {
    openWizard();
    fireEvent.click(screen.getByTestId('stub-edit'));
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(storedAccent(PROGRAM_NEW_DRAFT)).toBe('#B45309');
    expect(storedAccent(RECOVERY_KEY)).toBe('#B45309');
  });

  it('Listo persists before closing', () => {
    openWizard();
    fireEvent.click(screen.getByTestId('stub-edit'));
    // Listo is the overlay header button: it persists the latest onChange
    // state via onSaveAndClose, then closes via onClose.
    fireEvent.click(screen.getByTestId('wallet-designer-done'));

    expect(storedAccent(PROGRAM_NEW_DRAFT)).toBe('#B45309');
    expect(storedAccent(RECOVERY_KEY)).toBe('#B45309');
    expect(screen.queryByTestId('wallet-designer-overlay')).toBeNull();
  });

  it('the persisted draft is what re-entry recovers (handleRecoverDraft shape)', () => {
    openWizard();
    fireEvent.click(screen.getByTestId('stub-edit'));
    fireEvent.click(screen.getByTestId('wallet-designer-back'));

    // The recovery banner reads this payload: { state: { form, meta, walletDesign, step } }
    const raw = localStorage.getItem(PROGRAM_NEW_DRAFT)!;
    const parsed = JSON.parse(raw) as { state: Record<string, unknown> };
    expect(parsed.state.walletDesign).toBeDefined();
    expect(parsed.state.form).toBeDefined();
    expect(parsed.state.step).toBe(2);
  });
});

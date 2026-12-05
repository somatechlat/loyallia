/**
 * Unit tests for the cashback credit-expiry selector (CBK-01) in the program wizard.
 *
 * Locks the backward-compatible rendering (legacy credit_expiry_days without a
 * mode: 0 => unlimited, > 0 => defined_period) and the metadata pair written on
 * mode changes ('unlimited' forces days to 0, 'defined_at_issue' keeps days as
 * "days after issuance").
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { CashbackConfig } from '@/components/programs/configs/SmallConfigs';

type Meta = Record<string, unknown>;

function renderConfig(meta: Meta) {
  const setMeta = vi.fn();
  render(
    <I18nProvider>
      <CashbackConfig meta={meta} setMeta={setMeta} />
    </I18nProvider>
  );
  return { setMeta };
}

/** Apply the captured functional updater and return the resulting metadata patch. */
function appliedUpdate(setMeta: ReturnType<typeof vi.fn>, prev: Meta): Meta {
  const updater = setMeta.mock.calls[0]?.[0] as (p: Meta) => Meta;
  return updater(prev);
}

function checkedMode(): string | null {
  for (const mode of ['unlimited', 'defined_period', 'defined_at_issue']) {
    const input = screen.getByTestId(`credit-expiry-mode-${mode}`) as HTMLInputElement;
    if (input.checked) return mode;
  }
  return null;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CashbackConfig credit-expiry selector', () => {
  it('renders the "Fecha de vencimiento" label and the three options', () => {
    renderConfig({ credit_expiry_days: 365 });
    expect(screen.getByText('Fecha de vencimiento')).toBeTruthy();
    expect(screen.getByText('Ilimitado')).toBeTruthy();
    expect(screen.getByText('Plazo definido')).toBeTruthy();
    expect(screen.getByText('Plazo definido al emitir')).toBeTruthy();
  });

  it('maps legacy days > 0 to "Plazo definido" with the days input', () => {
    renderConfig({ credit_expiry_days: 200 });
    expect(checkedMode()).toBe('defined_period');
    expect((screen.getByTestId('credit-expiry-days-input') as HTMLInputElement).value).toBe('200');
  });

  it('maps legacy days 0 to "Ilimitado" and hides the days input', () => {
    renderConfig({ credit_expiry_days: 0 });
    expect(checkedMode()).toBe('unlimited');
    expect(screen.queryByTestId('credit-expiry-days-input')).toBeNull();
  });

  it('honours an explicit mode over the legacy days value', () => {
    renderConfig({ credit_expiry_days: 365, credit_expiry_mode: 'defined_at_issue' });
    expect(checkedMode()).toBe('defined_at_issue');
  });

  it('writes days as 0 when switching to "Ilimitado"', () => {
    const meta = { credit_expiry_days: 200, credit_expiry_mode: 'defined_period' };
    const { setMeta } = renderConfig(meta);
    fireEvent.click(screen.getByTestId('credit-expiry-mode-unlimited'));
    expect(appliedUpdate(setMeta, meta)).toEqual({
      ...meta,
      credit_expiry_mode: 'unlimited',
      credit_expiry_days: 0,
    });
  });

  it('keeps days as "days after issuance" when switching to "Plazo definido al emitir"', () => {
    const meta = { credit_expiry_days: 200, credit_expiry_mode: 'defined_period' };
    const { setMeta } = renderConfig(meta);
    fireEvent.click(screen.getByTestId('credit-expiry-mode-defined_at_issue'));
    expect(appliedUpdate(setMeta, meta)).toEqual({
      ...meta,
      credit_expiry_mode: 'defined_at_issue',
      credit_expiry_days: 200,
    });
  });

  it('restores the default days when leaving "Ilimitado" with days 0', () => {
    const meta = { credit_expiry_days: 0, credit_expiry_mode: 'unlimited' };
    const { setMeta } = renderConfig(meta);
    fireEvent.click(screen.getByTestId('credit-expiry-mode-defined_period'));
    expect(appliedUpdate(setMeta, meta)).toEqual({
      ...meta,
      credit_expiry_mode: 'defined_period',
      credit_expiry_days: 365,
    });
  });
});

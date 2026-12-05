/**
 * Unit tests for the cashback rewards config UI (CBK-02 / CBK-03 / CBK-04).
 *
 * Locks the metadata block the wizard writes (`points_lifetime_*`,
 * `happy_hours`, `cashback_tiers`) including key removal when a feature is
 * switched off, and the inline validation shown before save.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { CashbackRewardsConfig } from '@/components/programs/configs/CashbackRewardsConfig';

type Meta = Record<string, unknown>;

function renderConfig(meta: Meta) {
  const setMeta = vi.fn();
  render(
    <I18nProvider>
      <CashbackRewardsConfig meta={meta} setMeta={setMeta} />
    </I18nProvider>
  );
  return { setMeta };
}

/** Apply the captured functional updater and return the resulting metadata. */
function appliedUpdate(setMeta: ReturnType<typeof vi.fn>, prev: Meta): Meta {
  const updater = setMeta.mock.calls.at(-1)?.[0] as (p: Meta) => Meta;
  return updater(prev);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CashbackRewardsConfig — CBK-02 points lifetime', () => {
  it('renders the three feature sections', () => {
    renderConfig({});
    expect(screen.getByText('Vida de los puntos')).toBeTruthy();
    expect(screen.getByText('Horas felices')).toBeTruthy();
    expect(screen.getByText('Niveles de cashback')).toBeTruthy();
  });

  it('defaults to permanent points and writes only the mode key', () => {
    const { setMeta } = renderConfig({});
    expect((screen.getByTestId('points-lifetime-mode-permanent') as HTMLInputElement).checked).toBe(true);

    fireEvent.click(screen.getByTestId('points-lifetime-mode-limited'));
    expect(appliedUpdate(setMeta, {})).toMatchObject({
      points_lifetime_mode: 'limited',
      points_lifetime_value: 30,
      points_lifetime_unit: 'days',
    });
  });

  it('omits the duration keys when switching back to permanent', () => {
    const meta = {
      points_lifetime_mode: 'limited',
      points_lifetime_value: 6,
      points_lifetime_unit: 'months',
    };
    const { setMeta } = renderConfig(meta);
    fireEvent.click(screen.getByTestId('points-lifetime-mode-permanent'));
    expect(appliedUpdate(setMeta, meta)).toEqual({ points_lifetime_mode: 'permanent' });
  });

  it('shows an inline error for a missing limited duration', () => {
    renderConfig({ points_lifetime_mode: 'limited', points_lifetime_unit: 'days' });
    expect(screen.getByText('Ingresa una duración mayor que cero.')).toBeTruthy();
  });
});

describe('CashbackRewardsConfig — CBK-03 happy hours', () => {
  it('starts empty and adds a window', () => {
    const { setMeta } = renderConfig({});
    expect(screen.getByTestId('happy-hours-empty')).toBeTruthy();

    fireEvent.click(screen.getByTestId('add-happy-hour'));
    const next = appliedUpdate(setMeta, {});
    expect(next.happy_hours).toHaveLength(1);
    expect(next.happy_hours[0]).toMatchObject({ days: [1, 2, 3, 4, 5], start: '18:00', end: '20:00', multiplier: 2 });
  });

  it('toggles weekdays in the stored window', () => {
    const meta = { happy_hours: [{ days: [1, 2], start: '18:00', end: '20:00', multiplier: 2 }] };
    const { setMeta } = renderConfig(meta);

    // Adding a day appends it in weekday order.
    fireEvent.click(screen.getByTestId('happy-hour-0-day-4'));
    expect(appliedUpdate(setMeta, meta).happy_hours[0].days).toEqual([1, 2, 4]);

    // Removing a day drops it and leaves the rest.
    fireEvent.click(screen.getByTestId('happy-hour-0-day-1'));
    expect(appliedUpdate(setMeta, meta).happy_hours[0].days).toEqual([2]);
  });

  it('removes a window', () => {
    const meta = { happy_hours: [{ days: [1], start: '18:00', end: '20:00', multiplier: 2 }] };
    const { setMeta } = renderConfig(meta);
    fireEvent.click(screen.getByTestId('remove-happy-hour-0'));
    expect(appliedUpdate(setMeta, meta)).toEqual({});
  });

  it('flags an invalid multiplier inline', () => {
    renderConfig({ happy_hours: [{ days: [1], start: '18:00', end: '20:00', multiplier: 0 }] });
    expect(screen.getByText('El multiplicador debe ser mayor que 1 y hasta 10.')).toBeTruthy();
  });

  it('flags overlapping windows on the same weekday', () => {
    renderConfig({
      happy_hours: [
        { days: [1], start: '18:00', end: '20:00', multiplier: 2 },
        { days: [1], start: '19:00', end: '21:00', multiplier: 3 },
      ],
    });
    expect(screen.getByText('La franja 2 se superpone con la franja 1 en un mismo día.')).toBeTruthy();
  });
});

describe('CashbackRewardsConfig — CBK-04 tiers', () => {
  it('starts disabled and seeds a four-rung ladder', () => {
    const { setMeta } = renderConfig({});
    expect(screen.getByTestId('tiers-empty')).toBeTruthy();

    fireEvent.click(screen.getByTestId('enable-tiers'));
    const tiers = appliedUpdate(setMeta, {}).cashback_tiers as Array<{ threshold: number }>;
    expect(tiers).toHaveLength(4);
    const thresholds = tiers.map((tier) => tier.threshold);
    expect([...thresholds].sort((a, b) => a - b)).toEqual(thresholds);
    expect(appliedUpdate(setMeta, {})).not.toHaveProperty('happy_hours');
  });

  it('stores edits to a tier rung', () => {
    const tiers = [
      { name: 'Bronce', threshold: 0, multiplier: 1 },
      { name: 'Plata', threshold: 500, multiplier: 1.5 },
      { name: 'Oro', threshold: 1000, multiplier: 2 },
      { name: 'Platino', threshold: 2000, multiplier: 3 },
    ];
    const meta = { cashback_tiers: tiers };
    const { setMeta } = renderConfig(meta);

    fireEvent.change(screen.getByTestId('tier-1-name'), { target: { value: 'Plata VIP' } });
    expect(appliedUpdate(setMeta, meta).cashback_tiers[1].name).toBe('Plata VIP');
  });

  it('flags a non-monotonic threshold inline', () => {
    renderConfig({
      cashback_tiers: [
        { name: 'Bronce', threshold: 0, multiplier: 1 },
        { name: 'Plata', threshold: 500, multiplier: 1.5 },
        { name: 'Oro', threshold: 400, multiplier: 2 },
        { name: 'Platino', threshold: 900, multiplier: 3 },
      ],
    });
    expect(screen.getByText('El umbral debe superar el del nivel anterior (500).')).toBeTruthy();
  });

  it('disabling the ladder removes the key', () => {
    const tiers = [
      { name: 'Bronce', threshold: 0, multiplier: 1 },
      { name: 'Plata', threshold: 500, multiplier: 1.5 },
      { name: 'Oro', threshold: 1000, multiplier: 2 },
      { name: 'Platino', threshold: 2000, multiplier: 3 },
    ];
    const meta = { cashback_tiers: tiers, cashback_percentage: 5 };
    const { setMeta } = renderConfig(meta);
    fireEvent.click(screen.getByTestId('disable-tiers'));
    expect(appliedUpdate(setMeta, meta)).toEqual({ cashback_percentage: 5 });
  });

  it('hides the remove button while the ladder is at its minimum', () => {
    renderConfig({
      cashback_tiers: [
        { name: 'Bronce', threshold: 0, multiplier: 1 },
        { name: 'Plata', threshold: 500, multiplier: 1.5 },
        { name: 'Oro', threshold: 1000, multiplier: 2 },
        { name: 'Platino', threshold: 2000, multiplier: 3 },
      ],
    });
    expect(screen.queryByTestId('remove-tier-0')).toBeNull();

    // Five rungs: removal becomes available again.
    cleanup();
    renderConfig({
      cashback_tiers: [
        { name: 'Bronce', threshold: 0, multiplier: 1 },
        { name: 'Plata', threshold: 500, multiplier: 1.5 },
        { name: 'Oro', threshold: 1000, multiplier: 2 },
        { name: 'Platino', threshold: 2000, multiplier: 3 },
        { name: 'Diamante', threshold: 5000, multiplier: 4 },
      ],
    });
    expect(within(screen.getByTestId('cashback-rewards-config')).getAllByTestId(/remove-tier-/)).toHaveLength(5);
  });
});

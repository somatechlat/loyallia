/**
 * Unit tests for the linked-card selector (CPN-03/04).
 *
 * Locks the CPN-04 display requirement — existing cards are listed with their
 * custom names under the "Card Type — Custom Name" convention — and the
 * three-key metadata block written on select/clear.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { LinkedCardSelector } from '@/components/programs/LinkedCardSelector';

const listMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api', () => ({
  programsApi: {
    list: (...args: unknown[]) => listMock(...args),
  },
}));

const PROGRAMS = [
  { id: 'id-stamp', name: 'Café Gratis', card_type: 'stamp' },
  { id: 'id-vip', name: 'Cliente VIP', card_type: 'vip_membership' },
];

function renderSelector(meta: Record<string, unknown> = {}) {
  const setMeta = vi.fn();
  render(
    <I18nProvider>
      <LinkedCardSelector meta={meta} setMeta={setMeta} />
    </I18nProvider>
  );
  return { setMeta };
}

function appliedUpdate(setMeta: ReturnType<typeof vi.fn>, prev: Record<string, unknown>) {
  const updater = setMeta.mock.calls.at(-1)?.[0] as (p: Record<string, unknown>) => Record<string, unknown>;
  return updater(prev);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LinkedCardSelector — CPN-04 existing-card selector', () => {
  it('lists existing cards as "Type — Custom Name"', async () => {
    listMock.mockResolvedValue({ data: { programs: PROGRAMS } });
    renderSelector();

    await waitFor(() => expect(screen.getByTestId('linked-card-select')).toBeTruthy());
    const labels = screen.getAllByRole('option').map((o) => o.textContent);
    expect(labels[0]).toBe('Ninguna (no convertir)');
    expect(labels).toContain('Tarjeta de Sellos — Café Gratis');
    expect(labels).toContain('Membresía VIP — Cliente VIP');
  });

  it('selecting a card writes the three-key metadata block', async () => {
    listMock.mockResolvedValue({ data: { programs: PROGRAMS } });
    const { setMeta } = renderSelector();

    await waitFor(() => expect(screen.getByTestId('linked-card-select')).toBeTruthy());
    fireEvent.change(screen.getByTestId('linked-card-select'), { target: { value: 'id-vip' } });

    expect(appliedUpdate(setMeta, { discount_value: 10 })).toEqual({
      discount_value: 10,
      linked_card_id: 'id-vip',
      linked_card_name: 'Cliente VIP',
      linked_card_type: 'vip_membership',
    });
  });

  it('previews the selected card as "Type — Custom Name"', async () => {
    listMock.mockResolvedValue({ data: { programs: PROGRAMS } });
    renderSelector({
      linked_card_id: 'id-vip',
      linked_card_name: 'Cliente VIP',
      linked_card_type: 'vip_membership',
    });
    await waitFor(() =>
      expect(screen.getByTestId('linked-card-selected').textContent).toContain(
        'Membresía VIP — Cliente VIP'
      )
    );
  });

  it('choosing "none" removes the whole block', async () => {
    listMock.mockResolvedValue({ data: { programs: PROGRAMS } });
    const meta = {
      linked_card_id: 'id-vip',
      linked_card_name: 'Cliente VIP',
      linked_card_type: 'vip_membership',
    };
    const { setMeta } = renderSelector(meta);

    await waitFor(() => expect(screen.getByTestId('linked-card-select')).toBeTruthy());
    fireEvent.change(screen.getByTestId('linked-card-select'), { target: { value: '' } });

    expect(appliedUpdate(setMeta, meta)).toEqual({});
  });

  it('shows the loading state until the list arrives', () => {
    listMock.mockReturnValue(new Promise(() => {}));
    renderSelector();
    expect(screen.getByTestId('linked-card-loading')).toBeTruthy();
    expect((screen.getByTestId('linked-card-select') as HTMLSelectElement).disabled).toBe(true);
  });

  it('shows the empty state when the business has no cards yet', async () => {
    listMock.mockResolvedValue({ data: { programs: [] } });
    renderSelector();
    await waitFor(() => expect(screen.getByTestId('linked-card-empty')).toBeTruthy());
    expect((screen.getByTestId('linked-card-select') as HTMLSelectElement).disabled).toBe(true);
  });

  it('shows an error state when the list cannot load', async () => {
    listMock.mockRejectedValue(new Error('boom'));
    renderSelector();
    await waitFor(() => expect(screen.getByTestId('linked-card-error')).toBeTruthy());
  });

  it('preselects the stored linked card', async () => {
    listMock.mockResolvedValue({ data: { programs: PROGRAMS } });
    renderSelector({
      linked_card_id: 'id-stamp',
      linked_card_name: 'Café Gratis',
      linked_card_type: 'stamp',
    });
    await waitFor(() =>
      expect((screen.getByTestId('linked-card-select') as HTMLSelectElement).value).toBe('id-stamp')
    );
  });
});

/**
 * Unit tests for the dashboard Ganancia/Visitas tabs.
 *
 * Locks the "no fabricated numbers" rule: every metric renders the real
 * backend value verbatim — the referral KPI must never be derived from other
 * counters, and the Finanzas segments must never be percentage-split guesses.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import {
  GananciaTab,
  VisitasTab,
  type RevenueBreakdown,
  type VisitMetrics,
} from '@/components/dashboard/DashboardTabs';

afterEach(cleanup);

function renderTab(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

const revBreakdown: RevenueBreakdown = {
  total_revenue: 3355,
  loyalty: 2500,
  referral: 75,
  non_loyalty: 780,
  loyalty_pct: 74.5,
  referral_pct: 2.2,
  non_loyalty_pct: 23.2,
  referrals: 7,
  segment_new: 300,
  segment_recurring: 2500,
  segment_unknown: 480,
};

const visits: VisitMetrics = {
  total_visits: 120,
  unique_customers: 40,
  new_visitors: 100,
  recurring_visitors: 25,
  non_returning: 15,
  unregistered_visits: 0,
  retention_rate: 62.5,
};

describe('GananciaTab', () => {
  it('renders the real referral count, not a percentage of new visitors', () => {
    renderTab(<GananciaTab revBreakdown={revBreakdown} visits={visits} />);
    // The pre-fix fake metric was new_visitors * 0.15 = 15.
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.queryByText('15')).toBeNull();
  });

  it('renders the Finanzas segments verbatim from the backend', () => {
    renderTab(<GananciaTab revBreakdown={revBreakdown} visits={visits} />);
    const finances = within(screen.getByTestId('finances-block'));
    expect(finances.getByText('$2,500')).toBeTruthy(); // recurring members
    expect(finances.getByText('$300')).toBeTruthy(); // new members
    expect(finances.getByText('$75')).toBeTruthy(); // referred
    expect(finances.getByText('$480')).toBeTruthy(); // unknown
    // The pre-fix fabrications split non_loyalty ($780) into $400/$600.
    expect(finances.queryByText('$400')).toBeNull();
    expect(finances.queryByText('$600')).toBeNull();
  });

  it('falls back to zero while data is loading', () => {
    renderTab(<GananciaTab revBreakdown={null} visits={null} />);
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$0').length).toBeGreaterThan(0);
  });
});

describe('VisitasTab', () => {
  const programs = [
    { id: 'p-1', name: 'Café Aurora' },
    { id: 'p-2', name: 'Gimnasio Central' },
  ];

  it('lists active programs in the section filter with an all-programs option', () => {
    renderTab(
      <VisitasTab visits={visits} programs={programs} selectedProgramId={null} onSelectProgram={vi.fn()} />,
    );
    const select = screen.getByTestId('visit-program-filter');
    const options = Array.from(select.querySelectorAll('option'));
    expect(options.map((o) => o.textContent)).toEqual([
      'Todos los programas',
      'Café Aurora',
      'Gimnasio Central',
    ]);
  });

  it('emits the selected program id and null for all programs', () => {
    const onSelectProgram = vi.fn();
    renderTab(
      <VisitasTab visits={visits} programs={programs} selectedProgramId={null} onSelectProgram={onSelectProgram} />,
    );
    fireEvent.change(screen.getByTestId('visit-program-filter'), { target: { value: 'p-2' } });
    expect(onSelectProgram).toHaveBeenCalledWith('p-2');
    fireEvent.change(screen.getByTestId('visit-program-filter'), { target: { value: '' } });
    expect(onSelectProgram).toHaveBeenCalledWith(null);
  });

  it('shows the selected program as current value', () => {
    renderTab(
      <VisitasTab visits={visits} programs={programs} selectedProgramId="p-1" onSelectProgram={vi.fn()} />,
    );
    expect((screen.getByTestId('visit-program-filter') as HTMLSelectElement).value).toBe('p-1');
  });
});

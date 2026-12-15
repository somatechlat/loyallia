/**
 * Wizard wallet preview binds real designer data (WD-5).
 *
 * Every preview value is user-entered designer data or real system data —
 * never sample copy standing in for missing data. Empty slots are omitted.
 * Hero and header pill follow the WD §7.1 resolution order, shared by both
 * platforms so they cannot disagree.
 */
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import WalletPreviewContent, {
  type PreviewWalletDesign,
} from '@/components/programs/WalletPreviewContent';
import { makeField } from '@/components/wallet/templates/palette-utils';
import type { CardTypeConfig } from '@/components/wallet/types/card-type-config';

vi.mock('@/components/wallet/BarcodeRenderer', () => ({
  BarcodeSvg: ({ message }: { message: string }) => (
    <svg data-testid="mock-barcode" data-message={message} />
  ),
}));

function renderWith(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

const stampConfig: CardTypeConfig = {
  cardType: 'stamp',
  stampsRequired: 5,
  rewardDescription: 'Café gratis en 5 visitas',
  stampType: 'visit',
  consumptionPerStamp: 1,
  stampExpiry: 'unlimited',
  stampsAtIssue: 3,
  dailyStampLimit: 1,
  birthdayStamps: 0,
  stampShape: 'circle',
  stampIcon: '',
  stampFilledIcon: '',
  stampColor: '#FBBF24',
  stampGridLayout: '5x2',
};

function filledSlotCount(): number {
  const grid = screen.getByTestId('stamp-progress-grid');
  return [...grid.querySelectorAll('svg')].filter(
    (svg) => svg.querySelector('path[fill]:not([fill="none"])'),
  ).length;
}

afterEach(cleanup);

describe('WalletPreviewContent binds real designer data', () => {
  it('shows user-entered fields as hero, pill, detail, cells, progress and barcode', () => {
    const design: PreviewWalletDesign = {
      provider: 'apple',
      name: 'Café Central',
      fields: [
        makeField({ id: 's1', label: 'SELLOS', value: '3/5', fieldGroup: 'primary', order: 0 }),
        makeField({ id: 's2', label: 'PREMIO', value: 'Café gratis', fieldGroup: 'header', order: 1 }),
        makeField({ id: 's3', label: 'SOCIO', value: 'Ana', fieldGroup: 'secondary', order: 2 }),
        makeField({ id: 's4', label: 'VÁLIDA', value: 'Dic 2026', fieldGroup: 'auxiliary', order: 3 }),
      ],
      cardTypeConfig: stampConfig,
      barcode: { format: 'qr_code', message: 'CANJEAR-001', messageEncoding: 'iso-8859-1' },
    };
    renderWith(<WalletPreviewContent type="stamp" walletDesign={design} />);

    // Title + hero (WD §7.1 rule 1: the design's own primary field)
    expect(screen.getByText('Café Central')).toBeTruthy();
    expect(screen.getByText('SELLOS')).toBeTruthy();
    expect(screen.getByText('3/5')).toBeTruthy();
    // Header pill (WD §7.1 rule 1: the design's header field)
    expect(screen.getByText('PREMIO')).toBeTruthy();
    expect(screen.getByText('Café gratis')).toBeTruthy();
    // Detail line = the config's own descriptive copy
    expect(screen.getByText('Café gratis en 5 visitas')).toBeTruthy();
    // Footer cells = the design's secondary/auxiliary fields
    expect(screen.getByText('SOCIO')).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();
    expect(screen.getByText('VÁLIDA')).toBeTruthy();
    expect(screen.getByText('Dic 2026')).toBeTruthy();
    // Progress binds the configured state (3 of 5), never a demo count — and
    // the grid carries its own label (wallet.preview.stampProgress, shared
    // with the designer face), never the hero's.
    const grid = screen.getByTestId('stamp-progress-grid');
    expect(grid.getAttribute('aria-label')).toBe('Progreso de sellos: 3 de 5');
    expect(grid.querySelectorAll('svg').length).toBe(5);
    expect(filledSlotCount()).toBe(3);
    // Barcode carries the real payload
    expect(screen.getByTestId('mock-barcode').getAttribute('data-message')).toBe('CANJEAR-001');
  });

  it('resolves hero and pill identically for the Google face', () => {
    const design: PreviewWalletDesign = {
      provider: 'google',
      name: 'Café Central',
      fields: [
        makeField({ id: 's1', label: 'SELLOS', value: '3/5', fieldGroup: 'primary', order: 0 }),
        makeField({ id: 's2', label: 'PREMIO', value: 'Café gratis', fieldGroup: 'header', order: 1 }),
      ],
      cardTypeConfig: stampConfig,
      barcode: { format: 'qr_code', message: 'CANJEAR-001', messageEncoding: 'iso-8859-1' },
    };
    renderWith(<WalletPreviewContent type="stamp" walletDesign={design} />);
    expect(screen.getByText('3/5')).toBeTruthy();
    expect(screen.getByText('Café gratis')).toBeTruthy();
  });

  it('omits empty slots and never substitutes sample copy (WD-5)', () => {
    const design: PreviewWalletDesign = {
      provider: 'apple',
      name: '',
      fields: [
        makeField({ id: 'e1', label: 'SOCIO', value: '   ', fieldGroup: 'secondary', order: 0 }),
      ],
      barcode: { format: 'qr_code', message: '', messageEncoding: 'iso-8859-1' },
    };
    const { container } = renderWith(
      <WalletPreviewContent type="cashback" walletDesign={design} />,
    );

    expect(screen.getByTestId('apple-pass-body')).toBeTruthy();
    // The face renders with the slots omitted — no invented samples.
    expect(container.textContent).not.toContain('12,50');
    expect(container.textContent).not.toContain('12.50');
    expect(screen.queryByText('SOCIO')).toBeNull();
    // No barcode payload → the QR is omitted; the client footer stays (B.7.4).
    expect(screen.queryByTestId('mock-barcode')).toBeNull();
    expect(screen.getByTestId('powered-by-loyallia')).toBeTruthy();
  });

  it('falls back to labelled config metrics when the design has no fields (WD §7.1)', () => {
    const design: PreviewWalletDesign = {
      provider: 'apple',
      name: 'Tarjeta de Sellos',
      cardTypeConfig: stampConfig,
      barcode: { format: 'qr_code', message: 'CANJEAR', messageEncoding: 'iso-8859-1' },
    };
    renderWith(<WalletPreviewContent type="stamp" walletDesign={design} />);

    // Rule 2 hero + pill: the configured stamp state, labelled to mean exactly
    // it (WD §7.1 — hero *Sellos acumulados*, pill *Sellos*).
    expect(screen.getByText('Tarjeta de Sellos')).toBeTruthy();
    expect(screen.getAllByText('3 / 5').length).toBe(2); // hero + pill share the metric
    expect(screen.getByText('Sellos acumulados')).toBeTruthy();
    expect(screen.getByText('Sellos')).toBeTruthy();
    // Progress still binds the config — the grid label means exactly the
    // slots shown (wallet.preview.stampProgress, shared with the designer face).
    expect(screen.getByTestId('stamp-progress-grid').getAttribute('aria-label')).toBe('Progreso de sellos: 3 de 5');
  });

  it('never invents a gift hero from denominations (WD-5)', () => {
    const giftConfig: CardTypeConfig = {
      cardType: 'gift_certificate',
      denominations: [50, 75, 100, 200],
      expiryDays: 365,
      ribbonColor: '#BE123C',
      occasion: 'Cumpleaños',
    };
    const design: PreviewWalletDesign = {
      provider: 'apple',
      name: 'Tarjeta Regalo',
      cardTypeConfig: giftConfig,
      barcode: { format: 'qr_code', message: 'CANJEAR', messageEncoding: 'iso-8859-1' },
    };
    const { container } = renderWith(
      <WalletPreviewContent type="gift_certificate" walletDesign={design} />,
    );

    expect(screen.getByText('Tarjeta Regalo')).toBeTruthy();
    expect(screen.getByText('Cumpleaños')).toBeTruthy(); // real config copy
    // Denominations are purchasable options — never a hero value.
    expect(container.textContent).not.toContain('50');
  });

  it('keeps the type illustration when no design is passed', () => {
    renderWith(<WalletPreviewContent type="stamp" />);
    expect(screen.getByTestId('apple-pass-body')).toBeTruthy();
    expect(screen.getByTestId('stamp-progress-grid')).toBeTruthy();
    expect(screen.getByTestId('mock-barcode')).toBeTruthy();
  });
});

describe('WalletPreviewContent stamp numbering colour', () => {
  it('renders the Google slot numbers in the configured text colour (QA 15/12)', () => {
    const design: PreviewWalletDesign = {
      provider: 'google',
      name: 'CortaJota',
      cardTypeConfig: stampConfig,
      colors: { background: '#2E1A47', foreground: '#33691E' },
    };
    const { container } = renderWith(
      <WalletPreviewContent type="stamp" walletDesign={design} />,
    );

    const numbers = screen.getByTestId('stamp-progress-grid').querySelectorAll('text');
    expect(numbers.length).toBeGreaterThan(0);
    numbers.forEach((n) => expect(n.getAttribute('fill')).toBe('#33691E'));

    // Count displays (hero / header pill "3 / 5") ride the same text channel —
    // parity with GoogleWalletPreview, whose values render in palette.text.
    const counts = [...container.querySelectorAll('p')].filter(
      (p) => /^\d+\s*\/\s*\d+$/.test(p.textContent?.trim() ?? ''),
    );
    expect(counts.length).toBeGreaterThan(0);
    counts.forEach((p) => expect(p.style.color).toBe('rgb(51, 105, 30)'));
  });

  it('keeps the historic accent channel for slot numbers when no colour is configured', () => {
    const design: PreviewWalletDesign = {
      provider: 'google',
      name: 'CortaJota',
      cardTypeConfig: stampConfig,
    };
    renderWith(<WalletPreviewContent type="stamp" walletDesign={design} />);

    const grid = screen.getByTestId('stamp-progress-grid');
    const filledPath = grid.querySelector('path[fill]:not([fill="none"])');
    const number = grid.querySelector('text');
    expect(filledPath).toBeTruthy();
    expect(number).toBeTruthy();
    // Unchanged default: numbers ride the filled-slot colour (theme.accent).
    expect(number!.getAttribute('fill')).toBe(filledPath!.getAttribute('fill'));
  });
});

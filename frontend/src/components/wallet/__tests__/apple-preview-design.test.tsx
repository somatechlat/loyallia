/**
 * Apple preview design: hero scale, stamp icons, design-system chrome.
 */
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { AppleWalletCard, AppleWalletBackCard } from '@/components/wallet/AppleWalletPreview';
import { getCardPalette } from '@/components/wallet/design-system';
import WalletPreviewContent from '@/components/programs/WalletPreviewContent';

function renderWithI18n(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

const stampForm = {
  name: 'Cafe',
  description: 'Collect and earn',
  background_color: '#1a1a2e',
  text_color: '#ffffff',
  card_type: 'stamp',
};

const stampConfig = {
  cardType: 'stamp' as const,
  stampsRequired: 5,
  rewardDescription: 'Free coffee',
  stampType: 'visit' as const,
  consumptionPerStamp: 1,
  stampExpiry: 'unlimited' as const,
  stampsAtIssue: 3,
  dailyStampLimit: 1,
  birthdayStamps: 0,
  stampShape: 'circle' as const,
  stampIcon: '',
  stampFilledIcon: '',
  stampColor: '#FBBF24',
  stampGridLayout: '5x2' as const,
};

afterEach(cleanup);

describe('AppleWalletCard design-system presentation', () => {
  it('renders the hero primary value and stamp progress grid', () => {
    renderWithI18n(
      <AppleWalletCard
        form={stampForm}
        barcodeType="qr_code"
        cardTypeConfig={stampConfig}
        deviceFrame={false}
      />,
    );
    // Hero: 3 / 5 at CARD_TYPE_SCALE.xl (the derived pill shares the metric)
    expect(screen.getByTestId('apple-primary-field').textContent).toContain('3 / 5');
    expect(screen.getByTestId('apple-primary-field')).toBeTruthy();
    // Real stamp icons, not block glyphs
    expect(screen.getByTestId('stamp-progress-grid')).toBeTruthy();
    expect(screen.getByTestId('apple-barcode')).toBeTruthy();
  });

  it('paints the card face from the design-system gradient, not the raw form hex', () => {
    renderWithI18n(
      <AppleWalletCard
        form={stampForm}
        barcodeType="qr_code"
        cardTypeConfig={stampConfig}
        deviceFrame={false}
      />,
    );
    const card = screen.getByTestId('apple-wallet-card');
    const style = (card.getAttribute('style') ?? '').replace(/\s+/g, ' ');
    // Face = design-system gradient for the card type. jsdom serialises hex as rgb().
    const palette = getCardPalette(stampForm.card_type);
    const normalized = document.createElement('div');
    normalized.style.backgroundImage = palette.gradient;
    expect(style).toContain('linear-gradient');
    expect(style).toContain(normalized.style.backgroundImage.replace(/\s+/g, ' '));
    // ...never the raw form hex.
    expect(style).not.toContain('26, 26, 46');
    expect(style.toLowerCase()).not.toContain('#1a1a2e');
  });

  it('shows secondary fields as a two-column readable grid (no 52px label trap)', () => {
    const walletDesign = {
      appleFields: {
        secondaryFields: [
          { key: 's0', label: 'RECOMPENSA', value: 'Café gratis' },
          { key: 's1', label: 'VÁLIDO', value: '31/12/2025' },
        ],
      },
    };
    const { container } = renderWithI18n(
      <AppleWalletCard
        form={stampForm}
        barcodeType="qr_code"
        cardTypeConfig={stampConfig}
        walletDesign={walletDesign}
        deviceFrame={false}
      />,
    );
    expect(screen.getByText('RECOMPENSA')).toBeTruthy();
    expect(container.innerHTML).not.toContain('max-w-[52px]');
    expect(container.innerHTML).not.toContain('truncate');
    expect(container.querySelectorAll('.grid-cols-2').length).toBeGreaterThan(0);
  });

  it('renders the Apple pass body in WalletPreviewContent with the design-system face', () => {
    const { container } = renderWithI18n(
      <WalletPreviewContent type="stamp" />,
    );
    expect(screen.getByTestId('apple-pass-body')).toBeTruthy();
    expect(screen.getByTestId('stamp-progress-grid')).toBeTruthy();
    expect(container.innerHTML).toContain('linear-gradient');
    expect(container.innerHTML).not.toMatch(/text-\[(8|9|10)px\]/);
  });
});

describe('AppleWalletBackCard — WD-5 blank rule (export parity)', () => {
  it('omits legacy back rows whose resolved value is blank, label and all', () => {
    const walletDesign = {
      appleFields: {
        backFields: [
          { label: 'Visible', value: 'Texto real' },
          { label: 'Ghost row', value: '' },
          { label: 'Unresolved', value: '{{nope.nothing}}' },
        ],
      },
    };
    renderWithI18n(
      <AppleWalletBackCard
        form={stampForm}
        walletDesign={walletDesign}
        deviceFrame={false}
      />,
    );
    const back = screen.getByTestId('apple-wallet-back-card');
    // A real row renders; a label over a blank resolved value is never a row
    // (the export omits the same rows — apple_v2_builders.py).
    expect(back.textContent).toContain('Visible');
    expect(back.textContent).toContain('Texto real');
    expect(back.textContent).not.toContain('Ghost row');
    expect(back.textContent).not.toContain('Unresolved');
  });
});

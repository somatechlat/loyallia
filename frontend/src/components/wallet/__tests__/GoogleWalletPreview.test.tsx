/**
 * Unit tests for the Google Wallet card preview.
 */
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { GoogleWalletCard, GoogleWalletBackCard } from '@/components/wallet/GoogleWalletPreview';

const baseForm = {
  name: 'Cafe Aurora',
  description: 'Disfruta cada visita',
  background_color: '',
  text_color: '',
  card_type: 'stamp',
};

function renderCard(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

afterEach(cleanup);

describe('GoogleWalletCard', () => {
  it('renders hero value and program name', () => {
    renderCard(
      <GoogleWalletCard
        form={baseForm}
        barcodeType="qr_code"
        cardTypeConfig={{ cardType: 'stamp', stampsAtIssue: 3, stampsRequired: 5 }}
        deviceFrame={false}
      />,
    );
    expect(screen.getByTestId('google-wallet-card')).toBeTruthy();
    expect(screen.getByTestId('google-hero-value').textContent).toContain('3 / 5');
    expect(screen.getByText('Cafe Aurora')).toBeTruthy();
  });

  it('renders Material message chips from google.messages', () => {
    renderCard(
      <GoogleWalletCard
        form={baseForm}
        barcodeType="qr_code"
        deviceFrame={false}
        walletDesign={{
          google: {
            programName: 'Aurora Club',
            hexBackgroundColor: '#312E81',
            messages: [
              { header: 'Puntos actualizados', body: 'Sumaste 120 puntos esta semana' },
            ],
          },
        }}
      />,
    );
    const chips = screen.getByTestId('google-messages');
    expect(chips.textContent).toContain('Puntos actualizados');
    expect(chips.textContent).toContain('Sumaste 120 puntos esta semana');
  });

  it('falls back to the design-system palette when no hex is set', () => {
    const { container } = renderCard(
      <GoogleWalletCard
        form={{ ...baseForm, background_color: '' }}
        barcodeType="qr_code"
        deviceFrame={false}
      />,
    );
    const card = container.querySelector('[data-testid="google-wallet-card"]') as HTMLElement;
    expect(card.style.backgroundImage).toContain('linear-gradient');
  });

  it('honours google.hexBackgroundColor when set', () => {
    const { container } = renderCard(
      <GoogleWalletCard
        form={baseForm}
        barcodeType="qr_code"
        deviceFrame={false}
        walletDesign={{ google: { hexBackgroundColor: '#0F766E' } }}
      />,
    );
    const card = container.querySelector('[data-testid="google-wallet-card"]') as HTMLElement;
    // jsdom normalises hex to rgb(); longhand backgroundColor (the shorthand
    // was removed because it wipes backgroundImage across rerenders).
    expect(card.style.backgroundColor).toMatch(/rgb\(15,\s*118,\s*110\)|#0F766E/i);
  });

  it('shows progress slots for stamp cards', () => {
    renderCard(
      <GoogleWalletCard
        form={baseForm}
        barcodeType="qr_code"
        deviceFrame={false}
        cardTypeConfig={{ cardType: 'stamp', stampsAtIssue: 2, stampsRequired: 4 }}
      />,
    );
    const progress = screen.getByTestId('google-progress');
    expect(progress).toBeTruthy();
    expect(progress.querySelectorAll('svg').length).toBe(4);
  });

  it('shows offer hero for OfferClass coupon cards', () => {
    renderCard(
      <GoogleWalletCard
        form={{ ...baseForm, card_type: 'coupon' }}
        barcodeType="qr_code"
        deviceFrame={false}
        cardTypeConfig={{ cardType: 'coupon', discountValue: 15, discountType: 'percentage' }}
        walletDesign={{ google: { passType: 'OfferClass' } }}
      />,
    );
    expect(screen.getByTestId('google-hero-value').textContent).toContain('15%');
  });

  it('never prints the hero field again in the detail rows', () => {
    // Regression: the design's primary field rendered both as the hero and as
    // a detail row, so the same number appeared twice on the Google face while
    // Apple printed it once. The hero owns the primary field.
    renderCard(
      <GoogleWalletCard
        form={{ ...baseForm, card_type: 'cashback' }}
        barcodeType="qr_code"
        deviceFrame={false}
        cardTypeConfig={{ cardType: 'cashback', cashbackPercentage: 10 }}
        walletDesign={{
          google: { passType: 'LoyaltyClass' },
          googlePrimaryField: {
            id: 'c1', fieldPath: 'object.balance.money', label: 'SALDO',
            displayName: 'SALDO', value: '25,50 €', dataType: 'currency',
          },
          googleRows: [
            {
              id: 'row1', type: 'twoItems', items: [
                { id: 'c1', fieldPath: 'object.balance.money', label: 'SALDO', displayName: 'SALDO', value: '25,50 €', dataType: 'currency' },
                { id: 'c3', fieldPath: 'textModulesData.c3', label: 'ESTADO', displayName: 'ESTADO', value: 'Serenidad', dataType: 'text' },
              ],
            },
          ],
        }}
      />,
    );
    const fields = screen.getByTestId('google-fields');
    // The balance appears once (as the hero), not twice.
    expect(screen.getByTestId('google-hero-value').textContent).toContain('25,50');
    expect(fields.textContent).toContain('Serenidad');
    expect(fields.textContent).not.toContain('25,50');
    expect(fields.textContent).not.toContain('SALDO');
  });

  it('pill is the design\'s own header field — the same value Apple badges', () => {
    // Pill parity: the platforms used to badge one card differently (Apple
    // "Con cariño" from the header field, Google "$50.00" from
    // denominations[0]). Both resolve the design's first header field, and the
    // Google face never repeats it in the detail rows.
    renderCard(
      <GoogleWalletCard
        form={{ ...baseForm, card_type: 'gift_certificate' }}
        barcodeType="qr_code"
        deviceFrame={false}
        cardTypeConfig={{ cardType: 'gift_certificate', denominations: [50, 75] }}
        walletDesign={{
          google: { passType: 'GiftCardClass' },
          googleHeaderBadge: {
            id: 'g3', fieldPath: 'textModulesData.g3', label: 'DE',
            displayName: 'DE', value: 'Con cariño', dataType: 'text',
          },
          googleRows: [{
            id: 'row1', type: 'oneItem', items: [
              { id: 'g3', fieldPath: 'textModulesData.g3', label: 'DE', displayName: 'DE', value: 'Con cariño', dataType: 'text' },
            ],
          }],
        }}
      />,
    );
    expect(screen.getByTestId('google-header-badge').textContent).toBe('Con cariño');
    expect(screen.getByTestId('google-fields').textContent).not.toContain('Con cariño');
  });

  it('cashback hero is the business primary field (the balance), not the rate', () => {
    // Regression: the Google face showed the cashback RATE under the label
    // "SALDO" while Apple showed the balance — the two platforms disagreed
    // about what the card was about. WD-5: the business's own primary field is
    // the hero on both platforms; the rate belongs to the badge.
    renderCard(
      <GoogleWalletCard
        form={{ ...baseForm, card_type: 'cashback' }}
        barcodeType="qr_code"
        deviceFrame={false}
        cardTypeConfig={{ cardType: 'cashback', cashbackPercentage: 10, minimumPurchase: 60 }}
        walletDesign={{
          google: { passType: 'LoyaltyClass' },
          googlePrimaryField: {
            id: 'c1', fieldPath: 'object.balance.money', label: 'SALDO',
            displayName: 'SALDO', value: '25,50 €', dataType: 'currency',
          },
        }}
      />,
    );
    const hero = screen.getByTestId('google-hero-value');
    expect(hero.textContent).toContain('25,50');
    expect(hero.textContent).toContain('SALDO');
    expect(hero.textContent).not.toContain('10%');
  });

  it('cashback fallback hero is the rate labelled as the rate', () => {
    // With no business primary field the derived hero is the rate, and its
    // label must say "Reembolso" — never "Saldo", which means balance.
    renderCard(
      <GoogleWalletCard
        form={{ ...baseForm, card_type: 'cashback' }}
        barcodeType="qr_code"
        deviceFrame={false}
        cardTypeConfig={{ cardType: 'cashback', cashbackPercentage: 10, minimumPurchase: 60 }}
        walletDesign={{ google: { passType: 'LoyaltyClass' } }}
      />,
    );
    const hero = screen.getByTestId('google-hero-value');
    expect(hero.textContent).toContain('10%');
    expect(hero.textContent).toContain('Reembolso');
    expect(hero.textContent).not.toContain('Saldo');
    // The rate is not mislabelled as a balance anywhere on the face.
    expect(hero.textContent).not.toContain('60');
  });

  it('lists gift denominations as OPTIONS — never as the card value', () => {
    // WD-5: denominations are purchasable face-value options ("25 · 50"), not
    // THE value — no config number can be labelled as the card's value, so the
    // hero is omitted and the options appear under an exact label. The old
    // preview claimed "Valor del regalo 25.00" from denominations[0], which
    // contradicted cards whose real value was, say, 75 €.
    renderCard(
      <GoogleWalletCard
        form={{ ...baseForm, card_type: 'gift_certificate' }}
        barcodeType="qr_code"
        deviceFrame={false}
        cardTypeConfig={{ cardType: 'gift_certificate', denominations: [25, 50] }}
        walletDesign={{ google: { passType: 'GiftCardClass' } }}
      />,
    );
    expect(screen.queryByTestId('google-hero-value')).toBeNull();
    const fields = screen.getByTestId('google-fields');
    expect(fields.textContent).toContain('Denominaciones');
    expect(fields.textContent).toContain('25.00');
    expect(fields.textContent).toContain('50.00');
    expect(fields.textContent).not.toContain('Valor del regalo');
  });

  it('shows a real balance supplied as the business primary field', () => {
    // A live balance is runtime customer data and arrives as the design's own
    // primary field — never from a demo default like "0.00".
    renderCard(
      <GoogleWalletCard
        form={{ ...baseForm, card_type: 'gift_certificate' }}
        barcodeType="qr_code"
        deviceFrame={false}
        cardTypeConfig={{ cardType: 'gift_certificate', denominations: [25] }}
        walletDesign={{
          google: { passType: 'GiftCardClass' },
          googlePrimaryField: {
            id: 'p1', fieldPath: 'object.balance.money', label: 'SALDO',
            displayName: 'SALDO', value: '12,75 €', dataType: 'currency',
          },
        }}
      />,
    );
    const hero = screen.getByTestId('google-hero-value');
    expect(hero.textContent).toContain('12,75');
    expect(hero.textContent).toContain('SALDO');
  });

  it('omits the hero entirely rather than inventing a value', () => {
    // No denomination, no balance, no primary field → no hero block at all.
    renderCard(
      <GoogleWalletCard
        form={{ ...baseForm, card_type: 'gift_certificate' }}
        barcodeType="qr_code"
        deviceFrame={false}
        cardTypeConfig={{ cardType: 'gift_certificate', denominations: [] }}
        walletDesign={{ google: { passType: 'GiftCardClass' } }}
      />,
    );
    expect(screen.queryByTestId('google-hero-value')).toBeNull();
  });

  it('default rows never repeat the hero/pill metrics (WD §7.1)', () => {
    // Un-personalised design (no fields): the metric lives in the hero and the
    // pill — printing it again as a row is the "overlap" this face is graded
    // on. Real secondary facts (the reward) still render.
    renderCard(
      <GoogleWalletCard
        form={baseForm}
        barcodeType="qr_code"
        cardTypeConfig={{ cardType: 'stamp', stampsAtIssue: 3, stampsRequired: 5, rewardDescription: 'Café gratis' }}
        deviceFrame={false}
      />,
    );
    expect(screen.getByTestId('google-hero-value').textContent).toContain('3 / 5');
    const rows = screen.getByTestId('google-fields').textContent ?? '';
    expect(rows).not.toContain('3 / 5');
    expect(rows).not.toContain('Sellos acumulados');
    expect(rows).toContain('Café gratis');
  });
});

describe('GoogleWalletBackCard', () => {
  it('renders back fields and empty state', () => {
    renderCard(
      <GoogleWalletBackCard
        form={baseForm}
        backFields={[{ label: 'Términos', value: 'Válido por 12 meses' }]}
        backLinks={[{ type: 'website', url: 'https://example.com', label: 'Sitio web' }]}
      />,
    );
    expect(screen.getByTestId('google-wallet-back-card')).toBeTruthy();
    expect(screen.getByText('Válido por 12 meses')).toBeTruthy();
    expect(screen.getByText('Sitio web')).toBeTruthy();
  });

  it('renders info module rows and the last update line (INF-03)', () => {
    renderCard(
      <GoogleWalletBackCard
        form={baseForm}
        infoModule={{
          showLastUpdateTime: true,
          rows: [
            {
              columns: [
                { label: 'Visitas totales', value: '12' },
                { label: 'Balance de puntos', value: '1,250' },
              ],
            },
            { columns: [{ label: 'Términos de uso', value: 'Sin canje por efectivo.' }] },
          ],
        }}
      />,
    );
    const moduleEl = screen.getByTestId('google-info-module');
    expect(moduleEl.textContent).toContain('Información');
    expect(moduleEl.textContent).toContain('Visitas totales');
    expect(moduleEl.textContent).toContain('1,250');
    expect(moduleEl.textContent).toContain('Sin canje por efectivo.');
    expect(screen.getByTestId('google-info-module-updated')).toBeTruthy();
  });

  it('hides the last update line when showLastUpdateTime is off', () => {
    renderCard(
      <GoogleWalletBackCard
        form={baseForm}
        infoModule={{ showLastUpdateTime: false, rows: [{ columns: [{ label: 'A', value: 'B' }] }] }}
      />,
    );
    expect(screen.getByTestId('google-info-module')).toBeTruthy();
    expect(screen.queryByTestId('google-info-module-updated')).toBeNull();
  });

  it('omits the info module block when absent', () => {
    renderCard(<GoogleWalletBackCard form={baseForm} />);
    expect(screen.queryByTestId('google-info-module')).toBeNull();
  });
});

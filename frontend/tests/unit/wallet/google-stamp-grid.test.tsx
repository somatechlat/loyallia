/**
 * Google progress grid: configured stamp shape + colour render in the
 * preview, and a missing/zero goal OMITS the meter — the grid never
 * fabricates slots (WD-5: every number shown is the user's number).
 */
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { GoogleWalletCard } from '@/components/wallet/GoogleWalletPreview';
import { getCardPalette } from '@/components/wallet/design-system';
import { ensureReadableText } from '@/components/wallet/utils/colors';
import type { CardTypeConfig } from '@/components/wallet/types/unified-state';

const baseForm = {
  name: 'Cafe Aurora',
  description: 'Disfruta cada visita',
  background_color: '',
  text_color: '',
  card_type: 'stamp',
};

function stampConfig(overrides: Partial<Extract<CardTypeConfig, { cardType: 'stamp' }>> = {}) {
  return {
    cardType: 'stamp' as const,
    stampsRequired: 4,
    rewardDescription: 'Café gratis',
    stampType: 'visit' as const,
    consumptionPerStamp: 1,
    stampExpiry: 'unlimited' as const,
    stampsAtIssue: 2,
    dailyStampLimit: 1,
    birthdayStamps: 0,
    stampShape: 'circle' as const,
    stampIcon: '',
    stampFilledIcon: '',
    stampColor: '#FBBF24',
    stampGridLayout: '5x2' as const,
    ...overrides,
  };
}

function renderCard(config: Extract<CardTypeConfig, { cardType: 'stamp' }>) {
  return render(
    <I18nProvider>
      <GoogleWalletCard
        form={baseForm}
        barcodeType="qr_code"
        cardTypeConfig={config}
        deviceFrame={false}
      />
    </I18nProvider>,
  );
}

afterEach(cleanup);

describe('GoogleWalletCard progress grid', () => {
  it('renders one stamp glyph per slot', () => {
    renderCard(stampConfig({ stampsAtIssue: 2, stampsRequired: 4 }));
    const progress = screen.getByTestId('google-progress');
    expect(progress.querySelectorAll('svg').length).toBe(4);
  });

  it('omits the meter when the goal is missing/zero — never fabricates slots (WD-5)', () => {
    // A grid of 10 invented slots would claim a 10-stamp goal the business
    // never set. With no configured goal the meter is omitted entirely.
    renderCard(stampConfig({ stampsAtIssue: 1, stampsRequired: 0 }));
    expect(screen.queryByTestId('google-progress')).toBeNull();
  });

  it('honours the configured stamp shape', () => {
    renderCard(stampConfig({ stampShape: 'star', stampsAtIssue: 1, stampsRequired: 3 }));
    const progress = screen.getByTestId('google-progress');
    const firstPath = progress.querySelector('svg path');
    // Star glyph path from StampIcons (circle would start "M12 2a10").
    expect(firstPath?.getAttribute('d') ?? '').toContain('M12 2.6');
  });

  it('honours the configured stamp colour for filled slots', () => {
    renderCard(stampConfig({ stampColor: '#FF0000', stampsAtIssue: 1, stampsRequired: 3 }));
    const progress = screen.getByTestId('google-progress');
    const filledSlot = progress.querySelector('svg');
    const outline = filledSlot?.querySelector('path');
    expect(outline?.getAttribute('fill')).toBe('#FF0000');
  });

  it('falls back to the palette accent when no stamp colour is configured', () => {
    renderCard(stampConfig({ stampColor: '', stampsAtIssue: 1, stampsRequired: 2 }));
    const progress = screen.getByTestId('google-progress');
    const outline = progress.querySelector('svg path');
    // Some concrete colour is applied (never "none" on a filled slot).
    const fill = outline?.getAttribute('fill') ?? '';
    expect(fill).not.toBe('none');
    expect(fill).not.toBe('');
  });
});

/**
 * Google grid colour chain (FIX E): the configured stamp colour / accent
 * (form.accent_color fallback) reaches the filled slots and the progress
 * numbering ("1 / 3"), and the configured text/label colour reaches the grid
 * meter label — exactly like Apple's chain. The ensureReadableText contrast
 * guard is preserved, and an untouched default design keeps the card-type
 * palette colours it renders with today.
 */
describe('GoogleWalletCard grid colour chain', () => {
  // QA scenario: the program form carries the configured colours while the
  // studio palette is untouched (no walletDesign.studioColors).
  const configuredForm = {
    name: 'Cafe Aurora',
    description: 'Disfruta cada visita',
    background_color: '#FFFFFF',
    text_color: '#33691E',
    label_color: '',
    accent_color: '#B45309',
    card_type: 'stamp',
  };

  function renderConfigured(
    form: typeof configuredForm,
    walletDesign?: { studioColors?: { background: string; foreground: string; label: string; accent: string } },
  ) {
    return render(
      <I18nProvider>
        <GoogleWalletCard
          form={form}
          barcodeType="qr_code"
          cardTypeConfig={stampConfig({ stampsAtIssue: 1, stampsRequired: 3, stampColor: '' })}
          walletDesign={walletDesign}
          deviceFrame={false}
        />
      </I18nProvider>,
    );
  }

  it('renders the grid meter label with the configured text colour', () => {
    renderConfigured(configuredForm);
    const label = screen.getByTestId('google-progress').querySelector('p');
    expect(label?.style.color).toBe('rgb(51, 105, 30)');
  });

  it('renders the progress numbering ("1 / 3") with the configured text colour', () => {
    renderConfigured(configuredForm);
    const hero = screen.getByTestId('google-hero-value');
    expect(hero.textContent).toContain('1 / 3');
    expect(hero.querySelector('p')?.style.color).toBe('rgb(51, 105, 30)');
  });

  it('renders filled slots with the configured accent (form.accent_color fallback)', () => {
    renderConfigured(configuredForm);
    const filled = screen.getByTestId('google-progress').querySelector('svg path');
    expect(filled?.getAttribute('fill')).toBe('#B45309');
  });

  it('resolves studioColors.foreground / .label / .accent through the same chain', () => {
    renderConfigured(
      { ...configuredForm, text_color: '', accent_color: '' },
      { studioColors: { background: '#FFFFFF', foreground: '#33691E', label: '#33691E', accent: '#B45309' } },
    );
    const progress = screen.getByTestId('google-progress');
    expect(progress.querySelector('p')?.style.color).toBe('rgb(51, 105, 30)');
    expect(progress.querySelector('svg path')?.getAttribute('fill')).toBe('#B45309');
  });

  it('keeps the ensureReadableText contrast guard', () => {
    // A light accent on a white surface is illegible — the guard derives the
    // readable colour instead of painting it.
    renderConfigured({ ...configuredForm, text_color: '#F2CD8B', accent_color: '#F2CD8B' });
    const progress = screen.getByTestId('google-progress');
    const expected = ensureReadableText('#FFFFFF', '#F2CD8B');
    expect(expected).toBe('#000000');
    expect(progress.querySelector('p')?.style.color).toBe('rgb(0, 0, 0)');
    expect(progress.querySelector('svg path')?.getAttribute('fill')).toBe(expected);
  });

  it('renders untouched default designs with the exact card-type palette colours', () => {
    const palette = getCardPalette('stamp');
    renderCard(stampConfig({ stampsAtIssue: 1, stampsRequired: 3, stampColor: '' }));
    const progress = screen.getByTestId('google-progress');
    expect(progress.querySelector('p')?.style.color).toBe(palette.textMuted);
    expect(progress.querySelector('svg path')?.getAttribute('fill')).toBe(palette.accent);
    const hero = screen.getByTestId('google-hero-value');
    expect(hero.querySelector('p')?.style.color).toBe('rgb(251, 243, 228)');
  });
});

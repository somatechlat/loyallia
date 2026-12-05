/**
 * Unit tests for the program review step's internal-name row.
 *
 * The internal name is merchant-only: it renders as its own review row when
 * set and is simply absent when empty. It must never leak into the CPN-05
 * card-type display name next to it.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import ProgramReviewStep from '@/components/programs/new/ProgramReviewStep';

vi.mock('@/components/programs/WalletCardPreview', () => ({ default: () => null }));

const FORM = {
  name: 'Cupón Verano',
  card_type: 'coupon',
  description: '',
  background_color: '#000',
  text_color: '#fff',
  logo_url: '',
  strip_image_url: '',
  icon_url: '',
  barcode_type: 'qr_code',
  locations: [],
};

function renderReview(form: Record<string, unknown>) {
  render(
    <I18nProvider>
      <ProgramReviewStep
        form={form as never}
        meta={{}}
        selectedType={{ value: 'coupon', icon: '🎟️' }}
        walletProvider="apple"
        setWalletProvider={() => {}}
        appleWalletConfig={{ enabled: false, requiresAuthentication: false }}
      />
    </I18nProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ProgramReviewStep — internal name', () => {
  it('shows the internal name row when set', () => {
    renderReview({ ...FORM, internal_name: 'Campaña Navidad Quito' });
    expect(screen.getByTestId('review-internal-name').textContent).toBe('Campaña Navidad Quito');
  });

  it('hides the row when the internal name is empty', () => {
    renderReview({ ...FORM, internal_name: '' });
    expect(screen.queryByTestId('review-internal-name')).toBeNull();
    expect(screen.queryByText('Nombre interno')).toBeNull();
  });

  it('does not alter the CPN-05 card-type display name', () => {
    renderReview({ ...FORM, internal_name: 'Campaña Navidad Quito' });
    // The public name keeps the "Type — Name" convention; the internal name is
    // a separate row and never part of it.
    expect(screen.getByText('Cupón — Cupón Verano')).toBeTruthy();
    expect(screen.getByText('Cupón — Cupón Verano').textContent).not.toContain('Campaña Navidad Quito');
  });
});

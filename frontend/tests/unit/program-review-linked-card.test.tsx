/**
 * Unit tests for the program review step's linked-card row (CPN-03/04).
 *
 * The coupon's linked card is reviewed as one row under the CPN-05
 * "Type — Name" convention, and the raw block keys never leak into the generic
 * metadata list.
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

function renderReview(meta: Record<string, unknown>) {
  render(
    <I18nProvider>
      <ProgramReviewStep
        form={FORM}
        meta={meta}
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

describe('ProgramReviewStep — linked card (CPN-03/04)', () => {
  it('shows the linked card as "Type — Custom Name"', () => {
    renderReview({
      linked_card_id: 'id-vip',
      linked_card_name: 'Cliente VIP',
      linked_card_type: 'vip_membership',
    });
    const row = screen.getByTestId('review-linked-card');
    expect(row.textContent).toBe('Membresía VIP — Cliente VIP');
  });

  it('hides the row and shows no raw keys without a linked card', () => {
    renderReview({ discount_value: 10 });
    expect(screen.queryByTestId('review-linked-card')).toBeNull();
    expect(screen.queryByText('linked_card_id')).toBeNull();
    expect(screen.queryByText('linked card id')).toBeNull();
    expect(screen.queryByText('linked_card_name')).toBeNull();
  });

  it('does not render the raw block keys in the metadata list', () => {
    renderReview({
      discount_value: 10,
      linked_card_id: 'id-vip',
      linked_card_name: 'Cliente VIP',
      linked_card_type: 'vip_membership',
    });
    expect(screen.queryByText('linked_card_id')).toBeNull();
    expect(screen.queryByText('linked_card_name')).toBeNull();
    expect(screen.queryByText('linked_card_type')).toBeNull();
    // The unrelated key still renders through its label.
    expect(screen.queryByText('Valor del descuento')).not.toBeNull();
  });
});

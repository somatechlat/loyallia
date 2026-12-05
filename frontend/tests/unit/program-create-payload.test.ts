/**
 * Unit tests for the shared program-create payload builder used by the
 * wizard's full submit and the "save as draft" path.
 */
import { describe, it, expect } from 'vitest';
import { buildProgramCreatePayload, type ProgramCreateForm } from '@/components/programs/createPayload';
import { createDefaultState } from '@/hooks/useWalletStudio';
import type { ImageAsset, WalletPassStudioState } from '@/components/wallet/types/unified-state';

/** Fake translate fn: known labels resolve to Spanish, everything else echoes. */
const t = (key: string, vars?: Record<string, string | number>): string => {
  if (key === 'programs.new.namePattern') return `${vars?.type} — ${vars?.name}`;
  const labels: Record<string, string> = {
    'portal.cardTypes.coupon': 'Cupón',
    'programs.cardTypes.cashback': 'Cashback',
    'programs.cardTypes.stamp': 'Sellos',
  };
  return labels[key] ?? key;
};

const FORM: ProgramCreateForm = {
  name: 'Cupón Verano',
  internal_name: 'Campaña Interna',
  card_type: 'coupon',
  description: 'Descripción',
  background_color: '#112233',
  text_color: '#ffffff',
  logo_url: '',
  strip_image_url: '',
  icon_url: '',
  barcode_type: 'qr_code',
  locations: [],
};

function designWithImages(images: WalletPassStudioState['images']): WalletPassStudioState {
  const state = createDefaultState();
  return { ...state, images };
}

function asset(url: string): ImageAsset {
  return { url, width: 100, height: 40 };
}

describe('buildProgramCreatePayload', () => {
  it('stores the CPN-05 display name and keeps the typed form fields', () => {
    const { payload, displayName } = buildProgramCreatePayload({
      form: FORM,
      meta: { discount_type: 'fixed_amount' },
      walletDesign: createDefaultState(),
      t,
    });
    expect(displayName).toBe('Cupón — Cupón Verano');
    expect(payload.name).toBe('Cupón — Cupón Verano');
    // Typed fields flow through untouched — including the merchant-only label.
    expect(payload.internal_name).toBe('Campaña Interna');
    expect(payload.card_type).toBe('coupon');
    expect(payload.background_color).toBe('#112233');
    expect(payload.barcode_type).toBe('qr_code');
    expect(payload.locations).toEqual([]);
  });

  it('falls back to the stamp type label for unknown card types', () => {
    const { displayName } = buildProgramCreatePayload({
      form: { ...FORM, card_type: 'unknown_type' },
      meta: {},
      walletDesign: createDefaultState(),
      t,
    });
    expect(displayName).toBe('Sellos — Cupón Verano');
  });

  it('strips transient blob/data image URLs but keeps permanent ones', () => {
    const { payload } = buildProgramCreatePayload({
      form: FORM,
      meta: {},
      walletDesign: designWithImages({
        logo: asset('blob:http://localhost/abc'),
        strip: asset('data:image/png;base64,xxxx'),
        icon: asset('https://cdn.example.com/icon.png'),
      }),
      t,
    });
    expect(payload.logo_url).toBe('');
    expect(payload.strip_image_url).toBe('');
    expect(payload.icon_url).toBe('https://cdn.example.com/icon.png');
  });

  it('maps the legacy heroImage alias to the strip field', () => {
    const { payload } = buildProgramCreatePayload({
      form: FORM,
      meta: {},
      walletDesign: designWithImages({ heroImage: asset('/assets/hero.png') }),
      t,
    });
    expect(payload.strip_image_url).toBe('/assets/hero.png');
  });

  it('always persists enrollment form_fields', () => {
    const { payload } = buildProgramCreatePayload({
      form: FORM,
      meta: {},
      walletDesign: createDefaultState(),
      t,
    });
    const metadata = payload.metadata as Record<string, unknown>;
    expect(Array.isArray(metadata.form_fields)).toBe(true);
    expect((metadata.form_fields as unknown[]).length).toBeGreaterThan(0);
  });

  it('keeps existing form_fields and metadata keys, and adds the wallet studio design', () => {
    const customFields = [{ id: 'email' }];
    const { payload } = buildProgramCreatePayload({
      form: FORM,
      meta: { discount_type: 'percentage', form_fields: customFields },
      walletDesign: createDefaultState(),
      t,
    });
    const metadata = payload.metadata as Record<string, unknown>;
    expect(metadata.discount_type).toBe('percentage');
    expect(metadata.form_fields).toBe(customFields);
    expect(metadata.wallet_studio).toBeTruthy();
  });

  it('normalizes cashback credit expiry explicitly', () => {
    const { payload } = buildProgramCreatePayload({
      form: { ...FORM, card_type: 'cashback' },
      meta: { cashback_percentage: 5, credit_expiry_days: 30 },
      walletDesign: createDefaultState(),
      t,
    });
    const metadata = payload.metadata as Record<string, unknown>;
    expect(metadata.credit_expiry_days).toBe(30);
    expect(metadata.credit_expiry_mode).toBeTruthy();
  });

  it('does not add credit-expiry fields to non-cashback payloads', () => {
    const { payload } = buildProgramCreatePayload({
      form: FORM,
      meta: {},
      walletDesign: createDefaultState(),
      t,
    });
    const metadata = payload.metadata as Record<string, unknown>;
    expect(metadata.credit_expiry_mode).toBeUndefined();
    expect(metadata.credit_expiry_days).toBeUndefined();
  });
});

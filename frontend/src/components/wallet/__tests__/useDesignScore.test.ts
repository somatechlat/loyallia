/**
 * Unit tests for useDesignScore hook.
 */

import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDesignScore } from '@/hooks/useDesignScore';
import type { WalletPassStudioState } from '@/components/wallet/types/unified-state';

function makeState(overrides: Partial<WalletPassStudioState> = {}): WalletPassStudioState {
  return {
    version: 2,
    id: 'test-id',
    name: 'Test Pass',
    cardType: 'stamp',
    industry: 'cafe',
    colors: {
      background: '#1A1A1A',
      foreground: '#FFFFFF',
      label: '#AAAAAA',
      accent: '#4F46E5',
    },
    images: {},
    fields: [
      {
        id: 'f1',
        label: 'Sellos',
        value: '5/10',
        fieldGroup: 'primary',
        order: 0,
        showOnApple: true,
        showOnGoogle: true,
        isDynamic: false,
        dataType: 'text',
        appleOptions: {},
        googleOptions: { isPredefined: false },
        notifications: {},
        formatting: { isLink: false },
      },
    ],
    cardTypeConfig: { cardType: 'stamp', stampsRequired: 10, stampIcon: 'coffee', rewardText: 'Café gratis', emptyStampColor: '#333333', filledStampColor: '#4F46E5' },
    barcode: { format: 'QR_CODE', message: 'TEST123', messageEncoding: 'iso-8859-1' },
    backContent: {
      fields: [
        { id: 'b1', label: 'REGLAS DEL PROGRAMA', value: 'Acumula sellos', isLink: false, order: 0 },
        { id: 'b2', label: 'TÉRMINOS Y CONDICIONES', value: 'Válido por 12 meses', isLink: false, order: 1 },
        { id: 'b3', label: 'CONTACTO', value: 'test@example.com', isLink: true, linkUrl: 'mailto:test@example.com', linkType: 'email', order: 2 },
      ],
      links: [
        { id: 'l1', type: 'website', url: 'https://example.com', label: 'Sitio web' },
      ],
      detailImages: [],
    },
    apple: {
      passStyle: 'storeCard',
      description: 'Test',
      sharingProhibited: false,
      suppressStripShine: false,
      locations: [],
      beacons: [],
      appLaunchURL: '',
      associatedStoreIdentifiers: [],
    },
    google: {
      passType: 'LoyaltyClass',
      programName: 'Test',
      hexBackgroundColor: '#1A1A1A',
      reviewStatus: 'UNDER_REVIEW',
    },
    ui: {
      activeTab: 'images',
      platformView: 'both',
      showBack: false,
      zoom: 1,
      isModified: false,
    },
    ...overrides,
  } as WalletPassStudioState;
}

describe('useDesignScore', () => {
  it('returns a score between 0 and 10', () => {
    const state = makeState();
    const { result } = renderHook(() => useDesignScore(state));

    expect(result.current.score).toBeGreaterThanOrEqual(0);
    expect(result.current.score).toBeLessThanOrEqual(10);
    expect(['excelente', 'bueno', 'aceptable', 'necesita_trabajo']).toContain(result.current.level);
  });

  it('penalizes missing logo', () => {
    const state = makeState({ images: {} });
    const { result } = renderHook(() => useDesignScore(state));

    const logoCheck = result.current.checks.find((c) => c.id === 'logo_present');
    expect(logoCheck).toBeDefined();
    expect(logoCheck!.passed).toBe(false);
  });

  it('penalizes a logo below the usable minimum size', () => {
    const state = makeState({
      images: { logo: { url: 'https://example.com/logo.png', width: 100, height: 40 } },
    });
    const { result } = renderHook(() => useDesignScore(state));

    const dimCheck = result.current.checks.find((c) => c.id === 'logo_dimensions');
    expect(dimCheck).toBeDefined();
    expect(dimCheck!.passed).toBe(false);
    expect(dimCheck!.message).toBe('wallet.designScore.messages.logo_too_small');
    expect(dimCheck!.messageParams).toEqual({ width: 100, height: 40 });
  });

  it('passes logo dimensions when logo is large enough', () => {
    const state = makeState({
      images: { logo: { url: 'https://example.com/logo.png', width: 800, height: 800 } },
    });
    const { result } = renderHook(() => useDesignScore(state));

    const dimCheck = result.current.checks.find((c) => c.id === 'logo_dimensions');
    expect(dimCheck!.passed).toBe(true);
  });

  it('accepts a wide logo for Google — no 660px demand', () => {
    const state = makeState({
      images: { logo: { url: 'https://example.com/logo.png', width: 600, height: 190 } },
      ui: { activeTab: 'images', platformView: 'google', showBack: false, showDeviceFrame: true, zoom: 1, isModified: false },
    });
    const { result } = renderHook(() => useDesignScore(state));

    const dimCheck = result.current.checks.find((c) => c.id === 'logo_dimensions');
    expect(dimCheck!.passed).toBe(true);
  });

  it('accepts a modest square logo for Google — no 660px demand', () => {
    const state = makeState({
      images: { logo: { url: 'https://example.com/logo.png', width: 200, height: 200 } },
      ui: { activeTab: 'images', platformView: 'google', showBack: false, showDeviceFrame: true, zoom: 1, isModified: false },
    });
    const { result } = renderHook(() => useDesignScore(state));

    const dimCheck = result.current.checks.find((c) => c.id === 'logo_dimensions');
    expect(dimCheck!.passed).toBe(true);
  });

  it('penalizes poor aspect ratios on images', () => {
    const state = makeState({
      images: {
        strip: { url: 'https://example.com/strip.png', width: 100, height: 100 }, // 1:1, should be 2-5:1
      },
    });
    const { result } = renderHook(() => useDesignScore(state));

    const aspectCheck = result.current.checks.find((c) => c.id === 'image_aspect_ratios');
    expect(aspectCheck).toBeDefined();
    expect(aspectCheck!.passed).toBe(false);
  });

  it('passes aspect ratios when images have correct proportions', () => {
    const state = makeState({
      images: {
        logo: { url: 'https://example.com/logo.png', width: 800, height: 800 },
        strip: { url: 'https://example.com/strip.png', width: 1200, height: 400 },
        heroImage: { url: 'https://example.com/hero.png', width: 1200, height: 600 },
      },
    });
    const { result } = renderHook(() => useDesignScore(state));

    const aspectCheck = result.current.checks.find((c) => c.id === 'image_aspect_ratios');
    expect(aspectCheck!.passed).toBe(true);
  });

  it('checks for terms in back content', () => {
    const stateOk = makeState({
      backContent: {
        fields: [
          { id: 'b1', label: 'REGLAS', value: 'Rules', isLink: false, order: 0 },
          { id: 'b2', label: 'TÉRMINOS Y CONDICIONES', value: 'Terms', isLink: false, order: 1 },
        ],
        links: [],
        detailImages: [],
      },
    });
    const { result: resultOk } = renderHook(() => useDesignScore(stateOk));
    const termsCheck = resultOk.current.checks.find((c) => c.id === 'has_terms');
    expect(termsCheck!.passed).toBe(true);

    const stateBad = makeState({
      backContent: {
        fields: [{ id: 'b1', label: 'INFO', value: 'Info', isLink: false, order: 0 }],
        links: [],
        detailImages: [],
      },
    });
    const { result: resultBad } = renderHook(() => useDesignScore(stateBad));
    const termsCheckBad = resultBad.current.checks.find((c) => c.id === 'has_terms');
    expect(termsCheckBad!.passed).toBe(false);
  });

  it('checks for contact info in back content', () => {
    const stateOk = makeState({
      backContent: {
        fields: [
          { id: 'b1', label: 'CONTACTO', value: 'test@example.com', isLink: false, order: 0 },
        ],
        links: [],
        detailImages: [],
      },
    });
    const { result: resultOk } = renderHook(() => useDesignScore(stateOk));
    const contactCheck = resultOk.current.checks.find((c) => c.id === 'has_contact_info');
    expect(contactCheck!.passed).toBe(true);

    const stateBad = makeState({
      backContent: {
        fields: [{ id: 'b1', label: 'INFO', value: 'Just some text', isLink: false, order: 0 }],
        links: [],
        detailImages: [],
      },
    });
    const { result: resultBad } = renderHook(() => useDesignScore(stateBad));
    const contactCheckBad = resultBad.current.checks.find((c) => c.id === 'has_contact_info');
    expect(contactCheckBad!.passed).toBe(false);
  });

  it('checks for program rules in back content', () => {
    const stateOk = makeState({
      backContent: {
        fields: [
          { id: 'b1', label: 'REGLAS DEL PROGRAMA', value: 'Rules', isLink: false, order: 0 },
        ],
        links: [],
        detailImages: [],
      },
    });
    const { result: resultOk } = renderHook(() => useDesignScore(stateOk));
    const rulesCheck = resultOk.current.checks.find((c) => c.id === 'has_program_rules');
    expect(rulesCheck!.passed).toBe(true);
  });

  it('checks back content length', () => {
    const stateShort = makeState({
      backContent: {
        fields: [{ id: 'b1', label: 'X', value: 'Y', isLink: false, order: 0 }],
        links: [],
        detailImages: [],
      },
    });
    const { result: resultShort } = renderHook(() => useDesignScore(stateShort));
    const lenCheck = resultShort.current.checks.find((c) => c.id === 'back_content_length');
    expect(lenCheck!.passed).toBe(false);

    const stateLong = makeState({
      backContent: {
        fields: [
          { id: 'b1', label: 'REGLAS', value: 'This is a very long value that exceeds fifty characters easily', isLink: false, order: 0 },
        ],
        links: [{ id: 'l1', type: 'website', url: 'https://example.com', label: 'Website' }],
        detailImages: [],
      },
    });
    const { result: resultLong } = renderHook(() => useDesignScore(stateLong));
    const lenCheckLong = resultLong.current.checks.find((c) => c.id === 'back_content_length');
    expect(lenCheckLong!.passed).toBe(true);
  });

  it('checks has_back_fields requires at least 2 fields', () => {
    const stateOne = makeState({
      backContent: {
        fields: [{ id: 'b1', label: 'X', value: 'Y', isLink: false, order: 0 }],
        links: [],
        detailImages: [],
      },
    });
    const { result: resultOne } = renderHook(() => useDesignScore(stateOne));
    const backFieldsCheck = resultOne.current.checks.find((c) => c.id === 'has_back_fields');
    expect(backFieldsCheck!.passed).toBe(false);

    const stateTwo = makeState({
      backContent: {
        fields: [
          { id: 'b1', label: 'A', value: 'B', isLink: false, order: 0 },
          { id: 'b2', label: 'C', value: 'D', isLink: false, order: 1 },
        ],
        links: [],
        detailImages: [],
      },
    });
    const { result: resultTwo } = renderHook(() => useDesignScore(stateTwo));
    const backFieldsCheckTwo = resultTwo.current.checks.find((c) => c.id === 'has_back_fields');
    expect(backFieldsCheckTwo!.passed).toBe(true);
  });

  it('full default state scores reasonably', () => {
    const state = makeState();
    const { result } = renderHook(() => useDesignScore(state));

    // Should have many checks
    expect(result.current.checks.length).toBeGreaterThanOrEqual(14);

    // With logo missing, score should be below 9 but above 5
    expect(result.current.score).toBeGreaterThanOrEqual(5);
    expect(result.current.score).toBeLessThan(9);
  });

  /**
   * Score calibration (FIX F2): a complete basic design must clear "bueno"
   * (≥ 7.0) and an untouched empty design must sit near zero (≤ 2).
   */
  describe('score calibration', () => {
    /** Logo + hero + custom colours + stamp config + barcode + 2 back fields. */
    function makeCompleteBasicState(): WalletPassStudioState {
      return makeState({
        colors: {
          background: '#0F2A1D',
          foreground: '#E9FBF3',
          label: '#B7DCC6',
          accent: '#B45309',
        },
        images: {
          // A wide logo exported from a design tool — Google accepts wide OR
          // square, there is no 660px demand.
          logo: { url: 'https://example.com/logo.png', width: 600, height: 190 },
          heroImage: { url: 'https://example.com/hero.png', width: 1200, height: 480 },
        },
        fields: [],
        cardTypeConfig: {
          cardType: 'stamp',
          stampsRequired: 10,
          rewardDescription: 'Café gratis',
          stampType: 'visit',
          consumptionPerStamp: 1,
          stampExpiry: 'unlimited',
          stampsAtIssue: 0,
          dailyStampLimit: 1,
          birthdayStamps: 0,
          stampShape: 'circle',
          stampIcon: '',
          stampFilledIcon: '',
          stampColor: '#B45309',
          stampGridLayout: '5x2',
        },
        barcode: { format: 'QR_CODE', message: 'AURORA-2026', messageEncoding: 'iso-8859-1' },
        backContent: {
          fields: [
            { id: 'b1', label: 'TÉRMINOS Y CONDICIONES', value: 'Válido por 12 meses desde la activación de la tarjeta.', isLink: false, order: 0 },
            { id: 'b2', label: 'REGLAS DEL PROGRAMA', value: 'Un sello por visita. Canjea tu premio al llegar a 10 sellos.', isLink: false, order: 1 },
          ],
          links: [],
          detailImages: [],
        },
      });
    }

    /** Fresh studio design: seed colours, no images, template back stubs. */
    function makeEmptyState(): WalletPassStudioState {
      return makeState({
        colors: {
          background: '#2B1A10',
          foreground: '#FBF3E4',
          label: 'rgba(251, 243, 228, 0.85)',
          accent: '#F2CD8B',
        },
        images: {},
        fields: [],
        barcode: { format: 'QR_CODE', message: '', messageEncoding: 'iso-8859-1' },
        backContent: {
          // The default back template stubs: present as rows, but empty.
          fields: [
            { id: 'back-rules-stamp', label: '', value: '', isLink: false, order: 0 },
            { id: 'back-terms-stamp', label: '', value: '', isLink: false, order: 0 },
            { id: 'back-contact-stamp', label: '', value: '', isLink: false, order: 0 },
          ],
          links: [],
          detailImages: [],
        },
      });
    }

    it('a complete basic design scores at least 7.0', () => {
      const { result } = renderHook(() => useDesignScore(makeCompleteBasicState()));
      expect(result.current.score).toBeGreaterThanOrEqual(7.0);
    });

    it('an empty design scores at most 2', () => {
      const { result } = renderHook(() => useDesignScore(makeEmptyState()));
      expect(result.current.score).toBeGreaterThanOrEqual(0);
      expect(result.current.score).toBeLessThanOrEqual(2);
    });

    it('does not count empty template stubs as back fields', () => {
      const { result } = renderHook(() => useDesignScore(makeEmptyState()));
      const backFields = result.current.checks.find((c) => c.id === 'has_back_fields');
      expect(backFields!.passed).toBe(false);
    });

    it('awards partial credit for a single real back field', () => {
      const state = makeEmptyState();
      state.backContent.fields = [
        { id: 'b1', label: 'Horario', value: 'Lun a Vie, 9:00–18:00', isLink: false, order: 0 },
      ];
      const { result } = renderHook(() => useDesignScore(state));
      const backFields = result.current.checks.find((c) => c.id === 'has_back_fields');
      expect(backFields!.passed).toBe(false);
      expect(backFields!.earnedFactor).toBe(0.5);
    });

    it('awards partial credit for short-but-present back content', () => {
      const state = makeEmptyState();
      state.backContent.fields = [
        { id: 'b1', label: 'Horario', value: 'Lun a Vie, 9:00–18:00', isLink: false, order: 0 },
      ];
      const { result } = renderHook(() => useDesignScore(state));
      const lenCheck = result.current.checks.find((c) => c.id === 'back_content_length');
      // 7 + 20 chars: some content, but not the full 50+ characters.
      expect(lenCheck!.passed).toBe(false);
      expect(lenCheck!.earnedFactor).toBe(0.5);
    });

    it('a design with no images earns nothing from the aspect check', () => {
      const { result } = renderHook(() => useDesignScore(makeEmptyState()));
      const aspectCheck = result.current.checks.find((c) => c.id === 'image_aspect_ratios');
      // Nothing wrong yet, but nothing to verify either — no free credit.
      expect(aspectCheck!.passed).toBe(true);
      expect(aspectCheck!.earnedFactor).toBe(0);
    });
  });
});

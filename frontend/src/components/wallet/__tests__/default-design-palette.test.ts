/**
 * Default studio design must render at template quality.
 *
 * An uncustomized pass previews as the pure card-type palette (multi-stop
 * gradient face, per-type accents — the approved design directions), not
 * generic black/blue chrome. The studio's working colours are seeded from
 * `getCardPalette(cardType)`, and while they remain untouched the previews
 * omit `studioColors` / `hexBackgroundColor` so both platforms paint the full
 * palette gradient. Once the user customises colours, the explicit flat
 * surface takes over.
 */

import { describe, it, expect } from 'vitest';

import { getCardPalette } from '@/components/wallet/design-system';
import {
  buildWalletDesignFromState,
  resolvePreviewColorChannels,
} from '@/components/wallet/preview-design-builder';
import { makeDefaultStateFor, createDefaultState } from '@/hooks/useWalletStudio';
import { getDefaultCardTypeConfig } from '@/components/wallet/types/card-type-config';
import type { CardType } from '@/components/wallet/types/unified-state';

const CARD_TYPES: CardType[] = [
  'stamp',
  'cashback',
  'coupon',
  'affiliate',
  'discount',
  'gift_certificate',
  'vip_membership',
  'corporate_discount',
  'referral_pass',
  'multipass',
];

describe('makeDefaultStateFor seeds colours from the card-type palette', () => {
  for (const type of CARD_TYPES) {
    it(`${type} default colours match getCardPalette('${type}')`, () => {
      const palette = getCardPalette(type);
      const state = makeDefaultStateFor(type);
      expect(state.colors.background).toBe(palette.base);
      expect(state.colors.foreground).toBe(palette.text);
      expect(state.colors.label).toBe(palette.textMuted);
      expect(state.colors.accent).toBe(palette.accent);
      expect(state.colors.centralBackground).toBe('');
      expect(state.colors.stampAreaBackground).toBe('');
    });
  }

  it('createDefaultState is the stamp palette (no generic black/blue chrome)', () => {
    const palette = getCardPalette('stamp');
    expect(createDefaultState().colors.background).toBe(palette.base);
    expect(createDefaultState().colors.accent).toBe(palette.accent);
  });

  it('an untouched state has no explicit Google background', () => {
    // '' means "no user choice" — the Google surface paints the palette
    // gradient instead of a flat colour.
    expect(makeDefaultStateFor('coupon').google.hexBackgroundColor).toBe('');
  });
});

describe('decoration colour defaults derive from the palette, never hardcoded hex', () => {
  // D1: an untouched design is "pure card-type palette … no generic black/blue
  // chrome". The per-type decoration colours (stamp fill, progress ring, badge,
  // ribbon, id badge, share button, progress bar) follow the same rule as the
  // template presets: `accentFromPalette(paletteKey)`.
  const DECORATION_KEYS: Array<[CardType, string]> = [
    ['stamp', 'stampColor'],
    ['cashback', 'progressRingColor'],
    ['affiliate', 'badgeColor'],
    ['discount', 'progressBarColor'],
    ['gift_certificate', 'ribbonColor'],
    ['corporate_discount', 'idBadgeColor'],
    ['referral_pass', 'shareButtonColor'],
  ];

  for (const [cardType, key] of DECORATION_KEYS) {
    it(`${cardType}.${key} is the ${cardType} palette accent`, () => {
      const cfg = getDefaultCardTypeConfig(cardType) as unknown as Record<string, string>;
      expect(cfg[key]).toBe(getCardPalette(cardType).accent);
    });
  }

  it('no default config carries a hex outside the design system', () => {
    for (const cardType of CARD_TYPES) {
      const cfg = getDefaultCardTypeConfig(cardType) as unknown as Record<string, unknown>;
      for (const [key, value] of Object.entries(cfg)) {
        if (typeof value !== 'string' || !value.startsWith('#')) continue;
        const isPaletteColour = Object.values(getCardPalette(cardType)).includes(value);
        expect(
          isPaletteColour,
          `${cardType}.${key} = ${value} is not a design-system palette colour`
        ).toBe(true);
      }
    }
  });
});

describe('buildWalletDesign renders the palette gradient while untouched', () => {
  it('omits studioColors for a factory-default state', () => {
    const design = buildWalletDesignFromState(makeDefaultStateFor('stamp'));
    expect(design.studioColors).toBeUndefined();
  });

  it('omits hexBackgroundColor for a factory-default state', () => {
    const design = buildWalletDesignFromState(makeDefaultStateFor('stamp'));
    expect(design.google.hexBackgroundColor).toBe('');
  });

  it('emits studioColors once a colour is customised', () => {
    const state = makeDefaultStateFor('stamp');
    state.colors.background = '#123456';
    const design = buildWalletDesignFromState(state);
    expect(design.studioColors).toEqual({
      background: '#123456',
      foreground: state.colors.foreground,
      label: state.colors.label,
      accent: state.colors.accent,
    });
    // Customised surfaces fall back to the explicit flat background on Google.
    expect(design.google.hexBackgroundColor).toBe('#123456');
  });

  it('honours an explicit Google background even when colours are default', () => {
    const state = makeDefaultStateFor('coupon');
    state.google.hexBackgroundColor = '#AABBCC';
    const design = buildWalletDesignFromState(state);
    expect(design.google.hexBackgroundColor).toBe('#AABBCC');
    // The studio palette itself is still untouched → Apple paints the gradient.
    expect(design.studioColors).toBeUndefined();
  });

  it('detects customised accent even with the palette background', () => {
    const state = makeDefaultStateFor('vip_membership');
    state.colors.accent = '#FF0000';
    const design = buildWalletDesignFromState(state);
    expect(design.studioColors?.accent).toBe('#FF0000');
  });
});

describe('resolvePreviewColorChannels — the shared builder contract', () => {
  it('untouched seed: no studioColors, no Google surface colour', () => {
    const state = makeDefaultStateFor('coupon');
    const channels = resolvePreviewColorChannels(
      state.colors,
      state.cardType,
      state.google.hexBackgroundColor,
    );
    expect(channels.studioColors).toBeUndefined();
    expect(channels.googleHexBackground).toBe('');
  });

  it('customised colour: flat surface on both channels', () => {
    const state = makeDefaultStateFor('coupon');
    state.colors.background = '#224466';
    const channels = resolvePreviewColorChannels(
      state.colors,
      state.cardType,
      state.google.hexBackgroundColor,
    );
    expect(channels.studioColors?.background).toBe('#224466');
    expect(channels.googleHexBackground).toBe('#224466');
  });

  it('explicit Google background wins without touching the Apple face', () => {
    const state = makeDefaultStateFor('discount');
    state.google.hexBackgroundColor = '#00FF00';
    const channels = resolvePreviewColorChannels(
      state.colors,
      state.cardType,
      state.google.hexBackgroundColor,
    );
    expect(channels.studioColors).toBeUndefined();
    expect(channels.googleHexBackground).toBe('#00FF00');
  });

  it('decoration channels never affect the face decision', () => {
    const state = makeDefaultStateFor('stamp');
    state.colors.stampAreaBackground = '#123456';
    const channels = resolvePreviewColorChannels(
      state.colors,
      state.cardType,
      state.google.hexBackgroundColor,
    );
    expect(channels.studioColors).toBeUndefined();
    expect(channels.googleHexBackground).toBe('');
  });
});

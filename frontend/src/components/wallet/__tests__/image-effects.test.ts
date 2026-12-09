/**
 * Wallet image effects — CSS/JS mirror of the backend Pillow pipeline.
 *
 * These tests pin the shared constants and math to the binding spec
 * (docs/08-references/wallet-platform-surfaces-and-image-effects.md §2) so
 * the preview mirror can never drift from the baked pixels:
 * backend/apps/customers/pass_engine/image_effects.py pins the same numbers.
 */

import { describe, it, expect } from 'vitest';

import {
  STRIP_FADE_RATIO,
  HERO_FADE_RATIO,
  SCRIM_TOP_FRAC,
  SCRIM_A_MAX,
  SCRIM_DARKEN,
  GLASS_CONTRAST_THRESHOLD,
  GLASS_PLATE_ON_DARK,
  GLASS_PLATE_ON_LIGHT,
  DETAIL_BORDER_ON_DARK,
  STRIP_TOP_HIGHLIGHT,
  contrastRatio,
  darkenOverlayCss,
  detailChromeCss,
  glassPlateCss,
  heroFadeCss,
  hexToRgba,
  isDarkFace,
  needsGlassPlate,
  parseHexColor,
  relativeLuminance,
  scrimOverlayCss,
  stripFadeMaskCss,
  stripTopHighlightCss,
} from '@/components/wallet/image-effects';

describe('image-effects constants match the spec', () => {
  it('fades: strip 22%, hero 18%', () => {
    expect(STRIP_FADE_RATIO).toBe(0.22);
    expect(HERO_FADE_RATIO).toBe(0.18);
  });

  it('scrim: ramps from 40% height to a_max 0.85', () => {
    expect(SCRIM_TOP_FRAC).toBe(0.4);
    expect(SCRIM_A_MAX).toBe(0.85);
  });

  it('darken pass is 0.25', () => {
    expect(SCRIM_DARKEN).toBe(0.25);
  });

  it('glass plate: 4.5:1 threshold and spec colours', () => {
    expect(GLASS_CONTRAST_THRESHOLD).toBe(4.5);
    expect(GLASS_PLATE_ON_DARK).toBe('rgba(255, 255, 255, 0.86)');
    expect(GLASS_PLATE_ON_LIGHT).toBe('rgba(0, 0, 0, 0.06)');
  });

  it('detail border and strip highlight match the spec', () => {
    expect(DETAIL_BORDER_ON_DARK).toBe('rgba(255, 255, 255, 0.14)');
    expect(STRIP_TOP_HIGHLIGHT).toBe('rgba(255, 255, 255, 0.12)');
  });
});

describe('CSS mirrors', () => {
  it('strip mask fades from 78% to transparent (baked 22% bottom fade)', () => {
    const css = stripFadeMaskCss();
    expect(css.maskImage).toBe('linear-gradient(to bottom, #000 78%, transparent 100%)');
    expect(css.WebkitMaskImage).toBe(css.maskImage);
  });

  it('background scrim mirrors apply_scrim exactly', () => {
    expect(scrimOverlayCss('#112233')).toBe(
      'linear-gradient(to bottom, rgba(17, 34, 51, 0) 40%, rgba(17, 34, 51, 0.85) 100%)',
    );
  });

  it('hero fades to the face colour over the bottom 18%', () => {
    expect(heroFadeCss('#AABBCC')).toBe('linear-gradient(to bottom, transparent 82%, #AABBCC 100%)');
  });

  it('darken pass is a flat 0.25 black overlay', () => {
    expect(darkenOverlayCss().background).toBe('rgba(0, 0, 0, 0.25)');
  });

  it('strip top highlight is the spec 1px colour', () => {
    expect(stripTopHighlightCss().background).toBe('rgba(255, 255, 255, 0.12)');
  });

  it('glass plate picks light on dark faces, subtle dark on light faces', () => {
    expect(glassPlateCss(true)).toEqual({ background: 'rgba(255, 255, 255, 0.86)', borderRadius: '12px' });
    expect(glassPlateCss(false)).toEqual({ background: 'rgba(0, 0, 0, 0.06)', borderRadius: '12px' });
  });

  it('detail chrome rounds 12px and borders dark faces only', () => {
    expect(detailChromeCss(true)).toEqual({
      borderRadius: '12px',
      border: '1px solid rgba(255, 255, 255, 0.14)',
    });
    expect(detailChromeCss(false)).toEqual({ borderRadius: '12px', border: 'none' });
  });
});

describe('luminance and contrast math (WCAG 2.1)', () => {
  it('parses hex in both forms, and rejects bare hex (backend parity)', () => {
    expect(parseHexColor('#112233')).toEqual([17, 34, 51]);
    expect(parseHexColor('#abc')).toEqual([170, 187, 204]);
    expect(parseHexColor('bad')).toBeNull();
    expect(parseHexColor('nope')).toBeNull();
  });

  it('white is 1, black is 0', () => {
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5);
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance([255, 255, 255])).toBeCloseTo(1, 5);
  });

  it('black-vs-white contrast is 21:1', () => {
    expect(contrastRatio(1, 0)).toBeCloseTo(21, 5);
    expect(contrastRatio(0, 1)).toBeCloseTo(21, 5);
  });

  it('needsGlassPlate triggers below 4.5:1, stays off above', () => {
    // Near-identical luminance → low contrast → plate.
    expect(needsGlassPlate(relativeLuminance('#777777'), '#787878')).toBe(true);
    // White mark on a dark face → high contrast → no plate.
    expect(needsGlassPlate(relativeLuminance('#FFFFFF'), '#0A0F1C')).toBe(false);
  });

  it('isDarkFace follows face luminance', () => {
    expect(isDarkFace('#0A0F1C')).toBe(true);
    expect(isDarkFace('#FFFFFF')).toBe(false);
  });

  it('hexToRgba emits rgba() with the requested alpha', () => {
    expect(hexToRgba('#112233', 0.85)).toBe('rgba(17, 34, 51, 0.85)');
    expect(hexToRgba('not-a-color', 0.5)).toBe('rgba(0, 0, 0, 0.5)');
  });
});

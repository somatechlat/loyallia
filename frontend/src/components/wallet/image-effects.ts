/**
 * Wallet image effects — CSS/JS mirror of the backend Pillow pipeline.
 *
 * Single source of truth:
 * `docs/08-references/wallet-platform-surfaces-and-image-effects.md` §2.
 *
 * The backend bakes these effects into the image bytes at build time
 * (`backend/apps/customers/pass_engine/image_effects.py`); the studio
 * previews replicate the identical math as CSS/JS so what the studio shows
 * is what the pass shows. Every constant here must stay in lockstep with the
 * backend module — the tests on both sides pin the same numbers.
 */

/** Strip bottom fade to transparency over 22% of height (mask starts at 78%). */
export const STRIP_FADE_RATIO = 0.22;

/** Google hero bottom fade to the face colour over 18% of height (starts at 82%). */
export const HERO_FADE_RATIO = 0.18;

/** Background scrim ramps from 40% height to the bottom… */
export const SCRIM_TOP_FRAC = 0.4;

/** …reaching the face colour at `SCRIM_A_MAX` alpha. */
export const SCRIM_A_MAX = 0.85;

/** Global darken pass over a background whose image has front text on it. */
export const SCRIM_DARKEN = 0.25;

/** Logo glass plate triggers below this effective contrast against the face. */
export const GLASS_CONTRAST_THRESHOLD = 4.5;

/** Glass plate geometry/colours (spec §2.1, logo role). */
export const GLASS_PLATE_RADIUS_PX = 12;
export const GLASS_PLATE_ON_DARK = 'rgba(255, 255, 255, 0.86)';
export const GLASS_PLATE_ON_LIGHT = 'rgba(0, 0, 0, 0.06)';

/** Detail/thumbnail chrome (spec §2.1, detail role). */
export const DETAIL_RADIUS_PX = 12;
export const DETAIL_BORDER_ON_DARK = 'rgba(255, 255, 255, 0.14)';
export const DETAIL_BORDER_PX = 1;

/** Strip 1px top highlight (spec §2.1, strip role). */
export const STRIP_TOP_HIGHLIGHT = 'rgba(255, 255, 255, 0.12)';

/** Logo safe-square margin (spec §2.1, logo role). */
export const LOGO_SAFE_MARGIN = 0.1;

export type RGB = [number, number, number];

/**
 * Parse "#RGB" / "#RRGGBB" (optionally with alpha) into 0-255 channels.
 * Returns null for anything unparsable — mirrors
 * `image_effects.parse_hex_colour`, which also requires the "#".
 */
export function parseHexColor(hex: string): RGB | null {
  const raw = (hex || '').trim();
  const match = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.exec(raw);
  if (!match) return null;
  let body = match[1] as string;
  if (body.length <= 4) {
    body = body
      .slice(0, 3)
      .split('')
      .map((c) => c + c)
      .join('');
  } else {
    body = body.slice(0, 6);
  }
  return [
    parseInt(body.slice(0, 2), 16),
    parseInt(body.slice(2, 4), 16),
    parseInt(body.slice(4, 6), 16),
  ];
}

function linearizeChannel(channel255: number): number {
  const c = channel255 / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/**
 * WCAG 2.1 relative luminance: linearize each sRGB channel, then
 * L = 0.2126·R + 0.7152·G + 0.0722·B. Accepts a hex string or raw channels.
 * Mirrors `image_effects.relative_luminance` exactly.
 */
export function relativeLuminance(color: string | RGB): number {
  const rgb = typeof color === 'string' ? parseHexColor(color) : color;
  if (!rgb) return 0;
  return 0.2126 * linearizeChannel(rgb[0]) + 0.7152 * linearizeChannel(rgb[1]) + 0.0722 * linearizeChannel(rgb[2]);
}

/**
 * WCAG contrast ratio between two relative luminances:
 * (max + 0.05) / (min + 0.05).
 */
export function contrastRatio(l1: number, l2: number): number {
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The glass-plate decision (spec §2.1, logo role): a logo whose effective
 * (mean opaque-pixel) luminance contrasts less than 4.5:1 with the card face
 * gets a glass plate behind it — the brand mark itself is never recoloured.
 * Mirrors `image_effects.needs_glass_plate` exactly.
 */
export function needsGlassPlate(logoLuminance: number, faceColor: string): boolean {
  return contrastRatio(logoLuminance, relativeLuminance(faceColor)) < GLASS_CONTRAST_THRESHOLD;
}

/** Dark faces take the light plate; light faces the subtle dark plate. */
export function isDarkFace(faceColor: string): boolean {
  return relativeLuminance(faceColor) < 0.5;
}

/** CSS for the glass plate behind a low-contrast logo. */
export function glassPlateCss(darkFace: boolean): { background: string; borderRadius: string } {
  return {
    background: darkFace ? GLASS_PLATE_ON_DARK : GLASS_PLATE_ON_LIGHT,
    borderRadius: `${GLASS_PLATE_RADIUS_PX}px`,
  };
}

/** CSS mirror of the baked detail/thumbnail treatment (rounded alpha + border). */
export function detailChromeCss(darkFace: boolean): { borderRadius: string; border: string } {
  return {
    borderRadius: `${DETAIL_RADIUS_PX}px`,
    border: darkFace ? `${DETAIL_BORDER_PX}px solid ${DETAIL_BORDER_ON_DARK}` : 'none',
  };
}

/**
 * Strip bottom fade — the CSS mirror of the baked alpha fade
 * (`out_alpha(y)` over the bottom 22%): mask the image to transparency from
 * 78% height down.
 */
export function stripFadeMaskCss(): Record<string, string> {
  const start = ((1 - STRIP_FADE_RATIO) * 100).toFixed(0);
  const mask = `linear-gradient(to bottom, #000 ${start}%, transparent 100%)`;
  return {
    WebkitMaskImage: mask,
    maskImage: mask,
    WebkitMaskSize: '100% 100%',
    maskSize: '100% 100%',
  };
}

/** Strip 1px top highlight overlay. */
export function stripTopHighlightCss(): { background: string } {
  return { background: STRIP_TOP_HIGHLIGHT };
}

/**
 * Background scrim — the CSS mirror of `apply_scrim`:
 * `linear-gradient(to bottom, rgba(FACE,0) 40%, rgba(FACE,0.85) 100%)`.
 */
export function scrimOverlayCss(faceColor: string): string {
  const top = (SCRIM_TOP_FRAC * 100).toFixed(0);
  return `linear-gradient(to bottom, ${hexToRgba(faceColor, 0)} ${top}%, ${hexToRgba(faceColor, SCRIM_A_MAX)} 100%)`;
}

/** Global darken pass over a background that carries front text. */
export function darkenOverlayCss(): { background: string } {
  return { background: `rgba(0, 0, 0, ${SCRIM_DARKEN})` };
}

/**
 * Google hero bottom fade — the CSS mirror of the baked fade to
 * `hexBackgroundColor` over the bottom 18%.
 */
export function heroFadeCss(faceColor: string): string {
  const start = ((1 - HERO_FADE_RATIO) * 100).toFixed(0);
  return `linear-gradient(to bottom, transparent ${start}%, ${faceColor} 100%)`;
}

/** "#RGB"/"#RRGGBB" (+ optional alpha) to `rgba(r, g, b, a)`. */
export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexColor(hex);
  if (!rgb) return `rgba(0, 0, 0, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

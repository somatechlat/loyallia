/**
 * Non-destructive crop/transform styles for ImageAsset previews.
 *
 * Mirrors the semantics of ImageCropEditor: CSS transform + transform-origin
 * on the image (or its wrapper). Offsets are fractions of the render box and
 * translate via percentages (relative to the img element, which fills the
 * box), so the crop is resolution-independent. The export bakes the same
 * composite — `translate(t) scale(±zoom) rotate(θ)` about the centre — in
 * `pass_engine/image_effects.apply_image_crop` (parity formula, §2).
 */

import type { CSSProperties } from 'react';
import type { ImageAsset } from '@/components/wallet/types/unified-state';

export type ImageCrop = NonNullable<ImageAsset['crop']>;

const DEFAULT_CROP: ImageCrop = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  rotate: 0,
  flipH: false,
  flipV: false,
};

/**
 * Map an ImageAsset crop to CSS transform styles.
 * Empty object when there is no crop (render stays plain object-cover).
 */
export function applyCropStyle(asset?: ImageAsset | { crop?: ImageCrop }): CSSProperties {
  const crop = asset?.crop;
  if (!crop) return {};

  const {
    zoom = DEFAULT_CROP.zoom,
    offsetX = DEFAULT_CROP.offsetX,
    offsetY = DEFAULT_CROP.offsetY,
    rotate = DEFAULT_CROP.rotate,
    flipH = DEFAULT_CROP.flipH,
    flipV = DEFAULT_CROP.flipV,
  } = crop;

  const scaleX = zoom * (flipH ? -1 : 1);
  const scaleY = zoom * (flipV ? -1 : 1);
  // Percentage translate is relative to the element (= the box): fractions of
  // the box render identically at every size. Rounded to 4 decimals to keep
  // the CSS deterministic (0.12 * 100 is 12.000000000000002 in IEEE-754).
  const pct = (v: number) => Number((v * 100).toFixed(4));

  return {
    transform: `translate(${pct(offsetX)}%, ${pct(offsetY)}%) scale(${scaleX}, ${scaleY}) rotate(${rotate}deg)`,
    transformOrigin: 'center center',
  };
}

/**
 * Same as applyCropStyle but takes the crop object directly.
 */
export function cropToStyle(crop?: ImageCrop): CSSProperties {
  return applyCropStyle(crop ? { crop } : undefined);
}

/**
 * Real stamp glyphs for wallet card progress grids.
 *
 * Filled / empty slots come from `progressSlots()` in the wallet design system.
 * Never render block characters (`█`/`░`) for stamp progress.
 */

import React from 'react';
import { progressSlots } from '@/components/wallet/design-system';
import { IconRenderer } from '@/components/wallet/IconRenderer';
import { cropToStyle, type ImageCrop } from '@/components/wallet/utils/crop-style';

export type StampShape = 'circle' | 'square' | 'star' | 'heart' | 'diamond' | 'hexagon';

/**
 * One stamp-slot glyph override: an IconRenderer id or a custom PNG URL with
 * its non-destructive crop (client B.7.2 — "subir su propio diseño de sello").
 */
export interface StampGlyph {
  icon: string;
  crop?: ImageCrop;
}

/** Outline paths in a 24×24 viewBox. */
const SHAPE_PATHS: Record<StampShape, string> = {
  circle: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
  square: 'M4 4h16v16H4z',
  star: 'M12 2.6l2.9 5.88 6.5.95-4.7 4.58 1.1 6.46L12 17.4l-5.8 3.07 1.1-6.46-4.7-4.58 6.5-.95L12 2.6z',
  heart: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
  diamond: 'M12 2l10 10-10 10L2 12z',
  hexagon: 'M21 16.5l-9 5.2-9-5.2v-9l9-5.2 9 5.2z',
};

export interface StampIconProps {
  shape?: StampShape;
  /** True renders the collected / punched stamp. */
  filled?: boolean;
  /** Accent for filled slots (design-system `palette.accent`). */
  filledColor: string;
  /** Soft accent for empty slots (design-system `palette.accentSoft`). */
  emptyColor: string;
  className?: string;
  /** Slot position (1-based) — rendered inside empty rings, mockup anatomy. */
  number?: number;
  /**
   * Colour for the slot number inside empty rings. Falls back to
   * `filledColor` (the historic channel) so untouched designs are unchanged.
   */
  numberColor?: string;
}

/**
 * @description One stamp slot — filled or empty — as a real SVG glyph.
 * Filled slots are solid accent discs with a bold white check; empty slots are
 * numbered rings (approved mockup anatomy).
 */
export function StampIcon({
  shape = 'circle',
  filled = false,
  filledColor,
  emptyColor,
  className = 'w-6 h-6',
  number,
  numberColor,
}: StampIconProps) {
  const path = SHAPE_PATHS[shape] ?? SHAPE_PATHS.circle;
  const color = filled ? filledColor : emptyColor;
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={path}
        fill={filled ? color : 'none'}
        stroke={filled ? color : emptyColor}
        strokeWidth={filled ? 2 : 2.2}
        strokeLinejoin="round"
      />
      {filled && (
        <path
          d="M7.8 12.3l2.6 2.6L16.4 8.7"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={2.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {!filled && number != null && (
        <text
          x="12"
          y="12"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="9"
          fontWeight="700"
          fill={numberColor ?? filledColor}
          opacity={0.75}
        >
          {number}
        </text>
      )}
    </svg>
  );
}

export interface StampProgressGridProps {
  filled: number;
  total: number;
  shape?: StampShape;
  filledColor: string;
  emptyColor: string;
  className?: string;
  /** Accessible description of the stamp progress. */
  label: string;
  /** Colour for the slot numbers in empty rings (falls back to `filledColor`). */
  numberColor?: string;
  /** Glyph override for empty slots (icon-library id or custom PNG URL). */
  emptyGlyph?: StampGlyph;
  /** Glyph override for filled slots (icon-library id or custom PNG URL). */
  filledGlyph?: StampGlyph;
  /**
   * Column count from the configured `stampGridLayout` (e.g. `5x2` → 5).
   * Rows grow to keep every slot visible. When omitted the grid wraps
   * naturally (the legacy behaviour).
   */
  columns?: number;
}

/**
 * @description Stamp / progress bar built from `progressSlots(filled, total)`.
 * Slot glyphs default to the shape SVG; `emptyGlyph`/`filledGlyph` replace
 * them with icon-library icons or the merchant's own cropped PNG design.
 */
export function StampProgressGrid({
  filled,
  total,
  shape = 'circle',
  filledColor,
  emptyColor,
  className = '',
  label,
  numberColor,
  emptyGlyph,
  filledGlyph,
  columns,
}: StampProgressGridProps) {
  const slots = progressSlots(filled, total);
  return (
    <div
      role="img"
      aria-label={label}
      data-testid="stamp-progress-grid"
      data-columns={columns ?? undefined}
      className={
        columns
          ? `grid items-center justify-items-center gap-2 ${className}`
          : `flex flex-wrap items-center justify-center gap-2 ${className}`
      }
      style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
    >
      {slots.map((slot, i) => {
        const glyph = slot === 'filled' ? filledGlyph : emptyGlyph;
        if (glyph?.icon) {
          return (
            <IconRenderer
              key={i}
              iconId={glyph.icon}
              outline={slot !== 'filled'}
              className="w-6 h-6"
              style={{ color: slot === 'filled' ? filledColor : emptyColor, ...cropToStyle(glyph.crop) }}
            />
          );
        }
        return (
          <StampIcon
            key={i}
            shape={shape}
            filled={slot === 'filled'}
            filledColor={filledColor}
            emptyColor={emptyColor}
            className="w-6 h-6"
            number={i + 1}
            numberColor={numberColor}
          />
        );
      })}
    </div>
  );
}

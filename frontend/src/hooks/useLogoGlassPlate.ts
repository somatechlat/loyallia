'use client';

/**
 * Decides whether a logo needs the spec's glass plate in the preview, using
 * the identical math as the backend bake
 * (`backend/apps/customers/pass_engine/image_effects.py`): mean WCAG relative
 * luminance of the logo's opaque pixels (alpha >= 128) contrasted against the
 * card face; below 4.5:1 the plate is shown.
 *
 * Sampling happens once per (src, face) on a downscaled canvas. When canvas
 * pixel access is unavailable (jsdom, tainted canvas) the hook returns null
 * and callers render without the plate.
 */

import { useEffect, useState } from 'react';

import { needsGlassPlate, relativeLuminance } from '@/components/wallet/image-effects';

const SAMPLE = 32;
const OPAQUE_ALPHA = 128;

export function useLogoGlassPlate(src: string | null | undefined, faceColor: string): boolean | null {
  const [plate, setPlate] = useState<boolean | null>(null);

  useEffect(() => {
    if (!src || typeof Image === 'undefined') {
      setPlate(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = SAMPLE;
        canvas.height = SAMPLE;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setPlate(null);
          return;
        }
        ctx.clearRect(0, 0, SAMPLE, SAMPLE);
        ctx.drawImage(img, 0, 0, SAMPLE, SAMPLE);
        const data = ctx.getImageData(0, 0, SAMPLE, SAMPLE).data;
        let sum = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if ((data[i + 3] ?? 0) < OPAQUE_ALPHA) continue;
          sum += relativeLuminance([data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0]);
          count += 1;
        }
        if (count === 0) {
          setPlate(null);
          return;
        }
        setPlate(needsGlassPlate(sum / count, faceColor));
      } catch {
        setPlate(null);
      }
    };
    img.onerror = () => {
      if (!cancelled) setPlate(null);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src, faceColor]);

  return plate;
}

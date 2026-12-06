/**
 * StampProgressGrid glyph overrides (B.7.2 custom stamp designs).
 *
 * Icon-library ids and custom PNG URLs replace the shape SVG per slot state;
 * with no glyph configured the shape SVG renders as before.
 */
import { describe, it, expect, afterEach } from 'vitest';
import React from 'react';
import { render, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { StampProgressGrid } from '@/components/ui/StampIcons';

function renderGrid(props: Partial<React.ComponentProps<typeof StampProgressGrid>> = {}) {
  return render(
    <I18nProvider>
      <StampProgressGrid
        filled={1}
        total={3}
        filledColor="#3B82F6"
        emptyColor="#93C5FD"
        label="Stamps 1/3"
        {...props}
      />
    </I18nProvider>,
  );
}

afterEach(cleanup);

describe('StampProgressGrid custom glyphs', () => {
  it('renders shape SVGs when no glyph override is configured', () => {
    const { container } = renderGrid();
    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(container.querySelectorAll('svg')).toHaveLength(3);
  });

  it('renders custom PNG URLs per slot state with the crop applied', () => {
    const { container } = renderGrid({
      emptyGlyph: { icon: 'https://cdn.example.com/empty.png' },
      filledGlyph: {
        icon: 'https://cdn.example.com/filled.png',
        crop: { zoom: 1, offsetX: 4, offsetY: -2, rotate: 0, flipH: false, flipV: false },
      },
    });
    const imgs = Array.from(container.querySelectorAll('img'));
    expect(imgs).toHaveLength(3);
    // filled=1 → one filled glyph, two empty glyphs.
    expect(imgs.filter((img) => img.getAttribute('src') === 'https://cdn.example.com/filled.png')).toHaveLength(1);
    expect(imgs.filter((img) => img.getAttribute('src') === 'https://cdn.example.com/empty.png')).toHaveLength(2);
    const filledImg = imgs.find((img) => img.getAttribute('src') === 'https://cdn.example.com/filled.png');
    expect(filledImg?.style.transform).toContain('translate');
  });

  it('renders icon-library ids as SVG glyphs', () => {
    const { container } = renderGrid({
      emptyGlyph: { icon: 'coffee' },
      filledGlyph: { icon: 'coffee' },
    });
    // No <img> — the icon library resolves to SVG motifs.
    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(3);
  });

  it('falls back to shapes for the state without a glyph', () => {
    const { container } = renderGrid({
      filledGlyph: { icon: 'https://cdn.example.com/filled.png' },
    });
    const imgs = container.querySelectorAll('img');
    expect(imgs).toHaveLength(1);
    // Two empty slots keep the shape SVG.
    expect(container.querySelectorAll('svg')).toHaveLength(2);
  });
});

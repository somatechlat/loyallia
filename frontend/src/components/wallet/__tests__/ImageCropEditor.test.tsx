/**
 * Unit tests for ImageCropEditor — zoom, move, flip, rotate, reset.
 */

import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { ImageCropEditor, type CropState } from '@/components/wallet/studio/ImageCropEditor';

function renderEditor(props: Partial<React.ComponentProps<typeof ImageCropEditor>> = {}) {
  const onChange = vi.fn();
  const utils = render(
    <I18nProvider>
      <ImageCropEditor imageUrl="https://example.com/a.png" onChange={onChange} {...props} />
    </I18nProvider>
  );
  return { onChange, ...utils };
}

function lastCrop(onChange: ReturnType<typeof vi.fn>): CropState {
  return onChange.mock.calls[onChange.mock.calls.length - 1]![0] as CropState;
}

/** jsdom has no layout: give the crop box real dimensions for pan maths. */
function stubBox(el: HTMLElement, width: number, height: number) {
  el.getBoundingClientRect = () =>
    ({ width, height, x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, toJSON: () => ({}) }) as DOMRect;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ImageCropEditor', () => {
  it('renders every crop control', () => {
    renderEditor();
    for (const id of [
      'crop-preview',
      'crop-zoom-in',
      'crop-zoom-out',
      'crop-move-left',
      'crop-move-right',
      'crop-move-up',
      'crop-move-down',
      'crop-flip-h',
      'crop-flip-v',
      'crop-rotate-cw',
      'crop-rotate-ccw',
      'crop-reset',
    ]) {
      expect(screen.getByTestId(id)).toBeDefined();
    }
  });

  it('zooms in and out by 10% steps', () => {
    const { onChange } = renderEditor();
    fireEvent.click(screen.getByTestId('crop-zoom-in'));
    expect(lastCrop(onChange).zoom).toBeCloseTo(1.1);
    fireEvent.click(screen.getByTestId('crop-zoom-out'));
    expect(lastCrop(onChange).zoom).toBeCloseTo(1);
  });

  it('does not zoom past 300%', () => {
    const { onChange } = renderEditor({ initialState: { zoom: 3 } });
    fireEvent.click(screen.getByTestId('crop-zoom-in'));
    expect(lastCrop(onChange).zoom).toBe(3);
  });

  it('does not zoom below 50%', () => {
    const { onChange } = renderEditor({ initialState: { zoom: 0.5 } });
    fireEvent.click(screen.getByTestId('crop-zoom-out'));
    expect(lastCrop(onChange).zoom).toBe(0.5);
  });

  it('moves the crop offset by 2%-of-box steps (resolution independent)', () => {
    const { onChange } = renderEditor();
    fireEvent.click(screen.getByTestId('crop-move-right'));
    expect(lastCrop(onChange)).toMatchObject({ offsetX: 0.02, offsetY: 0 });
    fireEvent.click(screen.getByTestId('crop-move-down'));
    expect(lastCrop(onChange)).toMatchObject({ offsetX: 0.02, offsetY: 0.02 });
  });

  it('toggles flips and rotates by 90 degrees', () => {
    const { onChange } = renderEditor();
    fireEvent.click(screen.getByTestId('crop-flip-h'));
    expect(lastCrop(onChange).flipH).toBe(true);
    fireEvent.click(screen.getByTestId('crop-rotate-cw'));
    expect(lastCrop(onChange).rotate).toBe(90);
    fireEvent.click(screen.getByTestId('crop-rotate-ccw'));
    expect(lastCrop(onChange).rotate).toBe(0);
  });

  it('resets to defaults', () => {
    const onChange = vi.fn();
    renderEditor({ onChange, initialState: { zoom: 2, offsetX: 40, flipH: true, rotate: 90 } });
    fireEvent.click(screen.getByTestId('crop-reset'));
    expect(lastCrop(onChange)).toEqual({
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotate: 0,
      flipH: false,
      flipV: false,
    });
  });

  it('shows the per-slot dimension guide on the overlay when provided (CROP-02)', () => {
    renderEditor({ dimensionGuide: '1024 × 1024 px · PNG · máx. 2 MB' });
    expect(screen.getByTestId('crop-dimension-guide').textContent).toContain('1024 × 1024 px');
  });

  it('omits the dimension guide when no slot requirements are given', () => {
    renderEditor();
    expect(screen.queryByTestId('crop-dimension-guide')).toBeNull();
  });

  it('pans the crop by dragging with the mouse (deltas normalise to box fractions)', () => {
    const { onChange } = renderEditor();
    stubBox(screen.getByTestId('crop-preview'), 300, 150);
    fireEvent.mouseDown(screen.getByTestId('crop-preview'), { clientX: 100, clientY: 50 });
    fireEvent.mouseMove(window, { clientX: 130, clientY: 60 });
    expect(lastCrop(onChange)).toMatchObject({ offsetX: 0.1, offsetY: 1 / 15 });
    fireEvent.mouseUp(window);
    fireEvent.mouseMove(window, { clientX: 200, clientY: 60 });
    expect(lastCrop(onChange)).toMatchObject({ offsetX: 0.1, offsetY: 1 / 15 });
  });

  it('pans the crop by dragging with touch (mobile, CROP-01)', () => {
    const { onChange } = renderEditor();
    stubBox(screen.getByTestId('crop-preview'), 300, 150);
    fireEvent.touchStart(screen.getByTestId('crop-preview'), { touches: [{ clientX: 100, clientY: 50 }] });
    fireEvent.touchMove(window, { touches: [{ clientX: 130, clientY: 60 }] });
    expect(lastCrop(onChange)).toMatchObject({ offsetX: 0.1, offsetY: 1 / 15 });
    fireEvent.touchEnd(window);
    fireEvent.touchMove(window, { touches: [{ clientX: 200, clientY: 60 }] });
    expect(lastCrop(onChange)).toMatchObject({ offsetX: 0.1, offsetY: 1 / 15 });
  });
});

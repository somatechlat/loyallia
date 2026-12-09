/**
 * Unit tests for useWalletStudio hook.
 */

import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWalletStudio } from '@/hooks/useWalletStudio';
import { getCardPalette } from '@/components/wallet/design-system';

// The default studio state seeds from the stamp palette (see
// makeDefaultStateFor / getStudioSeedColors) — derive expectations from it
// rather than pinning design constants.
const stampPalette = getCardPalette('stamp');

describe('useWalletStudio', () => {
  it('default state has version 2', () => {
    const { result } = renderHook(() => useWalletStudio());

    expect(result.current.state.version).toBe(2);
  });

  it('default state id is a UUID v4, not pass-Date.now', () => {
    const { result } = renderHook(() => useWalletStudio());

    expect(result.current.state.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
    expect(result.current.state.id).not.toMatch(/^pass-/);
  });

  it('default state uses stamp card type with defaults', () => {
    const { result } = renderHook(() => useWalletStudio());

    expect(result.current.state.cardType).toBe('stamp');
    expect(result.current.state.cardTypeConfig.cardType).toBe('stamp');
    expect((result.current.state.cardTypeConfig as Extract<typeof result.current.state.cardTypeConfig, { cardType: 'stamp' }>).stampsRequired).toBe(10);
  });

  it('updateColors merges partial colors', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateColors({ accent: '#FF0000' });
    });

    expect(result.current.state.colors.accent).toBe('#FF0000');
    expect(result.current.state.colors.background).toBe(stampPalette.base);
    expect(result.current.state.ui.isModified).toBe(true);
  });

  it('updateFields replaces fields', () => {
    const { result } = renderHook(() => useWalletStudio());

    const newFields = [
      {
        id: 'f1',
        label: 'Test',
        value: 'Value',
        fieldGroup: 'header' as const,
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
    ];

    act(() => {
      result.current.updateFields(newFields);
    });

    expect(result.current.state.fields).toHaveLength(1);
    expect(result.current.state.fields[0]!.label).toBe('Test');
    expect(result.current.state.ui.isModified).toBe(true);
  });

  it('updateFields supports functional updater', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateFields((prev) => [
        ...prev,
        {
          id: 'f2',
          label: 'Added',
          value: 'Val',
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
      ]);
    });

    expect(result.current.state.fields).toHaveLength(1);
    expect(result.current.state.fields[0]!.label).toBe('Added');
  });

  it('setCardType updates card type and config', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.setCardType('coupon');
    });

    expect(result.current.state.cardType).toBe('coupon');
    expect(result.current.state.cardTypeConfig.cardType).toBe('coupon');
    expect(result.current.state.apple.passStyle).toBe('coupon');
    expect(result.current.state.google.passType).toBe('OfferClass');
    expect(result.current.state.ui.isModified).toBe(true);
  });

  it('isModified tracks changes', () => {
    const { result } = renderHook(() => useWalletStudio());

    expect(result.current.isModified).toBe(false);

    act(() => {
      result.current.updateColors({ accent: '#00FF00' });
    });

    expect(result.current.isModified).toBe(true);
  });

  it('resetState restores initial state', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateColors({ accent: '#00FF00' });
    });

    expect(result.current.state.colors.accent).toBe('#00FF00');
    expect(result.current.isModified).toBe(true);

    act(() => {
      result.current.resetState();
    });

    expect(result.current.state.colors.accent).toBe(stampPalette.accent);
    expect(result.current.isModified).toBe(false);
  });

  it('setIndustry updates industry', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.setIndustry('retail');
    });

    expect(result.current.state.industry).toBe('retail');
  });

  it('updateImages merges partial images', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateImages({
        logo: { url: 'https://example.com/logo.png', width: 100, height: 100 },
      });
    });

    expect(result.current.state.images.logo?.url).toBe('https://example.com/logo.png');
  });

  it('updateBarcode merges partial barcode config', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateBarcode({ message: 'HELLO' });
    });

    expect(result.current.state.barcode.message).toBe('HELLO');
    expect(result.current.state.barcode.format).toBe('QR_CODE');
  });

  it('updateAppleConfig merges partial config', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateAppleConfig({ organizationName: 'Acme Inc.' });
    });

    expect(result.current.state.apple.organizationName).toBe('Acme Inc.');
  });

  it('updateGoogleConfig merges partial config', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateGoogleConfig({ programName: 'Acme Rewards' });
    });

    expect(result.current.state.google.programName).toBe('Acme Rewards');
  });

  it('updateUI updates UI state without forcing isModified', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateUI({ zoom: 1.5 });
    });

    expect(result.current.state.ui.zoom).toBe(1.5);
  });

  it('initialState is respected', () => {
    const { result } = renderHook(() =>
      useWalletStudio({
        name: 'Custom Pass',
        cardType: 'vip_membership',
      })
    );

    expect(result.current.state.name).toBe('Custom Pass');
    expect(result.current.state.cardType).toBe('vip_membership');
  });
});

function testField(id: string, label: string, order = 0) {
  return {
    id,
    label,
    value: 'Value',
    fieldGroup: 'primary' as const,
    order,
    showOnApple: true,
    showOnGoogle: true,
    isDynamic: false,
    dataType: 'text',
    appleOptions: {},
    googleOptions: { isPredefined: false },
    notifications: {},
    formatting: { isLink: false },
  };
}

describe('useWalletStudio — in-band undo (RC-1)', () => {
  it('duplicateField then undo restores the field list', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateFields([testField('a', 'A')]);
    });
    act(() => {
      result.current.duplicateField('a');
    });
    expect(result.current.state.fields).toHaveLength(2);

    act(() => {
      result.current.undo();
    });
    expect(result.current.state.fields).toHaveLength(1);
    expect(result.current.state.fields[0]!.id).toBe('a');
  });

  it('deleteField then undo restores the field', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateFields([testField('a', 'A'), testField('b', 'B', 1)]);
    });
    act(() => {
      result.current.deleteField('a');
    });
    expect(result.current.state.fields).toHaveLength(1);

    act(() => {
      result.current.undo();
    });
    expect(result.current.state.fields).toHaveLength(2);
    expect(result.current.state.fields.map((f) => f.id).sort()).toEqual(['a', 'b']);
  });

  it('redo re-applies a change after undo', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateColors({ accent: '#FF0000' });
    });
    act(() => {
      result.current.undo();
    });
    expect(result.current.state.colors.accent).not.toBe('#FF0000');
    expect(result.current.canRedo).toBe(true);

    act(() => {
      result.current.redo();
    });
    expect(result.current.state.colors.accent).toBe('#FF0000');
  });

  it('isModified ignores ui state — zoom is not a design edit', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateUI({ zoom: 2, showGrid: true });
    });

    expect(result.current.state.ui.zoom).toBe(2);
    expect(result.current.isModified).toBe(false);
    expect(result.current.state.ui.isModified).toBe(false);
  });

  it('undo back to the initial design clears isModified', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      result.current.updateColors({ accent: '#FF0000' });
    });
    expect(result.current.isModified).toBe(true);

    act(() => {
      result.current.undo();
    });
    expect(result.current.isModified).toBe(false);
  });

  it('history is bounded — 60 edits allow at most 50 undos', () => {
    const { result } = renderHook(() => useWalletStudio());

    act(() => {
      for (let i = 0; i < 60; i++) {
        result.current.updateColors({ accent: `#${i.toString(16).padStart(6, '0')}` });
      }
    });

    let undos = 0;
    while (result.current.canUndo && undos < 100) {
      act(() => {
        result.current.undo();
      });
      undos++;
    }
    expect(undos).toBe(50);
  });

  it('a no-op update creates no undo entry', () => {
    const { result } = renderHook(() => useWalletStudio());
    const accent = result.current.state.colors.accent;

    act(() => {
      result.current.updateColors({ accent });
    });

    expect(result.current.canUndo).toBe(false);
  });
});

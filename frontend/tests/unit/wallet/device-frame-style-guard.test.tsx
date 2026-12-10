/**
 * Style-shorthand guard for the wallet preview surfaces (suite 55 K gate).
 *
 * React warns when a mounted element's inline style flips between `background`
 * (shorthand) and `backgroundImage` (longhand) across rerenders — it silently
 * drops one and the surface renders wrong. This reproduces the exact flip that
 * used to fire it (device-frame toggle while images are set: the phone-shell
 * div and the pass div share a tag/position and React reused the node) and
 * asserts the warning never returns.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';
import { render, cleanup } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n';
import { AppleWalletCard, AppleWalletBackCard } from '@/components/wallet/AppleWalletPreview';
import { GoogleWalletCard, GoogleWalletBackCard } from '@/components/wallet/GoogleWalletPreview';

afterEach(cleanup);

const base = { name: 'Cafe Aurora', description: 'Café de especialidad', background_color: '', text_color: '', card_type: 'stamp' } as never;
const cfg = { cardType: 'stamp', stampsRequired: 10, stampsAtIssue: 6 } as never;
const withImages = {
  studioColors: { background: '#123456' },
  appleStripUrl: 'https://cdn.example.com/strip.png',
  appleBackgroundUrl: 'https://cdn.example.com/bg.png',
  appleLogoUrl: 'https://cdn.example.com/logo.png',
  googleHeroImageUrl: 'https://cdn.example.com/hero.png',
  googleProgramLogoUrl: 'https://cdn.example.com/logo.png',
} as never;
const plain = {} as never;

function Apple(props: { design: never; frame: boolean }) {
  return (
    <I18nProvider>
      <AppleWalletCard form={base} selectedType={{ value: 'stamp', icon: 'stamp' } as never} deviceFrame={props.frame} walletDesign={props.design} cardTypeConfig={cfg} />
    </I18nProvider>
  );
}

function Google(props: { design: never; frame: boolean }) {
  return (
    <I18nProvider>
      <GoogleWalletCard form={base} selectedType={{ value: 'stamp', icon: 'stamp' } as never} deviceFrame={props.frame} walletDesign={props.design} cardTypeConfig={cfg} />
    </I18nProvider>
  );
}

function AppleBack(props: { design: never; frame: boolean }) {
  return (
    <I18nProvider>
      <AppleWalletBackCard form={base} deviceFrame={props.frame} walletDesign={props.design} cardTypeConfig={cfg} />
    </I18nProvider>
  );
}

function GoogleBack(props: { design: never; frame: boolean }) {
  return (
    <I18nProvider>
      <GoogleWalletBackCard form={base} deviceFrame={props.frame} walletDesign={props.design} cardTypeConfig={cfg} backFields={[{ label: 'Términos', value: 'Texto' }]} backLinks={[]} />
    </I18nProvider>
  );
}

describe('device-frame style shorthand guard', () => {
  it('flipping images and the device frame on a mounted tree logs no shorthand warning', () => {
    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      errors.push(args.map((a) => (typeof a === 'string' ? a : '<' + typeof a + '>')).join(' '));
    });
    const steps: Array<[never, boolean]> = [
      [plain, true],
      [withImages, true],
      [plain, true],
      [withImages, false],
      [plain, false],
      [withImages, true],
    ];
    for (const Comp of [Apple, Google, AppleBack, GoogleBack]) {
      const { rerender } = render(<Comp design={plain} frame />);
      for (const [design, frame] of steps) {
        rerender(<Comp design={design} frame={frame} />);
      }
      cleanup();
    }
    spy.mockRestore();
    const shorthand = errors.filter((e) => e.includes('shorthand'));
    expect(shorthand, `shorthand warnings: ${shorthand.join('\n---\n')}`).toEqual([]);
  });
});

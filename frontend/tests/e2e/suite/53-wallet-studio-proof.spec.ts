/**
 * Wallet studio proof captures — front/back, Apple/Google, phone frame on/off.
 *
 * Complements `44-visual-audit.spec.ts` (which screenshots every card type and
 * the designer overlay) by capturing the corrected platform surfaces and the
 * device-frame toggle introduced in the studio overhaul.
 *
 * Run with:
 *   PLAYWRIGHT_BASE_URL=http://localhost:33906 npx playwright test <this-file>
 */
import { test } from '@playwright/test';
import path from 'path';

import { gotoWizardStep2, openWalletDesigner } from '../helpers/wizard-designer';

const SCREENSHOT_DIR = '/tmp/loyallia-audit';

test.describe('Wallet Studio — Proof Captures', () => {
  test('Apple front / back, Google front / back, phone frame on/off', async ({ page }) => {
    await gotoWizardStep2(page, {
      cardType: 'stamp',
      name: 'Tarjeta de Sellos — Ganga',
      description: 'Captura de verificación del diseñador',
    });
    await openWalletDesigner(page);
    await page.waitForTimeout(1500);

    // Apple — front (device frame on by default)
    await page.getByTestId('toolbar-platform-apple').click();
    await page.getByTestId('toolbar-view-front').click();
    await page.waitForTimeout(800);
    await page.getByTestId('studio-stage-apple').screenshot({
      path: path.join(SCREENSHOT_DIR, 'proof-apple-front-frame-on.png'),
    });

    // Apple — back surface (real reverse side)
    await page.getByTestId('toolbar-view-back').click();
    await page.waitForTimeout(800);
    await page.getByTestId('studio-stage-apple').screenshot({
      path: path.join(SCREENSHOT_DIR, 'proof-apple-back.png'),
    });

    // Google — front (frame still on)
    await page.getByTestId('toolbar-platform-google').click();
    await page.getByTestId('toolbar-view-front').click();
    await page.waitForTimeout(800);
    await page.getByTestId('studio-stage-google').screenshot({
      path: path.join(SCREENSHOT_DIR, 'proof-google-front-frame-on.png'),
    });

    // Google — back surface (module stack)
    await page.getByTestId('toolbar-view-back').click();
    await page.waitForTimeout(800);
    await page.getByTestId('studio-stage-google').screenshot({
      path: path.join(SCREENSHOT_DIR, 'proof-google-back.png'),
    });

    // Phone frame OFF — the same surfaces bare
    await page.getByTestId('toolbar-device-frame').click();
    await page.getByTestId('toolbar-view-front').click();
    await page.waitForTimeout(800);
    await page.getByTestId('studio-stage-google').screenshot({
      path: path.join(SCREENSHOT_DIR, 'proof-google-front-frame-off.png'),
    });

    await page.getByTestId('toolbar-platform-apple').click();
    await page.waitForTimeout(800);
    await page.getByTestId('studio-stage-apple').screenshot({
      path: path.join(SCREENSHOT_DIR, 'proof-apple-front-frame-off.png'),
    });

    // Ambos — side-by-side platform comparison, frame restored
    await page.getByTestId('toolbar-device-frame').click();
    await page.getByTestId('toolbar-platform-both').click();
    await page.waitForTimeout(1000);
    await page.getByTestId('studio-canvas-stage').screenshot({
      path: path.join(SCREENSHOT_DIR, 'proof-ambos-side-by-side.png'),
    });

    // Full designer overlay for context
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'proof-designer-overlay.png'),
      fullPage: false,
    });
  });
});

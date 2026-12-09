/**
 * Designer showcase — full-screen captures of the wallet designer with the
 * redesigned card styles (multi-stop palette faces, gold accents, glass
 * chrome). Run with:
 *   PLAYWRIGHT_BASE_URL=http://localhost:33906 npx playwright test <this-file> --project=full
 */
import { test } from '@playwright/test';
import path from 'path';

import { gotoWizardStep2, openWalletDesigner } from '../helpers/wizard-designer';

const SCREENSHOT_DIR = '/tmp/loyallia-audit';

const SHOWCASE_TYPES = [
  { cardType: 'stamp', name: 'Tarjeta de Sellos — Ganga' },
  { cardType: 'vip_membership', name: 'Membresía VIP' },
  { cardType: 'coupon', name: 'Cupón de Bienvenida' },
  { cardType: 'cashback', name: 'Cashback Premium' },
];

test.describe('Wallet Designer — Full-Screen Showcase', () => {
  for (const { cardType, name } of SHOWCASE_TYPES) {
    test(`designer full screen — ${cardType}`, async ({ page }) => {
      await gotoWizardStep2(page, {
        cardType,
        name,
        description: 'Captura de vitrina del diseñador',
      });
      await openWalletDesigner(page);
      await page.waitForTimeout(1500);

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `showcase-${cardType}-designer-full.png`),
        fullPage: true,
      });

      // Google surface of the same program
      await page.getByTestId('toolbar-platform-google').click();
      await page.waitForTimeout(800);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `showcase-${cardType}-designer-google.png`),
        fullPage: true,
      });
    });
  }
});

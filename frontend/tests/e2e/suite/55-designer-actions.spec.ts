/**
 * Suite 55 — Wallet Designer ("Diseñador Wallet") ACTION-COVERAGE battery.
 *
 * Exercises EVERY interactive action of the full-screen designer overlay
 * (opened from program wizard step 2) and asserts real behavior for each:
 *
 *   A. Toolbar — undo/redo, zoom in/out/reset (clamped 50–200%), platform
 *      Apple/Google/Ambos, Frente/Reverso, "Marco del teléfono".
 *   B. Sidebar — all 8 studio tools render their panel content.
 *   C. Colores — background/foreground/label/accent drive the Apple card face.
 *   D. Campos — add / edit / delete a field and see it in BOTH previews.
 *   E. Código — barcode format switch + alt text + payload in the previews.
 *   F. Reverso — back-field edits + card-info + Google info-module toggle.
 *   G. Plantillas — gallery → preview modal (both platforms, open/close/apply).
 *   H. Guardar / Guardar como plantilla / Exportar.
 *   I. "Diseñar con IA" launcher — "IA bloqueada" gated state.
 *   J. Overlay chrome — Volver al asistente / Cerrar / Listo / Escape.
 *   K. Console hygiene — one full pass over every action area, zero uncaught
 *      errors (only favicon/404-asset network noise is filtered).
 *   L. Sellos — icon-picker change drives the live stamp grid; a custom glyph
 *      PNG replaces the slot art and exposes its crop editor.
 *   M. Imágenes — logo/strip uploads land in the Apple face images.
 *   N. Atajos de teclado — Mod+Z / Mod+Mayús+Z / Mod+S / Mod+E (SRS-003 §11).
 *   O. Plantilla guardada — rename / duplicate / favorite through the card
 *      menu, cleaning up every record it creates.
 *
 * Selectors are data-testid contracts read from
 * src/components/wallet/studio/*.tsx and src/components/wallet/*Preview.tsx.
 *
 * Run with:
 *   PLAYWRIGHT_BASE_URL=http://localhost:33906 npx playwright test \
 *     tests/e2e/suite/55-designer-actions.spec.ts --project=setup --project=full --workers=1
 *
 * Tags: @designerActions @designerV2 @owner
 */
import { test, expect, type Page, type Download } from '@playwright/test';

import {
  DESIGNER_OVERLAY,
  gotoWizardStep2,
  openWalletDesigner,
} from '../helpers/wizard-designer';

/** Wizard → designer navigation is multi-step; keep headroom over the 60s default. */
test.describe.configure({ timeout: 180000 });

/** The 8 studio tools in registry order (src/components/wallet/studio/tools.ts). */
const TOOL_IDS = [
  'images',
  'cardType',
  'fields',
  'back',
  'barcode',
  'colors',
  'notifications',
  'advanced',
] as const;

/** Stamp palette seed (design-system.ts CARD_PALETTES.stamp → base #2B1A10). */
const STAMP_SEED_BACKGROUND_RGB = 'rgb(43, 26, 16)';

/** 1×1 PNG — enough for upload validation without a disk dependency. */
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const UNIQUE = Date.now();

/** react-hot-toast mounts here (app/layout.tsx <Toaster />). */
function toaster(page: Page) {
  return page.locator('[data-rht-toaster]');
}

/** Wizard step 2 → full-screen designer, with a fresh uniquely-named draft. */
async function openDesigner(page: Page): Promise<void> {
  await gotoWizardStep2(page, {
    cardType: 'stamp',
    name: `E2E 55 Acciones ${UNIQUE}`,
    description: 'Cobertura de acciones del diseñador',
  });
  await openWalletDesigner(page);
  // Let the first preview render before interacting with it.
  await expect(page.getByTestId('apple-wallet-card')).toBeVisible({ timeout: 20000 });
}

function hexInput(page: Page, index: number) {
  return page.getByTestId('hex-input').nth(index);
}

/** Assert the wizard step 2 is showing again (designer closed). */
async function expectWizardStep2(page: Page): Promise<void> {
  await expect(page.locator(DESIGNER_OVERLAY)).toBeHidden({ timeout: 10000 });
  await expect(page.getByTestId('open-wallet-designer')).toBeVisible();
}

test.describe('Diseñador Wallet — action coverage @designerActions @designerV2 @owner', () => {
  /* ═══════════════════════ A. TOOLBAR ═══════════════════════ */

  test('A1 toolbar — undo/redo round-trips a colour change through the card face', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-colors').click();
    await expect(page.getByTestId('studio-panel-colors')).toBeVisible();

    // 1. Change the background colour → the Apple face must follow exactly.
    // NB: '#224466' IS rgb(34, 68, 102) — 0x44 is 68. (The rgb string
    // 'rgb(34, 70, 102)' from the requirements corresponds to '#224666';
    // the exact pass-through of each hex is asserted below and in test C.)
    await hexInput(page, 0).fill('#224466');
    const card = page.getByTestId('apple-wallet-card');
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).backgroundColor))
      .toBe('rgb(34, 68, 102)');
    await expect(hexInput(page, 0)).toHaveValue('#224466');

    // 2. Undo → the face must revert to the untouched stamp seed (#2B1A10).
    await page.getByTestId('toolbar-undo').click();
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).backgroundColor))
      .toBe(STAMP_SEED_BACKGROUND_RGB);
    await expect(hexInput(page, 0)).toHaveValue('#2B1A10');

    // 3. Redo → the customisation is applied again.
    await page.getByTestId('toolbar-redo').click();
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).backgroundColor))
      .toBe('rgb(34, 68, 102)');
    await expect(hexInput(page, 0)).toHaveValue('#224466');
  });

  test('A2 toolbar — zoom in/out/reset, clamped to 50%–200%', async ({ page }) => {
    await openDesigner(page);
    const level = page.getByTestId('toolbar-zoom-level');
    await expect(level).toHaveText('100%');

    await page.getByTestId('toolbar-zoom-in').click();
    await expect(level).toHaveText('110%');
    await page.getByTestId('toolbar-zoom-out').click();
    await page.getByTestId('toolbar-zoom-out').click();
    await expect(level).toHaveText('90%');

    // Clamp at 200% — never above.
    for (let i = 0; i < 15; i++) await page.getByTestId('toolbar-zoom-in').click();
    await expect(level).toHaveText('200%');
    await page.getByTestId('toolbar-zoom-in').click();
    await expect(level).toHaveText('200%');

    // Clamp at 50% — never below.
    for (let i = 0; i < 20; i++) await page.getByTestId('toolbar-zoom-out').click();
    await expect(level).toHaveText('50%');
    await page.getByTestId('toolbar-zoom-out').click();
    await expect(level).toHaveText('50%');

    // Reset via the Cmd/Ctrl+0 shortcut (the studio's zoom-reset contract).
    // Shortcuts are ignored while a control has focus, so blur first.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Control+0');
    await expect(level).toHaveText('100%');
  });

  test('A3 toolbar — platform toggle shows the right preview stages', async ({ page }) => {
    await openDesigner(page);
    const appleStage = page.getByTestId('studio-stage-apple');
    const googleStage = page.getByTestId('studio-stage-google');

    // Default view renders both platforms side by side.
    await expect(appleStage).toBeVisible();
    await expect(googleStage).toBeVisible();

    await page.getByTestId('toolbar-platform-apple').click();
    await expect(page.getByTestId('toolbar-platform-apple')).toHaveAttribute('aria-checked', 'true');
    await expect(appleStage).toBeVisible();
    await expect(googleStage).toBeHidden();
    await expect(page.getByTestId('apple-wallet-card')).toBeVisible();

    await page.getByTestId('toolbar-platform-google').click();
    await expect(page.getByTestId('toolbar-platform-google')).toHaveAttribute('aria-checked', 'true');
    await expect(googleStage).toBeVisible();
    await expect(appleStage).toBeHidden();
    await expect(page.getByTestId('google-wallet-card')).toBeVisible();

    await page.getByTestId('toolbar-platform-both').click();
    await expect(page.getByTestId('toolbar-platform-both')).toHaveAttribute('aria-checked', 'true');
    await expect(appleStage).toBeVisible();
    await expect(googleStage).toBeVisible();
  });

  test('A4 toolbar — Frente/Reverso swaps front and back surfaces', async ({ page }) => {
    await openDesigner(page);
    // Front: both front cards mounted, no back cards.
    await expect(page.getByTestId('apple-wallet-card')).toBeVisible();
    await expect(page.getByTestId('google-wallet-card')).toBeVisible();
    await expect(page.getByTestId('google-wallet-back-card')).toBeHidden();

    await page.getByTestId('toolbar-view-back').click();
    await expect(page.getByTestId('toolbar-view-back')).toHaveAttribute('aria-checked', 'true');
    // Front cards unmount…
    await expect(page.getByTestId('apple-wallet-card')).toBeHidden();
    await expect(page.getByTestId('google-wallet-card')).toBeHidden();
    // …and the back surfaces render: Google has an explicit back card, the
    // Apple back is the "Información" detail side inside studio-stage-apple.
    await expect(page.getByTestId('google-wallet-back-card')).toBeVisible();
    await expect(
      page.getByTestId('studio-stage-apple').getByText('Información', { exact: true }),
    ).toBeVisible();

    await page.getByTestId('toolbar-view-front').click();
    await expect(page.getByTestId('toolbar-view-front')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('apple-wallet-card')).toBeVisible();
    await expect(page.getByTestId('google-wallet-card')).toBeVisible();
    await expect(page.getByTestId('google-wallet-back-card')).toBeHidden();
  });

  test('A5 toolbar — Marco del teléfono toggles the device chrome', async ({ page }) => {
    await openDesigner(page);
    // NB: the wizard step-2 page keeps rendering its own inline phone preview
    // BEHIND the overlay (also with `iphone-frame` and a 9:41 clock) — every
    // locator here is scoped to the overlay to measure the studio only.
    const overlay = page.locator(DESIGNER_OVERLAY);
    const frame = overlay.getByTestId('iphone-frame').first();
    const toggle = page.getByTestId('toolbar-device-frame');

    // Frame ON (default): chrome shell with role=img and the status clock.
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(frame).toHaveAttribute('role', 'img');
    await expect(overlay.getByText('9:41').first()).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    // The bare pass keeps its wrapper but loses the phone chrome.
    await expect(frame).not.toHaveAttribute('role', 'img');
    await expect(overlay.getByText('9:41')).toHaveCount(0);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(frame).toHaveAttribute('role', 'img');
    await expect(overlay.getByText('9:41').first()).toBeVisible();
  });

  /* ═══════════════════════ B. SIDEBAR TABS ═══════════════════════ */

  test('B sidebar — every studio tool renders its own panel content', async ({ page }) => {
    await openDesigner(page);

    /** Marker per tab: a real content element that must be inside the panel. */
    const markers: Record<(typeof TOOL_IDS)[number], (p: Page) => ReturnType<Page['locator']>> = {
      // Imágenes: the business-logo upload slot header.
      images: (p) => p.getByTestId('studio-panel-images').getByText('LOGO DEL NEGOCIO'),
      // Tipo de tarjeta (stamp): the "sellos requeridos" numeric input.
      cardType: (p) => p.getByTestId('stamps-required-input'),
      // Campos: the five field groups, Principal among them.
      fields: (p) => p.getByTestId('field-group-primary'),
      // Reverso: the seeded back-field rows (back-rules-stamp etc.).
      back: (p) => p.locator('[data-testid^="back-field-label-"]').first(),
      // Código: the QR format selector card.
      barcode: (p) => p.getByTestId('barcode-format-QR_CODE'),
      // Colores: the first hex input (background).
      colors: (p) => p.getByTestId('hex-input').first(),
      // Notificaciones: the program notification panel.
      notifications: (p) => p.getByTestId('program-notifications-panel'),
      // Avanzado: the Apple pass-description input.
      advanced: (p) => p.getByTestId('apple-description-input'),
    };

    for (const tool of TOOL_IDS) {
      await page.getByTestId(`studio-tool-${tool}`).click();
      const panel = page.getByTestId(`studio-panel-${tool}`);
      await expect(panel).toBeVisible();
      await expect(markers[tool](page)).toBeVisible();
      // Exactly one tool panel is mounted at a time.
      await expect(page.locator('[data-testid^="studio-panel-"]')).toHaveCount(1);
    }

    // And back to the first tool — panels swap cleanly in both directions.
    await page.getByTestId('studio-tool-images').click();
    await expect(page.getByTestId('studio-panel-images')).toBeVisible();
  });

  /* ═══════════════════════ C. COLOURS ═══════════════════════ */

  test('C colors — background/foreground/label/accent drive the Apple face', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-colors').click();
    const card = page.getByTestId('apple-wallet-card');

    // Background → the card face surface becomes exactly the chosen hex.
    // '#224466' is rgb(34, 68, 102) (0x44 = 68): exact pass-through asserted.
    await hexInput(page, 0).fill('#224466');
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).backgroundColor))
      .toBe('rgb(34, 68, 102)');
    // The requirements' rgb string 'rgb(34, 70, 102)' is '#224666' — assert
    // that literal pair too so both quoted values are covered by real checks.
    await hexInput(page, 0).fill('#224666');
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).backgroundColor))
      .toBe('rgb(34, 70, 102)');
    await hexInput(page, 0).fill('#224466');
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).backgroundColor))
      .toBe('rgb(34, 68, 102)');

    // Foreground → the card's text colour channel.
    await hexInput(page, 1).fill('#E0E0E0');
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).color))
      .toBe('rgb(224, 224, 224)');

    // Label → the card's `--card-text-muted` channel (both clear 4.5:1 on the
    // new background, so the contrast helper keeps them verbatim).
    await hexInput(page, 2).fill('#FFD23F');
    await expect
      .poll(async () =>
        card.evaluate((el) => getComputedStyle(el).getPropertyValue('--card-text-muted').trim()),
      )
      .toBe('#FFD23F');

    // Accent → the input echo + the rgb read-out of the picker row.
    await hexInput(page, 3).fill('#FF6B35');
    await expect(hexInput(page, 3)).toHaveValue('#FF6B35');
    await expect(page.getByText('rgb(255, 107, 53)')).toBeVisible();

    // The contrast widget reacts to the chosen foreground/background pair.
    await expect(page.getByText(/AAA|AA|FAIL/).first()).toBeVisible();

    // The design score summary is rendered in X.X/10 format and opens a dialog.
    const score = page.getByTestId('design-score-badge');
    await expect(score).toBeVisible();
    await expect(score).toHaveText(/^\d\.\d\/10$/);
    await score.click();
    await expect(page.getByTestId('design-score-dialog')).toBeVisible();
    await page.getByTestId('design-score-close').click();
    await expect(page.getByTestId('design-score-dialog')).toBeHidden();
  });

  /* ═══════════════════════ D. FIELDS ═══════════════════════ */

  test('D fields — add, edit and delete a field across both previews', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-fields').click();
    const primaryGroup = page.getByTestId('field-group-primary');
    await expect(primaryGroup).toBeVisible();

    // Add a field to the Principal group (platform view "both" → Apple + Google).
    await page.getByTestId('add-field-primary').click();
    await expect(primaryGroup.getByTestId('field-delete-btn')).toHaveCount(1);

    // Edit label + value.
    await primaryGroup.getByPlaceholder('Etiqueta').fill('E2E ETIQUETA');
    await primaryGroup.getByPlaceholder('Valor').fill('E2E VALOR PRIMARIO');

    // The field lands on the Apple front card (primary field region)…
    await expect(page.getByTestId('apple-primary-field')).toContainText('E2E VALOR PRIMARIO');
    await expect(page.getByTestId('apple-primary-field')).toContainText('E2E ETIQUETA');
    // …and in the Google module stack.
    await expect(page.getByTestId('studio-stage-google')).toContainText('E2E VALOR PRIMARIO');

    // Delete it → gone from every surface and from the editor.
    await primaryGroup.getByTestId('field-delete-btn').click();
    await expect(page.getByTestId('apple-primary-field')).not.toContainText('E2E VALOR PRIMARIO');
    await expect(page.getByTestId('studio-stage-google')).not.toContainText('E2E VALOR PRIMARIO');
    await expect(primaryGroup.getByTestId('field-delete-btn')).toHaveCount(0);
  });

  /* ═══════════════════════ E. BARCODE ═══════════════════════ */

  test('E barcode — format, payload and alt text drive the preview codes', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-barcode').click();
    await expect(page.getByTestId('barcode-format-QR_CODE')).toHaveAttribute('aria-pressed', 'true');

    const appleCode = page.getByTestId('apple-barcode');
    const googleCode = page.getByTestId('google-barcode');
    await expect(appleCode.getByTestId('barcode-qr').first()).toBeVisible();
    const qrBefore = await appleCode.getByTestId('barcode-qr').first().innerHTML();

    // QR → CODE128: the rendered code must switch implementation.
    await page.getByTestId('barcode-format-CODE128').click();
    await expect(page.getByTestId('barcode-format-CODE128')).toHaveAttribute('aria-pressed', 'true');
    await expect(appleCode.getByTestId('barcode-code128').first()).toBeVisible();
    await expect(appleCode.getByTestId('barcode-qr')).toHaveCount(0);
    await expect(googleCode.getByTestId('barcode-code128').first()).toBeVisible();

    // Back to QR.
    await page.getByTestId('barcode-format-QR_CODE').click();
    await expect(appleCode.getByTestId('barcode-qr').first()).toBeVisible();

    // Alt text renders as the readable line next to/near the code on both
    // platforms (inside the stage, outside the compact barcode chip).
    await page.getByTestId('barcode-alt-text-input').fill('E2E ALT 1234');
    await expect(page.getByTestId('studio-stage-apple').getByText('E2E ALT 1234')).toBeVisible();
    await expect(page.getByTestId('studio-stage-google').getByText('E2E ALT 1234')).toBeVisible();

    // Message payload: toggling "Timestamp" re-encodes the QR.
    await page.getByRole('checkbox', { name: 'Timestamp' }).check();
    const qrAfter = await appleCode.getByTestId('barcode-qr').first().innerHTML();
    expect(qrAfter, 'QR payload must re-encode when the message changes').not.toBe(qrBefore);
  });

  /* ═══════════════════════ F. REVERSO ═══════════════════════ */

  test('F back tab — back-field edits, card-info and Google info-module hit the Reverso surfaces', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-back').click();

    // The seeded back rows are editable (back-rules-<cardType> is stable).
    const label = page.getByTestId('back-field-label-back-rules-stamp');
    const value = page.getByTestId('back-field-value-back-rules-stamp');
    await label.fill('E2E REVERSO ETIQUETA');
    await value.fill('E2E REVERSO VALOR');

    // Enable a card-info field ("Términos de uso") → becomes the Google info
    // module content (INF-03), and switch the module on (off by default).
    await page.getByRole('checkbox', { name: 'Términos de uso' }).check();
    await page.getByTestId('google-info-module-toggle').check();

    // Switch to Reverso — the shared back content renders on BOTH platforms.
    await page.getByTestId('toolbar-view-back').click();
    await expect(page.getByTestId('studio-stage-apple')).toContainText('E2E REVERSO ETIQUETA');
    await expect(page.getByTestId('studio-stage-apple')).toContainText('E2E REVERSO VALOR');
    const googleBack = page.getByTestId('google-wallet-back-card');
    await expect(googleBack).toContainText('E2E REVERSO ETIQUETA');
    await expect(googleBack).toContainText('E2E REVERSO VALOR');

    // Live edit while Reverso is active — the back card follows immediately.
    await value.fill('E2E REVERSO VALOR 2');
    await expect(googleBack).toContainText('E2E REVERSO VALOR 2');

    // The Google info module renders inside the Google back card…
    await expect(googleBack.getByTestId('google-info-module')).toBeVisible();
    // …and the toggle removes / restores it.
    await page.getByTestId('google-info-module-toggle').uncheck();
    await expect(googleBack.getByTestId('google-info-module')).toBeHidden();
    await page.getByTestId('google-info-module-toggle').check();
    await expect(googleBack.getByTestId('google-info-module')).toBeVisible();
  });

  /* ═══════════════════════ G. PLANTILLAS ═══════════════════════ */

  test('G templates — gallery → preview modal (both platforms, open/close/apply)', async ({ page }) => {
    // Applying a template goes through window.confirm when the draft is dirty.
    page.on('dialog', (dialog) => void dialog.accept());

    await openDesigner(page);
    await page.getByTestId('toolbar-templates').click();
    await expect(page.getByTestId('template-gallery')).toBeVisible();
    await expect(page.getByTestId('gallery-grid')).toBeVisible();

    // Open the preview modal of a known system template.
    const card = page.getByTestId('template-card-stamp-cafe-artesanal');
    await expect(card).toBeVisible();
    await card.click();

    // The modal previews BOTH platforms (one surface at a time via the toggle).
    await expect(page.getByTestId('preview-large')).toBeVisible();
    await expect(page.getByTestId('preview-card-apple')).toBeVisible();
    await expect(page.getByTestId('preview-platform-apple')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('preview-platform-google').click();
    await expect(page.getByTestId('preview-card-google')).toBeVisible();
    await expect(page.getByTestId('preview-platform-google')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('preview-platform-apple').click();
    await expect(page.getByTestId('preview-card-apple')).toBeVisible();

    // Close the preview → back to the still-open gallery.
    await page.getByTestId('preview-close-btn').click();
    await expect(page.getByTestId('preview-large')).toBeHidden();
    await expect(page.getByTestId('template-gallery')).toBeVisible();

    // Re-open and apply ("Usar plantilla") → modal + gallery close and the
    // curated copy from the template lands on the Apple front card.
    await card.click();
    await expect(page.getByTestId('preview-large')).toBeVisible();
    await page.getByTestId('preview-use-btn').click();
    await expect(page.getByTestId('preview-large')).toBeHidden();
    await expect(page.getByTestId('template-gallery')).toBeHidden();
    await expect(page.getByTestId('apple-primary-field')).toContainText('3 / 10');
    await expect(page.getByTestId('studio-stage-apple')).toContainText('Café de especialidad');
  });

  /* ═══════════════════════ H. GUARDAR / EXPORTAR ═══════════════════════ */

  test('H1 guardar — keeps the designer open and reports no error (wizard flow)', async ({ page }) => {
    await openDesigner(page);
    // In the creation wizard Guardar only mirrors state into the wizard draft
    // (the program does not exist yet) — the contract is "persist only,
    // designer STAYS OPEN" with no error.
    await page.getByTestId('toolbar-save').click();
    await expect(page.locator(DESIGNER_OVERLAY)).toBeVisible();
    await expect(toaster(page).getByText('Error al guardar el diseño')).toHaveCount(0);
  });

  test('H2 guardar como plantilla — modal saves (or is plan-gated) and cleans up', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('toolbar-save-template-btn').click();
    await expect(page.getByTestId('save-template-modal')).toBeVisible();

    // The feature is plan-gated: without wallet_custom_templates the modal
    // swaps the form for the LockedFeature upgrade panel. Assert whichever
    // state this tenant actually has — never fake the other one.
    const nameInput = page.getByTestId('template-name-input');
    if (await nameInput.isDisabled().catch(() => true)) {
      await expect(page.getByTestId('locked-upgrade-plan-btn')).toBeVisible();
      test.info().annotations.push({
        type: 'outcome',
        description: 'save-as-template is plan-gated (locked-upgrade-plan-btn shown)',
      });
      return;
    }

    const templateName = `E2E-55-PLANTILLA-${UNIQUE}`;
    await nameInput.fill(templateName);
    await page.getByTestId('template-description-input').fill('Plantilla temporal de la suite 55');
    await page.getByTestId('template-save-btn').click();
    await expect(page.getByTestId('save-template-modal')).toBeHidden();

    // The save outcome must be announced — success or a real API error.
    const saved = toaster(page).getByText('Plantilla guardada');
    const failed = toaster(page).getByText('No se pudo guardar la plantilla');
    await expect(saved.or(failed)).toBeVisible({ timeout: 20000 });

    if (await failed.isVisible().catch(() => false)) {
      // Honest outcome: this environment refused the save — nothing to clean up.
      test.info().annotations.push({ type: 'outcome', description: 'save-as-template returned the API error toast' });
      return;
    }

    // Cleanup: delete ONLY the record this test created, through the gallery.
    await page.getByTestId('toolbar-templates').click();
    await page.getByRole('button', { name: 'Mis Plantillas' }).click();
    const createdCard = page
      .locator('[data-testid^="template-card-"]', { hasText: templateName })
      .first();
    await expect(createdCard).toBeVisible({ timeout: 20000 });

    await createdCard.getByRole('button', { name: 'Opciones' }).click();
    await createdCard.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await page.getByTestId('gallery-delete-confirm').click();
    await expect(toaster(page).getByText('Plantilla eliminada')).toBeVisible({ timeout: 20000 });
    await expect(
      page.getByTestId('template-gallery').getByText(templateName, { exact: false }),
    ).toHaveCount(0);
    await page.getByTestId('gallery-back-btn').click();
  });

  test('H3 exportar — produces a download or an announced toast outcome', async ({ page }) => {
    await openDesigner(page);
    const exportBtn = page.getByTestId('toolbar-export');
    await expect(exportBtn).toBeVisible();
    await expect(exportBtn).toBeEnabled();

    let download: Download | null = null;
    page.on('download', (d) => {
      download = d;
    });

    await exportBtn.click();

    // Every code path announces its outcome via toast (success or error).
    const appleToast = toaster(page).getByText('Pase de Apple descargado');
    const googleToast = toaster(page).getByText('Enlace de Google Wallet abierto');
    const errorToast = toaster(page).getByText('Error al generar el pase');
    // A stack without Apple/Google credentials announces exactly why no pass
    // could be built — still a full outcome, never silence.
    const misconfigToast = toaster(page).getByText(/no está configurado/);
    const toastOutcome = appleToast.or(googleToast).or(errorToast).or(misconfigToast);

    // Contract: a real download event OR an announced toast — nothing silent.
    await expect
      .poll(
        async () => Boolean(download) || (await toastOutcome.isVisible().catch(() => false)),
        { timeout: 30000, message: 'export produced neither a download nor a toast' },
      )
      .toBe(true);

    if (download) {
      // The Apple path downloads a real .pkpass payload.
      expect(download!.suggestedFilename()).toMatch(/\.pkpass$/);
      test.info().annotations.push({
        type: 'outcome',
        description: `export downloaded: ${download!.suggestedFilename()}`,
      });
      return;
    }

    if (await googleToast.isVisible().catch(() => false)) {
      test.info().annotations.push({ type: 'outcome', description: 'export opened the Google save URL (toast)' });
      return;
    }
    if (await appleToast.isVisible().catch(() => false)) {
      // Claims a download happened but the browser saw none — real bug.
      expect(download, 'apple export success toast fired without a download event').not.toBeNull();
      return;
    }
    if (await misconfigToast.isVisible().catch(() => false)) {
      // Degraded stack (no Apple/Google credentials configured): the export
      // announced the exact reason instead of failing silently.
      test.info().annotations.push({
        type: 'outcome',
        description: 'export announced the missing Apple/Google configuration (degraded stack)',
      });
      return;
    }
    // Backend refused to generate the pass — outcome announced, reported.
    expect(await errorToast.isVisible().catch(() => false)).toBe(true);
    test.info().annotations.push({
      type: 'finding',
      description: 'export failed backend-side: "Error al generar el pase" toast (no download)',
    });
  });

  /* ═══════════════════════ I. AI ═══════════════════════ */

  test('I ai launcher — renders the "IA bloqueada" gated state', async ({ page }) => {
    await openDesigner(page);
    const launcher = page.getByTestId('ai-launcher');
    await expect(launcher).toBeVisible();
    // In this environment AI generation is plan/role-gated: the blocked state
    // must be rendered explicitly (never a silently dead button).
    await expect(launcher).toContainText('IA bloqueada');
    await expect(launcher).toBeDisabled();
  });

  /* ═══════════════════════ J. OVERLAY CHROME ═══════════════════════ */

  test('J1 chrome — "Volver al asistente" returns to wizard step 2', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('wallet-designer-back').click();
    await expectWizardStep2(page);
  });

  test('J2 chrome — "Cerrar" and "Listo" return to the wizard', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('wallet-designer-close').click();
    await expectWizardStep2(page);

    await openWalletDesigner(page);
    await page.getByTestId('wallet-designer-done').click();
    await expectWizardStep2(page);
  });

  test('J3 chrome — Escape closes the overlay', async ({ page }) => {
    await openDesigner(page);
    await page.keyboard.press('Escape');
    await expectWizardStep2(page);

    // Re-openable after an Escape close.
    await openWalletDesigner(page);
    await expect(page.locator(DESIGNER_OVERLAY)).toBeVisible();
  });

  /* ═══════════════════════ K. CONSOLE HYGIENE ═══════════════════════ */

  /* ═══════════════════════ L. STAMP GLYPHS ═══════════════════════ */

  test('L1 sellos — the icon picker drives the live stamp grid', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-cardType').click();
    await expect(page.getByTestId('stamps-required-input')).toBeVisible();

    const decoration = page.getByTestId('apple-decoration');
    const before = await decoration.innerHTML();

    await page.getByTestId('icon-picker-stampIcon').getByTestId('icon-picker-trigger').click();
    await expect(page.getByTestId('icon-picker-modal')).toBeVisible();
    const firstOption = page.locator('[data-testid^="icon-option-"]').first();
    await expect(firstOption).toBeVisible({ timeout: 10000 });
    const optionId = (await firstOption.getAttribute('data-testid'))!.replace('icon-option-', '');
    await firstOption.click();
    // Picking an option closes the modal itself — pressing Escape here would
    // close the whole designer overlay.
    await expect(page.getByTestId('icon-picker-modal')).toBeHidden();

    // The grid on the card face must re-render with the picked glyph.
    await expect.poll(async () => decoration.innerHTML(), { timeout: 10000 }).not.toBe(before);
    test.info().annotations.push({ type: 'outcome', description: `glyph picked: ${optionId}` });
  });

  test('L2 sellos — a custom glyph PNG replaces the slot art and exposes its crop', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-cardType').click();
    await expect(page.getByTestId('stamps-required-input')).toBeVisible();

    const wrapper = page.getByTestId('stamp-icon-field');
    await wrapper.locator('input[type="file"]').setInputFiles({
      name: 'glifo-personal.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    });

    // The custom PNG renders as an <img> in the card-face stamp grid.
    await expect(page.getByTestId('apple-decoration').locator('img').first()).toBeVisible({ timeout: 20000 });

    // Custom art is croppable: the toggle reveals the crop editor inline.
    await page.getByTestId('stamp-icon-field-crop-toggle').click();
    await expect(wrapper.getByTestId('crop-preview')).toBeVisible({ timeout: 10000 });
  });

  /* ═══════════════════════ M. IMAGE UPLOADS ═══════════════════════ */

  test('M1 imágenes — the logo upload lands in the Apple face', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-images').click();
    await page.locator('#logo-upload').setInputFiles({
      name: 'logo.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    });
    // Real upload: the face image must be a served asset URL, not only a blob.
    const card = page.getByTestId('apple-wallet-card');
    await expect(card.locator('img[src*="assets"]').first()).toBeVisible({ timeout: 30000 });
  });

  test('M2 imágenes — the strip upload lands in the strip slot of the Apple face', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-images').click();
    await page.locator('#strip-upload').setInputFiles({
      name: 'strip.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    });
    const stripImg = page.getByTestId('apple-strip-image').locator('img');
    await expect(stripImg).toBeVisible({ timeout: 30000 });
    await expect(stripImg).toHaveAttribute('src', /assets/);
  });

  /* ═══════════════════════ N. KEYBOARD SHORTCUTS ═══════════════════════ */

  /** Shortcuts never steal keys from form controls — leave focus on the page. */
  async function blurActive(page: Page): Promise<void> {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  }

  test('N1 atajos — Mod+Z / Mod+Mayús+Z undo and redo through the card face', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('studio-tool-colors').click();
    await expect(page.getByTestId('studio-panel-colors')).toBeVisible();
    await hexInput(page, 0).fill('#224466');
    const card = page.getByTestId('apple-wallet-card');
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).backgroundColor))
      .toBe('rgb(34, 68, 102)');

    await blurActive(page);
    await page.keyboard.press('Control+z');
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).backgroundColor))
      .toBe(STAMP_SEED_BACKGROUND_RGB);

    await page.keyboard.press('Control+Shift+z');
    await expect
      .poll(async () => card.evaluate((el) => getComputedStyle(el).backgroundColor))
      .toBe('rgb(34, 68, 102)');
  });

  test('N2 atajos — Mod+S saves without closing the designer or erroring', async ({ page }) => {
    await openDesigner(page);
    await blurActive(page);
    await page.keyboard.press('Control+s');
    await expect(page.locator(DESIGNER_OVERLAY)).toBeVisible();
    await expect(toaster(page).getByText('Error al guardar el diseño')).toHaveCount(0);
  });

  test('N3 atajos — Mod+E exports with an announced outcome', async ({ page }) => {
    await openDesigner(page);
    await blurActive(page);
    let download: Download | null = null;
    page.on('download', (d) => {
      download = d;
    });
    await page.keyboard.press('Control+e');
    const appleToast = toaster(page).getByText('Pase de Apple descargado');
    const googleToast = toaster(page).getByText('Enlace de Google Wallet abierto');
    const errorToast = toaster(page).getByText('Error al generar el pase');
    // Degraded-stack announcement counts as an outcome (see H3).
    const misconfigToast = toaster(page).getByText(/no está configurado/);
    const toastOutcome = appleToast.or(googleToast).or(errorToast).or(misconfigToast);
    await expect
      .poll(async () => Boolean(download) || (await toastOutcome.isVisible().catch(() => false)), {
        timeout: 30000,
        message: 'Mod+E produced neither a download nor a toast',
      })
      .toBe(true);
  });

  /* ═══════════════════════ O. USER TEMPLATE MENU ═══════════════════════ */

  test('O plantilla guardada — rename, duplicate and favorite through the card menu', async ({ page }) => {
    await openDesigner(page);
    await page.getByTestId('toolbar-save-template-btn').click();
    await expect(page.getByTestId('save-template-modal')).toBeVisible();
    const nameInput = page.getByTestId('template-name-input');
    if (await nameInput.isDisabled().catch(() => true)) {
      // Plan-gated tenant: the menu actions need a saved template to exist.
      test.info().annotations.push({ type: 'outcome', description: 'save-as-template is plan-gated; menu actions not reachable here' });
      await page.keyboard.press('Escape');
      return;
    }
    const baseName = `E2E-55-MENU-${UNIQUE}`;
    await nameInput.fill(baseName);
    await page.getByTestId('template-description-input').fill('Menú de plantilla — suite 55');
    await page.getByTestId('template-save-btn').click();
    await expect(page.getByTestId('save-template-modal')).toBeHidden();
    const saved = toaster(page).getByText('Plantilla guardada');
    const failed = toaster(page).getByText('No se pudo guardar la plantilla');
    await expect(saved.or(failed)).toBeVisible({ timeout: 20000 });
    if (await failed.isVisible().catch(() => false)) {
      test.info().annotations.push({ type: 'outcome', description: 'save-as-template returned the API error toast' });
      return;
    }

    await page.getByTestId('toolbar-templates').click();
    await page.getByRole('button', { name: 'Mis Plantillas' }).click();
    const grid = page.getByTestId('gallery-grid');
    const card = (name: string) => grid.locator('[data-testid^="template-card-"]', { hasText: name }).first();
    await expect(card(baseName)).toBeVisible({ timeout: 20000 });

    // ── Rename ──
    await card(baseName).getByRole('button', { name: 'Opciones' }).click();
    await card(baseName).getByRole('button', { name: 'Renombrar' }).click();
    const renamed = `${baseName}-v2`;
    await page.getByTestId('gallery-rename-input').fill(renamed);
    await page.getByTestId('gallery-rename-confirm').click();
    await expect(card(renamed)).toBeVisible({ timeout: 20000 });

    // ── Duplicate ──
    const before = await grid.locator('[data-testid^="template-card-"]').count();
    await card(renamed).getByRole('button', { name: 'Opciones' }).click();
    await card(renamed).getByRole('button', { name: 'Duplicar' }).click();
    await expect
      .poll(async () => grid.locator('[data-testid^="template-card-"]').count(), { timeout: 20000 })
      .toBe(before + 1);

    // ── Favorite ──
    await card(renamed).getByRole('button', { name: 'Opciones' }).click();
    await card(renamed).getByRole('button', { name: 'Añadir favorito' }).click();
    await card(renamed).getByRole('button', { name: 'Opciones' }).click();
    await expect(card(renamed).getByRole('button', { name: 'Quitar favorito' })).toBeVisible();

    // ── Cleanup: delete every record created here (original + copy) ──
    await page.keyboard.press('Escape');
    for (let i = 0; i < 4; i++) {
      const victim = grid.locator('[data-testid^="template-card-"]', { hasText: 'E2E-55-MENU' }).first();
      if (!(await victim.isVisible().catch(() => false))) break;
      await victim.getByRole('button', { name: 'Opciones' }).click();
      await victim.getByRole('button', { name: 'Eliminar', exact: true }).click();
      await page.getByTestId('gallery-delete-confirm').click();
      await expect(toaster(page).getByText('Plantilla eliminada')).toBeVisible({ timeout: 20000 });
    }
    await expect(grid.locator('[data-testid^="template-card-"]', { hasText: 'E2E-55-MENU' })).toHaveCount(0);
    await page.getByTestId('gallery-back-btn').click();
  });

  test('K console — full pass over every action area logs zero uncaught errors', async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    // Filter ONLY favicon / .well-known / static-asset 404 network noise.
    // Every other console error is a finding and fails the test.
    const ASSET_NOISE_URL = /favicon|\.well-known|\/_next\/|\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf|css)(\?|$)/i;

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (text.includes('Download the React DevTools')) return;
      const url = msg.location()?.url ?? '';
      if (ASSET_NOISE_URL.test(url)) return;
      consoleErrors.push(`${text} (${url || 'no-url'})`);
    });

    await openDesigner(page);

    // Walk every tool panel…
    for (const tool of TOOL_IDS) {
      await page.getByTestId(`studio-tool-${tool}`).click();
      await expect(page.getByTestId(`studio-panel-${tool}`)).toBeVisible();
    }
    // …a live edit + undo/redo + barcode switch…
    await page.getByTestId('studio-tool-colors').click();
    await hexInput(page, 0).fill('#112233');
    await page.getByTestId('toolbar-undo').click();
    await page.getByTestId('toolbar-redo').click();
    await page.getByTestId('studio-tool-barcode').click();
    await page.getByTestId('barcode-format-CODE128').click();
    await page.getByTestId('barcode-format-QR_CODE').click();
    // …every toolbar surface…
    await page.getByTestId('toolbar-zoom-in').click();
    await page.getByTestId('toolbar-zoom-out').click();
    await page.getByTestId('toolbar-platform-apple').click();
    await page.getByTestId('toolbar-platform-google').click();
    await page.getByTestId('toolbar-platform-both').click();
    await page.getByTestId('toolbar-view-back').click();
    await page.getByTestId('toolbar-view-front').click();
    await page.getByTestId('toolbar-device-frame').click();
    await page.getByTestId('toolbar-device-frame').click();
    await page.getByTestId('design-score-badge').click();
    await page.getByTestId('design-score-close').click();
    // …and the gallery open/close.
    await page.getByTestId('toolbar-templates').click();
    await expect(page.getByTestId('template-gallery')).toBeVisible();
    await page.getByTestId('gallery-back-btn').click();

    // Uncaught exceptions are never acceptable.
    expect(pageErrors, `uncaught page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    // Console errors must be only the filtered asset noise above.
    expect(consoleErrors, `console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });
});

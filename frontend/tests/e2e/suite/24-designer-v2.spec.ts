/**
 * Suite 24 — V2 Pass Designer E2E
 * V2 designer smoke: load, platform toggle, save round-trip, fields, barcode.
 *
 * Strategy: Hybrid API + UI (same convention as suite 33).
 *   - API creates a deterministic OWNER program (the designer needs an
 *     existing program — program IDs are UUIDs; never hardcode one).
 *   - UI drives the real designer (toolbar + StudioSidebar).
 *   - API verifies persisted design state and cleans up after itself.
 *
 * Runs in the 'designer' project (OWNER role storage state) — see playwright.config.ts.
 */
import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { getE2EBaseURL } from '../helpers/e2e-safety';
import { getOwnerToken } from '../helpers/designer-auth';

test.use({ storageState: '.auth/owner.json' });

const BASE_API = getE2EBaseURL();
const UNIQUE_PREFIX = `E2E Designer V2 ${Date.now()}`;

/** Create a fresh program via API for the designer. */
async function createProgram(request: APIRequestContext): Promise<string> {
  const token = await getOwnerToken(request);
  const resp = await request.post(`${BASE_API}/api/v1/programs/`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      name: `${UNIQUE_PREFIX} ${Date.now()}`,
      description: 'Programa creado por suite 24 para probar el diseñador V2',
      card_type: 'stamp',
      barcode_type: 'qr_code',
      background_color: '#1a1a2e',
      text_color: '#ffffff',
      metadata: { wallet_provider: 'both', stamps_required: 5, reward_description: 'Café gratis' },
    },
  });
  expect(resp.status(), `Program creation should succeed (got ${resp.status()})`).toBe(200);
  const card = await resp.json();
  return card.id as string;
}

async function deleteProgram(request: APIRequestContext, programId: string): Promise<void> {
  await request
    .delete(`${BASE_API}/api/v1/programs/${programId}/`, {
      headers: { Authorization: `Bearer ${await getOwnerToken(request)}` },
    })
    .catch(() => {});
}

/** Open the designer route and wait for the studio chrome to mount. */
async function openDesigner(page: Page, programId: string): Promise<void> {
  // domcontentloaded + explicit UI waits (background polling makes networkidle flaky).
  await page.goto(`/programs/${programId}/design`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/Design Studio|Estudio de Diseño/i).first()).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('button', { name: 'Imágenes' })).toBeVisible({ timeout: 10000 });
}

async function clickTab(page: Page, label: string): Promise<void> {
  const tab = page.getByRole('button', { name: label, exact: true }).first();
  await expect(tab).toBeVisible({ timeout: 10000 });
  await tab.click();
}

test.describe('V2 Designer — OWNER @owner @designerV2', () => {

  test('OWNER opens V2 designer for existing program @owner', async ({ page }) => {
    const programId = await createProgram(page.request);
    try {
      await openDesigner(page, programId);
      await expect(page.locator('[role="dialog"]').first()).not.toBeVisible();
    } finally {
      await deleteProgram(page.request, programId);
    }
  });

  test('V2 designer — switch platform tabs @owner', async ({ page }) => {
    const programId = await createProgram(page.request);
    try {
      await openDesigner(page, programId);
      // Platform toggle lives in the toolbar; each button exposes aria-checked.
      for (const platform of ['apple', 'google', 'both'] as const) {
        const btn = page.locator(`[data-testid="toolbar-platform-${platform}"]`);
        await expect(btn).toBeVisible({ timeout: 10000 });
        await btn.click();
        await expect(btn).toHaveAttribute('aria-checked', 'true');
      }
    } finally {
      await deleteProgram(page.request, programId);
    }
  });

  test('V2 designer — change color and save @owner', async ({ page }) => {
    const token = await getOwnerToken(page.request);
    const programId = await createProgram(page.request);
    try {
      await openDesigner(page, programId);
      await clickTab(page, 'Colores');

      const hex = page.getByTestId('hex-input').first();
      await expect(hex).toBeVisible({ timeout: 10000 });
      await hex.fill('#FF5733');

      const saveBtn = page.getByRole('button', { name: 'Guardar', exact: true }).first();
      await expect(saveBtn).toBeVisible({ timeout: 10000 });

      // Wait for the save PATCH itself — a GET issued right after the click
      // races the request and would read pre-save metadata.
      const saveResp = page.waitForResponse(
        (r) => r.url().includes(`/api/v1/programs/${programId}/`) && r.request().method() === 'PATCH',
        { timeout: 15000 }
      );
      await saveBtn.click();
      const patch = await saveResp;
      expect(patch.ok(), `save PATCH must succeed (got ${patch.status()})`).toBe(true);

      // Hard contract: the edited color must round-trip through the API.
      const getResp = await page.request.get(`${BASE_API}/api/v1/programs/${programId}/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(getResp.status()).toBe(200);
      const prog = await getResp.json();
      const savedBg = (prog.metadata?.wallet_studio?.colors?.background ?? '') as string;
      expect(savedBg.toLowerCase(), 'color change must persist via API').toBe('#ff5733');
    } finally {
      await deleteProgram(page.request, programId);
    }
  });

  test('V2 designer — add and remove Apple field @owner', async ({ page }) => {
    const programId = await createProgram(page.request);
    try {
      await openDesigner(page, programId);
      await clickTab(page, 'Campos');

      // Fields are added INLINE via the group CTA (no modal).
      const addBtn = page.getByTestId('add-field-secondary');
      await expect(addBtn).toBeVisible({ timeout: 10000 });
      await addBtn.click();

      const labelInput = page.locator('input[placeholder="Etiqueta"]').first();
      await expect(labelInput).toBeVisible({ timeout: 10000 });
      await labelInput.fill('E2E Test Field');
      await expect(labelInput).toHaveValue('E2E Test Field');

      const deleteBtn = page.getByTestId('field-delete-btn').first();
      await expect(deleteBtn).toBeVisible({ timeout: 5000 });
      await deleteBtn.click();
      await expect(page.locator('input[placeholder="Etiqueta"]')).toHaveCount(0, { timeout: 5000 });
    } finally {
      await deleteProgram(page.request, programId);
    }
  });

  test('V2 designer — barcode type selector @owner', async ({ page }) => {
    const programId = await createProgram(page.request);
    try {
      await openDesigner(page, programId);
      await clickTab(page, 'Código');

      for (const name of ['Código QR', 'Aztec', 'Aztec', 'Código QR'] as const) {
        const btn = page.getByRole('button', { name: new RegExp(`^${name}$`, 'i') }).first();
        await expect(btn).toBeVisible({ timeout: 10000 });
        await btn.click();
        await expect(btn).toHaveAttribute('aria-pressed', 'true');
      }
    } finally {
      await deleteProgram(page.request, programId);
    }
  });

  /**
   * Regression: the program EDIT page's embedded studio used to save nothing
   * server-side ("Guardar" only set local state) — every design changed there
   * vanished on navigation. The studio save must persist on its own, without
   * pressing the page-level "Guardar cambios".
   */
  test('program edit page — studio save persists design without page save @owner', async ({ page }) => {
    const token = await getOwnerToken(page.request);
    const programId = await createProgram(page.request);
    try {
      // ?tab=edit enters edit mode automatically (embedded studio mounts).
      await page.goto(`/programs/${programId}?tab=edit`, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('button', { name: 'Imágenes' })).toBeVisible({ timeout: 20000 });

      await clickTab(page, 'Colores');
      const hex = page.getByTestId('hex-input').first();
      await expect(hex).toBeVisible({ timeout: 10000 });
      await hex.fill('#123456');

      // Studio "Guardar" (exact) — NOT the page's "Guardar cambios".
      const studioSave = page.getByRole('button', { name: 'Guardar', exact: true }).first();
      await expect(studioSave).toBeVisible({ timeout: 10000 });

      // Wait for the save PATCH itself (a GET right after the click races it).
      const saveResp = page.waitForResponse(
        (r) => r.url().includes(`/api/v1/programs/${programId}/`) && r.request().method() === 'PATCH',
        { timeout: 15000 }
      );
      await studioSave.click();
      const patch = await saveResp;
      expect(patch.ok(), `save PATCH must succeed (got ${patch.status()})`).toBe(true);

      // Hard contract: the design persisted to the server on its own.
      const getResp = await page.request.get(`${BASE_API}/api/v1/programs/${programId}/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(getResp.status()).toBe(200);
      const prog = await getResp.json();
      const savedBg = (prog.metadata?.wallet_studio?.colors?.background ?? '') as string;
      expect(savedBg.toLowerCase(), 'edit-page studio save must persist via API').toBe('#123456');

      // And it survives a reload (load path round-trips too).
      await page.reload({ waitUntil: 'domcontentloaded' });
      await clickTab(page, 'Colores');
      await expect(page.getByTestId('hex-input').first()).toHaveValue('#123456', { timeout: 10000 });
    } finally {
      await deleteProgram(page.request, programId);
    }
  });

});

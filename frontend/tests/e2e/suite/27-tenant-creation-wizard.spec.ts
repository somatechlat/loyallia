/**
 * Suite 27 — Tenant Creation Wizard E2E
 * Tests the 4-step tenant creation flow against the current UI:
 * 1. Plan Selection
 * 2. Entity & Data (corporate email is REQUIRED — the API rejects a blank/invalid value)
 * 3. Owner
 * 4. Locations
 *
 * Synced to the live copy/selectors of TenantWizard.tsx (i18n flat keys win
 * in getNestedValue): heading "Nuevo Negocio", step-2 has no section heading,
 * step headings "Propietario" / "Ubicaciones", location placeholders
 * "Ej: Sucursal Centro" / "Ej: Guayaquil", success toast "Negocio registrado"
 * + CreationResultBanner with the owner's email.
 */
import { test, expect } from '@playwright/test';

test.describe('SuperAdmin — Tenant Creation Wizard @superadmin @superadmin', () => {

  test('SA can create a tenant using the 4-step wizard', async ({ page }) => {
    test.setTimeout(90000);
    const suffix = Date.now();
    const tenantName = `E2E Tenant ${suffix}`;
    const ownerEmail = `e2e-owner-${suffix}@loyallia.com`;
    const corporateEmail = `tenant-${suffix}@loyallia.com`;

    await page.goto('/superadmin/tenants', { waitUntil: 'domcontentloaded' });

    // Open wizard
    await page.locator('#btn-wizard-open').click();
    await expect(page.getByRole('heading', { name: 'Nuevo Negocio' })).toBeVisible({ timeout: 10000 });

    // Step 1: Plan Selection
    await expect(page.getByRole('heading', { name: 'Plan y Facturación' })).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: /Starter/i }).first().click();
    await page.locator('#wiz-next').click();

    // Step 2: Entity & Data (no section heading in the current UI — gate on the form)
    await expect(page.locator('#wiz-name')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('#entity-juridica')).toBeVisible();
    await page.locator('#wiz-name').fill(tenantName);
    await page.locator('#wiz-legal').fill(`${tenantName} S.A.`);
    await page.locator('#wiz-ruc').fill('1790000000001');
    // Corporate email is required (marked *, validated client-side and by the API)
    await page.locator('#wiz-corporate-email').fill(corporateEmail);
    await page.locator('#wiz-next').click();

    // Step 3: Owner
    await expect(page.getByRole('heading', { name: 'Propietario' })).toBeVisible({ timeout: 5000 });
    await page.locator('#wiz-owner-fn').fill('John');
    await page.locator('#wiz-owner-ln').fill('Doe');
    await page.locator('#wiz-owner-email').fill(ownerEmail);
    await page.locator('#wiz-next').click();

    // Step 4: Locations (the primary row is prefilled from step 2 data)
    await expect(page.getByRole('heading', { name: 'Ubicaciones' })).toBeVisible({ timeout: 5000 });
    await page.locator('input[placeholder="Ej: Sucursal Centro"]').fill('Matriz E2E');
    await page.locator('input[placeholder="Ej: Guayaquil"]').fill('Quito');

    // Submit
    await page.locator('#wiz-submit').click();

    // Success: toast + creation banner carrying the owner's email
    await expect(page.getByText('Negocio registrado')).toBeVisible({ timeout: 20000 });
    await expect(page.getByTestId('tenant-creation-banner')).toBeVisible();
    await expect(page.getByTestId('tenant-creation-banner')).toContainText(ownerEmail);
  });

});

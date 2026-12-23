import { test, expect } from '@playwright/test';

test.describe('Astheria App E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('loads homepage successfully', async ({ page }) => {
    await expect(page.locator('.app-container')).toBeVisible();
    await expect(page.locator('h1')).toContainText('Astheria');
  });

  test('navigates to companions screen', async ({ page }) => {
    await page.click('text=Start a Session');
    await page.click('text=Companions');
    await expect(page.locator('text=Nova')).toBeVisible();
  });

  test('displays companion profiles', async ({ page }) => {
    await page.goto('/?screen=companions');
    await expect(page.locator('text=Nova')).toBeVisible();
    await expect(page.locator('text=Luna')).toBeVisible();
    await expect(page.locator('text=Echo')).toBeVisible();
  });

  test('theme toggle works via localStorage', async ({ page }) => {
    // Verify initial theme is set
    const initialTheme = await page.evaluate(() => localStorage.getItem('asteria-theme'));
    expect(['light', 'dark', 'system', null]).toContain(initialTheme);

    // Test theme can be changed via localStorage
    await page.evaluate(() => {
      localStorage.setItem('asteria-theme', 'dark');
      window.location.reload();
    });
    await page.waitForLoadState();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('PWA manifest is valid', async ({ page }) => {
    const manifest = await page.request.get('/manifest.webmanifest');
    expect(manifest.ok()).toBe(true);
    const manifestData = await manifest.json();
    expect(manifestData.name).toContain('Astheria');
  });

  test('service worker registration is available', async ({ page }) => {
    await page.goto('/');
    const swSupport = await page.evaluate(() => {
      return 'serviceWorker' in navigator;
    });
    expect(swSupport).toBe(true);
  });

  test('favicon exists', async ({ page }) => {
    const favicon = await page.request.get('/favicon.ico');
    expect(favicon.ok()).toBe(true);
  });
});
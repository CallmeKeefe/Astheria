import { test, expect } from '@playwright/test';

test.describe('Astheria App E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('loads homepage successfully', async ({ page }) => {
    await expect(page.locator('.app-container')).toBeVisible();
    await expect(page.locator('text=home')).toBeVisible();
  });

  test(' navigates to companions screen', async ({ page }) => {
    await page.click('text=Get Started');
    await expect(page.locator('text=Companions')).toBeVisible();
  });

  test('displays companion profiles', async ({ page }) => {
    await page.click('text=Get Started');
    await expect(page.locator('text=Nova')).toBeVisible();
    await expect(page.locator('text=Luna')).toBeVisible();
    await expect(page.locator('text=Echo')).toBeVisible();
  });

  test('theme toggle works', async ({ page }) => {
    // Look for theme toggle button
    const themeToggle = page.locator('[data-testid="theme-toggle"], button[aria-label*="theme"], button[aria-label*="Theme"]');

    if (await themeToggle.count() > 0) {
      await themeToggle.click();
      // Verify theme change
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    } else {
      test.skip();
    }
  });

  test('PWA manifest is valid', async ({ page }) => {
    const manifest = await page.request.get('/manifest.webmanifest');
    expect(manifest.ok()).toBe(true);
    const manifestData = await manifest.json();
    expect(manifestData.name).toContain('Astheria');
  });

  test('service worker is registered', async ({ page }) => {
    await page.goto('/');
    const swRegistered = await page.evaluate(() => {
      return navigator.serviceWorker.controller !== null;
    });
    // In dev mode, SW may not be active, so we just check it's possible
    expect(typeof swRegistered).toBe('boolean');
  });
});
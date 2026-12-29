/**
 * Capture screenshots for visual verification.
 * Desktop and mobile views for Settings, Character Gallery, and Learning Session.
 */

import { chromium } from 'playwright';
import fs from 'node:fs';

const OUTPUT_DIR = 'artifacts/visual-verification';
const DEV_URL = 'http://localhost:4173';

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function takeScreenshot(page, name, width, height) {
  await page.setViewportSize({ width, height });
  await page.screenshot({
    path: `${OUTPUT_DIR}/${name}.png`,
    fullPage: true,
  });
  console.log(`Captured: ${name}.png (${width}x${height})`);
}

async function main() {
  console.log('\n=== Visual Verification Screenshot Capture ===\n');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // 1. Settings desktop (1440×900)
    await page.goto(`${DEV_URL}?screen=settings`);
    await page.waitForSelector('.experience-shell', { timeout: 10000 });
    await takeScreenshot(page, '01-settings-desktop', 1440, 900);

    // 2. Settings mobile (390×844)
    await takeScreenshot(page, '02-settings-mobile', 390, 844);

    // 3. Character Gallery mobile
    await page.goto(`${DEV_URL}?screen=companions`);
    await page.waitForSelector('.companion-grid', { timeout: 10000 });
    await takeScreenshot(page, '03-character-gallery-mobile', 390, 844);

    // 4. Learning Session mobile - need to select character and start session
    await page.locator('button.companion-card:has-text("Astra")').click();
    await page.waitForSelector('.lobby-layout', { timeout: 10000 });
    await page.locator('button:has-text("Start Session")').click();
    await page.waitForSelector('.session-layout', { timeout: 10000 });
    await takeScreenshot(page, '04-learning-session-mobile', 390, 844);

    // 5. Character Gallery desktop (1440×900)
    await page.goto(`${DEV_URL}?screen=companions`);
    await page.waitForSelector('.companion-grid', { timeout: 10000 });
    await takeScreenshot(page, '05-character-gallery-desktop', 1440, 900);

    // 6. Learning Session desktop
    await page.locator('button.companion-card:has-text("Astra")').click();
    await page.waitForSelector('.lobby-layout', { timeout: 10000 });
    await page.locator('button:has-text("Start Session")').click();
    await page.waitForSelector('.session-layout', { timeout: 10000 });
    await takeScreenshot(page, '06-learning-session-desktop', 1440, 900);

    // 7. Home screen mobile
    await page.goto(`${DEV_URL}`);
    await page.waitForSelector('.app-container', { timeout: 10000 });
    await takeScreenshot(page, '07-home-mobile', 390, 844);

    // 8. Home screen desktop
    await takeScreenshot(page, '08-home-desktop', 1440, 900);

    console.log('\n=== Screenshot Capture Complete ===');
    console.log(`Output: ${OUTPUT_DIR}/`);

  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch(console.error);
/**
 * Record video of character animations for visual verification.
 * Uses Playwright's video recording capability.
 * Records at 1280x800 full viewport with named output files.
 */

import { chromium } from 'playwright';
import fs from 'node:fs';

const OUTPUT_DIR = 'artifacts/character-experience-review/final';
const DEV_URL = 'http://localhost:5173';

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function recordCharacter(characterId, characterName, outputName) {
  console.log(`\nRecording ${characterName} idle animation (15 seconds)...\n`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: {
      dir: OUTPUT_DIR,
      name: outputName,
      size: { width: 1280, height: 800 }
    }
  });

  const page = await context.newPage();

  try {
    // Navigate to companions gallery
    // First go directly to companions screen via URL parameter
    await page.goto(`${DEV_URL}?screen=companions`);
    await page.waitForSelector('.app-container', { timeout: 10000 });
    await page.waitForSelector('.companion-grid', { timeout: 10000 });
    console.log(`[${characterName}] Gallery screen loaded`);

    // Select character by name
    await page.locator(`button.companion-card:has-text("${characterName}")`).click();
    // Wait for precall screen to be visible (client-side routing changes screen state)
    await page.waitForSelector('.lobby-layout, .precall', { timeout: 10000 });
    console.log(`[${characterName}] Selected, navigated to precall`);

    // Verify selected companion on precall
    const headerName = await page.locator('h1').first().textContent();
    console.log(`[${characterName}] Precall header: "${headerName}"`);

    // Enter session
    await page.locator('button:has-text("Start Session")').click();
    // Wait for session screen to be visible
    await page.waitForSelector('.session-layout, .active-session-shell', { timeout: 10000 });
    console.log(`[${characterName}] Entered session`);

    // Verify character renderer with data-character-id
    const renderer = await page.locator('.character-renderer[data-character-id]').first();
    const actualId = await renderer.getAttribute('data-character-id');
    if (actualId !== characterId) {
      throw new Error(`Character ID mismatch: expected "${characterId}", got "${actualId}"`);
    }
    console.log(`[${characterName}] Verified characterId="${actualId}" matches expected "${characterId}"`);

    // Verify session header shows the correct character name
    const sessionName = await page.locator('.call-header__info h2').first().textContent();
    if (sessionName !== characterName) {
      throw new Error(`Session name mismatch: expected "${characterName}", got "${sessionName}"`);
    }
    console.log(`[${characterName}] Session header shows "${sessionName}"`);

    // Verify SVG loaded (no fallback)
    const svgCount = await page.locator('.character-canvas svg').count();
    if (svgCount === 0) {
      throw new Error('SVG not loaded for character');
    }
    console.log(`[${characterName}] SVG loaded in canvas`);

    // Wait for animation to settle
    await page.waitForTimeout(1000);

    // Record 15 seconds of idle animation
    await page.waitForTimeout(15000);
    console.log(`[${characterName}] Recording complete`);

  } finally {
    await context.close();
    await browser.close();
  }
}

async function main() {
  console.log('Starting character animation video recordings...\n');
  console.log('Output:', OUTPUT_DIR);

  await recordCharacter('astra', 'Astra', 'astra-verified.webm');
  await recordCharacter('mira', 'Mira', 'mira-verified.webm');

  console.log('\nRecording process complete.');
}

main().catch(console.error);
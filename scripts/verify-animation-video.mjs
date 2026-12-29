/**
 * Video recording script for breathing animation verification.
 * Records actual video to verify animation implementation.
 * Uses Playwright's video recording capability.
 */

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const OUTPUT_DIR = 'artifacts/character-experience-review/recordings';
const DEV_URL = 'http://localhost:5173';

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function recordAstraBreathing() {
  const browser = await chromium.launch({ headless: true });

  // Use video recording - capture to file
  const context = await browser.newContext({
    viewport: { width: 500, height: 400 },
    recordVideo: {
      dir: OUTPUT_DIR,
      options: {
        // Record in VP8 format (WebM)
        codec: 'vp8',
        // 15 seconds at 30fps
        quality: 'medium'
      }
    }
  });

  const page = await context.newPage();

  try {
    console.log('Recording Astra idle animation (15 seconds)...\n');

    await page.goto(DEV_URL);
    await page.waitForSelector('.character-renderer', { timeout: 5000 });

    // Wait for animation to settle
    await page.waitForTimeout(1000);

    // Record video (Playwright records entire page actions)
    const startTime = Date.now();
    await page.waitForTimeout(15000);
    const elapsed = Date.now() - startTime;

    console.log(`Recording completed in ${elapsed}ms`);

  } finally {
    await context.close();
    await browser.close();
  }
}

async function recordMiraBreathing() {
  const browser = await chromium.launch({ headless: true });

  const context = await browser.newContext({
    viewport: { width: 500, height: 400 },
    recordVideo: {
      dir: OUTPUT_DIR,
      options: {
        codec: 'vp8',
        quality: 'medium'
      }
    }
  });

  const page = await context.newPage();

  try {
    console.log('Recording Mira idle animation (15 seconds)...\n');

    await page.goto(`${DEV_URL}`);

    // Click on Mira companion (if available) or navigate to show Mira
    const miraButton = await page.$('text=Mira');
    if (miraButton) {
      await miraButton.click();
      await page.waitForTimeout(1000);
    }

    await page.waitForSelector('.character-renderer', { timeout: 5000 });
    await page.waitForTimeout(1000);

    const startTime = Date.now();
    await page.waitForTimeout(15000);
    const elapsed = Date.now() - startTime;

    console.log(`Recording completed in ${elapsed}ms`);

  } finally {
    await context.close();
    await browser.close();
  }
}

async function main() {
  console.log('Starting animation verification recordings...\n');
  console.log('Output directory:', OUTPUT_DIR);
  console.log('');

  try {
    await recordAstraBreathing();
  } catch (e) {
    console.error('Astra recording failed:', e.message);
  }

  try {
    await recordMiraBreathing();
  } catch (e) {
    console.error('Mira recording failed:', e.message);
  }

  console.log('\nRecording process complete.');
  console.log('Note: Playwright video recording captures page actions, not raw animation frames.');
  console.log('For true breathing verification, we need frame-by-frame screenshots with timing.');
}

main().catch(console.error);
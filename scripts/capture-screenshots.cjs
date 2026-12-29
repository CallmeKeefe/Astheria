const playwright = require('playwright');
const fs = require('fs');
const path = require('path');

const OUTPUT_DIR = 'artifacts/astheria-review';
const DEV_URL = 'http://localhost:5173';  // Dev server for debug panel
const PREVIEW_URL = 'http://localhost:4173';  // Preview for production shots

async function captureScreenshots() {
  // Create output directory
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const browser = await playwright.chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('Capturing screenshots from local preview server...');

  // Wait for server to be ready
  let ready = false;
  for (let i = 0; i < 15; i++) {
    try {
      await page.goto(DEV_URL, { timeout: 5000 });
      ready = true;
      break;
    } catch (e) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  if (!ready) {
    console.error('Server not ready at', DEV_URL);
    await browser.close();
    process.exit(1);
  }

  try {
    // 1. Home/Desktop
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DEV_URL);
    await page.screenshot({ path: path.join(OUTPUT_DIR, '01-home-desktop.png') });
    console.log('✓ Captured 01-home-desktop.png');

    // 2. Home/Mobile
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(DEV_URL);
    await page.screenshot({ path: path.join(OUTPUT_DIR, '02-home-mobile.png') });
    console.log('✓ Captured 02-home-mobile.png');

    // 3. Character Gallery
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${DEV_URL}?screen=companions`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, '03-character-gallery.png') });
    console.log('✓ Captured 03-character-gallery.png');

    // 4. Session Preparation
    await page.goto(`${DEV_URL}?screen=precall`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, '04-session-preparation.png') });
    console.log('✓ Captured 04-session-preparation.png');

    // 5. Learning Session
    await page.goto(`${DEV_URL}?screen=session`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, '05-learning-session.png') });
    console.log('✓ Captured 05-learning-session.png');

    // 6. Debug Panel with Speaking state
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DEV_URL);

    // Click on debug/developer button (Development / Debug in dev mode)
    const devButton = await page.$('text=Development / Debug');
    if (devButton) {
      await devButton.click();
      await page.waitForTimeout(1000);

      // Click Speaking state
      const speakingBtn = await page.$('button.state-pill:has-text("Speaking")');
      if (speakingBtn) {
        await speakingBtn.click();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUTPUT_DIR, '06-speaking.png') });
        console.log('✓ Captured 06-speaking.png');
      }

      // Click Listening state
      const listeningBtn = await page.$('button.state-pill:has-text("Listening")');
      if (listeningBtn) {
        await listeningBtn.click();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUTPUT_DIR, '07-listening.png') });
        console.log('✓ Captured 07-listening.png');
      }

      // Click Happy state for variety
      const happyBtn = await page.$('button.state-pill:has-text("Happy")');
      if (happyBtn) {
        await happyBtn.click();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUTPUT_DIR, '08-happy.png') });
        console.log('✓ Captured 08-happy.png');
      }
    }

    // 9. Session Summary
    await page.goto(`${DEV_URL}?screen=summary`);
    await page.screenshot({ path: path.join(OUTPUT_DIR, '09-session-summary.png') });
    console.log('✓ Captured 09-session-summary.png');

    // 10. Companion Detail from Gallery
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${DEV_URL}?screen=companions`);
    // Click on a companion card
    await page.click('.companion-card');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUTPUT_DIR, '10-companion-detail.png') });
    console.log('✓ Captured 10-companion-detail.png');

    console.log(`\nAll screenshots saved to ${OUTPUT_DIR}/`);
  } catch (error) {
    console.error('Error capturing screenshots:', error);
  } finally {
    await browser.close();
  }
}

captureScreenshots();
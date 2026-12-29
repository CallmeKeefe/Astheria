#!/usr/bin/env python3
"""
Screenshot capture script for Astheria visual verification.
Captures screenshots from the local development server at http://localhost:4173
"""

import subprocess
import os
import time

OUTPUT_DIR = "artifacts/astheria-review"
BASE_URL = "http://localhost:4173"

# Create output directory
os.makedirs(OUTPUT_DIR, exist_ok=True)

# Try to use playwright Python
try:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)
        page = browser.new_page()

        print("Capturing screenshots from local preview server...")

        # Wait for server to be ready
        for i in range(10):
            try:
                page.goto(BASE_URL, timeout=5000)
                break
            except:
                time.sleep(1)

        # 1. Home/Desktop
        page.set_viewport_size({"width": 1440, "height": 900})
        page.goto(BASE_URL)
        page.screenshot(path=f"{OUTPUT_DIR}/01-home-desktop.png")
        print("✓ Captured 01-home-desktop.png")

        # 2. Home/Mobile
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(BASE_URL)
        page.screenshot(path=f"{OUTPUT_DIR}/02-home-mobile.png")
        print("✓ Captured 02-home-mobile.png")

        # 3. Character Gallery
        page.set_viewport_size({"width": 1440, "height": 900})
        page.goto(f"{BASE_URL}?screen=companions")
        page.screenshot(path=f"{OUTPUT_DIR}/03-character-gallery.png")
        print("✓ Captured 03-character-gallery.png")

        # 4. Session Preparation
        page.goto(f"{BASE_URL}?screen=precall")
        page.screenshot(path=f"{OUTPUT_DIR}/04-session-preparation.png")
        print("✓ Captured 04-session-preparation.png")

        # 5. Learning Session
        page.goto(f"{BASE_URL}?screen=session")
        page.screenshot(path=f"{OUTPUT_DIR}/05-learning-session.png")
        print("✓ Captured 05-learning-session.png")

        # 6. Session Summary
        page.goto(f"{BASE_URL}?screen=summary")
        page.screenshot(path=f"{OUTPUT_DIR}/10-session-summary.png")
        print("✓ Captured 10-session-summary.png")

        browser.close()
        print(f"\nAll screenshots saved to {OUTPUT_DIR}/")

except ImportError:
    print("Playwright Python not installed. Install with: pip install playwright")
    print("Then run: python -m playwright install chromium")
except Exception as e:
    print(f"Error capturing screenshots: {e}")
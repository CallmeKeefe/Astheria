#!/usr/bin/env python3
"""Create contact sheet and verify screenshots."""
import os
import zipfile
from PIL import Image

BASE_DIR = "artifacts/astheria-review"
OUTPUT_DIR = "artifacts/visual-verification"

# Screenshot info: filename -> (description, width, height)
screenshots = [
    ("01-home-desktop.png", "Desktop Home Screen", 1440, 900),
    ("02-home-mobile.png", "Mobile Home Screen", 390, 844),
    ("03-character-gallery.png", "Character Gallery", 1440, 900),
    ("04-session-preparation.png", "Session Preparation (Precall)", 1440, 900),
    ("05-learning-session.png", "Learning Session Active", 1440, 900),
    ("06-speaking.png", "Debug Panel - Speaking State", 1440, 900),
    ("07-listening.png", "Debug Panel - Listening State", 1440, 900),
    ("08-happy.png", "Debug Panel - Happy State", 1440, 900),
    ("09-session-summary.png", "Session Summary", 1440, 900),
    ("10-companion-detail.png", "Companion Detail View", 1440, 900),
]

def create_contact_sheet():
    """Create a contact sheet with all screenshots."""
    # Open all images
    images = []
    for filename, desc, w, h in screenshots:
        path = os.path.join(BASE_DIR, filename)
        if os.path.exists(path):
            img = Image.open(path)
            # Resize to thumbnail (300px wide)
            thumb = img.copy()
            thumb.thumbnail((300, 300))
            images.append((thumb, desc, w, h))

    if not images:
        print("No screenshots found!")
        return False

    # Create contact sheet: 2 columns, variable rows
    thumb_width = 320
    thumb_height = 240
    margin = 10
    padding = 5

    cols = 2
    rows = (len(images) + cols - 1) // cols

    sheet_width = cols * (thumb_width + margin + padding * 2) + margin
    sheet_height = rows * (thumb_height + 100 + margin + padding * 2) + margin

    sheet = Image.new('RGB', (sheet_width, sheet_height), color='white')

    for i, (img, desc, orig_w, orig_h) in enumerate(images):
        col = i % cols
        row = i // cols

        x = margin + col * (thumb_width + margin + padding * 2)
        y = margin + row * (thumb_height + 100 + margin + padding * 2)

        # Paste thumbnail
        sheet.paste(img, (x + 5, y))

        # Add label
        from PIL import ImageDraw, ImageFont
        draw = ImageDraw.Draw(sheet)

        # Try to use a default font
        try:
            font = ImageFont.truetype("arial.ttf", 12)
        except:
            font = ImageFont.load_default()

        label = f"{i+1:02d}: {desc}\n({orig_w}x{orig_h})"
        draw.text((x + 5, y + thumb_height + 5), label, fill='black', font=font)

    # Save contact sheet
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    sheet_path = os.path.join(OUTPUT_DIR, "contact-sheet.png")
    sheet.save(sheet_path)
    print(f"Created contact sheet: {sheet_path}")

    # Create ZIP archive
    zip_path = os.path.join(OUTPUT_DIR, "astheria-visual-evidence.zip")
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zf:
        # Add contact sheet
        zf.write(sheet_path, "contact-sheet.png")

        # Add all screenshots
        for filename, desc, w, h in screenshots:
            src = os.path.join(BASE_DIR, filename)
            if os.path.exists(src):
                zf.write(src, f"screenshots/{filename}")

    print(f"Created ZIP archive: {zip_path}")
    return True

def list_screenshot_info():
    """List all screenshot paths and dimensions."""
    print("\n=== Screenshot Details ===")
    for filename, desc, expected_w, expected_h in screenshots:
        path = os.path.join(BASE_DIR, filename)
        if os.path.exists(path):
            img = Image.open(path)
            actual_w, actual_h = img.size
            print(f"{filename}: {path}")
            print(f"  Description: {desc}")
            print(f"  Dimensions: {actual_w}x{actual_h} (expected: {expected_w}x{expected_h})")
            if actual_w != expected_w or actual_h != expected_h:
                print(f"  WARNING: Dimension mismatch!")
            print()
        else:
            print(f"{filename}: NOT FOUND at {path}")
            print()

if __name__ == "__main__":
    list_screenshot_info()
    create_contact_sheet()
from pathlib import Path
from base64 import b64decode
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch()
    t = b.new_page()
    t.on("pageerror", lambda e: print(e))
    t.goto(Path("tools/paint.html").resolve().as_uri())
    Path("docs/art/lake.webp").write_bytes(
        b64decode(t.locator("canvas").evaluate("e=>e.toDataURL('image/webp',0.93).split(',')[1]"))
    )
    b.close()

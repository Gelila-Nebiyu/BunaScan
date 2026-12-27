"""Take the README screenshots of the built app, using a real leaf photo.

    cd web && npm run build && cd ..
    python scripts/screenshots.py path/to/a_leaf_photo.jpg

Needs: pip install playwright && playwright install chromium. Writes docs/app-*.png and fills the
<!-- SHOTS:START --> block in README.md.
"""
from __future__ import annotations

import functools
import http.server
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def serve() -> http.server.ThreadingHTTPServer:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT / "web" / "dist"))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def main(photo: str):
    server = serve()
    url = f"http://127.0.0.1:{server.server_address[1]}/"
    docs = ROOT / "docs"
    docs.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        d = b.new_context(viewport={"width": 1280, "height": 860}, device_scale_factor=2, reduced_motion="reduce").new_page()
        d.goto(url)
        d.wait_for_function("!document.querySelector('[data-testid=choose]').disabled", timeout=60000)
        d.set_input_files("[data-testid=choose]", photo)
        d.wait_for_selector("[data-probs]", timeout=60000)
        d.wait_for_timeout(400)
        d.evaluate("window.scrollTo(0, 0)")
        d.screenshot(path=str(docs / "app-hero.png"))
        d.locator("#scan").screenshot(path=str(docs / "app-desktop.png"))
        d.locator("#evidence").screenshot(path=str(docs / "app-results.png"))
        m = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, reduced_motion="reduce").new_page()
        m.goto(url)
        m.wait_for_function("!document.querySelector('[data-testid=choose]').disabled", timeout=60000)
        m.set_input_files("[data-testid=choose]", photo)
        m.wait_for_selector("[data-probs]", timeout=60000)
        m.wait_for_timeout(400)
        m.evaluate("document.querySelector('#scan').scrollIntoView()")
        m.wait_for_timeout(300)
        m.screenshot(path=str(docs / "app-phone.png"))
        b.close()
    readme = ROOT / "README.md"
    block = ("<p align=\"center\"><img src=\"docs/app-hero.png\" alt=\"BunaScan home page\" width=\"860\"></p>\n"
             "<p align=\"center\"><img src=\"docs/app-desktop.png\" alt=\"BunaScan on a laptop: leaf photo with heat map and the model's answer\" width=\"860\"></p>\n"
             "<p align=\"center\"><sub>Warm colours mark where the model's evidence came from. On some photos part of it falls on the paper beside the leaf, a known weakness (see <i>What I learned from the experiments</i> below).</sub></p>\n"
             "<p align=\"center\"><img src=\"docs/app-phone.png\" alt=\"BunaScan on a phone\" width=\"260\"> "
             "<img src=\"docs/app-results.png\" alt=\"Measured results and limits\" width=\"440\"></p>")
    text = readme.read_text(encoding="utf-8")
    text = re.sub(r"<!-- SHOTS:START -->.*?<!-- SHOTS:END -->", f"<!-- SHOTS:START -->\n{block}\n<!-- SHOTS:END -->", text, flags=re.S)
    readme.write_text(text, encoding="utf-8")
    print("wrote docs/app-desktop.png, app-phone.png, app-results.png and updated README.md")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])

"""Saves the pictures drawn by thumbs.html. Needs the dev server on 5180 and Playwright."""
import base64, json, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(__file__).parent.parent / 'src/assets'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    g = b.new_page(); g.on('pageerror', lambda e: print('E', e))
    g.goto('http://localhost:5180/tools/thumbs.html'); g.wait_for_selector('body[data-ready]', timeout=400000)
    r = g.evaluate('OUT'); b.close()
(out / 'thumbs.json').write_text(json.dumps(r['map']))
for k, n in (('sheet', 'thumbs.webp'), ('looks', 'looks.webp')): (out / n).write_bytes(base64.b64decode(r[k].split(',')[1]))

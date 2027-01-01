"""Build a portable static page. Only --bake needs Chromium and Playwright."""
from pathlib import Path
import base64
import json
import hashlib
import re
import shutil
import subprocess
import sys

base = Path(__file__).resolve().parent
out = base / "build"
out.mkdir(exist_ok=True)
asset = base / "web/atlas.json"
# A hosted build can use the verified release binary without the Blood toolchain.
release = base / "runtime"
source_digest = hashlib.sha256((base / "src/bellwild.blood").read_bytes()).hexdigest()
if "--hosted" in sys.argv:
    if source_digest != (release / "source.sha256").read_text().strip():
        sys.exit("Run python3 build.py --release-assets after changing the Blood source.")
    shutil.copyfile(release / "game.wasm", out / "game.wasm")
elif "--web-only" not in sys.argv:
    subprocess.run(["blood", "build", "bellwild", "--release", "--target",
                    "wasm32-unknown-unknown", "--emit", "cdylib", "-o", "build/game.wasm"],
                   cwd=base, check=True)
    if "--release-assets" in sys.argv:
        release.mkdir(exist_ok=True)
        shutil.copyfile(out / "game.wasm", release / "game.wasm")
        (release / "source.sha256").write_text(source_digest + "\n")

world = (base / "web/world.js").read_text()
if "--bake" in sys.argv:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page()
        terrain = page.evaluate("""() => {
        'use strict';
        """ + world + """
        const canvas = makeGround();
        return {image:canvas.toDataURL("image/webp",.94), objects, walls};
        }""")
        asset.write_text(json.dumps(terrain, separators=(',', ':')))
        browser.close()

src = (base / "src/bellwild.blood").read_text().split("pub struct World {")[1].split("}")[0]
fields = re.findall(r"(\w+): f64", src)
binary = base64.b64encode((out / "game.wasm").read_bytes()).decode()
atlas = asset.read_text() if asset.exists() and "--live" not in sys.argv else "null"
code = f"const fields={fields}, binary='{binary}', baked={atlas};\n"
for key, filename in [("bossMusic", "bell-hermit.mp3"), ("swordImpact", "sword-hit.wav")]:
    encoded = base64.b64encode((base / "web/audio" / filename).read_bytes()).decode()
    code += f"const {key}='{encoded}';\n"
code += world + "\n"
for name in ["models", "audio", "ui", "game"]:
    code += (base / ("web/" + name + ".js")).read_text() + "\n"
(out / "index.html").write_text((base / "web/shell.html").read_text().replace("/*BUNDLE*/", code))

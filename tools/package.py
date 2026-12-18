"""Package only the allowlisted application files. No server or Node needed to open the ZIP."""

import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
source = root / "docs"
version = json.loads((root / "package.json").read_text("utf8"))["version"]
output = root / "dist" / f"ZhiJi-{version}.zip"
output.parent.mkdir(exist_ok=True)
html = (source / "index.html").read_text("utf8")
module = '<script type="module" src="./app.mjs"></script>'
if html.count(module) != 1:
    raise ValueError("Check the HTML entry point before building the offline edition.")
html = html.replace(module, '<script defer src="./app.js"></script>')
# Bundle ES modules to a classic script so file:// does not require CORS flags.
js = subprocess.run(
    [
        "node",
        "-e",
        "require('esbuild').buildSync({entryPoints:['docs/app.mjs'],bundle:true,format:'iife',charset:'utf8',target:'es2022'})",
    ],
    cwd=root,
    check=True,
    capture_output=True,
).stdout
if not js:
    raise ValueError("The bundled application is empty.")
with ZipFile(output, "w", compression=ZIP_DEFLATED) as package:
    package.writestr("ZhiJi/index.html", html.encode("utf8"))
    package.writestr("ZhiJi/app.js", js)
    package.write(root / "tools" / "offline.txt", "ZhiJi/使用说明.txt")
    for filename in [
        "style.css",
        "settings.css",
        "engine.js",
        "art/logo.svg",
        "art/lake.webp",
        "art/book.svg",
        "art/boat.svg",
        "art/flowers.svg",
        "art/compass.svg",
    ]:
        package.write(source / filename, "ZhiJi/" + filename)
print(output.name, "SHA256:", hashlib.sha256(output.read_bytes()).hexdigest())

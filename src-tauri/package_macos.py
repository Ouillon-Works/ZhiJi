"""Package an already-built macOS executable; no certificates or network needed."""
import argparse
import hashlib
import json
import os
import plistlib
import shutil
import subprocess
import tempfile
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TARGETS = {"aarch64-apple-darwin": "arm64", "x86_64-apple-darwin": "x86_64"}


def run(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL)


def icon(source, dest, tmp):
    folder = tmp / "AppIcon.iconset"
    folder.mkdir()
    for size in (16, 32, 128, 256, 512):
        for scale, suffix in ((1, ""), (2, "@2x")):
            pixels = str(size * scale)
            output = folder / f"icon_{size}x{size}{suffix}.png"
            run("sips", "-z", pixels, pixels, source, "--out", output)
    run("iconutil", "-c", "icns", folder, "-o", dest)


def verify(bundle, exe, arch, metadata):
    contents = bundle / "Contents"
    run("plutil", "-lint", contents / "Info.plist")
    if plistlib.loads((contents / "Info.plist").read_bytes()) != metadata:
        raise ValueError("Unexpected Info.plist")
    if (contents / "Resources/AppIcon.icns").read_bytes()[:4] != b"icns":
        raise ValueError("Invalid application icon")
    binary = contents / "MacOS" / exe
    if not os.access(binary, os.X_OK):
        raise ValueError("Missing executable bit")
    actual = subprocess.check_output(["lipo", "-archs", binary], text=True).strip()
    if actual != arch:
        raise ValueError(f"Expected {arch}, got {actual}")
    run("codesign", "--verify", "--strict", "--verbose=2", bundle)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("target", choices=TARGETS)
    args = parser.parse_args()
    arch = TARGETS[args.target]
    conf = json.loads((ROOT / "tauri.conf.json").read_text())
    package = tomllib.loads((ROOT / "Cargo.toml").read_text())["package"]
    title, exe, version = conf["productName"], package["name"], conf["version"]
    if version != package["version"]:
        raise ValueError("Version mismatch between Cargo and Tauri")
    target = ROOT / "target"
    binary = target / args.target / "release" / exe
    dist = target / "macos-dist" / arch
    dist.mkdir(parents=True, exist_ok=True)
    metadata = dict(
        CFBundleName=title, CFBundleDisplayName=title, CFBundleExecutable=exe,
        CFBundleIdentifier=conf["identifier"], CFBundleIconFile="AppIcon.icns",
        CFBundleShortVersionString=version, CFBundleVersion=os.getenv("GITHUB_RUN_NUMBER", "1"),
        CFBundlePackageType="APPL", NSHighResolutionCapable=True,
        LSMinimumSystemVersion=os.getenv("MACOSX_DEPLOYMENT_TARGET", "11.0"),
    )
    extra = ROOT / "Info.plist"
    if extra.exists():
        metadata.update(plistlib.loads(extra.read_bytes()))
    if exe == "singisland" and not metadata.get("NSMicrophoneUsageDescription", "").strip():
        raise ValueError("Missing microphone consent text")
    with tempfile.TemporaryDirectory() as folder:
        tmp = Path(folder)
        app = tmp / (title + ".app")
        contents = app / "Contents"
        for subdir in ("MacOS", "Resources"):
            (contents / subdir).mkdir(parents=True)
        shutil.copy(binary, contents / "MacOS" / exe)
        icon(ROOT / conf["bundle"]["icon"][0], contents / "Resources/AppIcon.icns", tmp)
        (contents / "Info.plist").write_bytes(plistlib.dumps(metadata))
        run("xattr", "-cr", app)
        # Ad hoc only. No Developer ID signature or notarization is implied.
        run("codesign", "--force", "--sign", "-", app)
        verify(app, exe, arch, metadata)
        archive = tmp / f"{exe}-{version}-macOS-{arch}.zip"
        run("ditto", "-c", "-k", "--keepParent", app, archive)
        run("ditto", "-x", "-k", archive, tmp / "check")
        verify(tmp / "check" / app.name, exe, arch, metadata)
        with archive.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        shutil.copyfile(archive, dist / archive.name)
        (dist / "SHA256SUMS").write_text(f"{digest}  {archive.name}\n")


if __name__ == "__main__":
    main()

"""Shrink a downloaded leaf dataset into one small zip, and group near-duplicate photos.

Needs only Pillow. Run it on the folder you extracted from the dataset download:

    python prepare_subset.py "C:/Downloads/coffee_leaves" --out buna_subset.zip
    python prepare_subset.py --inspect "C:/Downloads/coffee_leaves"     # just print what is inside

The source folder must contain one sub-folder per class (searched recursively). Class folders are
renamed to healthy / rust / leaf_spot / miner / cercospora / phoma when their names say so (English or
Spanish); pass --map "Folder A=healthy,Folder B=rust" to choose names yourself.

Photos are made upright from their EXIF rotation, shrunk, and re-saved as JPEG. Photos that look
nearly identical (the same leaf shot twice, or an exact copy) get the same group id in manifest.json,
and the training code keeps each group on one side of the train/test split so the test is honest.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

from PIL import Image, ImageOps

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
# (longest side in pixels, JPEG quality), tried in order until the zip fits
LADDER = [(320, 85), (288, 82), (256, 80), (224, 78), (192, 75), (160, 70)]
NAME_RULES = [  # checked in order; first match wins
    ("healthy", ("health", "sana", "sano", "normal", "sin enfermedad")),
    ("rust", ("rust", "roya")),
    ("leaf_spot", ("spot", "mancha", "ojo de gallo", "ojo gallo", "mycena", "citricolor")),
    ("miner", ("miner", "minador")),
    ("cercospora", ("cercospora",)),
    ("phoma", ("phoma",)),
]


def canonical_class(folder: str, overrides: dict[str, str] | None = None) -> str:
    if overrides and folder in overrides:
        return overrides[folder]
    low = re.sub(r"[_\-]+", " ", folder.lower())  # "Ojo_Gallo" -> "ojo gallo"
    for name, words in NAME_RULES:
        if any(w in low for w in words):
            return name
    return re.sub(r"[^a-z0-9]+", "_", low).strip("_") or "class"


def find_images(source: Path) -> dict[str, list[Path]]:
    """class folder name -> image files (a class folder is any folder that directly holds images)."""
    found: dict[str, list[Path]] = defaultdict(list)
    for f in sorted(source.rglob("*")):
        if f.is_file() and f.suffix.lower() in IMAGE_EXTENSIONS and f.parent != source:
            found[f.parent.name].append(f)
    return dict(found)


def dhash(im: Image.Image) -> int:
    px = list(im.convert("L").resize((9, 8), Image.LANCZOS).tobytes())
    bits = 0
    for row in range(8):
        for col in range(8):
            bits = (bits << 1) | (px[row * 9 + col] > px[row * 9 + col + 1])
    return bits


def group_near_duplicates(hashes: list[int], max_distance: int = 4) -> list[int]:
    """Union-find over pairs whose 64-bit hashes differ in at most max_distance bits."""
    parent = list(range(len(hashes)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(len(hashes)):
        for j in range(i + 1, len(hashes)):
            if bin(hashes[i] ^ hashes[j]).count("1") <= max_distance:
                parent[find(i)] = find(j)
    return [find(i) for i in range(len(hashes))]


HOLD = 400  # photos are kept in memory at most this many pixels on the longest side (the largest output is 320)


def load_upright(path: Path) -> Image.Image:
    """Open a photo, rotate it upright and shrink it straight away.

    Full-size phone photos take ~35 MB each once decoded, so keeping 1,500 of them in memory crashes small machines.
    """
    with Image.open(path) as im:
        im.draft("RGB", (HOLD * 2, HOLD * 2))  # JPEGs decode at reduced size, much faster and lighter
        im = ImageOps.exif_transpose(im).convert("RGB")
    im.thumbnail((HOLD, HOLD), Image.LANCZOS)
    return im


def encode(im: Image.Image, longest: int, quality: int) -> bytes:
    scale = longest / max(im.size)
    if scale < 1:
        im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=quality, optimize=True)
    return buf.getvalue()


def build(source: Path, out: Path, max_mb: float, overrides: dict[str, str]) -> dict:
    folders = find_images(source)
    if len(folders) < 2:
        sys.exit(f"Found {len(folders)} class folder(s) under {source}. Expected one sub-folder per class. Try --inspect.")
    rows = []  # (class, original path)
    for folder, files in sorted(folders.items()):
        cls = canonical_class(folder, overrides)
        rows += [(cls, f) for f in files]
    names = sorted({c for c, _ in rows})
    print("classes:", ", ".join(f"{n} ({sum(1 for c, _ in rows if c == n)})" for n in names))
    for folder in sorted(folders):
        print(f"  folder '{folder}' -> {canonical_class(folder, overrides)}")

    images, hashes, bad = [], [], 0
    for i, (_, path) in enumerate(rows):
        try:
            im = load_upright(path)
        except Exception as e:  # a corrupt file should not stop the run
            print(f"  skipping {path.name}: {e}")
            bad += 1
            images.append(None)
            hashes.append(0)
            continue
        images.append(im)
        hashes.append(dhash(im))
        if (i + 1) % 250 == 0:
            print(f"  read {i + 1}/{len(rows)}")
    keep = [i for i, im in enumerate(images) if im is not None]
    groups = group_near_duplicates([hashes[i] for i in keep])
    group_sizes = Counter(groups)
    dup_images = sum(s for s in group_sizes.values() if s > 1)
    print(f"{len(keep)} usable photos, {dup_images} of them have a near-duplicate (kept together in one split)")

    for longest, quality in LADDER:
        files, manifest = {}, {}
        counters: Counter = Counter()
        for pos, i in enumerate(keep):
            cls = rows[i][0]
            counters[cls] += 1
            rel = f"{cls}/{counters[cls]:04d}.jpg"
            files[rel] = encode(images[i], longest, quality)
            manifest[rel] = {"original": rows[i][1].name, "group": f"g{groups[pos]}"}
        total = sum(len(b) for b in files.values())
        if total <= max_mb * 1e6 * 0.97 or (longest, quality) == LADDER[-1]:
            break
        print(f"  {total / 1e6:.1f} MB at {longest}px is over {max_mb} MB, shrinking further")
    info = {"settings": {"longest_side": longest, "jpeg_quality": quality}, "classes": names,
            "counts": dict(counters), "near_duplicate_photos": dup_images, "files": manifest}
    with zipfile.ZipFile(out, "w", zipfile.ZIP_STORED) as z:  # JPEGs do not compress further
        for rel, data in files.items():
            z.writestr(rel, data)
        z.writestr("manifest.json", json.dumps(info))
    print(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB) at {longest}px, quality {quality}")
    return info


def inspect(source: Path) -> None:
    folders = find_images(source)
    print(f"{source}: {len(folders)} folder(s) that hold images")
    for folder, files in sorted(folders.items()):
        sizes = Counter()
        for f in files[:20]:
            try:
                with Image.open(f) as im:
                    sizes[im.size] += 1
            except Exception:
                pass
        print(f"  {folder!r}: {len(files)} images, e.g. {files[0].name}, typical size {sizes.most_common(1)[0][0] if sizes else '?'}"
              f" -> class '{canonical_class(folder)}'")
    others = Counter(f.suffix.lower() for f in source.rglob("*") if f.is_file() and f.suffix.lower() not in IMAGE_EXTENSIONS)
    if others:
        print("  other file types:", dict(others))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("source", type=Path)
    ap.add_argument("--out", type=Path, default=Path("buna_subset.zip"))
    ap.add_argument("--max-mb", type=float, default=24.0, help="target zip size (default fits a 30 MB upload limit)")
    ap.add_argument("--map", default="", help='rename folders, e.g. "Folder A=healthy,Folder B=rust"')
    ap.add_argument("--inspect", action="store_true")
    a = ap.parse_args()
    if not a.source.is_dir():
        sys.exit(f"{a.source} is not a folder. Extract the dataset's zip first, then pass the extracted folder.")
    overrides = dict(pair.split("=", 1) for pair in a.map.split(",") if "=" in pair)
    inspect(a.source) if a.inspect else build(a.source, a.out, a.max_mb, overrides)

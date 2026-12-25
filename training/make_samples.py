"""Copy a few TEST-split photos into the web app so visitors can try it without a leaf.

    python training/make_samples.py --run runs/main --per-class 3

Only photos from the held-out test split are used, never training photos, and the credit for the
dataset is written into the manifest. Check the dataset's licence allows redistribution first
(the recommended dataset is CC BY 4.0, which does, with attribution).
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from PIL import Image

from data import find_dataset, load_image, unpack_if_zip


def main(a):
    run = Path(a.run)
    classes = json.loads((run / "classes.json").read_text())
    info = json.loads((run / "run_info.json").read_text())
    root = unpack_if_zip(Path(a.data or info["data"]))
    find_dataset(root)  # validates the layout
    test = json.loads((run / "splits.json").read_text())["test"]
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    items, taken = [], {c: 0 for c in classes}
    for rel in test:
        label = rel.split("/")[0]
        if label not in taken or taken[label] >= a.per_class:
            continue
        im = load_image(str(root / rel))
        im.thumbnail((a.side, a.side), Image.LANCZOS)
        name = f"{label}_{taken[label] + 1}.jpg"
        im.save(out / name, quality=82)
        items.append({"file": name, "label": label, "credit": a.credit})
        taken[label] += 1
    (out / "manifest.json").write_text(json.dumps({"items": items, "credit": a.credit}, indent=1))
    print(f"wrote {len(items)} sample photos to {out}: {taken}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--run", default="runs/main")
    ap.add_argument("--data")
    ap.add_argument("--out", default="web/public/samples")
    ap.add_argument("--per-class", type=int, default=3)
    ap.add_argument("--side", type=int, default=480, help="longest side in pixels")
    ap.add_argument("--credit", default="John Clark Santa Maria Pinedo, Coffee leaf dataset by phytosanitary class, Mendeley Data v2, doi:10.17632/mfpxg4y65r.2, CC BY 4.0, https://data.mendeley.com/datasets/mfpxg4y65r/2 (resized to 320 px, saved as JPEG)")
    main(ap.parse_args())

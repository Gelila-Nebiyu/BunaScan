"""Throwaway synthetic 'leaves' used ONLY by tests and smoke runs. Never used for reported results."""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CLASSES = ("healthy", "rust", "leaf_spot")


def make_leaf(kind: str, rng: np.random.Generator, size=(256, 192)) -> Image.Image:
    w, h = size
    bg = tuple(int(c) for c in rng.integers(60, 200, 3))
    im = Image.new("RGB", size, bg)
    d = ImageDraw.Draw(im)
    green = (int(rng.integers(30, 70)), int(rng.integers(110, 160)), int(rng.integers(30, 70)))
    d.ellipse((w * .1, h * .15, w * .9, h * .85), fill=green)
    d.line((w * .1, h * .5, w * .9, h * .5), fill=(20, 80, 20), width=3)
    for _ in range(int(rng.integers(12, 30))) if kind != "healthy" else []:
        x, y = rng.uniform(w * .2, w * .8), rng.uniform(h * .3, h * .7)
        if kind == "rust":
            r = rng.uniform(2, 5)
            d.ellipse((x - r * 2, y - r * 2, x + r * 2, y + r * 2), fill=(200, 190, 60))
            d.ellipse((x - r, y - r, x + r, y + r), fill=(215, 110, 20))
        else:
            r = rng.uniform(7, 14)
            d.ellipse((x - r, y - r, x + r, y + r), fill=(110, 70, 35))
            d.ellipse((x - r / 2, y - r / 2, x + r / 2, y + r / 2), fill=(225, 215, 190))
    im = im.filter(ImageFilter.GaussianBlur(0.8))
    arr = np.asarray(im).astype(np.float32) + rng.normal(0, 6, (h, w, 3))
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def write_dataset(root: Path, per_class: int = 24, seed: int = 0) -> Path:
    rng = np.random.default_rng(seed)
    for c in CLASSES:
        (root / c).mkdir(parents=True, exist_ok=True)
        for i in range(per_class):
            make_leaf(c, rng).save(root / c / f"{c}_{i:03d}.jpg", quality=90)
    return root

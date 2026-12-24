"""Overlay helpers for Grad-CAM maps (numpy only)."""
from __future__ import annotations

import numpy as np
from PIL import Image


def normalize(cam: np.ndarray) -> np.ndarray:
    cam = cam - cam.min()
    return cam / cam.max() if cam.max() > 0 else cam


def overlay(image: Image.Image, cam: np.ndarray, strength: float = 0.55) -> Image.Image:
    """Blend a warm heatmap over the image (cam: small 2-D array, any scale)."""
    heat = Image.fromarray((normalize(cam) * 255).astype(np.uint8)).resize(image.size, Image.BICUBIC)
    t = np.asarray(heat, dtype=np.float32)[..., None] / 255
    stops = np.array([[20, 20, 90], [180, 40, 120], [250, 140, 30], [255, 240, 120]], dtype=np.float32)
    pos = t[..., 0] * (len(stops) - 1)
    lo = np.clip(pos.astype(int), 0, len(stops) - 2)
    frac = (pos - lo)[..., None]
    colour = stops[lo] * (1 - frac) + stops[lo + 1] * frac
    out = np.asarray(image, dtype=np.float32) * (1 - strength * t) + colour * strength * t
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

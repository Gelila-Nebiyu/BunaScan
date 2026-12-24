"""Photo degradations for the robustness test: how fast does accuracy fall when photos get worse?"""
from __future__ import annotations

import io

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter


def _jpeg(im: Image.Image, q: int) -> Image.Image:
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=q)
    return Image.open(buf).convert("RGB")


def _noise(im: Image.Image, sigma: float, seed: int = 0) -> Image.Image:
    rng = np.random.default_rng(seed)
    a = np.asarray(im, dtype=np.float32) + rng.normal(0, sigma * 255, (im.height, im.width, 3))
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def _lowres(im: Image.Image, side: int) -> Image.Image:
    return im.resize((side, side), Image.BILINEAR).resize(im.size, Image.BILINEAR)


def _new_background(im: Image.Image) -> Image.Image:
    import numpy as np
    from data import swap_background

    return swap_background(im, np.random.RandomState(0))  # unchanged if the leaf cannot be cut out


def _zoom(im: Image.Image, frac: float) -> Image.Image:
    w, h = im.size
    cw, ch = int(w * frac ** 0.5), int(h * frac ** 0.5)
    x, y = (w - cw) // 2, (h - ch) // 2
    return im.crop((x, y, x + cw, y + ch))


def _cast(im: Image.Image, rgb=(1.15, 1.0, 0.8)) -> Image.Image:
    a = np.asarray(im, dtype=np.float32) * np.array(rgb, dtype=np.float32)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def _shadow(im: Image.Image) -> Image.Image:
    a = np.asarray(im, dtype=np.float32).copy()
    a[:, : a.shape[1] // 2] *= 0.35
    return Image.fromarray(a.astype(np.uint8))


# name -> function. Each is something a farmer's phone photo can easily suffer from.
CORRUPTIONS = {
    "Original photos": lambda im: im,
    "Slightly blurry": lambda im: im.filter(ImageFilter.GaussianBlur(1.5)),
    "Very blurry": lambda im: im.filter(ImageFilter.GaussianBlur(3.5)),
    "Dim light": lambda im: ImageEnhance.Brightness(im).enhance(0.4),
    "Harsh sun (overexposed)": lambda im: ImageEnhance.Brightness(im).enhance(1.7),
    "Dark shadow over half the leaf": _shadow,
    "Yellow colour cast": _cast,
    "Heavy compression (JPEG 10)": lambda im: _jpeg(im, 10),
    "Grainy (noise)": lambda im: _noise(im, 0.08),
    "Low resolution (48 px)": lambda im: _lowres(im, 48),
    "Only half the leaf in frame": lambda im: _zoom(im, 0.5),
    "Leaf on a different background": lambda im: _new_background(im),
    "Photo turned sideways": lambda im: im.rotate(90, expand=True),
    "Tilted 25 degrees": lambda im: im.rotate(25, resample=Image.BILINEAR),
}

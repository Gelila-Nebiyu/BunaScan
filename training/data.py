"""Datasets for leaf classification: folder-per-class images, near-duplicate groups, safe splits."""
from __future__ import annotations

import json
import random
import zipfile
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageOps

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
SIZE = 224


@dataclass(frozen=True)
class Sample:
    path: str
    label: int
    group: str  # images in one group are near-duplicates and must stay in one split


def unpack_if_zip(path: Path) -> Path:
    """Accept either a dataset folder or a zip made by prepare_subset.py."""
    path = Path(path)
    if path.suffix.lower() != ".zip":
        return path
    target = path.with_suffix("")
    if not target.exists():
        with zipfile.ZipFile(path) as z:
            z.extractall(target)  # zipfile drops absolute paths and ".." components
    return target


def find_dataset(root: Path) -> tuple[list[str], list[Sample]]:
    """root contains one sub-folder per class; an optional manifest.json adds near-duplicate groups."""
    root = Path(root)
    classes = sorted(p.name for p in root.iterdir() if p.is_dir() and not p.name.startswith("."))
    if len(classes) < 2:
        raise ValueError(f"expected one sub-folder per class in {root}, found {classes}")
    manifest = {}
    if (root / "manifest.json").exists():
        manifest = json.loads((root / "manifest.json").read_text())["files"]
    samples = []
    for label, name in enumerate(classes):
        for f in sorted((root / name).iterdir()):
            if f.suffix.lower() in IMAGE_EXTENSIONS:
                rel = f"{name}/{f.name}"
                samples.append(Sample(str(f), label, manifest.get(rel, {}).get("group", rel)))
    return classes, samples


def split_samples(samples: list[Sample], seed: int = 0, val: float = 0.15, test: float = 0.15) -> dict[str, list[int]]:
    """Stratified by class. Whole groups are assigned together, so near-duplicate photos of the
    same leaf can never end up in both training and test."""
    rng = random.Random(seed)
    by_class: dict[int, dict[str, list[int]]] = {}
    for i, s in enumerate(samples):
        by_class.setdefault(s.label, {}).setdefault(s.group, []).append(i)
    out: dict[str, list[int]] = {"train": [], "val": [], "test": []}
    for label in sorted(by_class):
        groups = by_class[label]
        keys = sorted(groups)
        rng.shuffle(keys)
        total = sum(len(groups[k]) for k in keys)
        want = {"test": round(total * test), "val": round(total * val)}
        have = {"test": 0, "val": 0}
        for k in keys:
            if have["test"] < want["test"]:
                split = "test"
            elif have["val"] < want["val"]:
                split = "val"
            else:
                split = "train"
            if split != "train":
                have[split] += len(groups[k])
            out[split] += groups[k]
    return {k: sorted(v) for k, v in out.items()}


def _dhash(path: str) -> int:
    with Image.open(path) as im:
        im.draft("L", (64, 64))
        px = list(ImageOps.exif_transpose(im).convert("L").resize((9, 8), Image.LANCZOS).tobytes())
    bits = 0
    for row in range(8):
        for col in range(8):
            bits = (bits << 1) | int(px[row * 9 + col] > px[row * 9 + col + 1])
    return bits


def merge_near_duplicates(samples: list[Sample], max_group_share: float = 0.03, distances=(12, 10, 8, 6, 4)) -> tuple[list[Sample], dict]:
    """Group photos that look nearly the same (within one class) so they land in one split.

    Uses the loosest similarity threshold that does not chain unrelated photos into huge groups
    (no group above `max_group_share` of the data). The groups already recorded by prepare_subset
    (strict threshold) are kept and merged in.
    """
    hashes = [_dhash(x.path) for x in samples]
    by_label: dict[int, list[int]] = {}
    for i, x in enumerate(samples):
        by_label.setdefault(x.label, []).append(i)
    chosen = distances[-1]
    for dist in distances:
        parent = {i: i for i in range(len(samples))}
        first_of: dict[str, int] = {}  # honour the groups already recorded by prepare_subset
        for i, x in enumerate(samples):
            parent[i] = first_of.setdefault(x.group, i)

        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i

        for idx in by_label.values():
            for a in range(len(idx)):
                for b in range(a + 1, len(idx)):
                    if bin(hashes[idx[a]] ^ hashes[idx[b]]).count("1") <= dist:
                        parent[find(idx[a])] = find(idx[b])
        sizes: dict[int, int] = {}
        for i in range(len(samples)):
            sizes[find(i)] = sizes.get(find(i), 0) + 1
        if max(sizes.values()) <= max_group_share * len(samples):
            chosen = dist
            break
    merged = [Sample(x.path, x.label, f"m{find(i)}") for i, x in enumerate(samples)]
    info = {"hash_distance": chosen, "groups": len(sizes), "largest_group": max(sizes.values()),
            "photos_in_shared_groups": sum(v for v in sizes.values() if v > 1)}
    return merged, info


def relative(path: str, root: Path) -> str:
    return Path(path).relative_to(root).as_posix()


def load_image(path: str) -> Image.Image:
    """RGB, upright (phone photos store rotation in EXIF metadata)."""
    with Image.open(path) as im:
        return ImageOps.exif_transpose(im).convert("RGB")


class LeafDataset:
    def __init__(self, samples: list[Sample], indices: list[int], transform=None):
        self.samples = [samples[i] for i in indices]
        self.transform = transform
        self.images = [load_image(s.path) for s in self.samples]  # a few hundred small photos: keep in memory

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, i):
        im = self.images[i]
        return (self.transform(im) if self.transform else im), self.samples[i].label


def leaf_mask(im: Image.Image):
    """Boolean mask of the leaf on a plain light background: colourful or dark pixels, holes filled.

    Returns None when the result looks wrong (almost nothing, or almost everything, is "leaf").
    """
    import numpy as np
    from PIL import ImageDraw, ImageFilter

    hsv = np.asarray(im.convert("HSV"), dtype=np.float32) / 255.0
    raw = (hsv[..., 1] > 0.22) | (hsv[..., 2] < 0.30)
    m = Image.fromarray((raw * 255).astype("uint8")).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))
    flooded = m.copy()
    for corner in ((0, 0), (m.width - 1, 0), (0, m.height - 1), (m.width - 1, m.height - 1)):
        if flooded.getpixel(corner) == 0:
            ImageDraw.floodfill(flooded, corner, 128)
    leaf = np.asarray(flooded) != 128  # everything not connected to the border background, so holes are filled
    share = float(leaf.mean())
    return leaf if 0.03 <= share <= 0.75 else None


def random_background(size: tuple[int, int], rs) -> Image.Image:
    """A made-up backdrop: soil, grass, paper, cloth-like colour fields with grain."""
    import numpy as np

    w, h = size
    palette = [(120, 90, 60), (90, 70, 50), (60, 90, 50), (110, 130, 80), (150, 150, 145), (200, 195, 185), (230, 230, 225), (70, 60, 55), (140, 110, 80), (40, 70, 40)]
    pick = lambda: np.array(palette[rs.randint(len(palette))], dtype=np.float32) + rs.uniform(-25, 25, 3)  # noqa: E731
    kind = rs.randint(4)
    if kind == 0:
        base = np.ones((h, w, 3), np.float32) * pick()
    elif kind == 1:
        t = np.linspace(0, 1, w)[None, :, None] if rs.rand() < 0.5 else np.linspace(0, 1, h)[:, None, None]
        base = pick() * (1 - t) + pick() * t
        base = np.broadcast_to(base, (h, w, 3)).copy()
    else:
        cells = rs.randint(3, 9)
        field = rs.uniform(0, 1, (cells, cells, 3)).astype(np.float32)
        colours = np.stack([pick() for _ in range(3)])
        weights = field / field.sum(-1, keepdims=True)
        coarse = (weights[..., None] * colours[None, None]).sum(2)
        base = np.asarray(Image.fromarray(np.clip(coarse, 0, 255).astype("uint8")).resize((w, h), Image.BICUBIC), dtype=np.float32)
    grain = rs.normal(0, rs.uniform(2, 14), (h, w, 1)).astype(np.float32)
    return Image.fromarray(np.clip(base + grain, 0, 255).astype("uint8"))


def swap_background(im: Image.Image, rs=None) -> Image.Image:
    """Paste the leaf onto a different background. Returns the photo unchanged if the leaf cannot be found reliably."""
    import numpy as np
    from PIL import ImageFilter

    rs = rs if rs is not None else np.random.RandomState(random.getrandbits(32))
    leaf = leaf_mask(im)
    if leaf is None:
        return im
    alpha = Image.fromarray((leaf * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.5))
    return Image.composite(im, random_background(im.size, rs), alpha)


class Damage:
    """Random phone-photo problems on the PIL image: sideways, low resolution, JPEG artefacts, colour cast.

    Each effect is applied only some of the time and with a random strength, so the model sees
    everything from clean photos to bad ones.
    """

    def __call__(self, im: Image.Image) -> Image.Image:
        import io

        r = random
        if r.random() < 0.5:
            im = swap_background(im)  # so the model must look at the leaf, not the backdrop
        k = r.randrange(4)  # photos are often taken sideways or upside down
        if k:
            im = im.rotate(90 * k, expand=True)
        if r.random() < 0.3:
            w, h = im.size
            f = r.randint(48, 170) / max(w, h)
            im = im.resize((max(8, round(w * f)), max(8, round(h * f))), Image.BILINEAR).resize((w, h), Image.BILINEAR)
        if r.random() < 0.3:
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=r.randint(8, 60))
            buf.seek(0)
            im = Image.open(buf).convert("RGB")
        if r.random() < 0.3:
            gains = [r.uniform(0.75, 1.25) for _ in range(3)]
            im = Image.merge("RGB", [c.point(lambda v, g=g: min(255, int(v * g))) for c, g in zip(im.split(), gains)])
        return im


class AddNoise:
    """Camera grain at a random strength."""

    def __init__(self, p: float = 0.3, low: float = 0.01, high: float = 0.14):
        self.p, self.low, self.high = p, low, high

    def __call__(self, x):
        import torch

        if random.random() > self.p:
            return x
        return (x + torch.randn_like(x) * random.uniform(self.low, self.high)).clamp(0, 1)


def train_transform(augment: str = "robust"):
    """augment="basic": flips, small rotation, colour, light blur. "robust": also imitates bad phone photos."""
    from torchvision.transforms import v2 as T
    import torch

    if augment == "basic":
        return T.Compose([
            T.RandomResizedCrop(SIZE, scale=(0.4, 1.0), ratio=(0.75, 1.33), antialias=True),
            T.RandomHorizontalFlip(), T.RandomVerticalFlip(), T.RandomRotation(25),
            T.ColorJitter(0.35, 0.35, 0.25, 0.03),
            T.RandomApply([T.GaussianBlur(5, (0.1, 1.5))], p=0.25),
            T.ToImage(), T.ToDtype(torch.float32, scale=True),
            T.RandomErasing(p=0.25, scale=(0.02, 0.15)),
        ])
    return T.Compose([
        Damage(),
        T.RandomResizedCrop(SIZE, scale=(0.4, 1.0), ratio=(0.75, 1.33), antialias=True),
        T.RandomHorizontalFlip(), T.RandomVerticalFlip(), T.RandomRotation(25),
        T.ColorJitter(0.45, 0.4, 0.3, 0.03),
        T.RandomApply([T.GaussianBlur(9, (0.1, 3.0))], p=0.3),
        T.ToImage(), T.ToDtype(torch.float32, scale=True),
        AddNoise(),
        T.RandomErasing(p=0.25, scale=(0.02, 0.15)),
    ])


def eval_transform():
    """The whole photo, squashed to 224x224 (nothing is cropped away). The app does the same."""
    from torchvision.transforms import v2 as T
    import torch

    return T.Compose([T.Resize((SIZE, SIZE), antialias=True), T.ToImage(), T.ToDtype(torch.float32, scale=True)])

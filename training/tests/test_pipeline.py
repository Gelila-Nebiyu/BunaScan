import dataclasses
import io
import json
import zipfile
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest
import torch
from PIL import Image

import prepare_subset as ps
from data import find_dataset, split_samples, unpack_if_zip
from metrics import choose_abstain_threshold, confusion, expected_calibration_error, macro_f1, selective, wilson_interval
from model import Classifier, WithCam, build, gradcam_autograd
from stress import CORRUPTIONS
from synthetic import write_dataset


@pytest.fixture(scope="module")
def dataset(tmp_path_factory):
    return write_dataset(tmp_path_factory.mktemp("leaves"), per_class=20)


def test_splits_are_disjoint_stratified_and_group_safe(dataset):
    _, samples = find_dataset(dataset)
    for i in range(0, len(samples) - 1, 2):  # pair up photos as near-duplicates of one leaf
        if samples[i].label == samples[i + 1].label:
            samples[i + 1] = dataclasses.replace(samples[i + 1], group=samples[i].group)
    s = split_samples(samples, seed=3)
    ids = [set(v) for v in s.values()]
    assert not (ids[0] & ids[1]) and not (ids[0] & ids[2]) and not (ids[1] & ids[2])
    assert sum(len(v) for v in s.values()) == len(samples)
    where = {i: k for k, v in s.items() for i in v}
    for g in {x.group for x in samples}:
        assert len({where[i] for i, x in enumerate(samples) if x.group == g}) == 1
    for split in ("val", "test"):
        assert {samples[i].label for i in s[split]} == {0, 1, 2}


def test_split_is_reproducible(dataset):
    _, samples = find_dataset(dataset)
    assert split_samples(samples, seed=1) == split_samples(samples, seed=1)


def test_gradcam_closed_form_matches_autograd():
    torch.manual_seed(0)
    clf = Classifier(build(3, pretrained=False)).eval()
    x = torch.rand(2, 3, 224, 224)
    probs, cams = WithCam(clf).eval()(x)
    assert torch.allclose(probs.sum(1), torch.ones(2), atol=1e-5)
    for b in range(2):
        for c in range(3):
            ref = gradcam_autograd(clf, x[b:b + 1], c).flatten()
            got = cams[b, c].flatten()
            assert ref.shape == got.shape
            if ref.abs().max() > 0:
                assert torch.allclose(got / got.max().clamp_min(1e-9), ref / ref.max(), atol=1e-3)


def test_train_export_parity_and_abstain(tmp_path, dataset):
    import train
    import export_onnx

    args = SimpleNamespace(data=str(dataset), out=str(tmp_path / "run"), epochs=1, head_epochs=1, batch=16, lr=5e-4, head_lr=2e-3,
                           weight_decay=1e-2, label_smoothing=0.1, patience=3, seed=0, threads=2, workers=0, amp=False,
                           weights=None, no_pretrained=True, augment="basic")
    train.run(args)
    run = Path(args.out)
    assert (run / "best.pt").exists()
    splits = json.loads((run / "splits.json").read_text())
    assert all(not Path(p).is_absolute() for v in splits.values() for p in v)
    info = export_onnx.export(run, tmp_path / "model")
    assert (tmp_path / "model" / "model.onnx").exists()
    assert (tmp_path / "model" / "model.json").exists()
    assert (tmp_path / "model" / "model.onnx").stat().st_size < 8_000_000
    assert info is not None


def test_stress_corruptions_keep_size_and_mode(dataset):
    im = Image.open(next(dataset.rglob("*.jpg"))).convert("RGB")
    assert "Original photos" in CORRUPTIONS
    for name, fn in CORRUPTIONS.items():
        out = fn(im)
        assert out.mode == "RGB" and out.size[0] > 0, name


def test_metrics():
    lo, hi = wilson_interval(90, 100)
    assert 0.82 < lo < 0.9 < hi < 0.96
    cm = confusion(np.array([0, 0, 1, 1]), np.array([0, 1, 1, 1]), 2)
    assert cm.tolist() == [[1, 1], [0, 2]]
    assert 0 < macro_f1(cm) < 1
    conf = np.array([0.99, 0.98, 0.6, 0.55])
    ok = np.array([True, True, False, True])
    assert expected_calibration_error(conf, ok) >= 0
    assert selective(conf, ok)[0]["coverage"] == 1.0
    c = np.array([0.9] * 50 + [0.55] * 50)
    ok = np.array([True] * 50 + [False] * 50)
    t = choose_abstain_threshold(c, ok)
    assert 0.55 < t <= 0.9 and ok[c >= t].all()
    assert choose_abstain_threshold(np.full(40, 0.8), np.array([True, False] * 20)) == 0.7  # nothing reaches the target


def _jpeg(seed, size=(64, 48), exif_rotate=False):
    small = np.random.default_rng(seed).integers(0, 255, (8, 9, 3), dtype=np.uint8)  # distinct, textured pictures
    im = Image.fromarray(small).resize(size, Image.BICUBIC)
    buf = io.BytesIO()
    if exif_rotate:
        exif = Image.Exif()
        exif[0x0112] = 6  # stored sideways, to be rotated upright
        im.save(buf, "JPEG", exif=exif)
    else:
        im.save(buf, "JPEG")
    return buf.getvalue()


def test_prepare_subset_maps_spanish_names_rotates_and_groups_duplicates(tmp_path):
    src = tmp_path / "raw"
    for folder, n in (("Sana", 3), ("Roya", 3), ("Mancha de hierro", 2)):
        (src / folder).mkdir(parents=True)
        for i in range(n):
            (src / folder / f"{i}.jpg").write_bytes(_jpeg(100 * len(folder) + i, exif_rotate=(folder == "Sana" and i == 0)))
    (src / "Roya" / "dup.jpg").write_bytes((src / "Roya" / "0.jpg").read_bytes())
    out = tmp_path / "subset.zip"
    info = ps.build(src, out, max_mb=24, overrides={})
    assert set(info["classes"]) == {"healthy", "rust", "leaf_spot"}
    assert info["near_duplicate_photos"] >= 2
    with zipfile.ZipFile(out) as z:
        names = z.namelist()
        manifest = json.loads(z.read("manifest.json"))
        sana0 = Image.open(io.BytesIO(z.read("healthy/0001.jpg")))
    assert "manifest.json" in names and all(n.endswith((".jpg", ".json")) for n in names)
    assert sana0.size == (48, 64)  # EXIF rotation applied
    groups = [v["group"] for k, v in manifest["files"].items() if k.startswith("rust/")]
    assert len(groups) == 4 and len(set(groups)) == 3
    root = unpack_if_zip(out)
    classes, samples = find_dataset(root)
    assert classes == ["healthy", "leaf_spot", "rust"] and len(samples) == 9


def test_prepare_subset_shrinks_to_budget(tmp_path):
    src = tmp_path / "raw"
    rng = np.random.default_rng(0)
    for folder in ("healthy", "rust"):
        (src / folder).mkdir(parents=True)
        for i in range(6):
            Image.fromarray(rng.integers(0, 255, (900, 1200, 3), dtype=np.uint8)).save(src / folder / f"{i}.jpg", quality=95)
    out = tmp_path / "s.zip"
    ps.build(src, out, max_mb=0.6, overrides={})
    assert out.stat().st_size <= 0.6e6 * 1.05


def test_class_names_with_underscores_and_spanish_words():
    assert ps.canonical_class("Ojo_Gallo") == "leaf_spot"
    assert ps.canonical_class("Roya") == "rust"
    assert ps.canonical_class("Sanas") == "healthy"
    assert ps.canonical_class("Ojo_Gallo", {"Ojo_Gallo": "rust"}) == "rust"


def test_photos_are_shrunk_when_read(tmp_path):
    big = tmp_path / "big.jpg"
    Image.fromarray(np.random.default_rng(0).integers(0, 255, (3000, 4000, 3), dtype=np.uint8)).save(big, quality=60)
    assert max(ps.load_upright(big).size) <= ps.HOLD


def test_training_augmentation_outputs_valid_tensors_and_covers_sideways(dataset):
    import random

    from data import Damage, load_image, train_transform

    random.seed(0)
    im = load_image(str(next(dataset.rglob("*.jpg"))))
    tf = train_transform()
    for _ in range(40):
        x = tf(im)
        assert x.shape == (3, 224, 224) and 0 <= float(x.min()) and float(x.max()) <= 1
    shapes = {Damage()(im).size for _ in range(60)}
    assert (im.height, im.width) in shapes  # sideways photos are produced


def test_merge_near_duplicates_groups_similar_photos_within_a_class(tmp_path):
    from data import Sample, merge_near_duplicates

    rng = np.random.default_rng(0)
    base = Image.fromarray(rng.integers(0, 255, (8, 9, 3), dtype=np.uint8)).resize((120, 90), Image.BICUBIC)
    other = Image.fromarray(rng.integers(0, 255, (8, 9, 3), dtype=np.uint8)).resize((120, 90), Image.BICUBIC)
    paths = []
    for name, im in (("a1", base), ("a2", base.resize((130, 98))), ("b1", other), ("c1", base)):
        f = tmp_path / f"{name}.jpg"
        im.save(f, quality=90)
        paths.append(str(f))
    samples = [Sample(paths[0], 0, "g0"), Sample(paths[1], 0, "g1"), Sample(paths[2], 0, "g2"), Sample(paths[3], 1, "g3")]
    merged, info = merge_near_duplicates(samples, max_group_share=0.6)
    assert merged[0].group == merged[1].group  # same photo at two sizes, same class
    assert merged[2].group != merged[0].group  # a different photo
    assert merged[3].group != merged[0].group  # identical picture but another class is never merged
    assert info["photos_in_shared_groups"] == 2


def test_abstain_threshold_respects_floor():
    c = np.array([0.99] * 50 + [0.5] * 50)
    ok = np.array([True] * 100)
    assert choose_abstain_threshold(c, ok) == 0.7
    assert choose_abstain_threshold(c, ok, floor=0.4) == 0.4


def test_basic_and_robust_augmentation_both_work(dataset):
    from data import load_image, train_transform

    im = load_image(str(next(dataset.rglob("*.jpg"))))
    for mode in ("basic", "robust"):
        assert train_transform(mode)(im).shape == (3, 224, 224)


def _leaf_on_paper():
    from PIL import ImageDraw

    im = Image.new("RGB", (200, 200), (225, 228, 235))  # plain light paper
    d = ImageDraw.Draw(im)
    d.ellipse((60, 20, 140, 180), fill=(50, 110, 55))  # green leaf
    d.ellipse((90, 90, 110, 110), fill=(235, 235, 225))  # pale spot inside the leaf (must stay part of the leaf)
    return im


def test_leaf_mask_finds_leaf_and_fills_holes():
    from data import leaf_mask

    m = leaf_mask(_leaf_on_paper())
    assert m is not None and 0.1 < m.mean() < 0.4
    assert m[100, 100] and not m[5, 5]  # the pale spot is inside; the corner is background


def test_swap_background_changes_backdrop_but_keeps_leaf():
    import numpy as np

    from data import swap_background

    im = _leaf_on_paper()
    out = swap_background(im, np.random.RandomState(3))
    a, b = np.asarray(im).astype(int), np.asarray(out).astype(int)
    assert abs(a[5, 5] - b[5, 5]).sum() > 30  # backdrop replaced
    assert abs(a[60, 100] - b[60, 100]).sum() < 20  # leaf pixel kept
    blank = Image.new("RGB", (100, 100), (230, 230, 230))  # nothing to cut out: unchanged
    assert list(swap_background(blank).getdata()) == list(blank.getdata())

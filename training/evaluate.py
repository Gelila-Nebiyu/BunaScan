"""Evaluate a trained run on the held-out test split (and optionally your own field photos).

    python training/evaluate.py --run runs/main [--field-dir my_photos/] [--update-readme]

Prints and saves accuracy with a confidence interval, per-class scores, calibration, the "not sure"
trade-off, a robustness stress test and Grad-CAM examples. The abstain threshold is chosen on the
validation split, never on test.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import torch  # noqa: E402
from PIL import Image  # noqa: E402

from data import IMAGE_EXTENSIONS, eval_transform, find_dataset, load_image, unpack_if_zip  # noqa: E402
from gradcam_viz import overlay  # noqa: E402
from metrics import choose_abstain_threshold, confusion, expected_calibration_error, macro_f1, per_class, selective, wilson_interval  # noqa: E402
from model import Classifier, WithCam, build  # noqa: E402
from report import nice, render, update_block  # noqa: E402
from stress import CORRUPTIONS  # noqa: E402

INK, LEAF, CHERRY, MUTED = "#17261C", "#2E6B3F", "#B5302A", "#6B7A70"


@torch.no_grad()
def predict(clf, images: list[Image.Image], batch: int = 64) -> np.ndarray:
    tf = eval_transform()
    out = []
    for i in range(0, len(images), batch):
        x = torch.stack([tf(im) for im in images[i:i + batch]])
        out.append(torch.softmax(clf(x), 1).numpy())
    return np.concatenate(out)


def load_run(run: Path):
    classes = json.loads((run / "classes.json").read_text())
    clf = Classifier(build(len(classes), pretrained=False))
    clf.load_state_dict(torch.load(run / "best.pt", map_location="cpu", weights_only=True))
    return classes, clf.eval()


def figure_confusion(cm, classes, path):
    fig, ax = plt.subplots(figsize=(5, 4.4), dpi=160)
    ax.imshow(cm, cmap=matplotlib.colors.LinearSegmentedColormap.from_list("g", ["#FFFFFF", LEAF]))
    names = [nice(c) for c in classes]
    ax.set_xticks(range(len(classes)), names, rotation=20, ha="right")
    ax.set_yticks(range(len(classes)), names)
    ax.set_xlabel("What the model said")
    ax.set_ylabel("What the leaf really had")
    for i in range(len(cm)):
        for j in range(len(cm)):
            ax.text(j, i, cm[i, j], ha="center", va="center", color="white" if cm[i, j] > cm.max() / 2 else INK, fontsize=13)
    ax.set_title("Test photos", color=INK)
    fig.tight_layout()
    fig.savefig(path)
    plt.close(fig)


def figure_stress(rows, path):
    rows = sorted(rows, key=lambda r: r["accuracy"])
    base = next(r["accuracy"] for r in rows if r["name"] == "Original photos")
    fig, ax = plt.subplots(figsize=(7.2, 0.42 * len(rows) + 1), dpi=160)
    colours = [LEAF if r["name"] == "Original photos" else (CHERRY if base - r["accuracy"] > 0.10 else MUTED) for r in rows]
    ax.barh([r["name"] for r in rows], [100 * r["accuracy"] for r in rows], color=colours)
    for y, r in enumerate(rows):
        ax.text(100 * r["accuracy"] + 1, y, f"{100 * r['accuracy']:.0f}%", va="center", fontsize=9, color=INK)
    ax.set_xlim(0, 112)
    ax.set_xlabel("Accuracy on the test photos (%)")
    ax.spines[["top", "right"]].set_visible(False)
    ax.set_title("Red bars lose more than 10 points", color=INK, fontsize=10, loc="left")
    fig.tight_layout()
    fig.savefig(path)
    plt.close(fig)


def figure_gradcam(clf, classes, images, labels, path, per_class_n=3):
    net = WithCam(clf).eval()
    tf = eval_transform()
    picks = [[i for i, y in enumerate(labels) if y == c][:per_class_n] for c in range(len(classes))]
    cols = 2 * per_class_n
    fig, axes = plt.subplots(len(classes), cols, figsize=(2.0 * cols, 2.15 * len(classes)), dpi=140, squeeze=False)
    for r, idxs in enumerate(picks):
        for k, i in enumerate(idxs):
            im = images[i].resize((224, 224))
            with torch.no_grad():
                probs, cams = net(tf(images[i])[None])
            pred = int(probs.argmax())
            axes[r][2 * k].imshow(im)
            axes[r][2 * k + 1].imshow(overlay(im, cams[0, pred].numpy()))
            axes[r][2 * k].set_title(f"true: {nice(classes[labels[i]])}", fontsize=8, color=INK)
            axes[r][2 * k + 1].set_title(f"{nice(classes[pred])} {probs[0, pred]:.0%}", fontsize=8, color=LEAF if pred == labels[i] else CHERRY)
    for ax in axes.ravel():
        ax.axis("off")
    fig.tight_layout()
    fig.savefig(path)
    plt.close(fig)


def evaluate_folder(clf, classes, folder: Path):
    """Your own photos: folder/<class name>/*.jpg using the same class names as training."""
    images, labels, names = [], [], []
    for c, name in enumerate(classes):
        for f in sorted((folder / name).glob("*")) if (folder / name).is_dir() else []:
            if f.suffix.lower() in IMAGE_EXTENSIONS:
                images.append(load_image(str(f)))
                labels.append(c)
                names.append(f"{name}/{f.name}")
    if not images:
        raise SystemExit(f"no photos found in {folder}/<class>/ for classes {classes}")
    probs = predict(clf, images)
    pred = probs.argmax(1)
    wrong = [{"photo": n, "said": classes[p], "confidence": round(float(q.max()), 3)} for n, p, q, y in zip(names, pred, probs, labels) if p != y]
    return {"images": len(images), "correct": int((pred == np.array(labels)).sum()), "accuracy": float((pred == np.array(labels)).mean()), "mistakes": wrong}


def main(a):
    run = Path(a.run)
    classes, clf = load_run(run)
    info = json.loads((run / "run_info.json").read_text()) if (run / "run_info.json").exists() else {}
    root = unpack_if_zip(Path(a.data or info["data"]))
    _, samples = find_dataset(root)
    by_rel = {Path(s.path).relative_to(root).as_posix(): s for s in samples}
    splits = json.loads((run / "splits.json").read_text())
    get = lambda name: ([load_image(by_rel[r].path) for r in splits[name]], np.array([by_rel[r].label for r in splits[name]]))  # noqa: E731
    (val_x, val_y), (test_x, test_y) = get("val"), get("test")

    val_p, test_p = predict(clf, val_x), predict(clf, test_x)
    threshold = choose_abstain_threshold(val_p.max(1), val_p.argmax(1) == val_y)
    kept = val_p.max(1) >= threshold
    target_met = bool(kept.any() and (val_p.argmax(1) == val_y)[kept].mean() >= 0.95)
    pred, conf = test_p.argmax(1), test_p.max(1)
    correct = pred == test_y
    cm = confusion(test_y, pred, len(classes))
    lo, hi = wilson_interval(int(correct.sum()), len(correct))
    stress = []
    for name, fn in CORRUPTIONS.items():
        acc = float((predict(clf, [fn(im) for im in test_x]).argmax(1) == test_y).mean())
        stress.append({"name": name, "accuracy": acc})
        print(f"  stress: {name:36s} {acc:6.1%}", flush=True)
    m = {"classes": classes, "test_images": int(len(test_y)), "accuracy": float(correct.mean()), "accuracy_ci95": [lo, hi],
         "macro_f1": macro_f1(cm), "per_class": per_class(cm), "confusion": cm.tolist(),
         "ece": expected_calibration_error(conf, correct), "abstain_threshold": threshold, "abstain_target_met": target_met,
         "selective": selective(conf, correct), "stress": stress}
    if a.field_dir:
        m["field"] = evaluate_folder(clf, classes, Path(a.field_dir))
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    figure_confusion(cm, classes, out / "confusion.png")
    figure_stress(stress, out / "stress.png")
    figure_gradcam(clf, classes, test_x, test_y, out / "gradcam.png")
    (out / "metrics.json").write_text(json.dumps(m, indent=1))
    print(f"\naccuracy {m['accuracy']:.1%} (95% CI {lo:.1%} to {hi:.1%}) on {m['test_images']} test photos, macro-F1 {m['macro_f1']:.3f}, ECE {m['ece']:.3f}")
    print(f"abstain below {threshold:.0%} (chosen on validation)")
    if a.update_readme:
        ok = update_block(Path(a.readme), render(m, figures=Path(os.path.relpath(a.out, Path(a.readme).resolve().parent)).as_posix()))
        print("README results updated" if ok else f"no RESULTS markers found in {a.readme}")
    return m


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--run", default="runs/main")
    ap.add_argument("--data", help="defaults to the dataset recorded in the run folder")
    ap.add_argument("--out", default="docs/results")
    ap.add_argument("--field-dir", help="your own photos, in folders named after the classes")
    ap.add_argument("--update-readme", action="store_true")
    ap.add_argument("--readme", default="README.md")
    main(ap.parse_args())

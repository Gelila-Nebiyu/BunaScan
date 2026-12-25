"""Export the trained classifier (with in-graph Grad-CAM) to ONNX for the browser.

    python training/export_onnx.py --run runs/main --out web/public/model

Writes model.onnx (8-bit weights, about 4x smaller) and model.json (class names, abstain threshold,
measured results). Output parity with the PyTorch model is checked before anything is written.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import torch
from onnx import helper, numpy_helper

from model import Classifier, WithCam, build

SIZE = 224
DEFAULT_DATASET = {"name": "Coffee leaf dataset by phytosanitary class", "url": "https://data.mendeley.com/datasets/mfpxg4y65r/2", "license": "CC BY 4.0",
                   "authors": "John Clark Santa Maria Pinedo, Universidad Nacional Mayor de San Marcos", "doi": "10.17632/mfpxg4y65r.2"}


def quantize_weights(proto: onnx.ModelProto) -> None:
    """Store big float weights as int8 + per-channel scale; they are expanded back to float at load time."""
    g = proto.graph
    keep, added, dequant = [], [], []
    for t in g.initializer:
        w = numpy_helper.to_array(t)
        if w.dtype != np.float32 or w.ndim < 2 or w.size <= 2048:
            keep.append(t)
            continue
        axis = 0 if w.ndim == 4 else int(np.argmax(w.shape))
        reduce = tuple(i for i in range(w.ndim) if i != axis)
        scale = np.abs(w).max(axis=reduce) / 127
        scale[scale == 0] = 1
        shape = [1] * w.ndim
        shape[axis] = -1
        q = np.clip(np.round(w / scale.reshape(shape)), -127, 127).astype(np.int8)
        added += [numpy_helper.from_array(q, t.name + "_q"), numpy_helper.from_array(scale.astype(np.float32), t.name + "_s"),
                  numpy_helper.from_array(np.zeros(len(scale), np.int8), t.name + "_z")]
        dequant.append(helper.make_node("DequantizeLinear", [t.name + "_q", t.name + "_s", t.name + "_z"], [t.name], axis=axis))
    kept = {t.name for t in keep}
    all_init = {t.name for t in g.initializer}
    inputs = [i for i in g.input if i.name in kept or i.name not in all_init]
    del g.input[:]
    g.input.extend(inputs)
    del g.initializer[:]
    g.initializer.extend(keep + added)
    nodes = list(g.node)
    del g.node[:]
    g.node.extend(dequant + nodes)


def half_weights(proto: onnx.ModelProto) -> None:
    """Store big float weights as float16 and cast them back to float32 at load time (about half the size, near-lossless)."""
    g = proto.graph
    keep, added, casts = [], [], []
    for t in g.initializer:
        w = numpy_helper.to_array(t)
        if w.dtype != np.float32 or w.size <= 2048:
            keep.append(t)
            continue
        added.append(numpy_helper.from_array(w.astype(np.float16), t.name + "_h"))
        casts.append(helper.make_node("Cast", [t.name + "_h"], [t.name], to=onnx.TensorProto.FLOAT))
    kept = {t.name for t in keep}
    all_init = {t.name for t in g.initializer}
    inputs = [i for i in g.input if i.name in kept or i.name not in all_init]
    del g.input[:]
    g.input.extend(inputs)
    del g.initializer[:]
    g.initializer.extend(keep + added)
    nodes = list(g.node)
    del g.node[:]
    g.node.extend(casts + nodes)


def export(run: Path, out: Path, images: np.ndarray | None = None, quantize: bool = True, tolerance: float = 0.03, metrics: Path | None = None, dataset: dict | None = None) -> dict:
    classes = json.loads((run / "classes.json").read_text())
    clf = Classifier(build(len(classes), pretrained=False))
    clf.load_state_dict(torch.load(run / "best.pt", map_location="cpu", weights_only=True))
    clf.eval()
    net = WithCam(clf).eval()
    out.mkdir(parents=True, exist_ok=True)
    path = out / "model.onnx"
    torch.onnx.export(net, (torch.rand(1, 3, SIZE, SIZE),), str(path), input_names=["image"], output_names=["probs", "cams"],
                      opset_version=17, dynamo=False)
    raw = onnx.load(str(path))

    if images is None:
        images = np.random.default_rng(0).random((16, 3, SIZE, SIZE), dtype=np.float32)
    reference = []
    for x in images:
        with torch.no_grad():
            p_t, c_t = net(torch.from_numpy(x[None]))
        reference.append((p_t.numpy(), c_t.numpy()))

    def parity(file: Path):
        """The file the browser runs must agree with the PyTorch model."""
        sess = ort.InferenceSession(str(file), providers=["CPUExecutionProvider"])
        worst_prob = worst_cam = 0.0
        agree = 0
        for x, (p_t, c_t) in zip(images, reference):
            p_o, c_o = sess.run(None, {"image": x[None]})
            worst_prob = max(worst_prob, float(np.abs(p_o - p_t).max()))
            worst_cam = max(worst_cam, float(np.abs(c_o / (c_o.max() + 1e-9) - c_t / (c_t.max() + 1e-9)).max()))
            agree += int(p_o.argmax() == p_t.argmax())
        return worst_prob, worst_cam, agree

    # smallest weight storage that still matches PyTorch: 8-bit, then 16-bit, then plain 32-bit
    modes = ["int8", "fp16", "fp32"] if quantize else ["fp32"]
    for mode in modes:
        proto = onnx.ModelProto()
        proto.CopyFrom(raw)
        {"int8": quantize_weights, "fp16": half_weights, "fp32": lambda _: None}[mode](proto)
        onnx.save(proto, str(path))
        worst_prob, worst_cam, agree = parity(path)
        if worst_prob <= tolerance:
            break
        print(f"{mode} weights differ from PyTorch by {worst_prob:.3f} (tolerance {tolerance}); trying a more precise format")
    else:
        raise SystemExit(f"exported model differs from PyTorch by {worst_prob:.3f} even with 32-bit weights; not writing model.json")

    info = {"name": "BunaScan leaf classifier", "arch": "MobileNetV3-Large (timm mobilenetv3_large_100)", "input_size": SIZE,
            "classes": classes, "abstain_below": 0.7, "dataset": dataset or DEFAULT_DATASET, "size_mb": round(path.stat().st_size / 1e6, 1),
            "export": {"weights": mode, "max_probability_difference": round(worst_prob, 5),
                       "same_prediction": f"{agree}/{len(images)}", "max_heatmap_difference": round(worst_cam, 4)}}
    candidate = metrics or Path("docs/results/metrics.json")
    if candidate.exists():
        m = json.loads(candidate.read_text())
        if m.get("classes") != classes:
            raise SystemExit(f"{candidate} was made for classes {m.get('classes')}, but this run has {classes}")
        info["abstain_below"] = m["abstain_threshold"]
        info["metrics"] = {k: m[k] for k in ("test_images", "accuracy", "accuracy_ci95", "macro_f1", "per_class", "ece", "selective", "stress", "classes", "field") if k in m}
    else:
        print(f"note: {candidate} not found, so model.json has no results; run evaluate.py first")
    (out / "model.json").write_text(json.dumps(info, indent=1))
    print(json.dumps(info["export"], indent=1), f"\n{info['size_mb']} MB")
    return info


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--run", default="runs/main")
    ap.add_argument("--out", default="web/public/model")
    ap.add_argument("--metrics", help="metrics.json written by evaluate.py (default docs/results/metrics.json)")
    ap.add_argument("--dataset-name", help="credit shown in the app (default: the Mendeley phytosanitary-class dataset)")
    ap.add_argument("--dataset-url")
    ap.add_argument("--dataset-license", default="CC BY 4.0")
    ap.add_argument("--no-quantize", action="store_true")
    a = ap.parse_args()
    export(Path(a.run), Path(a.out), quantize=not a.no_quantize, metrics=Path(a.metrics) if a.metrics else None,
           dataset={"name": a.dataset_name, "url": a.dataset_url or "", "license": a.dataset_license} if a.dataset_name else None)

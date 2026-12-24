"""Fine-tune MobileNetV3-Large on a folder-per-class leaf dataset.

    python training/train.py --data buna_subset.zip --out runs/main

Phase 1 trains only the new classification head; phase 2 fine-tunes the whole network. The
checkpoint with the best validation macro-F1 is kept. The test split is never read here.
"""
from __future__ import annotations

import argparse
import contextlib
import json
import random
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from torch.utils.data import DataLoader

from data import LeafDataset, eval_transform, find_dataset, merge_near_duplicates, relative, split_samples, train_transform, unpack_if_zip
from metrics import confusion, macro_f1
from model import Classifier, build


def autocast(device: str, amp: bool):
    if not amp:
        return contextlib.nullcontext()
    return torch.autocast(device, dtype=torch.float16 if device == "cuda" else torch.bfloat16)


@torch.no_grad()
def predict(clf, loader, device, amp=False):
    clf.eval()
    probs, labels = [], []
    for x, y in loader:
        with autocast(device, amp):
            logits = clf(x.to(device))
        probs.append(F.softmax(logits.float(), 1).cpu().numpy())
        labels.append(y.numpy())
    return np.concatenate(probs), np.concatenate(labels)


def run(args) -> dict:
    random.seed(args.seed)
    torch.manual_seed(args.seed)
    np.random.seed(args.seed)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    torch.set_num_threads(args.threads)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    root = unpack_if_zip(Path(args.data))
    classes, samples = find_dataset(root)
    samples, dup_info = merge_near_duplicates(samples)
    print(f"near-duplicate groups: {dup_info}", flush=True)
    splits = split_samples(samples, seed=args.seed)
    (out / "classes.json").write_text(json.dumps(classes))
    (out / "run_info.json").write_text(json.dumps({"data": str(Path(args.data).resolve()), "seed": args.seed, "duplicates": dup_info, "args": vars(args)}, indent=1, default=str))
    (out / "splits.json").write_text(json.dumps({k: [relative(samples[i].path, root) for i in v] for k, v in splits.items()}, indent=1))
    print(f"{len(samples)} images, classes {classes}, split " + ", ".join(f"{k} {len(v)}" for k, v in splits.items()), flush=True)

    train_ds = LeafDataset(samples, splits["train"], train_transform(args.augment))
    val_ds = LeafDataset(samples, splits["val"], eval_transform())
    train_dl = DataLoader(train_ds, args.batch, shuffle=True, drop_last=len(train_ds) > args.batch, num_workers=args.workers)
    val_dl = DataLoader(val_ds, 64, num_workers=0)

    backbone = build(len(classes), pretrained=not args.no_pretrained, weights=args.weights)
    clf = Classifier(backbone).to(device).to(memory_format=torch.channels_last)
    use_amp = args.amp or device == "cuda"
    scaler = torch.amp.GradScaler(enabled=device == "cuda")

    history, best = [], (-1.0, 1e9)
    phases = [("head", args.head_epochs, args.head_lr), ("full", args.epochs, args.lr)]
    for phase, epochs, lr in phases:
        for name, p in clf.backbone.named_parameters():
            p.requires_grad = phase == "full" or name.startswith(("classifier", "conv_head"))
        opt = torch.optim.AdamW([p for p in clf.parameters() if p.requires_grad], lr=lr, weight_decay=args.weight_decay)
        steps = max(epochs * len(train_dl), 1)
        sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=lr, total_steps=steps, pct_start=0.15)
        stale = 0
        for epoch in range(1, epochs + 1):
            clf.train()
            t0, total = time.time(), 0.0
            for x, y in train_dl:
                x, y = x.to(device).contiguous(memory_format=torch.channels_last), y.to(device)
                with autocast(device, use_amp):
                    loss = F.cross_entropy(clf(x).float(), y, label_smoothing=args.label_smoothing)
                opt.zero_grad(set_to_none=True)
                scaler.scale(loss).backward()
                scaler.step(opt)
                scaler.update()
                sched.step()
                total += loss.item() * len(y)
            probs, labels = predict(clf, val_dl, device, use_amp)
            cm = confusion(labels, probs.argmax(1), len(classes))
            f1, acc = macro_f1(cm), float((probs.argmax(1) == labels).mean())
            vloss = float(-np.log(np.clip(probs[np.arange(len(labels)), labels], 1e-9, 1)).mean())
            history.append({"phase": phase, "epoch": epoch, "train_loss": total / len(train_ds), "val_loss": vloss, "val_acc": acc, "val_macro_f1": f1})
            improved = (f1, -vloss) > (best[0], -best[1])
            if improved:
                best, stale = (f1, vloss), 0
                torch.save(clf.state_dict(), out / "best.pt")
            else:
                stale += 1
            print(f"{phase} {epoch:2d}/{epochs}  train loss {total / len(train_ds):.3f}  val loss {vloss:.3f}  acc {acc:.1%}  macro-F1 {f1:.3f}  [{time.time() - t0:.0f}s]{'  saved' if improved else ''}", flush=True)
            if stale >= args.patience:
                print("no improvement, stopping this phase early", flush=True)
                break
    (out / "history.json").write_text(json.dumps(history, indent=1))
    return {"classes": classes, "best_val_macro_f1": best[0]}


def parser():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--data", required=True, help="dataset folder (one sub-folder per class) or a zip from prepare_subset.py")
    p.add_argument("--out", default="runs/main")
    p.add_argument("--epochs", type=int, default=15)
    p.add_argument("--head-epochs", type=int, default=2)
    p.add_argument("--batch", type=int, default=32)
    p.add_argument("--lr", type=float, default=5e-4)
    p.add_argument("--head-lr", type=float, default=2e-3)
    p.add_argument("--weight-decay", type=float, default=1e-2)
    p.add_argument("--label-smoothing", type=float, default=0.1)
    p.add_argument("--patience", type=int, default=5)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--threads", type=int, default=2)
    p.add_argument("--workers", type=int, default=0)
    p.add_argument("--augment", choices=["basic", "robust"], default="robust", help="robust also imitates bad phone photos")
    p.add_argument("--amp", action="store_true", help="bfloat16 autocast on CPU (GPUs always use float16)")
    p.add_argument("--weights", help="local safetensors file with ImageNet weights, if the Hugging Face Hub is unreachable")
    p.add_argument("--no-pretrained", action="store_true", help="random initialisation (tests only)")
    return p


if __name__ == "__main__":
    print(json.dumps(run(parser().parse_args()), indent=1))

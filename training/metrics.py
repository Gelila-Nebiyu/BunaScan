"""Evaluation metrics (numpy only)."""
from __future__ import annotations

import math

import numpy as np


def wilson_interval(correct: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """95% confidence interval for an accuracy measured on n test images."""
    if n == 0:
        return 0.0, 0.0
    p = correct / n
    denom = 1 + z * z / n
    centre = (p + z * z / (2 * n)) / denom
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denom
    return centre - half, centre + half


def confusion(y_true, y_pred, k: int) -> np.ndarray:
    m = np.zeros((k, k), dtype=int)
    for t, p in zip(y_true, y_pred):
        m[t, p] += 1
    return m


def per_class(cm: np.ndarray) -> list[dict]:
    rows = []
    for c in range(len(cm)):
        tp = cm[c, c]
        precision = tp / cm[:, c].sum() if cm[:, c].sum() else 0.0
        recall = tp / cm[c].sum() if cm[c].sum() else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        rows.append({"precision": float(precision), "recall": float(recall), "f1": float(f1), "support": int(cm[c].sum())})
    return rows


def macro_f1(cm: np.ndarray) -> float:
    return float(np.mean([r["f1"] for r in per_class(cm)]))


def expected_calibration_error(conf: np.ndarray, correct: np.ndarray, bins: int = 10) -> float:
    """How far stated confidence is from actual accuracy, averaged over confidence bins."""
    edges = np.linspace(0, 1, bins + 1)
    ece = 0.0
    for lo, hi in zip(edges[:-1], edges[1:]):
        mask = (conf > lo) & (conf <= hi)
        if mask.any():
            ece += mask.mean() * abs(correct[mask].mean() - conf[mask].mean())
    return float(ece)


def selective(conf: np.ndarray, correct: np.ndarray, thresholds=(0.5, 0.6, 0.7, 0.8, 0.9)) -> list[dict]:
    """If the app only answers when confidence >= t: how many photos get an answer, and how accurate are they?"""
    rows = []
    for t in thresholds:
        answered = conf >= t
        rows.append({"threshold": t, "coverage": float(answered.mean()),
                     "accuracy": float(correct[answered].mean()) if answered.any() else None})
    return rows


def choose_abstain_threshold(conf: np.ndarray, correct: np.ndarray, target: float = 0.95, min_coverage: float = 0.5, floor: float = 0.7) -> float:
    """Lowest confidence cut-off (never below `floor`) whose answered photos reach the target accuracy, chosen on validation data.

    The floor exists because validation photos look like the training photos; real phone photos are harder,
    so the app should not answer at very low confidence even when validation says it would be accurate.
    """
    for percent in range(round(floor * 100), 100):
        t = percent / 100  # the exact value the app will use
        answered = conf >= t
        if answered.mean() >= min_coverage and correct[answered].mean() >= target:
            return t
    return floor

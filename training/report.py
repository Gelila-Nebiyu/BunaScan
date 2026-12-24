"""Turn metrics.json into the Markdown shown in the README."""
from __future__ import annotations

from pathlib import Path

START, END = "<!-- RESULTS:START -->", "<!-- RESULTS:END -->"
NICE = {"healthy": "Healthy", "rust": "Leaf rust", "leaf_spot": "Leaf spot", "miner": "Leaf miner", "cercospora": "Cercospora", "phoma": "Phoma"}


def nice(c: str) -> str:
    return NICE.get(c, c.replace("_", " ").capitalize())


def pct(x: float, digits: int = 1) -> str:
    return f"{100 * x:.{digits}f}%"


def render(m: dict, figures: str = "docs/results") -> str:
    lo, hi = m["accuracy_ci95"]
    L = [f"Measured once on **{m['test_images']} test photos** that the model never saw, and that were kept apart from the training photos "
         f"(photos that look nearly identical are kept together on one side of the split; shots of the same leaf from a different angle could still cross over, so read this as an upper estimate).", "",
         "| Metric | Result |", "|---|---|",
         f"| Accuracy | **{pct(m['accuracy'])}** (95% confidence interval {pct(lo)} to {pct(hi)}) |",
         f"| Macro F1 (average over classes) | {m['macro_f1']:.3f} |",
         f"| Calibration error (ECE) | {m['ece']:.3f} (0 means stated confidence matches real accuracy) |", "",
         "| Class | Precision | Recall | F1 | Test photos |", "|---|---|---|---|---|"]
    for name, row in zip(m["classes"], m["per_class"]):
        L.append(f"| {nice(name)} | {pct(row['precision'])} | {pct(row['recall'])} | {row['f1']:.3f} | {row['support']} |")
    L += ["", f"![Confusion matrix]({figures}/confusion.png)", "",
          f"**Saying \"not sure\".** The app refuses to answer when its confidence is below **{m['abstain_threshold']:.0%}**. " + (
              "That cut-off was chosen on the validation photos: the lowest one, never below 70%, where the answers it still gives reach 95% accuracy."
              if m.get("abstain_target_met", True) else
              "No cut-off reached 95% accuracy on the validation photos, so this is a default, not a tuned value.") + " On the test photos:", "",
          "| Answers only if confidence is at least | Photos answered | Accuracy of those answers |", "|---|---|---|"]
    for r in m["selective"]:
        L.append(f"| {r['threshold']:.0%} | {pct(r['coverage'])} | {pct(r['accuracy']) if r['accuracy'] is not None else 'none answered'} |")
    L += ["", "**How it copes with worse photos.** The same test photos, degraded the way a phone photo in the field can be:", "",
          "| Condition | Accuracy | Change |", "|---|---|---|"]
    base = m["stress"][0]["accuracy"]
    for r in m["stress"]:
        d = r["accuracy"] - base
        L.append(f"| {r['name']} | {pct(r['accuracy'])} | {'' if r['name'] == m['stress'][0]['name'] else f'{100 * d:+.1f} points'} |")
    L += ["", f"![Accuracy under degraded photos]({figures}/stress.png)", "",
          "_Caveat: training deliberately includes similar damage (sideways, grain, JPEG, blur, low resolution, colour cast, at random strengths), "
          "so this table shows robustness to damage the model has practised, not to new kinds. Only real phone photos test the latter._", ""]
    if m.get("field"):
        f = m["field"]
        L += [f"**Real phone photos.** {f['images']} photos taken by the author, never used in training: accuracy **{pct(f['accuracy'])}** "
              f"({f['correct']} of {f['images']}).", ""]
    L += ["**What the model looks at.** Heat maps (Grad-CAM) for the first three test photos of each class, correct or not, not hand-picked:", "",
          f"![Grad-CAM examples]({figures}/gradcam.png)", ""]
    return "\n".join(L)


def update_block(readme: Path, markdown: str) -> bool:
    text = readme.read_text(encoding="utf-8")
    if START not in text or END not in text:
        return False
    head, rest = text.split(START, 1)
    _, tail = rest.split(END, 1)
    readme.write_text(f"{head}{START}\n{markdown}\n{END}{tail}", encoding="utf-8")
    return True

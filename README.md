# BunaScan ቡና: coffee leaf disease check that works offline

[![CI](https://github.com/Gelila-Nebiyu/bunascan/actions/workflows/ci.yml/badge.svg)](https://github.com/Gelila-Nebiyu/bunascan/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-2E6B3F)](https://gelila-nebiyu.github.io/bunascan/)
![License](https://img.shields.io/badge/license-MIT-blue)

**Photograph a coffee leaf, get the likely disease and a heat map of where the model looked. It runs entirely in the browser, so it keeps working with no signal.**

<!-- SHOTS:START -->
<p align="center"><img src="docs/app-hero.png" alt="BunaScan home page" width="860"></p>
<p align="center"><img src="docs/app-desktop.png" alt="BunaScan on a laptop: leaf photo with heat map and the model's answer" width="860"></p>
<p align="center"><sub>Warm colours mark where the model's evidence came from. On some photos part of it falls on the paper beside the leaf, a known weakness (see <i>What I learned from the experiments</i> below).</sub></p>
<p align="center"><img src="docs/app-phone.png" alt="BunaScan on a phone" width="260"> <img src="docs/app-results.png" alt="Measured results and limits" width="440"></p>
<!-- SHOTS:END -->

## Abstract

Coffee is a major export crop in Ethiopia, and leaf diseases such as rust cut yields when they are caught late. Most image classifiers for plant disease are trained and tested on clean, similar photos, then fail on a phone photo taken in a field. BunaScan is an end-to-end attempt to build something a farmer or extension officer could actually carry: a MobileNetV3 classifier fine-tuned on photos of single coffee leaves, exported to ONNX and run in the browser with WebAssembly, packaged as an installable offline web app.

Three things are treated as first-class, not as extras:

1. **Honest evaluation.** Near-duplicate photos of the same leaf are grouped so they cannot leak from training into testing. The test set is used once. Accuracy comes with a confidence interval, and the model is also tested against deliberately degraded photos (blur, shadow, glare, low resolution, tilt) and, optionally, the author's own phone photos.
2. **Saying "not sure".** The app declines to answer below a confidence cut-off chosen on validation data, with a floor of 70% because validation photos are easier than field photos, instead of always guessing.
3. **Showing its work.** Every answer comes with an exact Grad-CAM heat map, computed *inside* the exported model so the browser needs no extra code, so you can see whether it looked at the lesions or the background.

## Results

<!-- RESULTS:START -->
Measured once on **226 test photos** that the model never saw, and that were kept apart from the training photos (photos that look nearly identical are kept together on one side of the split; shots of the same leaf from a different angle could still cross over, so read this as an upper estimate).

| Metric | Result |
|---|---|
| Accuracy | **97.3%** (95% confidence interval 94.3% to 98.8%) |
| Macro F1 (average over classes) | 0.973 |
| Calibration error (ECE) | 0.014 (0 means stated confidence matches real accuracy) |

| Class | Precision | Recall | F1 | Test photos |
|---|---|---|---|---|
| Healthy | 93.8% | 100.0% | 0.968 | 75 |
| Leaf spot | 100.0% | 97.4% | 0.987 | 76 |
| Leaf rust | 98.6% | 94.7% | 0.966 | 75 |

![Confusion matrix](docs/results/confusion.png)

**Saying "not sure".** The app refuses to answer when its confidence is below **70%**. That cut-off was chosen on the validation photos: the lowest one, never below 70%, where the answers it still gives reach 95% accuracy. On the test photos:

| Answers only if confidence is at least | Photos answered | Accuracy of those answers |
|---|---|---|
| 50% | 99.6% | 97.8% |
| 60% | 97.8% | 98.6% |
| 70% | 96.9% | 98.6% |
| 80% | 94.7% | 98.6% |
| 90% | 92.5% | 99.0% |

**How it copes with worse photos.** The same test photos, degraded the way a phone photo in the field can be:

| Condition | Accuracy | Change |
|---|---|---|
| Original photos | 97.3% |  |
| Slightly blurry | 96.9% | -0.4 points |
| Very blurry | 91.2% | -6.2 points |
| Dim light | 93.8% | -3.5 points |
| Harsh sun (overexposed) | 88.9% | -8.4 points |
| Dark shadow over half the leaf | 88.1% | -9.3 points |
| Yellow colour cast | 92.0% | -5.3 points |
| Heavy compression (JPEG 10) | 75.7% | -21.7 points |
| Grainy (noise) | 95.1% | -2.2 points |
| Low resolution (48 px) | 94.2% | -3.1 points |
| Only half the leaf in frame | 98.2% | +0.9 points |
| Leaf on a different background | 90.3% | -7.1 points |
| Photo turned sideways | 94.2% | -3.1 points |
| Tilted 25 degrees | 92.0% | -5.3 points |

![Accuracy under degraded photos](docs/results/stress.png)

_Caveat: training deliberately includes similar damage (sideways, grain, JPEG, blur, low resolution, colour cast, at random strengths), so this table shows robustness to damage the model has practised, not to new kinds. Only real phone photos test the latter._

**What the model looks at.** Heat maps (Grad-CAM) for the first three test photos of each class, correct or not, not hand-picked:

![Grad-CAM examples](docs/results/gradcam.png)

<!-- RESULTS:END -->

## What I learned from the experiments

The first model looked perfect, and that was the warning sign. Three training runs on the same split of photos:

| Training | Test accuracy (95% CI) | Calibration error | Grainy photo | Sideways photo | Leaf on other background |
|---|---|---|---|---|---|
| Basic augmentation | **100.0%** (98.3 to 100) | 0.055 | **46.0%** | 72.1% | not measured |
| + imitating bad photos (sideways, grain, JPEG, blur, colour cast) | 93.8% (89.9 to 96.3) | 0.020 | 83.6% | 94.2% | not measured |
| + leaf cut out and pasted on random backgrounds (**final model**) | 97.3% (94.3 to 98.8) | **0.014** | 95.1% | 94.2% | 90.3% |

- A perfect score that collapses when the photo is grainy or turned means the model was using clues other than the leaf (camera noise, orientation, backdrop), not the disease. Grad-CAM heat maps agreed: some correct answers were driven by the paper beside the leaf.
- Training against those clues cost accuracy at first and then recovered it. The final model is also the best calibrated.
- Honest limits: each row is a single training run, and runs differ by a few points (the first two were not seeded). Differences under about 4 points are within noise. Heat maps in the final model still sometimes put warm colour on the paper beside the leaf, and replacing the background still costs 7 points, so the backdrop has not been eliminated as a clue.

## How it works

```mermaid
flowchart LR
    A[Leaf photos<br/>CC BY 4.0] --> B[prepare_subset.py<br/>EXIF fix, near-duplicate groups, size cap]
    B --> C[train.py<br/>MobileNetV3, 2 phases]
    C --> D[evaluate.py<br/>test, stress, calibration, Grad-CAM]
    C --> E[export_onnx.py<br/>probabilities + heat maps in one graph]
    E --> F[Browser: ONNX Runtime Web<br/>WebAssembly, service worker]
    D -. numbers .-> G[README + About page]
```

| Part | Choice | Why |
|---|---|---|
| Model | MobileNetV3-Large (timm), ImageNet pre-trained, fine-tuned in two phases (head, then everything) | Small and fast enough for a phone browser, and strong transfer learning with a small dataset |
| Splits | Stratified by class; near-duplicates (perceptual hash, loosest threshold that does not chain unrelated photos) move together | Photos of the same leaf in train and test would inflate accuracy. Shots of one leaf from a different angle can still slip through, so treat the test figure as an upper estimate |
| Training | Label smoothing, early stopping on validation macro-F1, and augmentation that imitates bad phone photos: the leaf cut out and pasted on random backgrounds (so it cannot use the backdrop as a clue), sideways, grain, JPEG artefacts, blur, low resolution, colour casts, shadows (random strengths) | Aimed at robustness to phone photos. The stress table therefore measures damage the model practised; real phone photos are the test of new conditions |
| Heat maps | Grad-CAM in closed form, inside the ONNX graph | For this head the gradient is the same at every position, so Grad-CAM reduces to a few matrix products. A unit test checks it against PyTorch autograd |
| Export | 8-bit weights if they match PyTorch, else 16-bit, else 32-bit | Parity with PyTorch is checked before a file is written |
| Browser | onnxruntime-web (WASM, single thread), React, Tailwind, service worker | Single-thread because GitHub Pages cannot send the headers multi-threading needs |
| Preprocessing | PIL's antialiased bilinear resize re-implemented in TypeScript | The browser sees the same pixels as the evaluation. A unit test checks it against PIL, and the end-to-end test against Python probabilities |

## Run it yourself

You need the dataset (free) and either a laptop or a free Colab GPU. Nothing here needs a paid service.

**1. Get the photos.** Download *Coffee leaf dataset by phytosanitary class* (1,500 photos of single Arabica leaves, picked and photographed flat on a plain background: healthy, rust, leaf spot; CC BY 4.0) from <https://data.mendeley.com/datasets/mfpxg4y65r/2> and unzip it.

**2. Shrink and clean them** (Pillow only; makes a zip under 24 MB):

```bash
pip install pillow
python training/prepare_subset.py path/to/unzipped --out coffee_subset.zip
# if folder names are not recognised, look at what it found, then name them yourself:
#   python training/prepare_subset.py path/to/unzipped --inspect
#   python training/prepare_subset.py path/to/unzipped --map "Folder A=rust,Folder B=healthy"
```

**3. Train** (typically minutes on a Colab GPU, longer on a laptop CPU; open `notebooks/train_on_colab.ipynb`, or locally):

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r training/requirements.txt
python training/train.py --data coffee_subset.zip --out runs/main --epochs 15
```

**4. Evaluate** (writes `docs/results/` and fills the Results section above):

```bash
python training/evaluate.py --run runs/main --update-readme
# the interesting test: your own phone photos, in folders named after the classes
python training/evaluate.py --run runs/main --field-dir my_photos --update-readme
```

**5. Export for the browser and add sample photos:**

```bash
python training/export_onnx.py --run runs/main --out web/public/model
python training/make_samples.py --run runs/main
```

**6. Run the app:**

```bash
cd web && npm ci && npm run dev      # http://localhost:5173
```

**7. Screenshots for this README** (after `npm run build`; needs `pip install playwright && playwright install chromium`):

```bash
python scripts/screenshots.py path/to/any_leaf_photo.jpg
```

**8. Publish.** Full walkthrough in [PUBLISHING.md](PUBLISHING.md). Push to GitHub, then *Settings > Pages > Source: GitHub Actions*. The workflow in `.github/workflows/pages.yml` builds and deploys the app to `https://<you>.github.io/bunascan/`. Open it once on a phone with signal, wait for "Works offline" to appear, then switch on airplane mode to see it work without a connection.

## Tests

```bash
pip install -r training/requirements-dev.txt && python -m pytest training/tests   # split leakage, Grad-CAM vs autograd, ONNX parity, dataset prep
cd web && npm test                                                               # resize parity with PIL, helpers
```

## Limits (please read)

- **The training photos are studio-like.** They show one picked leaf, centred and flat on plain paper. A leaf still on the tree, with branches, soil and other leaves behind it, looks very different, and the model has not been tested on that unless a phone-photo result appears in the Results section. For best results, lay one leaf on plain white paper in daylight.
- **The data is not Ethiopian.** The recommended dataset was collected in Peru. Disease looks broadly similar across Arabica coffee, but camera, light, variety and background differ. That is exactly why the pipeline measures robustness and supports testing on your own photos. Treat results on Ethiopian leaves as unknown until measured.
- It only knows its training classes. Nutrient shortage, drought, pests or other diseases will still get one of those answers.
- It judges one leaf. A tree or field needs many.
- With about a thousand training photos, the test set is small, so the confidence interval is wide. Read the interval, not just the headline number.
- **This is a screening aid, not a diagnosis.** Confirm with an agricultural extension officer before spraying or removing anything.

## Roadmap

Amharic and Oromo interface text; more classes (leaf miner, Cercospora, coffee berry disease); a severity estimate; training on locally collected Ethiopian photos; on-device sample collection (with consent) to close the data gap.

## Credits and licence

Leaf photos: John Clark Santa Maria Pinedo (Universidad Nacional Mayor de San Marcos), *Coffee leaf dataset by phytosanitary class*, Mendeley Data v2, doi:[10.17632/mfpxg4y65r.2](https://doi.org/10.17632/mfpxg4y65r.2), <https://data.mendeley.com/datasets/mfpxg4y65r/2>, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The sample photos in the app were shrunk to 320 px and saved as JPEG, nothing else. Please cite the dataset authors if you use the model. Fonts and libraries are listed with their licences in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The privacy notice, terms and accessibility statement are in the web app itself, and the launch checklist with open legal questions is in [docs/PRE_LAUNCH_REVIEW.md](docs/PRE_LAUNCH_REVIEW.md). Pre-trained weights: ImageNet via [timm](https://github.com/huggingface/pytorch-image-models). Runtime: [ONNX Runtime Web](https://onnxruntime.ai/). Motion: [GSAP](https://gsap.com/) (GreenSock standard no-charge licence), [Lenis](https://github.com/darkroomengineering/lenis) (MIT), and one component (Waves) from [React Bits](https://github.com/DavidHDev/react-bits) (MIT with the Commons Clause; the file in `web/src/components/reactbits/` keeps that licence, not this repository's MIT). Code: MIT, see `LICENSE`. See `MODEL_CARD.md` for intended use and evaluation details.

# Model card: BunaScan leaf classifier

## Summary
Image classifier that labels a photo of one coffee leaf as healthy, leaf rust or leaf spot (the classes present in the training folders), and returns a Grad-CAM heat map for each class. Architecture: MobileNetV3-Large (`timm/mobilenetv3_large_100`), ImageNet pre-trained, fine-tuned on a small public dataset. The exported ONNX file includes the heat-map computation.

## Intended use
- A screening aid for farmers, extension officers and students, to prompt a closer look or a second opinion.
- A teaching and portfolio example of an evaluated, offline, explainable ML application.

## Not intended for
- Deciding on spraying, removal of trees or sale of produce without expert confirmation.
- Diagnosing anything other than its training classes, or any crop other than coffee.
- Judging a whole farm from a handful of photos.

## Data
Default dataset: *Coffee leaf dataset by phytosanitary class* by John Clark Santa Maria Pinedo, Universidad Nacional Mayor de San Marcos, Lima (Mendeley Data, version 2, doi:10.17632/mfpxg4y65r.2, CC BY 4.0): 1,500 natural-light photos of single Arabica leaves, 500 per class, each picked leaf lying flat on a plain light background. Collected in Peru. Photos are shrunk (longest side 320 px or less, JPEG) by `prepare_subset.py` so the project stays small; near-duplicates are detected with a perceptual hash and kept in one split.

## Training and evaluation
Stratified 70/15/15 split by class, whole near-duplicate groups assigned together. Two-phase fine-tuning, label smoothing 0.1, augmentation for colour, blur, rotation, scale and occlusion, plus imitation of bad photos (sideways, grain, JPEG, low resolution, colour casts) and random replacement of the plain background behind the leaf. Best epoch chosen on validation macro-F1. The test split is evaluated once. The "not sure" cut-off is chosen on validation data. Measured numbers are written by `training/evaluate.py` into the README Results section and into `web/public/model/model.json`, so the model card does not repeat them and cannot disagree with them.

## Known weaknesses
- Not trained on Ethiopian leaves. Domain shift is expected; measure it with `--field-dir`.
- Confidence is only approximately calibrated (the ECE is reported).
- Heat maps show where the network's evidence came from, not why a disease is present. A heat map on the background is a warning sign.
- Backgrounds are plain in the training data. Heat maps on sample test photos sometimes sit on the background instead of the leaf, so the model can use background cues. Photos of leaves on the tree are untested unless a phone-photo result is reported.
- Only whole-leaf photos were tested. Photos of branches, fruit or the whole tree are out of scope.

## Ethical notes
Photos are processed on the device and never uploaded. No personal data is collected, and the site sets no cookies.

**Licence note on the starting weights.** The fine-tuning started from timm's ImageNet-trained MobileNetV3 weights, whose model card states Apache-2.0. ImageNet itself is distributed under terms for non-commercial research, and it is not settled to the author's satisfaction what that means for a model fine-tuned from such weights. Treat this model as suitable for education, research and free use, and get advice before selling it or building a paid product on it. Contributing local photos to improve the model should only happen with the contributor's informed consent and a clear licence.

export type Metrics = {
  test_images: number;
  accuracy: number;
  accuracy_ci95: [number, number];
  macro_f1: number;
  ece: number;
  classes: string[];
  per_class: { precision: number; recall: number; f1: number; support: number }[];
  selective: { threshold: number; coverage: number; accuracy: number | null }[];
  stress: { name: string; accuracy: number }[];
  field?: { images: number; correct: number; accuracy: number };
};

export type ModelInfo = {
  name: string;
  arch: string;
  input_size: number;
  classes: string[];
  abstain_below: number;
  size_mb: number;
  export: { weights?: string; max_probability_difference: number; same_prediction: string };
  metrics?: Metrics;
  dataset?: { name: string; url: string; license: string; authors?: string; doi?: string };
};

export type Prediction = {
  probs: number[];
  /** one small heat map per class, each normalised to 0..1, row-major */
  cams: { w: number; h: number; data: Float32Array }[];
  ms: number;
};

export type Sample = { file: string; label: string; credit?: string };

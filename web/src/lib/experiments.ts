/**
 * Experiment log from the three training runs on the same split (see README, "What I learned").
 * Edit by hand if you retrain: these are results of past runs, not read from model.json.
 */
export const EXPERIMENTS = [
  { name: "Basic augmentation", accuracy: 1.0, range: "98.3 to 100", ece: 0.055, grain: 0.46, sideways: 0.721, note: "Looks perfect, but collapses on grainy or turned photos" },
  { name: "Plus imitating bad photos", accuracy: 0.938, range: "89.9 to 96.3", ece: 0.02, grain: 0.836, sideways: 0.942, note: "Less accurate, far less fragile" },
  { name: "Plus random backgrounds (final)", accuracy: 0.973, range: "94.3 to 98.8", ece: 0.014, grain: 0.951, sideways: 0.942, note: "Best calibrated; final model" },
] as const;

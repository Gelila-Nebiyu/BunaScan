export type Advice = { name: string; tone: "ok" | "warn"; look: string; do: string };

const ASK = "Ask your agricultural extension officer which treatment suits your area and stage of the crop.";

const ADVICE: Record<string, Advice> = {
  healthy: {
    name: "Healthy leaf",
    tone: "ok",
    look: "Even green, no spots, no powder on the underside.",
    do: "Nothing to do for this leaf. Check a few more from different branches, since disease often starts in patches.",
  },
  rust: {
    name: "Leaf rust",
    tone: "warn",
    look: "Pale yellow patches on top and orange, powdery spots on the underside. Heavy infection makes leaves drop early.",
    do: `Pick off and remove badly affected leaves, keep shade and pruning open enough for air to move, and check neighbouring trees. ${ASK}`,
  },
  leaf_spot: {
    name: "Leaf spot",
    tone: "warn",
    look: "Round or uneven brown spots, often with a pale centre or a yellow ring around them.",
    do: `Remove heavily spotted leaves, avoid wetting the foliage and thin crowded branches so leaves dry faster. ${ASK}`,
  },
  miner: {
    name: "Leaf miner",
    tone: "warn",
    look: "Winding or blotchy pale trails inside the leaf where larvae have eaten.",
    do: `Look for the larvae by holding a leaf to the light, and check how many leaves are affected. ${ASK}`,
  },
  cercospora: {
    name: "Cercospora leaf spot",
    tone: "warn",
    look: "Brown spots with a pale centre and a yellow halo, often on trees short of nutrients or shade.",
    do: `Look at soil fertility and shade, and remove badly affected leaves. ${ASK}`,
  },
  phoma: {
    name: "Phoma leaf blight",
    tone: "warn",
    look: "Dark patches that start at the leaf edge or tip, often after cold, wet or windy spells.",
    do: `Protect young trees from wind and cold if you can, and remove badly affected leaves. ${ASK}`,
  },
};

export function advice(key: string): Advice {
  return ADVICE[key] ?? {
    name: key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
    tone: "warn",
    look: "",
    do: ASK,
  };
}

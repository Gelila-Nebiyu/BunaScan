import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Reads the colour tokens from index.css and checks the text/background pairs the page actually uses (WCAG 2 AA: 4.5 for text).
const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const light = css.match(/:root \{[^}]*\}/)?.[0] ?? "";
const dark = css.match(/:root\[data-theme="dark"\] \{[^}]*\}/)?.[0] ?? "";
const tokenIn = (block: string, name: string) => {
  const m = block.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!m) throw new Error(`token --${name} not found`);
  return m[1].trim();
};

function rgb(v: string): [number, number, number, number] {
  if (v.startsWith("#")) return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 1];
  const n = v.match(/rgb\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/);
  if (!n) throw new Error(`cannot read colour ${v}`);
  return [+n[1], +n[2], +n[3], n[4] === undefined ? 1 : +n[4]];
}
const over = (fg: string, bg: [number, number, number, number]): [number, number, number, number] => {
  const [r, g, b, a] = rgb(fg);
  return [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a), 1];
};
const lum = ([r, g, b]: number[]) => {
  const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const [theme, block] of [["white page", light], ["dark theme", dark]] as const) {
  describe(`${theme}: text contrast`, () => {
    const token = (n: string) => tokenIn(block, n);
    const void_ = rgb(token("void"));
    const surfaces: Record<string, [number, number, number, number]> = {
      void: void_,
      deep: rgb(token("deep")),
      panel: over(token("panel"), void_),
      "panel-strong": over(token("panel-strong"), void_),
    };
    // #8CB31D itself is only used for fills and lines; writing uses these
    const texts = ["ink", "muted", "accent-text", "healthy", "amber", "coral", "sand"];
    for (const [sName, bg] of Object.entries(surfaces)) {
      for (const t of texts) {
        it(`${t} on ${sName} is at least 4.5:1`, () => expect(ratio(rgb(token(t)), bg)).toBeGreaterThanOrEqual(4.5));
      }
    }
    it("black text on the lime button is at least 4.5:1", () => expect(ratio(rgb("#0a0c09"), rgb(token("mint")))).toBeGreaterThanOrEqual(4.5));
    it("the focus ring is at least 3:1 on the page", () => expect(ratio(rgb(token("focus")), void_)).toBeGreaterThanOrEqual(3));
  });
}

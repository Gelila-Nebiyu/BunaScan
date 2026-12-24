import { describe, expect, it } from "vitest";
import { colour } from "./heat";
import { normalise, resizeAxis } from "./image";
import reference from "./fixtures/resize_reference.json";

function toRGBA(rgb: number[]): Uint8ClampedArray {
  const out = new Uint8ClampedArray((rgb.length / 3) * 4);
  for (let i = 0; i < rgb.length / 3; i++) out.set([rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2], 255], 4 * i);
  return out;
}

describe("resizeAxis matches PIL's bilinear resize", () => {
  for (const [i, c] of reference.cases.entries()) {
    it(`case ${i}: ${c.w}x${c.h} to ${c.size}x${c.size}`, () => {
      const out = resizeAxis(resizeAxis(toRGBA(c.rgb), c.w, c.h, c.size, true), c.size, c.h, c.size, false);
      let worst = 0;
      for (let p = 0; p < c.size * c.size; p++) for (let ch = 0; ch < 3; ch++) worst = Math.max(worst, Math.abs(out[4 * p + ch] - c.expected[3 * p + ch]));
      expect(worst).toBeLessThanOrEqual(1); // PIL uses fixed-point weights, so allow one grey level
    });
  }
});

describe("helpers", () => {
  it("normalise maps to 0..1 and survives a flat map", () => {
    const n = normalise(new Float32Array([2, 4, 6]));
    expect([...n]).toEqual([0, 0.5, 1]);
    expect([...normalise(new Float32Array([3, 3]))]).toEqual([0, 0]);
  });
  it("colour ramp runs from dark blue to pale yellow", () => {
    expect(colour(0)).toEqual([20, 20, 90]);
    expect(colour(1)).toEqual([255, 240, 120]);
    expect(colour(5)).toEqual(colour(1));
  });
});

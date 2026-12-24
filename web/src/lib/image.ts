// Pure image maths (no DOM), so it can be unit-tested.

/**
 * PIL's antialiased bilinear resize (the one the Python evaluation uses), reimplemented so the browser
 * sees the same pixels as the numbers reported in the README. One axis at a time, rounding between passes like PIL.
 */
export function resizeAxis(src: Uint8ClampedArray, sw: number, sh: number, size: number, horizontal: boolean): Uint8ClampedArray {
  const inLen = horizontal ? sw : sh;
  const scale = inLen / size;
  const filterScale = Math.max(scale, 1);
  const support = filterScale; // bilinear support is 1
  const outW = horizontal ? size : sw;
  const outH = horizontal ? sh : size;
  const out = new Uint8ClampedArray(outW * outH * 4);
  const starts = new Int32Array(size);
  const weights: Float64Array[] = [];
  for (let o = 0; o < size; o++) {
    const centre = (o + 0.5) * scale;
    const lo = Math.max(0, Math.trunc(centre - support + 0.5));
    const hi = Math.min(inLen, Math.trunc(centre + support + 0.5));
    const w = new Float64Array(hi - lo);
    let total = 0;
    for (let i = lo; i < hi; i++) {
      const x = Math.abs((i + 0.5 - centre) / filterScale);
      w[i - lo] = x < 1 ? 1 - x : 0;
      total += w[i - lo];
    }
    for (let i = 0; i < w.length; i++) w[i] /= total;
    starts[o] = lo;
    weights.push(w);
  }
  if (horizontal) {
    for (let y = 0; y < sh; y++) {
      for (let o = 0; o < size; o++) {
        const w = weights[o];
        const base = starts[o];
        for (let c = 0; c < 3; c++) {
          let acc = 0;
          for (let k = 0; k < w.length; k++) acc += src[4 * (y * sw + base + k) + c] * w[k];
          out[4 * (y * size + o) + c] = Math.round(acc); // Uint8ClampedArray clamps
        }
        out[4 * (y * size + o) + 3] = 255;
      }
    }
  } else {
    for (let o = 0; o < size; o++) {
      const w = weights[o];
      const base = starts[o];
      for (let x = 0; x < sw; x++) {
        for (let c = 0; c < 3; c++) {
          let acc = 0;
          for (let k = 0; k < w.length; k++) acc += src[4 * ((base + k) * sw + x) + c] * w[k];
          out[4 * (o * sw + x) + c] = Math.round(acc);
        }
        out[4 * (o * sw + x) + 3] = 255;
      }
    }
  }
  return out;
}

export function normalise(map: Float32Array): Float32Array {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of map) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const out = new Float32Array(map.length);
  if (hi > lo) for (let i = 0; i < map.length; i++) out[i] = (map[i] - lo) / (hi - lo);
  return out;
}


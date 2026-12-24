// Same colour ramp as the Python figures (dark blue -> magenta -> orange -> yellow).
const STOPS: [number, number, number][] = [[20, 20, 90], [180, 40, 120], [250, 140, 30], [255, 240, 120]];

export function colour(t: number): [number, number, number] {
  const pos = Math.min(Math.max(t, 0), 1) * (STOPS.length - 1);
  const lo = Math.min(Math.floor(pos), STOPS.length - 2);
  const f = pos - lo;
  return [0, 1, 2].map((i) => STOPS[lo][i] * (1 - f) + STOPS[lo + 1][i] * f) as [number, number, number];
}

/** Draw a small heat map (values 0..1) smoothly scaled up onto the canvas. Opacity is left to CSS. */
export function drawHeat(canvas: HTMLCanvasElement, map: { w: number; h: number; data: Float32Array }, side = 112) {
  const gray = document.createElement("canvas");
  gray.width = map.w;
  gray.height = map.h;
  const gctx = gray.getContext("2d")!;
  const small = gctx.createImageData(map.w, map.h);
  for (let i = 0; i < map.data.length; i++) {
    const v = Math.round(map.data[i] * 255);
    small.data.set([v, v, v, 255], 4 * i);
  }
  gctx.putImageData(small, 0, 0);

  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(gray, 0, 0, side, side);
  const img = ctx.getImageData(0, 0, side, side);
  for (let i = 0; i < side * side; i++) {
    const t = img.data[4 * i] / 255;
    const [r, g, b] = colour(t);
    img.data.set([r, g, b, Math.round(255 * Math.min(1, Math.pow(t, 1.6) * 1.2))], 4 * i);
  }
  ctx.putImageData(img, 0, 0);
}

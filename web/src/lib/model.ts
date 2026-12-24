import * as ort from "onnxruntime-web/wasm";
import { normalise, resizeAxis } from "./image";
import type { ModelInfo, Prediction } from "./types";

const BASE = import.meta.env.BASE_URL;
ort.env.wasm.numThreads = 1; // GitHub Pages cannot send the headers multi-threading needs
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = `${BASE}ort/`;

export type Loaded = { info: ModelInfo; session: ort.InferenceSession };

async function bytes(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.arrayBuffer();
}

export class ModelMissing extends Error {}

export async function loadModel(): Promise<Loaded> {
  const res = await fetch(`${BASE}model/model.json`).catch(() => null);
  const looksLikeJson = res?.ok && (res.headers.get("content-type") ?? "").includes("json");
  if (!res || !looksLikeJson) throw new ModelMissing("model.json not found");
  const info = (await res.json()) as ModelInfo;
  // Fetched here with no-store: big files can fail to enter the browser's HTTP cache (private windows),
  // and the service worker, not the HTTP cache, is what serves them offline.
  const [wasm, onnx] = await Promise.all([bytes(`${BASE}ort/ort-wasm-simd-threaded.wasm`), bytes(`${BASE}model/model.onnx`)]);
  ort.env.wasm.wasmBinary = wasm;
  const session = await ort.InferenceSession.create(new Uint8Array(onnx), {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });
  return { info, session };
}

/** The whole photo squashed to size x size (no cropping), as 0..1 floats in CHW order; the network normalises internally. */
export function toTensorData(source: CanvasImageSource, width: number, height: number, size: number): Float32Array {
  // photos beyond ~16 megapixels are halved first by the browser, to keep memory reasonable on phones
  let cur: CanvasImageSource = source;
  let w = width;
  let h = height;
  while (w * h > 16e6) {
    const step = document.createElement("canvas");
    step.width = Math.floor(w / 2);
    step.height = Math.floor(h / 2);
    step.getContext("2d")!.drawImage(cur, 0, 0, step.width, step.height);
    cur = step;
    w = step.width;
    h = step.height;
  }
  const full = document.createElement("canvas");
  full.width = w;
  full.height = h;
  const ctx = full.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(cur, 0, 0);
  const px = ctx.getImageData(0, 0, w, h).data;
  const squashed = resizeAxis(resizeAxis(px, w, h, size, true), size, h, size, false);
  const out = new Float32Array(3 * size * size);
  const plane = size * size;
  for (let i = 0; i < plane; i++) {
    out[i] = squashed[4 * i] / 255;
    out[plane + i] = squashed[4 * i + 1] / 255;
    out[2 * plane + i] = squashed[4 * i + 2] / 255;
  }
  return out;
}

export async function predict(m: Loaded, source: CanvasImageSource, width: number, height: number): Promise<Prediction> {
  const size = m.info.input_size;
  const t0 = performance.now();
  const input = new ort.Tensor("float32", toTensorData(source, width, height, size), [1, 3, size, size]);
  const out = await m.session.run({ image: input });
  const probs = Array.from(out.probs.data as Float32Array);
  const [, k, h, w] = out.cams.dims as number[];
  const all = out.cams.data as Float32Array;
  const cams = Array.from({ length: k }, (_, c) => ({ w, h, data: normalise(all.slice(c * h * w, (c + 1) * h * w)) }));
  return { probs, cams, ms: performance.now() - t0 };
}

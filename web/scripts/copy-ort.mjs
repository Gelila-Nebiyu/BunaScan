// Copies the onnxruntime-web WebAssembly runtime into public/ort so the app can load it from its own origin (and cache it for offline use).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = join(dirname(require.resolve("onnxruntime-web")), "");
mkdirSync("public/ort", { recursive: true });
for (const f of ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]) {
  copyFileSync(join(dist, f), join("public/ort", f));
}
console.log("copied onnxruntime-web runtime to public/ort");

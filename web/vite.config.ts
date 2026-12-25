import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { VitePWA } from "vite-plugin-pwa";

// "./" makes every link relative to the page, so the site works wherever it is hosted:
// github.io/bunascan/, github.io/BunaScan/ (capital letters), a renamed repo, or a custom domain.
const base = process.env.BASE_PATH ?? "./";

/**
 * In development Vite refuses to serve JavaScript that lives in /public when it is imported at run time,
 * and onnxruntime-web imports its own runtime (public/ort/*.mjs) that way. This sends those files straight
 * from disk, before Vite's transform step sees the request. It does nothing in the production build.
 */
function serveOrtRuntime(): Plugin {
  const dir = fileURLToPath(new URL("./public/ort/", import.meta.url));
  return {
    name: "serve-ort-runtime",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "").split("?")[0];
        if (!path.endsWith(".mjs") || !path.includes("/ort/")) return next();
        const file = dir + basename(path);
        if (!existsSync(file)) return next();
        res.setHeader("Content-Type", "text/javascript");
        res.end(readFileSync(file));
      });
    },
  };
}

export default defineConfig({
  base,
  // use onnxruntime-web's build that loads its WebAssembly from public/ort instead of bundling a second copy
  resolve: { conditions: ["onnxruntime-web-use-extern-wasm", "module", "browser", "import", "default"] },
  plugins: [
    serveOrtRuntime(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "model/*", "ort/*", "samples/*"],
      workbox: {
        // the model (up to ~25 MB) and the WebAssembly runtime (~15 MB) are what make it work with no signal
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json,wasm,mjs,onnx,jpg,txt}"],
        maximumFileSizeToCacheInBytes: 48 * 1024 * 1024,
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
      },
      manifest: {
        name: "BunaScan: coffee leaf check",
        short_name: "BunaScan",
        description: "Photograph a coffee leaf and see which disease the model thinks it has, and where it looked. Works offline.",
        theme_color: "#050e13",
        background_color: "#050e13",
        display: "standalone",
        start_url: "./",
        scope: "./",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
  test: { environment: "node" },
});

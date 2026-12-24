import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages serves the site from /<repo>/, so the workflow sets BASE_PATH=/bunascan/
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  // use onnxruntime-web's build that loads its WebAssembly from public/ort instead of bundling a second copy
  resolve: { conditions: ["onnxruntime-web-use-extern-wasm", "module", "browser", "import", "default"] },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "model/*", "ort/*", "samples/*"],
      workbox: {
        // the model (up to ~25 MB) and the WebAssembly runtime (~15 MB) are what make it work with no signal
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json,wasm,mjs,onnx,jpg}"],
        maximumFileSizeToCacheInBytes: 48 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
      },
      manifest: {
        name: "BunaScan – coffee leaf check",
        short_name: "BunaScan",
        description: "Photograph a coffee leaf and see which disease the model thinks it has, and where it looked. Works offline.",
        theme_color: "#050e13",
        background_color: "#050e13",
        display: "standalone",
        start_url: base,
        scope: base,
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

/**
 * Absolute URL of the folder the app is served from, with a trailing slash. It is worked out from the page's own
 * address, so it is right at the site root, under /bunascan/, under /BunaScan/ or on a custom domain.
 * (onnxruntime-web needs an absolute address for its runtime files, which is why a plain "./" is not enough.)
 */
export const BASE: string =
  typeof document === "undefined" ? import.meta.env.BASE_URL : new URL(import.meta.env.BASE_URL, document.baseURI).href;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Reading text needs Node's own module loading: OCR starts a worker thread
  // from its package folder, and the canvas library is a native binary.
  serverExternalPackages: [
    "tesseract.js",
    "@tesseract.js-data/eng",
    "@napi-rs/canvas",
    "unpdf",
  ],
  // The OCR language data and engine are loaded from disk at run time, so the
  // file tracer cannot see them. Ship them with the routes that read documents.
  outputFileTracingIncludes: {
    "/documents/**": [
      "./node_modules/@tesseract.js-data/eng/4.0.0/**",
      "./node_modules/tesseract.js/src/worker-script/**",
      "./node_modules/tesseract.js-core/*.{js,wasm}",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

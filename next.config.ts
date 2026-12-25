import type { NextConfig } from "next";

/**
 * Sent with every page. No other site may show Kaghaz in a frame, so nobody
 * can trick a click on "Delete for good" or "Mark as paid" through an overlay.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Share and calendar links carry their secret in the path: never pass
      // them on to another site, not even the origin.
      {
        source: "/shared/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      {
        source: "/calendar/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      // Email links carry a one-time token in the address.
      {
        source: "/verify",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
  partialPrefetching: true,
  // Reading text needs Node's own module loading: OCR starts a worker thread
  // from its package folder, and the canvas library is a native binary.
  serverExternalPackages: [
    "tesseract.js",
    "@tesseract.js-data/eng",
    "@napi-rs/canvas",
    "unpdf",
  ],
  // The OCR language data and engine are loaded from disk at run time, and the
  // worker thread is started from a file path, so the file tracer sees none of
  // what the worker requires. Ship it all with the routes that read documents.
  outputFileTracingIncludes: {
    "/documents/**": [
      "./node_modules/@tesseract.js-data/eng/4.0.0/**",
      "./node_modules/tesseract.js/package.json",
      "./node_modules/tesseract.js/src/**",
      "./node_modules/tesseract.js-core/package.json",
      "./node_modules/tesseract.js-core/*.{js,wasm}",
      "./node_modules/{bmp-js,idb-keyval,is-url,node-fetch,regenerator-runtime,wasm-feature-detect,zlibjs,whatwg-url,tr46,webidl-conversions}/**",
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

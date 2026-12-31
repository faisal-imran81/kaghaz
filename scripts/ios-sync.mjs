// Copies the app shell into the iPhone project and points it at a server.
//
//   npm run ios:sync            the live site
//   npm run ios:dev             the dev server on this Mac (for the Simulator)
//
// KAGHAZ_APP_URL is read again by capacitor.config.ts while cap sync runs.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const url = process.env.KAGHAZ_APP_URL ?? "https://kaghaz-jet.vercel.app";
if (!/^https?:\/\/[^/\s]+$/.test(url)) {
  console.error(
    `KAGHAZ_APP_URL must be an origin like https://example.com, got "${url}"`,
  );
  process.exit(1);
}

writeFileSync(
  new URL("../native/www/app-url.js", import.meta.url),
  `window.__kaghazAppUrl = ${JSON.stringify(`${url}/timeline`)};\n`,
);

const run = spawnSync("npx", ["cap", "sync", "ios"], {
  stdio: "inherit",
  env: { ...process.env, KAGHAZ_APP_URL: url },
});
process.exit(run.status ?? 1);

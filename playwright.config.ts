import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

// Locally, Supabase settings live in .env.local. CI sets them in the workflow.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Its own port, so a dev server on 3000 (which may talk to the real Groq
// API) is never reused by mistake.
const PORT = Number(process.env.PORT ?? 3100);
const FAKE_GROQ_PORT = 4599;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    // The same accessibility checks with the phone set to dark, for contrast at night.
    {
      name: "mobile-dark",
      testMatch: /accessibility\.spec\.ts/,
      use: { ...devices["Pixel 7"], colorScheme: "dark" },
    },
  ],
  webServer: [
    {
      command: "node tests/e2e/support/fake-groq.mts",
      url: `http://127.0.0.1:${FAKE_GROQ_PORT}/health`,
      reuseExistingServer: !isCI,
    },
    {
      // Tests run against a production build. CI builds it in an earlier step.
      command: isCI
        ? `npm run start -- -p ${PORT}`
        : `npm run build && npm run start -- -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
      // Point the app at the fake Groq API. These win over .env.local.
      env: {
        GROQ_BASE_URL: `http://127.0.0.1:${FAKE_GROQ_PORT}`,
        GROQ_API_KEY: "test-key-for-the-fake-api",
        NEXT_PUBLIC_GOOGLE_SIGN_IN: "on",
      },
    },
  ],
});

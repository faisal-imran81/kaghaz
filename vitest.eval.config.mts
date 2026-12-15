import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * The accuracy eval: real files through the real pipeline, with real Groq
 * calls. Run it with `npm run eval`; it is kept out of `npm test` and CI.
 */
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      // The pipeline is marked server-only; here it runs in plain Node.
      "server-only": fileURLToPath(
        new URL("./node_modules/server-only/empty.js", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["eval/**/*.eval.ts"],
    env: { TZ: "Asia/Karachi" },
  },
});

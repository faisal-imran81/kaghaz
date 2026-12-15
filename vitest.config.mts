import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "eval/**/*.test.ts"],
    restoreMocks: true,
    env: {
      // UTC+14, the furthest time zone from Pakistan. If a date helper leans on
      // the machine's clock instead of Asia/Karachi, tests here catch it.
      TZ: "Pacific/Kiritimati",
    },
  },
});

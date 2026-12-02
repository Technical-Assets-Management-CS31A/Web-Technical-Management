import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "jsdom",
    // Playwright specs live in e2e/ and run with `pnpm test:e2e`, not Vitest.
    exclude: ["**/node_modules/**", "**/dist/**", "e2e/**"],
    // setupFiles: "./src/test/Login.test.tsx",
  },
});

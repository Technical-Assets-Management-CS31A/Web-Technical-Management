import { defineConfig, devices } from "@playwright/test";

/*
 * End-to-end tests. They drive the real web app against a real backend, so they need an account:
 *
 *   E2E_EMAIL / E2E_PASSWORD   an ADMIN or TECH_STAFF account (required)
 *   E2E_BASE_URL               the web app to test (default: starts `pnpm dev` on http://localhost:5173)
 *   E2E_ALLOW_WRITES=1         also run the specs that create records (events, audits). Leave it unset
 *                              against a shared or production backend: those records are not deleted.
 *
 * The backend is whatever VITE_API_BASE_URL in .env points at. Prefer a local backend with dev seed data.
 */

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false, // the specs share one account and one backend
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Signs in once and saves the session (cookies) for the other specs.
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/user.json" },
      dependencies: ["setup"],
      testIgnore: /login\.spec\.ts/,
    },
    // The login spec runs signed out.
    { name: "signed-out", use: { ...devices["Desktop Chrome"] }, testMatch: /login\.spec\.ts/ },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "pnpm dev --port 5173 --strictPort",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});

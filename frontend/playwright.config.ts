import { defineConfig } from "@playwright/test";

// Smoke and UI-audit tests (TRD 15). They drive the real apps, so start both first:
// backend `npm run dev` (port 4000) and frontend `npm run dev` or `npm start` (port 3000).
// The installed Microsoft Edge is used, so no browser download is needed. Set
// PLAYWRIGHT_CHANNEL=chrome to use Google Chrome instead.
export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "msedge",
    trace: "retain-on-failure",
  },
});

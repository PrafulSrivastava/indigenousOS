import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for the UI 2.0 task flows.
 * They run against the dev server in mock mode (no local model needed) and use
 * the installed Google Chrome, so no browser download is required.
 *   npm run test:e2e              against the dev server
 *   E2E_PREVIEW=1 npm run test:e2e   against the production build (run npm run build first)
 */
const PORT = 5199;
const PREVIEW = Boolean(process.env.E2E_PREVIEW);

export default defineConfig({
  testDir: "e2e",
  testIgnore: /showcase\.spec\.ts/,
  timeout: 30_000,
  // A whole run takes about 15 seconds; stop a stuck run instead of hanging.
  globalTimeout: 5 * 60_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: "chrome",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "laptop", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" }, grep: /@phone/ },
  ],
  webServer: {
    command: PREVIEW
      ? `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`
      : `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: { VITE_MODEL_MODE: "mock", VITE_TRANSLATOR_MODE: "mock" },
  },
});

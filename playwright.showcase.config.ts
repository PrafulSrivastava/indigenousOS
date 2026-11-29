import { defineConfig, devices } from "@playwright/test";

/**
 * Headed, human-paced Playwright showcase configuration.
 * Launches a visible Chrome window with slowMo so you can watch every flow.
 *   npm run test:showcase
 */
const PORT = 5199;
const SLOW_MO = Number(process.env.SHOWCASE_SLOW_MO ?? 650);

export default defineConfig({
  testDir: "e2e",
  testMatch: /showcase\.spec\.ts/,
  timeout: 240_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices["Desktop Chrome"],
    channel: "chrome",
    headless: false,
    viewport: { width: 1440, height: 900 },
    launchOptions: {
      slowMo: SLOW_MO,
    },
    trace: "off",
  },
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: true,
    timeout: 60_000,
    env: { VITE_MODEL_MODE: "mock", VITE_TRANSLATOR_MODE: "mock" },
  },
});

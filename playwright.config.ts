import { defineConfig } from "@playwright/test";

/**
 * Uses the system Chrome (`channel: "chrome"`) so no browser download is needed locally.
 * In CI, set PW_CHANNEL= (empty) to use bundled Chromium in full-browser headless mode.
 */
const requestedChannel = process.env["PW_CHANNEL"];
const channel = requestedChannel === "" ? "chromium" : requestedChannel ?? "chrome";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: [["list"]],
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{testFilePath}/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled" } },
  use: {
    baseURL: "http://127.0.0.1:4173",
    channel,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    command: "pnpm --filter @broadsheet/docs exec vite preview --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});

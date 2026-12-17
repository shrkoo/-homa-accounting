import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: ["**/finance-amount-conversion.spec.mjs"],
  grep: /@opt-in/,
  outputDir: "finance-amount-opt-in-results",
  reporter: [["list"], ["html", { outputFolder: "finance-amount-opt-in-report", open: "never" }]],
  timeout: 60000,
  expect: { timeout: 10000 },
  workers: 1,
  fullyParallel: false,
  use: {
    baseURL: "http://127.0.0.1:8788",
    browserName: "chromium",
    headless: true,
    screenshot: "on",
    trace: "retain-on-failure"
  },
  projects: [
    { name: "finance-amount-opt-in-360", use: { viewport: { width: 360, height: 640 }, locale: "fa-IR", isMobile: true, hasTouch: true } }
  ]
});

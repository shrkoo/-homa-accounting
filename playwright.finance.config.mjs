import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: ["**/finance-mobile.spec.mjs", "**/finance-home.spec.mjs", "**/finance-amount-conversion.spec.mjs"],
  outputDir: "finance-test-results",
  reporter: [["list"], ["html", { outputFolder: "finance-playwright-report", open: "never" }], ["json"]],
  grepInvert: /@opt-in/,
  timeout: 60000,
  expect: { timeout: 10000 },
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:8788",
    browserName: "chromium",
    headless: true,
    screenshot: "on",
    trace: "retain-on-failure"
  },
  projects: [
    { name: "finance-360", use: { viewport: { width: 360, height: 640 }, locale: "fa-IR", isMobile: true, hasTouch: true } },
    { name: "finance-390", use: { viewport: { width: 390, height: 844 }, locale: "fa-IR", isMobile: true, hasTouch: true } },
    { name: "finance-430", grepInvert: /mobile home, manual receipt entry, transfer form and activity layout/, use: { viewport: { width: 430, height: 900 }, locale: "fa-IR", isMobile: true, hasTouch: true } }
  ]
});

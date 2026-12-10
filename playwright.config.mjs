import { defineConfig } from "@playwright/test";

const mobile = (name, width, height, locale) => ({
  name,
  use: {
    viewport: { width, height },
    locale,
    isMobile: true,
    hasTouch: true
  },
  testIgnore: ["**/theme-locale-audit.spec.mjs","**/production-ui-smoke.spec.mjs"]
});

export default defineConfig({
  testDir: "./tests",
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  outputDir: "test-results",
  timeout: 30000,
  expect: { timeout: 10000 },
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:8788",
    browserName: "chromium",
    screenshot: "on",
    trace: "retain-on-failure"
  },
  projects: [
    mobile("mobile-360", 360, 640, "fa-IR"),
    mobile("mobile-360-en", 360, 640, "en-US"),
    mobile("mobile-390", 390, 844, "en-US"),
    mobile("mobile-390-fa", 390, 844, "fa-IR"),
    mobile("mobile-412", 412, 915, "fa-IR"),
    mobile("mobile-412-en", 412, 915, "en-US"),
    { name: "desktop", testIgnore: ["**/theme-locale-audit.spec.mjs","**/production-ui-smoke.spec.mjs"], use: { viewport: { width: 1440, height: 1000 }, locale: "en-US" } },
    { name: "theme-360", testMatch: "**/theme-locale-audit.spec.mjs", use: { viewport: { width: 360, height: 640 }, locale: "fa-IR", isMobile: true, hasTouch: true } },
    { name: "theme-390", testMatch: "**/theme-locale-audit.spec.mjs", use: { viewport: { width: 390, height: 844 }, locale: "fa-IR", isMobile: true, hasTouch: true } }
  ]
});

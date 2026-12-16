import { defineConfig } from "@playwright/test";

const sharedMobileIgnore = [
  "**/theme-locale-audit.spec.mjs",
  "**/production-ui-smoke.spec.mjs",
  "**/service-worker-update.spec.mjs"
];
const mobileSpecializedIgnore = [
  "**/auth-flow.spec.mjs",
  "**/auth.spec.mjs",
  "**/finance-ui.spec.mjs",
  "**/finance.spec.mjs",
  "**/i18n-visible-keys.spec.mjs"
];
const desktopAuthTitles = /(all 8 complete translations apply instantly|country selection applies CLDR defaults|authentication views remain legible in light and dark|Google first-time account requires country setup|all 249 ISO country flags|login and Google errors are Persian|canonical Production serves the current authentication UI|Google Identity Services is removed immediately|optional UI modules are split)/i;
const mobileAuthTitles = /(registration UI completes country selection|390x844 auth reference screenshots|password recovery uses a one-time email link and generic confirmation|installable PWA shell is declared and service worker activates)/i;
const desktopSecurityTitles = /(existing account without configured PIN|successful password login enters the app immediately|no-lock choice persists|change PIN|premium onboarding: personal PIN mismatch|premium onboarding: business name is required|WebAuthn challenge|regional onboarding uses one Persian counter|PIN keypad uses 1-2-3 rows|password login opens the app directly|legacy pattern account is asked to reauthenticate|welcome logout header|security status failure|successful biometric approval|lock keypad uses circular sky-glass keys|PIN UI normalization accepts Persian Arabic and Latin digits|Google sign-in for an existing account|Google sign-in for a new account|forgotten and changed passcode screens|platform authenticator can be enrolled)/i;
const mobile360SecurityTitles = /(360x640 fa state machine)/i;
const mobileKeyboardTitle = /(mobile keyboard-safe auth journey with 4x CPU throttling)/i;

const authResponsiveProject = (name, width, height, locale) => ({
  name,
  testMatch: "**/auth.spec.mjs",
  grep: /authentication page is responsive/,
  use: { viewport: { width, height }, locale, isMobile: true, hasTouch: true }
});

const mobile = (name, width, height, locale, extra = {}) => ({
  name,
  use: { viewport: { width, height }, locale, isMobile: true, hasTouch: true },
  testIgnore: [...sharedMobileIgnore, ...(extra.testIgnore || [])],
  ...(extra.grepInvert ? { grepInvert: extra.grepInvert } : {})
});

export default defineConfig({
  testDir: "./tests",
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }], ["json"]],
  grepInvert: /@opt-in/,
  outputDir: "test-results",
  timeout: 30000,
  expect: { timeout: 10000 },
  workers: 1,
  use: {
    baseURL: "http://localhost:8788",
    browserName: "chromium",
    screenshot: "on",
    trace: "retain-on-failure"
  },
  projects: [
    mobile("mobile-360", 360, 640, "fa-IR", {
      testIgnore: mobileSpecializedIgnore,
      grepInvert: new RegExp(desktopSecurityTitles.source + "|" + mobileKeyboardTitle.source, "i")
    }),
    mobile("mobile-360-en", 360, 640, "en-US", {
      testIgnore: [...mobileSpecializedIgnore, "**/security-onboarding.spec.mjs"],
      grepInvert: mobileKeyboardTitle
    }),
    mobile("mobile-390", 390, 844, "en-US", {
      testIgnore: [
        "**/auth-flow.spec.mjs",
        "**/finance.spec.mjs",
        "**/i18n-visible-keys.spec.mjs",
        "**/security-onboarding.spec.mjs"
      ],
      grepInvert: desktopAuthTitles
    }),
    mobile("mobile-390-fa", 390, 844, "fa-IR", {
      testIgnore: [...mobileSpecializedIgnore, "**/security-onboarding.spec.mjs"],
    }),
    mobile("mobile-412", 412, 915, "fa-IR", {
      testIgnore: [...mobileSpecializedIgnore, "**/security-onboarding.spec.mjs"],
      grepInvert: mobileKeyboardTitle
    }),
    mobile("mobile-412-en", 412, 915, "en-US", {
      testIgnore: [...mobileSpecializedIgnore, "**/security-onboarding.spec.mjs"],
      grepInvert: mobileKeyboardTitle
    }),
    {
      name: "service-worker-360",
      testMatch: "**/service-worker-update.spec.mjs",
      use: { viewport: { width: 360, height: 780 }, locale: "fa-IR", isMobile: true, hasTouch: true }
    },
    {
      name: "desktop",
      testIgnore: [
        ...sharedMobileIgnore,
        "**/finance-ui.spec.mjs"
      ],
      grepInvert: new RegExp(
        mobileAuthTitles.source + "|" +
        mobile360SecurityTitles.source + "|" +
        mobileKeyboardTitle.source,
        "i"
      ),
      use: { viewport: { width: 1440, height: 1000 }, locale: "en-US" }
    },
    {
      name: "theme-360",
      testMatch: "**/theme-locale-audit.spec.mjs",
      use: { viewport: { width: 360, height: 640 }, locale: "fa-IR", isMobile: true, hasTouch: true }
    },
    {
      name: "theme-390",
      testMatch: "**/theme-locale-audit.spec.mjs",
      use: { viewport: { width: 390, height: 844 }, locale: "fa-IR", isMobile: true, hasTouch: true }
    },
    authResponsiveProject("auth-responsive-360-fa", 360, 640, "fa-IR"),
    authResponsiveProject("auth-responsive-360-en", 360, 640, "en-US"),
    authResponsiveProject("auth-responsive-390-fa", 390, 844, "fa-IR"),
    authResponsiveProject("auth-responsive-412-fa", 412, 915, "fa-IR"),
    authResponsiveProject("auth-responsive-412-en", 412, 915, "en-US")
  ]
});

import { chromium } from "playwright";
import fs from "node:fs/promises";

const base = process.env.BASE_URL || "https://work-global-auth-redesign.homa-accounting.pages.dev";
const results = [];
const failures = [];
const fail = (message) => failures.push(message);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForNewPreview() {
  for (let i = 0; i < 36; i++) {
    try {
      const response = await fetch(base, { cache: "no-store" });
      const html = await response.text();
      if (response.ok && html.includes('id="date-locale"') && html.includes('id="settings-date-locale"') && html.includes('regional-auth-v7-20261205')) return;
    } catch {}
    await sleep(5000);
  }
  throw new Error("Preview alias did not serve the current regional-format build within 180 seconds.");
}

await fs.mkdir("test-results", { recursive: true });
await waitForNewPreview();

const browser = await chromium.launch({ headless: false });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "fa-IR", timezoneId: "Asia/Tehran" });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  const badResponses = [];
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
  page.on("requestfailed", (request) => failedRequests.push({ url: request.url(), error: request.failure()?.errorText || "failed" }));
  page.on("response", (response) => { if (response.status() >= 400) badResponses.push({ url: response.url(), status: response.status() }); });
  const mainResponse = await page.goto(base, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => {
    const submit = document.querySelector("#register-step2 button[type=submit]");
    return submit && !submit.disabled && document.querySelectorAll("#uiLang option").length === 30;
  }, null, { timeout: 90000 });

  const initial = await page.evaluate(async () => {
    const config = await fetch("/api/auth/config").then((r) => r.json());
    return {
      title: document.title,
      languageCount: document.querySelectorAll("#uiLang option").length,
      countryCountText: document.querySelector("#country-all-title")?.textContent || "",
      bankCards: document.querySelectorAll(".bank-card").length,
      turnstileEnabled: config.turnstileEnabled === true,
      turnstileSiteKeyPresent: typeof config.turnstileSiteKey === "string" && config.turnstileSiteKey.length > 0,
      emailEnabled: config.emailEnabled === true
    };
  });
  initial.cspHeader = mainResponse?.headers()["content-security-policy"] || "";
  initial.cspReportOnly = mainResponse?.headers()["content-security-policy-report-only"] || "";
  initial.cspMeta = await page.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || "");
  if (initial.languageCount !== 30) fail("Expected exactly 30 interface languages.");
  if (initial.bankCards !== 2) fail("Expected exactly two bank cards in the header.");
  if (!initial.turnstileEnabled || !initial.turnstileSiteKeyPresent) fail("Turnstile configuration is not active in Preview.");
  if (!initial.emailEnabled) fail("Preview email bridge is missing EMAIL_BRIDGE_SECRET.");
  await page.waitForFunction(() => window.turnstile && document.querySelector("#turnstile-login iframe"), null, { timeout: 30000 }).catch(() => {});
  const widgetState = await page.evaluate(() => ({
    apiLoaded: !!window.turnstile,
    loginIframe: !!document.querySelector("#turnstile-login iframe"),
    registerIframeInitiallyHidden: !document.querySelector("#turnstile-register-country iframe"),
    forgotIframeInitiallyHidden: !document.querySelector("#turnstile-forgot iframe"),
    tokenLength: document.querySelector('#turnstile-login input[name="cf-turnstile-response"]')?.value?.length || 0,
    loginViewClass: document.querySelector("#login")?.className,
    loginSlotRectCount: document.querySelector("#turnstile-login")?.getClientRects().length || 0,
    ready: typeof turnstileReady === "undefined" ? null : turnstileReady,
    state: typeof turnstileState === "undefined" ? null : turnstileState,
    widgetKeys: typeof turnstileWidgets === "undefined" ? [] : Object.keys(turnstileWidgets),
    keyLength: typeof turnstileKey === "undefined" ? 0 : turnstileKey.length,
    slotHTML: document.querySelector("#turnstile-login")?.innerHTML.slice(0,800) || ""
  }));
  widgetState.loginText = await page.locator("#turnstile-login").innerText().catch(() => "");
  widgetState.scriptSrc = await page.evaluate(() => document.querySelector('script[data-turnstile-script]')?.src || "");
  widgetState.consoleErrors = consoleErrors;
  widgetState.failedRequests = failedRequests.filter((r) => r.url.includes("turnstile") || r.url.includes("challenges.cloudflare.com"));
  widgetState.badResponses = badResponses.filter((r) => r.url.includes("turnstile") || r.url.includes("challenges.cloudflare.com") || r.url.includes("/api/auth/"));
  results.push({ test: "Turnstile login widget diagnostics", widgetState });
  if (!widgetState.apiLoaded || !widgetState.loginIframe || !widgetState.registerIframeInitiallyHidden || !widgetState.forgotIframeInitiallyHidden) fail("Turnstile login widget did not render independently of hidden auth views.");
  if (!widgetState.tokenLength) fail("The managed Turnstile widget did not issue a browser token; a human challenge may be required.");
  else {
    const validTokenCheck = await page.evaluate(async (token) => {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "turnstile-valid-token@example.com", password: "HomaTest12345", turnstileToken: token })
      });
      return { status: response.status, body: await response.json() };
    }, await page.locator('#turnstile-login input[name="cf-turnstile-response"]').inputValue());
    if (validTokenCheck.status !== 401) fail("Valid Turnstile token did not pass siteverify before the expected unknown-user response.");
    results.push({ test: "Turnstile browser token and siteverify", validTokenStatus: validTokenCheck.status });
  }
  results.push({ test: "initialization and configuration", ...initial });

  for (const width of [360, 390, 410, 1440]) {
    await page.setViewportSize({ width, height: width > 720 ? 1000 : 844 });
    await page.waitForTimeout(200);
    const metrics = await page.evaluate(() => {
      const panel = document.querySelector(".visual-panel")?.getBoundingClientRect();
      const text = document.querySelector(".visual-copy")?.getBoundingClientRect();
      const cards = [...document.querySelectorAll(".bank-card")].map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      });
      const intersects = (a, b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return {
        viewport: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        panel: panel && { left: panel.left, right: panel.right, top: panel.top, bottom: panel.bottom },
        cards,
        cardsWithinPanel: !!panel && cards.every((r) => r.left >= panel.left - 1 && r.right <= panel.right + 1 && r.top >= panel.top - 1 && r.bottom <= panel.bottom + 1),
        cardTextOverlap: !!text && cards.some((r) => intersects(r, text)),
        subtitleWrap: getComputedStyle(document.querySelector(".visual-copy p")).textWrap
      };
    });
    if (metrics.documentWidth > width + 1) fail("Horizontal overflow at viewport " + width + "px.");
    if (!metrics.cardsWithinPanel) fail("A bank card is clipped/outside the header at viewport " + width + "px.");
    if (metrics.cardTextOverlap) fail("A bank card overlaps header text at viewport " + width + "px.");
    if (metrics.subtitleWrap !== "balance") fail("Header subtitle is not using balanced text wrapping.");
    await page.screenshot({ path: `test-results/viewport-${width}.png`, fullPage: true });
    results.push({ test: "responsive viewport", ...metrics });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#go-forgot").click();
  await page.waitForTimeout(1000);
  const forgotWidgetState = await page.evaluate(() => ({
    viewClass: document.querySelector("#forgot")?.className,
    slotRectCount: document.querySelector("#turnstile-forgot")?.getClientRects().length || 0,
    apiLoaded: !!window.turnstile,
    ready: typeof turnstileReady === "undefined" ? null : turnstileReady,
    state: typeof turnstileState === "undefined" ? null : turnstileState,
    widgetKeys: typeof turnstileWidgets === "undefined" ? [] : Object.keys(turnstileWidgets),
    iframe: !!document.querySelector("#turnstile-forgot iframe"),
    slotHTML: document.querySelector("#turnstile-forgot")?.innerHTML.slice(0,600) || ""
  }));
  results.push({ test: "Turnstile forgot-password widget diagnostics", ...forgotWidgetState });
  if (!forgotWidgetState.iframe) fail("Forgot-password Turnstile widget did not render.");
  await page.locator("#forgot-back").click();
  await page.waitForTimeout(400);
  await page.locator("#go-register").click();
  await page.locator("#reg-name").fill("Homa Browser QA");
  await page.locator("#reg-email").fill("browser-qa@example.com");
  await page.locator("#regpass").fill("HomaTest12345");
  await page.locator("#regconfirm").fill("HomaTest12345");
  await page.locator("#register-step1 button[type=submit]").click();
  await page.locator("#register-step2").waitFor({ state: "visible" });
  await page.waitForTimeout(1000);
  const registerWidgetState = await page.evaluate(() => ({
    viewClass: document.querySelector("#register-step2")?.className,
    slotRectCount: document.querySelector("#turnstile-register-country")?.getClientRects().length || 0,
    apiLoaded: !!window.turnstile,
    ready: typeof turnstileReady === "undefined" ? null : turnstileReady,
    state: typeof turnstileState === "undefined" ? null : turnstileState,
    widgetKeys: typeof turnstileWidgets === "undefined" ? [] : Object.keys(turnstileWidgets),
    iframe: !!document.querySelector("#turnstile-register-country iframe"),
    slotHTML: document.querySelector("#turnstile-register-country")?.innerHTML.slice(0,600) || ""
  }));
  results.push({ test: "Turnstile registration widget diagnostics", ...registerWidgetState });
  if (!registerWidgetState.iframe) fail("Registration Turnstile widget did not render.");

  await page.locator("#country-open").click();
  await page.locator("#country-all-title").waitFor({ state: "visible" });
  const allCount = await page.locator("#country-all-title").innerText();
  if (!allCount.includes("249")) fail("Country picker did not report 249 entries: " + allCount);
  results.push({ test: "country catalog", reportedCount: allCount });

  const cases = [
    { code: "IR", language: "fa", currency: "IRR", calendar: "persian", timezone: "Asia/Tehran" },
    { code: "AF", language: "prs", currency: "AFN", calendar: "persian", timezone: "Asia/Kabul" },
    { code: "IQ", language: "ar", currency: "IQD", timezone: "Asia/Baghdad" },
    { code: "TR", language: "tr", currency: "TRY", timezone: "Europe/Istanbul" },
    { code: "SA", language: "ar", currency: "SAR", calendar: "islamic-umalqura", timezone: "Asia/Riyadh" },
    { code: "IN", language: "hi", currency: "INR", timezone: "Asia/Kolkata" },
    { code: "JP", language: "ja", currency: "JPY", timezone: "Asia/Tokyo" },
    { code: "DE", language: "de", currency: "EUR", timezone: "Europe/Berlin" }
  ];
  for (const item of cases) {
    await page.locator("#country-filter").fill(item.code);
    await page.locator(`[data-country="${item.code}"]`).click();
    const actual = await page.evaluate(() => ({
      country: document.querySelector("#country").value,
      language: document.querySelector("#language").value,
      currency: document.querySelector("#currency").value,
      calendar: document.querySelector("#calendar").value,
      timezone: document.querySelector("#timezone").value,
      dateLocale: document.querySelector("#date-locale").value,
      numberLocale: document.querySelector("#number-locale").value,
      weekStart: document.querySelector("#week-start").value,
      numberingSystem: document.querySelector("#numbering-system").value,
      currencyHint: document.querySelector("#currency-hint").textContent.trim(),
      flag: document.querySelector("#country-selected-flag use")?.getAttribute("href") || ""
    }));
    if (actual.country !== item.code) fail("Country selection failed for " + item.code);
    if (actual.language !== item.language) fail(item.code + " language default: expected " + item.language + ", got " + actual.language);
    if (actual.currency !== item.currency) fail(item.code + " currency default: expected " + item.currency + ", got " + actual.currency);
    if (item.calendar && actual.calendar !== item.calendar) fail(item.code + " calendar default: expected " + item.calendar + ", got " + actual.calendar);
    if (actual.timezone !== item.timezone) fail(item.code + " time zone default: expected " + item.timezone + ", got " + actual.timezone);
    if (!actual.dateLocale || !actual.numberLocale || !actual.flag) fail(item.code + " is missing a format locale or SVG flag.");
    if (actual.weekStart === "" || !actual.numberingSystem || !actual.currencyHint) fail(item.code + " is missing week-start, numbering system, or currency symbol defaults.");
    results.push({ test: "country defaults", expected: item, actual });
    if (item.code !== "DE") await page.locator("#country-open").click();
  }

  const normalization = await page.evaluate(() => ({
    persianArabicYeh: normalizeSearch("ایران") === normalizeSearch("ايران"),
    zwnj: normalizeSearch("ایران") === normalizeSearch("ای‌ران"),
    arabicKaf: normalizeSearch("کورد") === normalizeSearch("كورد"),
    kurdishLetters: normalizeSearch("ڵڕێۆە") === normalizeSearch("لریوه"),
    latinDiacritics: normalizeSearch("Côte") === normalizeSearch("cote")
  }));
  if (Object.values(normalization).some((value) => !value)) fail("Country search normalization failed.");
  results.push({ test: "normalized country search", ...normalization });

  const formatCounts = await page.evaluate(() => ({
    dateOptions: document.querySelector("#date-locale").options.length,
    numberOptions: document.querySelector("#number-locale").options.length,
    timezoneOptions: document.querySelector("#timezone").options.length,
    currencyHint: document.querySelector("#currency-hint").textContent.trim(),
    numberingSystem: document.querySelector("#numbering-system").value,
    weekStart: document.querySelector("#week-start").value
  }));
  if (formatCounts.dateOptions !== 30 || formatCounts.numberOptions !== 30) fail("Date/number locale selectors do not include all 30 supported locales.");
  if (formatCounts.timezoneOptions < 100 || !formatCounts.currencyHint || !formatCounts.numberingSystem || formatCounts.weekStart === "") fail("Regional CLDR defaults are incomplete.");
  await page.locator("#date-locale").selectOption("fa-DE");
  await page.locator("#number-locale").selectOption("en-DE");
  const independentFormats = await page.evaluate(() => ({
    dateLocale: document.querySelector("#date-locale").value,
    numberLocale: document.querySelector("#number-locale").value
  }));
  if (independentFormats.dateLocale === independentFormats.numberLocale || independentFormats.dateLocale !== "fa-DE" || independentFormats.numberLocale !== "en-DE") fail("Date and number formatting locales are not independently selectable.");
  results.push({ test: "independent date and number formats", formatCounts, independentFormats });
  const formattedOutput = await page.evaluate(() => {
    const prefs = { date_locale: "fa-IR", number_locale: "de-DE", calendar: "gregory", timezone: "UTC", currency: "EUR", numbering_system: "latn" };
    window.HomaRegional.setPreferences(prefs);
    return {
      date: window.HomaRegional.formatDate("2026-12-05", prefs),
      number: window.HomaRegional.formatNumber(1234.56, prefs),
      currency: window.HomaRegional.formatCurrency(1234.56, prefs)
    };
  });
  if (formattedOutput.number !== "1.234,56" || !formattedOutput.date || !formattedOutput.currency) fail("Intl date/number formatting did not honor independent locales.");
  results.push({ test: "Intl date/number output", formattedOutput });


  await page.setViewportSize({ width: 390, height: 844 });
  const diamond = await page.evaluate(() => {
    const cube = document.querySelector(".geo-cube");
    const eyebrow = [...document.querySelectorAll("*")].find((el) => el.children.length === 0 && el.textContent.trim() === "SMART FINANCE");
    const a = cube?.getBoundingClientRect(), b = eyebrow?.getBoundingClientRect();
    return {
      opacity: cube ? Number(getComputedStyle(cube).opacity) : 1,
      overlap: !!a && !!b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    };
  });
  if (diamond.opacity > 0.2 || diamond.overlap) fail("Decorative diamond is not faded/moved away from SMART FINANCE.");
  results.push({ test: "header decorative diamond", ...diamond });

  const directions = { fa: "rtl", en: "ltr", ar: "rtl", ckb: "rtl", kmr: "ltr" };
  for (const [locale, direction] of Object.entries(directions)) {
    await page.locator("#uiLang").selectOption(locale);
    await page.waitForFunction((expected) => document.documentElement.dir === expected, direction);
    results.push({ test: "language direction", locale, direction });
  }

  const negativeChecks = await page.evaluate(async () => {
    const body = {
      email: "no-token-test@example.com",
      password: "HomaTest12345",
      name: "No Token Test",
      confirm: "HomaTest12345",
      country: "DE",
      language: "de",
      currency: "EUR",
      currency_unit: "standard",
      calendar: "gregory",
      timezone: "Europe/Berlin",
      week_start: 1,
      date_locale: "de-DE",
      number_locale: "de-DE",
      numbering_system: "latn",
      turnstileToken: ""
    };
    const send = async (path, data) => {
      const r = await fetch("/api/auth/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
      return { status: r.status, body: await r.json() };
    };
    const [login, forgot, register] = await Promise.all([
      send("login", body),
      send("forgot", body),
      send("register", body)
    ]);
    return { login, forgot, register };
  });
  for (const [name, result] of Object.entries(negativeChecks)) {
    if (result.status !== 403 || result.body.errorCode !== "turnstileNoToken") fail(name + " did not fail closed without a Turnstile token.");
  }
  results.push({ test: "server-side Turnstile fail-closed checks", negativeChecks });

  await page.emulateMedia({ colorScheme: "dark" });
  const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  if (!dark || dark === "rgba(0, 0, 0, 0)" || dark === "rgb(255, 255, 255)") fail("Dark mode did not apply a dark page background.");
  results.push({ test: "dark mode", background: dark });

  if (pageErrors.length) fail("Browser runtime errors: " + pageErrors.join(" | "));
  await fs.writeFile("test-results/report.json", JSON.stringify({ base, results, failures }, null, 2));
  console.log(JSON.stringify({ base, passed: failures.length === 0, failures, results }, null, 2));
  if (failures.length) process.exitCode = 1;
} finally {
  await browser.close();
}

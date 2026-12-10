import { test, expect } from "@playwright/test";

test("all HomaAi views use the single light glass visual system", async ({ page }) => {
  const pageResponse = await page.goto("/");
  expect(pageResponse.headers()["referrer-policy"]).toBe("no-referrer");
  expect(pageResponse.headers()["x-frame-options"]).toBe("DENY");
  expect(pageResponse.headers()["x-content-type-options"]).toBe("nosniff");
  await expect(page.locator("#login")).toBeVisible();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true, { timeout: 20000 });
  await expect(page.locator("#go-register")).toBeEnabled();
  const palette = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    const card = getComputedStyle(document.querySelector("#auth.form-card"));
    const primary = getComputedStyle(document.querySelector("#login button.primary"));
    const field = getComputedStyle(document.querySelector("#login .input-wrap"));
    const logo = getComputedStyle(document.querySelector(".logo-mark"));
    return {
      scheme: root.colorScheme,
      token: root.getPropertyValue("--bg").trim().toLowerCase(),
      background: body.backgroundImage,
      card: card.backgroundImage,
      glass: card.backdropFilter,
      primary: primary.backgroundColor,
      primaryText: primary.color,
      field: field.backgroundColor,
      logo: logo.color,
      themeLink: !!document.querySelector('link[href="/production-theme.css"]'),
      legacyThemeLink: !!document.querySelector('link[href="/production-green.css"]')
    };
  });
  expect(palette.scheme).toBe("light");
  expect(palette.token).toBe("#f5f7f9");
  expect(palette.background).toContain("linear-gradient");
  expect(palette.card).toContain("linear-gradient");
  expect(palette.glass).toContain("blur(14px)");
  expect(palette.primary).toBe("rgb(11, 11, 12)");
  expect(palette.primaryText).toBe("rgb(255, 255, 255)");
  expect(palette.field).toBe("rgb(255, 255, 255)");
  expect(palette.logo).toBe("rgb(17, 20, 24)");
  expect(palette.themeLink).toBe(true);
  expect(palette.legacyThemeLink).toBe(false);

  const surfaces = await page.evaluate(() => {
    const selectors = [
      "#auth.form-card", "#welcome.form-card", ".settings-box", ".premium-security",
      "#security-lock-overlay .security-lock-card", "#account-dashboard", ".country-sheet", ".app-settings"
    ];
    return selectors.map(selector => {
      const node = document.querySelector(selector);
      if (!node) return { selector, missing: true };
      const style = getComputedStyle(node);
      return {
        selector,
        radius: parseFloat(style.borderTopLeftRadius),
        border: style.borderTopWidth !== "0px" && style.borderTopStyle !== "none",
        shadow: style.boxShadow !== "none",
        background: style.backgroundImage !== "none" || style.backgroundColor !== "rgba(0, 0, 0, 0)"
      };
    });
  });
  for (const surface of surfaces) {
    expect(surface.missing, surface.selector).not.toBe(true);
    expect(surface.radius, surface.selector).toBeGreaterThanOrEqual(14);
    expect(surface.border, surface.selector).toBe(true);
    expect(surface.shadow, surface.selector).toBe(true);
    expect(surface.background, surface.selector).toBe(true);
  }

  await page.locator("#go-register").click();
  await expect(page.locator("#register-step1")).toBeVisible();
  await expect(page.locator("#onboarding-global-step")).toHaveText(/مرحله|Step|Étape|Schritt|Paso|Adım|الخطوة|قۆناغ/);
  await page.locator("#register-login-link").click();
  await page.locator("#go-forgot").click();
  await expect(page.locator("#forgot")).toBeVisible();
  await page.locator("#language-open").click();
  await expect(page.locator("#language-sheet")).toBeVisible();

  await page.addScriptTag({ url: "/regional-picker.js" });
  await page.evaluate(() => {
    document.querySelector("#welcome").classList.remove("hidden");
    document.querySelector("#account-dashboard").classList.remove("hidden");
    document.querySelector("#account-settings").classList.remove("hidden");
    const settings = document.querySelector(".app-settings");
    if (settings) settings.open = true;
    const select = document.querySelector("#settings-country");
    if (select && !select.options.length) select.add(new Option("United States", "US"));
  });
  const regionalPicker = page.locator('[data-regional-picker-for="settings-country"]');
  await expect(regionalPicker).toBeVisible();
  await regionalPicker.evaluate(button => button.click());
  await expect(page.locator(".regional-picker-sheet")).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width + 1);
});

test("interaction frame pacing stays close to 60 FPS", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.locator("#login")).toBeVisible();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true, { timeout: 20000 });
  await expect(page.locator("#go-register")).toBeEnabled();

  await page.evaluate(() => {
    const monitor = window.__homaFrameMonitor = { intervals: [], first: 0, previous: 0, done: false };
    const stopAt = performance.now() + 4500;
    const frame = timestamp => {
      if (!monitor.first) monitor.first = timestamp;
      if (monitor.previous) monitor.intervals.push(timestamp - monitor.previous);
      monitor.previous = timestamp;
      if (timestamp < stopAt) requestAnimationFrame(frame);
      else monitor.done = true;
    };
    requestAnimationFrame(frame);
  });

  await page.locator("#go-register").click();
  await expect(page.locator("#register-step1")).toBeVisible();
  await page.locator("#register-login-link").click();
  await page.locator("#go-forgot").click();
  await expect(page.locator("#forgot")).toBeVisible();
  await page.locator("#forgot-back").click();
  await page.locator("#language-open").click();
  await expect(page.locator("#language-sheet")).toBeVisible();
  await page.locator("[data-language-close]").first().evaluate(button => button.click());
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    window.scrollTo(0, 0);
  });

  await page.waitForFunction(() => window.__homaFrameMonitor?.done === true, { timeout: 10000 });
  const metrics = await page.evaluate(() => {
    const intervals = window.__homaFrameMonitor.intervals;
    const sorted = [...intervals].sort((a, b) => a - b);
    const average = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
    return {
      frames: intervals.length,
      averageFps: 1000 / average,
      medianFps: 1000 / (sorted[Math.floor(sorted.length / 2)] || average),
      p95FrameMs: sorted[Math.floor(sorted.length * 0.95)] || 0,
      framesOver33ms: intervals.filter(value => value > 33).length,
      framesOver50ms: intervals.filter(value => value > 50).length
    };
  });
  console.log("HomaAi interaction frame metrics", JSON.stringify({ project: testInfo.project.name, ...metrics }));
  expect(metrics.frames, "animation frame samples").toBeGreaterThan(150);
  expect(metrics.averageFps, "average interaction FPS remains stable").toBeGreaterThanOrEqual(56.5);
  expect(metrics.medianFps, "typical interaction frame pacing").toBeGreaterThanOrEqual(58.5);
  expect(metrics.p95FrameMs, "95th percentile frame time").toBeLessThanOrEqual(25);
  expect(metrics.framesOver50ms / metrics.frames, "severe dropped-frame ratio").toBeLessThanOrEqual(0.01);
});

test("single light theme tokens, field colors and alert surfaces are active", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#login")).toBeVisible();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true, { timeout: 20000 });
  const theme = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    const card = getComputedStyle(document.querySelector("#auth.form-card"));
    const primary = getComputedStyle(document.querySelector("#login button.primary"));
    const field = getComputedStyle(document.querySelector("#login .input-wrap"));
    const alert = getComputedStyle(document.querySelector(".global-alert"));
    const logo = getComputedStyle(document.querySelector(".logo-mark"));
    return {
      colorScheme: root.colorScheme, token: root.getPropertyValue("--bg").trim().toLowerCase(),
      background: body.backgroundImage, card: card.backgroundImage, cardBlur: card.backdropFilter,
      button: primary.backgroundColor, buttonText: primary.color, field: field.backgroundColor,
      alertBlur: alert.backdropFilter, logo: logo.color,
      oldSheet: !!document.querySelector('link[href="/production-green.css"]'),
      newSheet: !!document.querySelector('link[href="/production-theme.css"]')
    };
  });
  expect(theme.colorScheme).toBe("light");
  expect(theme.token).toBe("#f5f7f9");
  expect(theme.background).toContain("linear-gradient");
  expect(theme.card).toContain("linear-gradient");
  expect(theme.cardBlur).toContain("blur(14px)");
  expect(theme.button).toBe("rgb(11, 11, 12)");
  expect(theme.buttonText).toBe("rgb(255, 255, 255)");
  expect(theme.field).toBe("rgb(255, 255, 255)");
  expect(theme.alertBlur).toContain("blur(14px)");
  expect(theme.logo).toBe("rgb(17, 20, 24)");
  expect(theme.oldSheet).toBe(false);
  expect(theme.newSheet).toBe(true);

  const confirm = page.locator("#regconfirm");
  await page.locator("#go-register").click();
  await confirm.fill("SecurePass123");
  await confirm.focus();
  const fieldState = await confirm.evaluate(el => ({
    color: getComputedStyle(el).color,
    fill: getComputedStyle(el).webkitTextFillColor,
    caret: getComputedStyle(el).caretColor,
    background: getComputedStyle(el.closest(".input-wrap")).backgroundColor,
    focusRing: getComputedStyle(el.closest(".input-wrap")).boxShadow,
    type: el.type
  }));
  expect(fieldState.color).toBe("rgb(17, 20, 24)");
  expect(fieldState.fill).toBe("rgb(17, 20, 24)");
  expect(fieldState.caret).toBe("rgb(17, 20, 24)");
  expect(fieldState.background).toBe("rgb(255, 255, 255)");
  expect(fieldState.focusRing).toContain("rgba(47, 111, 214");
  expect(fieldState.type).toBe("password");
  const autofillRule = await page.evaluate(() => [...document.styleSheets].some(sheet => {
    try { return [...sheet.cssRules].some(rule => rule.cssText.includes(":-webkit-autofill")); } catch { return false; }
  }));
  expect(autofillRule).toBe(true);
});

test("mobile keyboard-safe auth journey with 4x CPU throttling and stage screenshots", async ({ page }, testInfo) => {
  if (!["mobile-390", "mobile-390-fa"].includes(testInfo.project.name)) test.skip();
  test.setTimeout(60000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  try {
    await page.goto("/");
    await expect(page.locator("#login")).toBeVisible();
    await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true, { timeout: 20000 });
    await expect(page.locator("#go-register")).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath("01-login.png"), fullPage: true });

    const reducedHeight = 520;
    await page.setViewportSize({ width: 390, height: reducedHeight });
    for (const selector of ["#login-email", "#loginpass"]) {
      const field = page.locator(selector);
      await field.focus();
      await field.scrollIntoViewIfNeeded();
      await expect(field).toBeVisible();
      const rect = await field.boundingBox();
      expect(rect.y + rect.height, selector + " remains above the simulated keyboard").toBeLessThanOrEqual(reducedHeight + 2);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true, { timeout: 20000 });
    await expect(page.locator("#go-register")).toBeEnabled();
    await page.locator("#go-register").click();
    await expect(page.locator("#register-step1")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("02-register.png"), fullPage: true });
    await page.setViewportSize({ width: 390, height: reducedHeight });
    const registerEmail = page.locator("#reg-email");
    await registerEmail.focus();
    await registerEmail.scrollIntoViewIfNeeded();
    const registerRect = await registerEmail.boundingBox();
    expect(registerRect.y + registerRect.height).toBeLessThanOrEqual(reducedHeight + 2);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true, { timeout: 20000 });
    await page.locator("#go-forgot").click();
    await expect(page.locator("#forgot")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("03-forgot-password.png"), fullPage: true });
    await page.setViewportSize({ width: 390, height: reducedHeight });
    const forgotEmail = page.locator("#forgot-email");
    await forgotEmail.focus();
    await forgotEmail.scrollIntoViewIfNeeded();
    const forgotRect = await forgotEmail.boundingBox();
    expect(forgotRect.y + forgotRect.height).toBeLessThanOrEqual(reducedHeight + 2);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true, { timeout: 20000 });
    await page.locator("#language-open").click();
    await expect(page.locator("#language-sheet")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("04-language-sheet.png"), fullPage: true });
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width + 1);
  } finally {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await cdp.detach();
  }
});

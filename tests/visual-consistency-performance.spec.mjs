import { test, expect } from "@playwright/test";

test("all HomaAi views use the same layered 3D visual system", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#login")).toBeVisible();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true, { timeout: 20000 });
  await expect(page.locator("#go-register")).toBeEnabled();

  const surfaces = await page.evaluate(() => {
    const selectors = [
      "#auth.form-card", "#welcome.form-card", ".settings-box", ".premium-security",
      ".security-lock-card", "#account-dashboard", ".country-sheet", ".app-settings"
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
  await expect(page.locator("#auth.form-card")).toBeVisible();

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
    document.querySelector(".app-settings").open = true;
    const select = document.querySelector("#settings-country");
    if (!select.options.length) select.add(new Option("United States", "US"));
  });
  const regionalPicker = page.locator('[data-regional-picker-for="settings-country"]');
  await expect(regionalPicker).toBeVisible();
  await regionalPicker.evaluate(button => button.click());
  await expect(page.locator(".regional-picker-sheet")).toBeVisible();
  const regionalSheet = await page.locator(".regional-picker-sheet").evaluate(node => {
    const style = getComputedStyle(node);
    return {
      radius: parseFloat(style.borderTopLeftRadius),
      border: style.borderTopWidth !== "0px" && style.borderTopStyle !== "none",
      shadow: style.boxShadow !== "none",
      background: style.backgroundImage !== "none"
    };
  });
  expect(regionalSheet.radius).toBeGreaterThanOrEqual(14);
  expect(regionalSheet.border).toBe(true);
  expect(regionalSheet.shadow).toBe(true);
  expect(regionalSheet.background).toBe(true);

  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width + 1);
});

test("animation frame pacing stays close to 60 FPS", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.locator("#login")).toBeVisible();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true, { timeout: 20000 });
  const metrics = await page.evaluate(async () => {
    const intervals = [];
    let first = 0;
    let previous = 0;
    await new Promise(resolve => {
      const stopAt = performance.now() + 3000;
      const frame = timestamp => {
        if (!first) first = timestamp;
        if (previous) intervals.push(timestamp - previous);
        previous = timestamp;
        if (timestamp < stopAt) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    const sorted = [...intervals].sort((a, b) => a - b);
    const average = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
    return {
      frames: intervals.length,
      averageFps: 1000 / average,
      p95FrameMs: sorted[Math.floor(sorted.length * 0.95)] || 0,
      framesOver33ms: intervals.filter(value => value > 33).length,
      framesOver50ms: intervals.filter(value => value > 50).length
    };
  });
  console.log("HomaAi animation frame metrics", JSON.stringify({ project: testInfo.project.name, ...metrics }));
  expect(metrics.frames, "animation frame samples").toBeGreaterThan(100);
  expect(metrics.averageFps, "average animation FPS").toBeGreaterThanOrEqual(50);
  expect(metrics.p95FrameMs, "95th percentile frame time").toBeLessThanOrEqual(25);
  expect(metrics.framesOver50ms / metrics.frames, "severe dropped-frame ratio").toBeLessThanOrEqual(0.01);
});

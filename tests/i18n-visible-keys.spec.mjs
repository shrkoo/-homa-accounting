import { test, expect } from "@playwright/test";

test("forgot confirmation and duplicate-email alert never expose raw i18n keys in all eight locales", async ({ page }, testInfo) => {
  test.setTimeout(240000);
  const locales = ["fa", "en", "ckb", "ar", "tr", "es", "fr", "de"];
  const translationKeys = ["forgot.sent", "alert.error", "errors.emailTaken", "alert.login", "alert.forgot", "security.progress"];
  const rawText = /\b[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*\b|\bE-[A-Z0-9]+-\d{2}\b/i;
  const hasRawText = value => rawText.test(String(value).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, ""));
  await page.route("**/api/auth/forgot", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ ok: true })
  }));
  await page.route("**/api/auth/forgot", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true }) }));
  await page.route("**/api/auth/check-email", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ available: false })
  }));
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && window.HomaI18n?.supported?.length === 8);
  for (const locale of locales) {
    await page.goto("/");
    await page.waitForFunction(() => window.HomaReady === true && window.HomaI18n?.supported?.length === 8);
    await page.evaluate(async code => { await window.HomaI18n.apply(code); }, locale);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    const lookups = await page.evaluate(keys => keys.map(key => window.HomaI18n.inspect(key)), translationKeys);
    expect(lookups.every(item => item.dictionaryLoaded && item.keyExists && typeof item.value === "string" && item.value !== item.path && !item.usedFallback), locale + " translations must resolve locally").toBeTruthy();

    await page.locator("#go-forgot").click();
    await expect(page.locator("#forgot")).toBeVisible();
    await page.locator("#forgot-email").fill("locale-test@example.test");
    await page.locator("#forgot button[type=submit]").click();
    await expect(page.locator("#reset-link-sent")).toBeVisible();
    expect(hasRawText(await page.locator("#reset-link-sent-message").innerText())).toBeFalsy();
    await expect(page.locator("#reset-link-sent-message")).not.toContainText("forgot.sent");
    await expect(page.locator("#reset-link-sent-message")).not.toBeEmpty();

    await page.locator("#reset-link-sent-back").click();
    await page.locator("#go-register").click();
    await expect(page.locator("#register-step1")).toBeVisible();
    await page.locator("#reg-name").fill("Duplicate Locale Test");
    await page.locator("#reg-email").fill("duplicate-locale@example.test");
    await page.locator("#regpass").fill("SecurePass123");
    await page.locator("#regconfirm").fill("SecurePass123");
    const duplicateCheck = page.waitForResponse(response => response.url().includes("/api/auth/check-email") && response.request().method() === "POST");
    await page.locator("#register-step1 button[type=submit]").click();
    await duplicateCheck;
    await expect(page.locator("#global-alert")).toBeVisible();
    expect(hasRawText(await page.locator("#global-alert").innerText())).toBeFalsy();
    await expect(page.locator("#global-alert")).not.toContainText(/errors\.emailTaken|alert\.(error|login|forgot)/);
    const visible = await page.locator("body").innerText();
    expect(hasRawText(visible)).toBeFalsy();
    await page.locator("#global-alert-close").click().catch(() => {});
  }
});

// Keep the all-locale auth translation regression check in the push-triggered CI suite.


test("trust tagline matches the exact approved copy in all eight locales on auth, country, reset, app and lock surfaces", async ({ page }) => {
  test.setTimeout(180000);
  const expected = {
  "fa": "هوشمندی‌ای که می‌توان به آن اعتماد کرد.",
  "en": "Intelligence you can trust.",
  "ar": "ذكاءٌ يمكنك الوثوق به.",
  "tr": "Güvenebileceğiniz zekâ.",
  "es": "Inteligencia en la que puedes confiar.",
  "fr": "Une intelligence digne de confiance.",
  "de": "Intelligenz, der Sie vertrauen können.",
  "ckb": "زیرەکییەک کە دەتوانیت متمانەی پێ بکەیت."
};
  const locales = ["fa", "en", "ar", "tr", "es", "fr", "de", "ckb"];
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true);

  for (const locale of locales) {
    await page.evaluate(() => {
      document.querySelector("#auth").classList.remove("hidden");
      document.querySelector("#welcome").classList.add("hidden");
      document.querySelector("#security-lock-overlay").classList.add("hidden");
    });
    await page.evaluate(async code => { await window.HomaI18n.apply(code); }, locale);
    const footerTagline = page.locator(".form-footer homa-trust-tagline");
    await expect(footerTagline).toHaveText(expected[locale]);
    for (const view of ["login", "register-step1", "register-step2", "forgot", "reset-link-sent", "reset"]) {
      await page.evaluate(id => window.showView(id), view);
      await expect(footerTagline, locale + " " + view).toHaveText(expected[locale]);
    }
    await page.evaluate(() => {
      document.querySelector("#welcome").classList.remove("hidden");
      document.querySelector("#auth").classList.add("hidden");
    });
    await expect(footerTagline, locale + " app").toHaveText(expected[locale]);
    await page.evaluate(() => document.querySelector("#security-lock-overlay").classList.remove("hidden"));
    await expect(page.locator("#security-lock-overlay homa-trust-tagline"), locale + " lock").toHaveText(expected[locale]);
    await page.evaluate(() => document.querySelector("#security-lock-overlay").classList.add("hidden"));
  }
});

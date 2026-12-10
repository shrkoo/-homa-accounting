import { test, expect } from "@playwright/test";

const locales = ["fa", "en", "ckb", "ar", "tr", "es", "fr", "de"];
const rawText = /(?:^|\\s)[a-z][a-z0-9_-]*\\.[a-z][a-z0-9_-]*(?=$|\\s)|\\bE-[A-Z0-9]+-\\d{2}\\b/;

async function assertNoRawKeys(page, context) {
  const visibleText = await page.locator("body").innerText();
  const match = visibleText.match(rawText);
  expect(match, context + ": raw translation key/error code in visible UI").toBeNull();
}

async function selectLocale(page, code) {
  await page.locator("#language-open").click();
  await page.locator("#language-filter").fill(code);
  await page.locator('#language-results [data-locale="' + code + '"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", code);
}

test("forgot-password and duplicate-email UI are translated in all eight locales", async ({ page }) => {
  test.setTimeout(240000);
  await page.route("**/api/auth/check-email", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ available: false })
  }));
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && window.HomaI18n?.supported?.length === 8);

  for (const locale of locales) {
    await selectLocale(page, locale);

    await page.locator("#go-forgot").click();
    await expect(page.locator("#forgot")).toBeVisible();
    await expect(page.locator("#forgot h1")).not.toBeEmpty();
    await assertNoRawKeys(page, locale + " forgot screen");

    await page.locator("#forgot-back").click();
    await expect(page.locator("#login")).toBeVisible();
    await page.locator("#go-register").click();
    await expect(page.locator("#register-step1")).toBeVisible();
    await page.locator("#reg-name").fill("Translation Audit");
    await page.locator("#reg-email").fill("duplicate-" + locale + "@example.test");
    await page.locator("#regpass").fill("SecurePass123");
    await page.locator("#regconfirm").fill("SecurePass123");
    await page.locator("#register-step1 button[type=submit]").click();
    await expect(page.locator("#global-alert")).toBeVisible();
    await expect(page.locator("#global-alert-title")).not.toBeEmpty();
    await expect(page.locator("#global-alert-message")).not.toBeEmpty();
    await assertNoRawKeys(page, locale + " duplicate-email alert");
    await page.locator("#global-alert-close").click();
    await page.locator("#auth-back").click().catch(() => {});
    if (locale !== locales[locales.length - 1]) {
      await page.locator("#go-register").click().catch(() => {});
      await page.locator("#auth-back").click().catch(() => {});
    }
    await page.goto("/");
    await page.waitForFunction(() => window.HomaReady === true);
  }
});

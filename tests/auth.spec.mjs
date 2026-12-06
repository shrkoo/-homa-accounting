import { test, expect } from "@playwright/test";
test("authentication page is responsive", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator("#login-email")).toBeVisible();
  await expect(page.locator("#loginpass")).toBeVisible();
  await expect(page.locator(".form-top")).toBeVisible();
  await expect(page.locator(".visual-panel")).toHaveCount(1);
  await expect(page.locator(".card-stage")).toHaveCount(1);await expect(page.locator(".visual-copy h2")).toContainText("هوشمندی در هر تصمیم مالی");
  if ((await page.evaluate(() => innerWidth)) >= 700) {
    await expect(page.locator(".visual-brand")).toBeVisible();
    await expect(page.locator(".blu-card")).toBeVisible();await expect(page.locator(".bank-card")).toHaveCount(1);
    await expect(page.locator(".national-card")).toHaveCount(0);
  }
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
});
test("email endpoint reports configured bridge", async ({ request }) => {
  const response = await request.get("/api/auth/config");
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).emailEnabled).toBeTruthy();
});

test("all 30 locales are selectable by native name and Kurdish directions are correct", async ({ page }) => {
  await page.goto("/");
  await page.locator("#language-open").click();
  await expect(page.locator("#language-results .country-option")).toHaveCount(30);
  await expect(page.locator("#language-results .country-option small")).toHaveCount(0);
  await page.locator('#language-results [data-locale="ckb"]').click();
  await expect(page.locator(".visual-copy h2")).toContainText("زیرەکی لە هەموو بڕیارێکی دارایی");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.locator("#language-open").click();
  await page.locator('#language-results [data-locale="kmr"]').click();
  await expect(page.locator(".visual-copy h2")).toContainText("Zîrekiya di her biryara darayî de");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  expect(await page.evaluate(() => localStorage.getItem("homa-locale"))).toBe("kmr");
});

test("registration UI completes country selection and email verification", async ({ page }) => {
  const email = "ui-" + Date.now() + "@example.test";
  await page.goto("/");
  await page.locator("#go-register").click();
  await page.locator("#reg-name").fill("Regional Test");
  await page.locator("#reg-email").fill(email);
  await page.locator("#regpass").fill("SecurePass123");
  await page.locator("#regconfirm").fill("SecurePass123");
  await page.locator("#register-step1 button[type=submit]").click();
  await expect(page.locator("#register-step2")).toBeVisible();
  await page.locator("#country-open").click();
  await page.locator("#country-filter").fill("Iran");
  await page.locator('#country-results [data-country="IR"]').click();
  await expect(page.locator("#regional-summary")).toContainText("تومان");
  await expect(page.locator("#calendar")).toHaveValue("persian");
  await page.waitForTimeout(2600);
  await page.locator("#register-step2 button[type=submit]").click();
  await expect(page.locator("#verify")).toBeVisible();
  const mailbox = await page.request.get("/api/auth/test-mailbox?email=" + encodeURIComponent(email));
  const code = (await mailbox.json()).code;
  await page.locator("#verify-code").fill(code);
  await page.waitForTimeout(2600);
  await page.locator("#verify button[type=submit]").click();
  await expect(page.locator("#welcome")).toBeVisible();
});

test("authentication views remain legible in light and dark color schemes", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator(".visual-brand b")).toHaveCSS("color", "rgb(255, 255, 255)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("#login h1")).toBeVisible();
});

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

import { test, expect } from "@playwright/test";
test("authentication page is responsive", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator("#login-email")).toBeVisible();
  await expect(page.locator("#loginpass")).toBeVisible();
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
});
test("email endpoint reports configured bridge", async ({ request }) => {
  const response = await request.get("/api/auth/config");
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).emailEnabled).toBeTruthy();
});

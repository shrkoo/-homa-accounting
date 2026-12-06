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

test("all 30 translations apply instantly with correct native labels and text direction", async ({ page }) => {
  test.setTimeout(120000);
  const locales=["fa","prs","en","ar","ckb","kmr","tr","az","ur","ps","he","ru","de","fr","es","pt","it","zh","ja","ko","hi","bn","id","ms","nl","pl","uk","sv","th","vi"];
  const rtl=new Set(["fa","prs","ar","ckb","ur","ps","he"]);
  await page.goto("/");
  await page.waitForFunction(()=>window.HomaI18n?.supported?.length===30);
  for(const code of locales){
    await page.locator("#language-open").click();
    await page.locator("#language-filter").fill(code);
    await page.locator('#language-results [data-locale="'+code+'"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang",code);
    await expect(page.locator("html")).toHaveAttribute("dir",rtl.has(code)?"rtl":"ltr");
    await expect(page.locator(".visual-copy h2")).not.toBeEmpty();
    if(code!=="en")await expect(page.locator(".visual-copy h2")).not.toContainText("Intelligence in every financial decision");
    await expect(page.locator("#language-label-uiLang")).not.toContainText(/Persian|Arabic|Kurdish|Turkish|German|French|Spanish|Japanese|Korean/);
    expect(await page.evaluate(()=>localStorage.getItem("homa-locale"))).toBe(code);
    await expect(page).toHaveTitle(/HomaAi \| .+/);
  }
  await page.locator("#language-open").click();
  await expect(page.locator("#language-results .country-option")).toHaveCount(30);
  await expect(page.locator("#language-results .country-option small")).toHaveCount(0);
});
test("registration UI completes country selection and email verification", async ({ page }) => {
  const email = "ui-" + Date.now() + "@example.test";
  await page.goto("/");
  await page.waitForFunction(()=>window.HomaRegionalReady===true);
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

test("country selection applies CLDR defaults for Iran, Iraq, Turkey, Japan and India", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/");
  await page.waitForFunction(()=>window.HomaRegionalReady===true);
  await page.locator("#go-register").click();
  await page.locator("#reg-name").fill("Country Defaults");
  await page.locator("#reg-email").fill("country-"+Date.now()+"@example.test");
  await page.locator("#regpass").fill("SecurePass123");
  await page.locator("#regconfirm").fill("SecurePass123");
  await page.locator("#register-step1 button[type=submit]").click();
  const choose=async code=>{
    await page.locator("#country-open").click();
    await page.locator("#country-filter").fill(code);
    await page.locator('#country-results [data-country="'+code+'"]').click();
    await expect(page.locator("#country")).toHaveValue(code);
    await expect(page.locator("#timezone")).not.toBeEmpty();
    await expect(page.locator("#week-start")).toHaveValue(/^[0-6]$/);
    await expect(page.locator("#numbering-system")).not.toBeEmpty();
    await expect(page.locator("#regional-summary")).not.toBeEmpty();
  };
  await choose("IR");
  await expect(page.locator("#language")).toHaveValue("fa");
  await expect(page.locator("#currency")).toHaveValue("IRR");
  await expect(page.locator("#currency-unit")).toHaveValue("IRT");
  await expect(page.locator("#calendar")).toHaveValue("persian");
  await expect(page.locator("#regional-summary")).toContainText("تومان");
  await choose("IQ");
  await expect(page.locator("#currency")).toHaveValue("IQD");
  await expect(page.locator("#language")).toHaveValue("ar");
  await page.locator("#language-open-form").click();
  await expect(page.locator("#language-results [data-locale]").nth(0)).toHaveAttribute("data-locale","ar");
  await expect(page.locator("#language-results [data-locale]").nth(1)).toHaveAttribute("data-locale","ckb");
  await expect(page.locator("#language-results [data-locale]").nth(2)).toHaveAttribute("data-locale","kmr");
  await page.locator("#language-sheet [data-language-close]").click();
  await choose("TR");
  await expect(page.locator("#language")).toHaveValue("tr");
  await expect(page.locator("#currency")).toHaveValue("TRY");
  await choose("JP");
  await expect(page.locator("#language")).toHaveValue("ja");
  await expect(page.locator("#currency")).toHaveValue("JPY");
  await choose("IN");
  await expect(page.locator("#currency")).toHaveValue("INR");
  await expect(page.locator("#language")).toHaveValue(/^(hi|en)$/);
});

test("authentication views remain legible in light and dark color schemes", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator(".visual-brand b")).toHaveCSS("color", "rgb(255, 255, 255)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("#login h1")).toBeVisible();
});

import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const guard = () => ({ website: "", startedAt: Date.now() - 4000 });
const regional = {
  country: "IR", language: "fa", currency: "IRR", currency_unit: "standard",
  calendar: "persian", timezone: "Asia/Tehran", week_start: 6,
  date_locale: "fa-IR", number_locale: "fa-IR", numbering_system: "arabext"
};

test("mobile home, receipt guide, transfer form and activity layout", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  const email = "finance-mobile-" + randomUUID() + "@example.test";
  const password = "SecurePass123";
  const registration = await page.evaluate(async data => {
    const response = await fetch("/api/auth/register", {
      method: "POST", headers: { "content-type": "application/json" },
      credentials: "include", body: JSON.stringify(data)
    });
    return { status: response.status, body: await response.json() };
  }, { ...guard(), ...regional, email, name: "Finance Mobile", password, confirm: password, account_type: "personal" });
  expect(registration.status).toBe(200);
  const security = await page.evaluate(async () => {
    const response = await fetch("/api/auth/security", {
      method: "POST", headers: { "content-type": "application/json" },
      credentials: "include", body: JSON.stringify({ action: "setup", method: "none", account_type: "personal" })
    });
    return { status: response.status, body: await response.json() };
  });
  expect(security.status).toBe(200);

  await page.reload();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  const home = page.locator("#homa-personal-shadow-host");
  await expect(home).toBeVisible();
  await expect(home.locator('[data-action="expense"]')).toBeVisible();
  await expect(home.locator('[data-action="transfer"]')).toBeVisible();
  await expect(home.locator('[data-action="scan-receipt"]')).toBeVisible();

  // With no account, an expense action safely opens account creation.
  await home.locator('[data-action="expense"]').click();
  await expect(page.getByTestId("finance-account-sheet")).toBeVisible();
  await expect(page.locator("#finance-account-form")).toBeVisible();
  await page.getByTestId("finance-account-sheet").locator(".sheet-x").click();

  // The receipt guide routes to the prepared guide, not a fake AI response.
  await home.locator('[data-action="scan-receipt"]').click();
  const receiptOptions = page.getByTestId("finance-receipt-options");
  await expect(receiptOptions).toBeVisible();
  await expect(receiptOptions.locator(".finance-form-help")).toHaveCount(1);
  await receiptOptions.locator(".finance-form-help").click();
  const receiptHelp = page.locator(".finance-help-sheet");
  await expect(receiptHelp).toBeVisible();
  await expect(receiptHelp.locator("ol li")).toHaveCount(3);
  const receiptAiGuide = page.locator(".finance-ai-guide");
  const receiptHitTest = await receiptAiGuide.evaluate(button => {
    const rect = button.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const style = getComputedStyle(button);
    return {
      hit: top === button || button.contains(top),
      topElement: top?.tagName + (top?.className ? "." + String(top.className).replace(/\\s+/g, ".") : ""),
      rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      viewport: { width: innerWidth, height: innerHeight },
      zIndex: style.zIndex,
      pointerEvents: style.pointerEvents,
      inertAncestor: Boolean(button.closest("[inert]"))
    };
  });
  expect(receiptHitTest.hit, "AI guide hit-test: " + JSON.stringify(receiptHitTest)).toBe(true);
  await receiptAiGuide.evaluate(button => { window.__receiptAiGuideNode = button; });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await receiptAiGuide.evaluate(button => button.isConnected && window.__receiptAiGuideNode === button)).toBe(true);
  await receiptAiGuide.click();
  const assistant = page.getByTestId("finance-assistant-sheet");
  await expect(assistant).toBeVisible();
  await expect(assistant.locator('#finance-assistant-form input[name="question"]')).toHaveValue("راهنمای اسکن رسید");
  await expect(assistant.locator(".finance-chat-disclaimer")).toContainText("گفت‌وگوی هوش مصنوعی هنوز فعال نشده است");
  await assistant.locator('#finance-assistant-form button[type="submit"]').click();
  await expect(assistant).toContainText("راهنمای آماده اسکن رسید");
  await assistant.locator(".sheet-x").click();

  // Create two same-currency accounts so the transfer can be validated end-to-end.
  await page.getByTestId("finance-tab-accounts").click();
  const accountForm = page.locator("#finance-account-form");
  await expect(accountForm).toBeVisible();
  const firstName = "کیف پول اصلی " + randomUUID().slice(0, 6);
  const secondName = "حساب مقصد " + randomUUID().slice(0, 6);
  for (const [name, opening] of [[firstName, "10000000000000"], [secondName, "0"]]) {
    await accountForm.locator('[name="name"]').fill(name);
    await accountForm.locator('[name="currency"]').fill("IRR");
    await accountForm.locator('[name="opening"]').fill(opening);
    await accountForm.locator("[data-form-submit]").click();
    await expect.poll(async () => page.evaluate(async n => {
      const response = await fetch("/api/finance/accounts?limit=100", { cache: "no-store" });
      return (await response.json()).items.filter(item => item.name === n).length;
    }, name)).toBe(1);
    await expect(accountForm.locator('[name="name"]')).toHaveValue("");
  }
  const accounts = await page.evaluate(async names => {
    const response = await fetch("/api/finance/accounts?limit=100", { cache: "no-store" });
    return (await response.json()).items.filter(item => names.includes(item.name));
  }, [firstName, secondName]);
  expect(accounts).toHaveLength(2);

  await page.getByTestId("finance-tab-home").click();
  const homeAgain = page.locator("#homa-personal-shadow-host");
  await expect(homeAgain.locator('[data-action="transfer"]')).toBeVisible();
  await homeAgain.locator('[data-action="transfer"]').click();
  let transferForm = page.locator("#finance-transfer-form");
  await expect(transferForm).toBeVisible();
  const transferHelp = page.locator(".finance-transfer-sheet .finance-form-help");
  await expect(transferHelp).toHaveCount(1);
  await transferHelp.click();
  const transferHelpPanel = page.locator(".finance-help-sheet");
  await expect(transferHelpPanel).toBeVisible();
  await expect(transferHelpPanel.locator("ol li")).toHaveCount(3);
  await page.locator(".finance-ai-guide").click();
  const transferAssistant = page.getByTestId("finance-assistant-sheet");
  await expect(transferAssistant.locator('#finance-assistant-form input[name="question"]')).toHaveValue("راهنمای انتقال");
  await transferAssistant.locator('#finance-assistant-form button[type="submit"]').click();
  await expect(transferAssistant).toContainText("راهنمای آماده انتقال وجه");
  await transferAssistant.locator(".sheet-x").click();

  // Reopen and verify that the fixed submit button never covers the date field.
  await homeAgain.locator('[data-action="transfer"]').click();
  transferForm = page.locator("#finance-transfer-form");
  await expect(transferForm).toBeVisible();
  const layout = await transferForm.evaluate(form => {
    const date = form.querySelector('input[name="occurred_on"]');
    const submit = form.querySelector("[data-form-submit]");
    const fields = form.querySelector(".finance-transaction-fields");
    const dateBox = date.getBoundingClientRect(), submitBox = submit.getBoundingClientRect(), fieldsBox = fields.getBoundingClientRect();
    return {
      dateOverlapsSubmit: dateBox.bottom > submitBox.top && dateBox.top < submitBox.bottom,
      submitAfterScrollArea: submitBox.top >= fieldsBox.bottom - 1,
      submitHeight: submitBox.height
    };
  });
  expect(layout.dateOverlapsSubmit).toBe(false);
  expect(layout.submitAfterScrollArea).toBe(true);
  expect(layout.submitHeight).toBeGreaterThanOrEqual(48);

  await transferForm.locator('select[name="from_account_id"]').selectOption(accounts.find(a => a.name === firstName).id);
  await transferForm.locator('select[name="to_account_id"]').selectOption(accounts.find(a => a.name === secondName).id);
  await transferForm.locator('input[name="amount"]').fill("70000000000");
  await expect(transferForm.locator("[data-amount-words]")).toContainText("میلیارد");
  await transferForm.locator('input[name="occurred_on"]').fill(new Date().toISOString().slice(0, 10));
  await transferForm.locator("[data-form-submit]").click();
  await expect(page.getByTestId("finance-transfer-sheet")).toHaveCount(0);

  const balances = await page.evaluate(async ids => {
    const items = await Promise.all(ids.map(async id => {
      const response = await fetch("/api/finance/accounts/" + encodeURIComponent(id), { cache: "no-store" });
      return (await response.json()).item.balance_minor;
    }));
    return items;
  }, [accounts.find(a => a.name === firstName).id, accounts.find(a => a.name === secondName).id]);
  expect(balances).toEqual([9930000000000, 70000000000]);

  await page.getByTestId("finance-tab-activity").click();
  await expect(page.locator(".finance-view")).toBeVisible();
  await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1);
  const activityLayout = await page.evaluate(() => {
    const content = document.querySelector(".finance-activity-content");
    const nav = document.querySelector('[data-testid="bottom-nav"]');
    const contentBox = content.getBoundingClientRect(), navBox = nav.getBoundingClientRect();
    return { navOverlap: contentBox.bottom > navBox.top + 1, contentOverflow: getComputedStyle(content).overflowY };
  });
  expect(activityLayout.navOverlap).toBe(false);
  expect(["auto", "scroll", "visible"]).toContain(activityLayout.contentOverflow);
});

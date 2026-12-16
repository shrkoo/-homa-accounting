import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const guard = () => ({ website: "", startedAt: Date.now() - 4000 });
const regional = {
  country: "IR", language: "fa", currency: "IRR", currency_unit: "standard",
  calendar: "persian", timezone: "Asia/Tehran", week_start: 6,
  date_locale: "fa-IR", number_locale: "fa-IR", numbering_system: "arabext"
};

test("mobile home, manual receipt entry, transfer form and activity layout", async ({ page }) => {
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

  // Without an account, receipt attachment correctly routes to account creation first.
  await home.locator('[data-action="scan-receipt"]').click();
  await expect(page.getByTestId("finance-account-sheet")).toBeVisible();
  await page.getByTestId("finance-account-sheet").locator(".sheet-x").click();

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
  await page.evaluate(async () => { window.HomaRegional.setPreferences({ ...window.HomaRegional.preferences, currency_unit: "IRT" }); await window.HomaFinance.refresh(); });
  const homeAgain = page.locator("#homa-personal-shadow-host");
  await homeAgain.locator('[data-action="scan-receipt"]').click();
  const manualReceiptForm = page.locator("#finance-transaction-form");
  await expect(manualReceiptForm).toBeVisible();
  await expect(manualReceiptForm.locator('[data-action="receipt-attach"]')).toBeVisible();
  await page.locator("#finance-sheet-root .sheet-x").click();
  await expect(manualReceiptForm).toHaveCount(0);
  await expect(homeAgain.locator('[data-action="transfer"]')).toBeVisible();
  await homeAgain.locator('[data-action="transfer"]').click();
  let transferForm = page.locator(".finance-transfer-sheet #finance-transfer-form");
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
  await expect(transferForm.locator('select[name="from_account_id"]')).toHaveValue(accounts.find(a => a.name === firstName).id);
  await expect(transferForm.locator('select[name="to_account_id"]')).toHaveValue(accounts.find(a => a.name === secondName).id);
  await transferForm.locator('input[name="amount"]').fill("70000000000");
  await expect(transferForm.locator('input[name="amount"]')).toHaveValue("70000000000");
  await expect(transferForm.locator("[data-amount-words]")).toContainText("میلیارد تومان");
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
  expect(balances).toEqual([9300000000000, 700000000000]);
  const transferRecords = await page.evaluate(async () => { const response = await fetch("/api/finance/transfers?limit=20", { cache: "no-store" }); return (await response.json()).items; });
  expect(transferRecords.some(item => item.amount_minor === 700000000000 && item.currency === "IRR")).toBe(true);
  await page.getByTestId("finance-tab-home").click();
  const transferHome = page.locator("#homa-personal-shadow-host");
  await expect(transferHome.locator(".homa-home-balance-amount")).toContainText("تومان");
  await expect(transferHome.locator("svg.homa-home-chart")).toBeVisible();
  const transferChartToman = await transferHome.locator("svg.homa-home-chart path").evaluateAll(paths => paths.map(path => path.getAttribute("d")));
  expect(transferChartToman.length).toBeGreaterThan(0);
  await page.evaluate(async () => { window.HomaRegional.setPreferences({ ...window.HomaRegional.preferences, currency_unit: "standard" }); await window.HomaFinance.refresh(); });
  await expect(transferHome.locator(".homa-home-balance-amount")).toContainText("﷼");
  const transferChartRial = await transferHome.locator("svg.homa-home-chart path").evaluateAll(paths => paths.map(path => path.getAttribute("d")));
  expect(transferChartRial).toEqual(transferChartToman);
  await page.getByTestId("finance-tab-stats").click();
  const transferOnlyStats = page.locator('.finance-currency-stats[data-currency="IRR"]');
  await expect(transferOnlyStats.locator(".finance-stat.income b")).toContainText("۰");
  await expect(transferOnlyStats.locator(".finance-stat.expense b")).toContainText("۰");
  const unchangedBalances = await page.evaluate(async ids => Promise.all(ids.map(async id => { const response = await fetch("/api/finance/accounts/" + encodeURIComponent(id), { cache: "no-store" }); return (await response.json()).item.balance_minor; })), [accounts.find(a => a.name === firstName).id, accounts.find(a => a.name === secondName).id]);
  expect(unchangedBalances).toEqual([9300000000000, 700000000000]);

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

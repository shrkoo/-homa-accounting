import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const regional = {
  country: "IR", language: "fa", currency: "IRR", currency_unit: "standard",
  calendar: "persian", timezone: "Asia/Tehran", week_start: 6,
  date_locale: "fa-IR", number_locale: "fa-IR", numbering_system: "arabext"
};

async function prepareIrrAccount(page, selectorEnabled = false) {
  if (selectorEnabled) await page.addInitScript(() => {
    window.HOMA_FINANCE_CONFIG = { ...(window.HOMA_FINANCE_CONFIG || {}), irrUnitSelectorEnabled: true };
  });
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  const email = "finance-amount-" + randomUUID() + "@example.test";
  const password = "SecurePass123";
  const registration = await page.evaluate(async data => {
    const r = await fetch("/api/auth/register", { method: "POST", credentials: "include",
      headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
    return { status: r.status, body: await r.json() };
  }, { ...regional, email, name: "Finance Amount Test", password, confirm: password,
    account_type: "personal", website: "", startedAt: Date.now() - 4000 });
  expect(registration.status).toBe(200);
  const security = await page.evaluate(async () => {
    const r = await fetch("/api/auth/security", { method: "POST", credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "setup", method: "none", account_type: "personal" }) });
    return r.status;
  });
  expect(security).toBe(200);
  const created = await page.evaluate(async () => {
    const r = await fetch("/api/finance/accounts", { method: "POST", credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "IRR test " + crypto.randomUUID().slice(0, 6),
        account_type: "bank", currency: "IRR", opening_balance_minor: 0 }) });
    return { status: r.status, item: (await r.json()).item };
  });
  expect(created.status).toBe(201);
  await page.reload();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  await page.getByTestId("finance-tab-home").click();
  return created.item;
}

async function openForm(page, kind) {
  const home = page.locator("#homa-personal-shadow-host");
  await home.locator('[data-action="' + kind + '"]').click();
  const form = page.locator("#finance-transaction-form");
  await expect(form).toBeVisible();
  return form;
}

test("IRR selector default-off: hidden and saves account-unit values exactly", async ({ page }) => {
  const account = await prepareIrrAccount(page, false);
  const expense = await openForm(page, "expense");
  const selector = expense.locator("[data-amount-unit]");
  await expect(selector).toBeHidden();
  await expect(expense.locator('[name="account_id"]')).toHaveValue(account.id);
  await expect(selector).toBeHidden();
  await expense.locator('[name="amount"]').fill("10000000000000");
  await expense.locator('[name="merchant"]').fill("IRR default-off ten trillion");
  await expense.locator("[data-form-submit]").click();
  await expect(expense).toHaveCount(0);
  const tenTrillion = await page.evaluate(async () => {
    const r = await fetch("/api/finance/transactions?limit=100", { credentials: "include", cache: "no-store" });
    return (await r.json()).items.find(x => x.merchant === "IRR default-off ten trillion") ?? null;
  });
  expect(tenTrillion?.currency).toBe("IRR");
  expect(tenTrillion?.amount_minor).toBe(10000000000000);
  await page.getByTestId("finance-tab-activity").click();
  await page.locator('.finance-tx-row[data-id="' + tenTrillion.id + '"][data-action="view-tx"]').click();
  await page.locator(".finance-detail-sheet [data-action=edit-tx]").click();
  const editLargeExpense = page.locator("#finance-transaction-form");
  await expect(editLargeExpense).toBeVisible();
  await expect(editLargeExpense.locator('[name="amount"]')).toHaveValue("۱۰,۰۰۰,۰۰۰,۰۰۰,۰۰۰");
  await expect(editLargeExpense.locator("[data-amount-unit]")).toBeHidden();
  await editLargeExpense.locator("[data-form-submit]").click();
  await expect(editLargeExpense).toHaveCount(0);
  const editedTenTrillion = await page.evaluate(async id => {
    const r = await fetch("/api/finance/transactions?limit=100", { credentials: "include", cache: "no-store" });
    return (await r.json()).items.find(x => x.id === id) ?? null;
  }, tenTrillion.id);
  expect(editedTenTrillion?.currency).toBe("IRR");
  expect(editedTenTrillion?.amount_minor).toBe(10000000000000);
  await page.getByTestId("finance-tab-home").click();

  const income = await openForm(page, "income");
  await expect(income.locator("[data-amount-unit]")).toBeHidden();
  await expect(income.locator('[name="account_id"]')).toHaveValue(account.id);
  await income.locator('[name="amount"]').fill("50000");
  await income.locator('[name="merchant"]').fill("IRR default-off fifty thousand");
  await income.locator("[data-form-submit]").click();
  await expect(income).toHaveCount(0);
  const fiftyThousand = await page.evaluate(async () => {
    const r = await fetch("/api/finance/transactions?limit=100", { credentials: "include", cache: "no-store" });
    return (await r.json()).items.find(x => x.merchant === "IRR default-off fifty thousand") ?? null;
  });
  expect(fiftyThousand?.currency).toBe("IRR");
  expect(fiftyThousand?.amount_minor).toBe(50000);

  await page.getByTestId("finance-tab-activity").click();
  await page.locator('.finance-tx-row[data-id="' + fiftyThousand.id + '"][data-action="view-tx"]').click();
  await page.locator(".finance-detail-sheet [data-action=edit-tx]").click();
  const editIncome = page.locator("#finance-transaction-form");
  await expect(editIncome).toBeVisible();
  await expect(editIncome.locator('[name="amount"]')).toHaveValue("۵۰,۰۰۰");
  await expect(editIncome.locator("[data-amount-unit]")).toBeHidden();
  await editIncome.locator("[data-form-submit]").click();
  await expect(editIncome).toHaveCount(0);
  const editedFiftyThousand = await page.evaluate(async id => {
    const r = await fetch("/api/finance/transactions?limit=100", { credentials: "include", cache: "no-store" });
    return (await r.json()).items.find(x => x.id === id) ?? null;
  }, fiftyThousand.id);
  expect(editedFiftyThousand?.currency).toBe("IRR");
  expect(editedFiftyThousand?.amount_minor).toBe(50000);
});

test("IRR selector opt-in: enabled key keeps the selector and toman conversion @opt-in", async ({ page }) => {
  const account = await prepareIrrAccount(page, true);
  const expense = await openForm(page, "expense");
  const selector = expense.locator("[data-amount-unit]");
  await expect(expense.locator('[name="account_id"]')).toHaveValue(account.id);
  await expect(selector).toBeVisible();
  await selector.selectOption("toman");
  await expense.locator('[name="amount"]').fill("50000");
  await expense.locator('[name="merchant"]').fill("IRR opt-in fifty thousand toman");
  await expense.locator("[data-form-submit]").click();
  await expect(expense).toHaveCount(0);
  const saved = await page.evaluate(async () => {
    const r = await fetch("/api/finance/transactions?limit=100", { credentials: "include", cache: "no-store" });
    return (await r.json()).items.find(x => x.merchant === "IRR opt-in fifty thousand toman")?.amount_minor ?? null;
  });
  expect(saved).toBe(500000);
});

test("shared amount conversion is exact for table-driven currency and unit cases", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && typeof window.HomaFinanceAmount?.toMinor === "function");
  const cases = [
    ["10,000,000,000,000", { currency: "IRR", unit: "rial", exponent: 0 }, "10000000000000"],
    ["50,000", { currency: "IRR", unit: "rial", exponent: 0 }, "50000"],
    ["50,000", { currency: "IRR", unit: "toman", exponent: 1 }, "500000"],
    ["5,000.50", { currency: "USD", exponent: 2 }, "500050"],
    ["۵۰٬۰۰۰", { currency: "IRR", unit: "rial", exponent: 0 }, "50000"]
  ];
  const actual = await page.evaluate(cases => cases.map(([raw, context]) =>
    String(window.HomaFinanceAmount.toMinor(raw, context))), cases);
  expect(actual).toEqual(cases.map(item => item[2]));
});

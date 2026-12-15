import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const guard = () => ({ website: "", startedAt: Date.now() - 4000 });
const regional = {
  country: "US", language: "en", currency: "EUR", currency_unit: "standard",
  calendar: "gregory", timezone: "America/New_York", week_start: 1,
  date_locale: "en", number_locale: "en", numbering_system: "latn"
};

test("receipt scanner routes multilingual income expense and transfer into the correct forms", async ({ page }) => {
  test.setTimeout(180000);
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  const email = "receipt-routing-" + randomUUID() + "@example.test";
  const password = "SecurePass123";
  const registration = await page.evaluate(async data => {
    const response = await fetch("/api/auth/register", {
      method: "POST", headers: { "content-type": "application/json" },
      credentials: "include", body: JSON.stringify(data)
    });
    return { status: response.status, body: await response.json() };
  }, { ...guard(), ...regional, email, name: "Receipt Routing", password, confirm: password, account_type: "personal" });
  expect(registration.status).toBe(200);
  const security = await page.evaluate(async () => {
    const response = await fetch("/api/auth/security", {
      method: "POST", headers: { "content-type": "application/json" },
      credentials: "include", body: JSON.stringify({ action: "setup", method: "none", account_type: "personal" })
    });
    return response.status;
  });
  expect(security).toBe(200);
  const createdAccounts = await page.evaluate(async () => {
    const create = async name => {
      const response = await fetch("/api/finance/accounts", {
        method: "POST", credentials: "include", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, account_type: "bank", currency: "EUR", opening_balance_minor: 0 })
      });
      return { status: response.status, body: await response.json() };
    };
    return Promise.all([create("Bank Alpha"), create("Bank Beta")]);
  });
  expect(createdAccounts.map(x => x.status)).toEqual([201, 201]);
  const sourceAccountId = createdAccounts[0].body.item.id;
  const destinationAccountId = createdAccounts[1].body.item.id;
  await page.reload();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  let scanScenario = "expense", scanReadCount = 0;
  await page.route(/\/api\/finance\/receipts\/scan$/, async route => {
    const scenario = scanScenario;
    const secondRead = scanReadCount++ > 0;
    const field = (value, evidence = "", confidence = "high") => ({ value, evidence, confidence });
    const fields = {
      direction: field(scenario.startsWith("transfer") ? "transfer" : scenario.startsWith("expense") ? "expense" : scenario, scenario.startsWith("transfer") ? "bank transfer" : scenario === "income" ? "deposit received" : "purchase payment"),
      currency: field(scenario === "transfer-persian" || scenario === "transfer-disagree" || scenario === "expense-disagree" ? "IRR" : "EUR", scenario === "transfer-persian" || scenario === "transfer-disagree" ? "ریال" : "€"),
      amount: field(scenario === "transfer-persian" || scenario === "transfer-disagree" || scenario === "expense-disagree" ? ((scenario === "transfer-disagree" || scenario === "expense-disagree") && secondRead ? "7000000000" : "70000000000") : "100.50", scenario.startsWith("transfer-persian") || scenario === "transfer-disagree" || scenario === "expense-disagree" ? "مبلغ انتقال: ۷۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال" : "Total: 100,50 €", ["transfer-uncertain","transfer-disagree","expense-disagree"].includes(scenario) ? "low" : "high"),
      date: field(scenario === "transfer-persian" || scenario === "transfer-disagree" || scenario === "expense-disagree" ? ((scenario === "transfer-disagree" || scenario === "expense-disagree") && secondRead ? "2022-07-05" : "2021-10-06") : "2024-10-14", scenario.startsWith("transfer-persian") || scenario === "transfer-disagree" || scenario === "expense-disagree" ? "تاریخ: ۱۴۰۰/۰۷/۱۴" : "Date: October 14, 2024", scenario === "transfer-uncertain" ? "low" : "high"),
      date_raw: field(scenario === "transfer-persian" || scenario === "transfer-disagree" || scenario === "expense-disagree" ? "۱۴۰۰/۰۷/۱۴" : "October 14, 2024", scenario.startsWith("transfer-persian") || scenario === "transfer-disagree" ? "تاریخ: ۱۴۰۰/۰۷/۱۴" : "Date: October 14, 2024"),
      date_calendar: field(scenario === "transfer-persian" || scenario === "transfer-disagree" || scenario === "expense-disagree" ? "persian" : "gregorian", scenario.startsWith("transfer-persian") || scenario === "transfer-disagree" ? "تقویم شمسی" : "Date: October 14, 2024"),
      merchant: field("Example Store", "Example Store"),
      from_account_id: field(scenario.startsWith("transfer") ? sourceAccountId : null, "Source account"),
      to_account_id: field(scenario.startsWith("transfer") ? destinationAccountId : null, "Destination account"),
      from_bank: field(scenario === "transfer-persian" || scenario === "transfer-disagree" ? "بانک پاسارگاد" : scenario.startsWith("transfer") ? "Bank Alpha" : null, "Source bank"),
      to_bank: field(scenario === "transfer-persian" || scenario === "transfer-disagree" ? "بانک ملی" : scenario.startsWith("transfer") ? "Bank Beta" : null, "Destination bank"),
      country: field(scenario === "transfer-persian" || scenario === "transfer-disagree" ? null : scenario.startsWith("transfer") ? "Germany" : null, "Country: Germany"),
      counterparty: field(scenario === "transfer-persian" || scenario === "transfer-disagree" ? null : scenario.startsWith("transfer") ? "Example Recipient" : null, "Recipient: Example Recipient"),
      amount_words: field(scenario === "transfer-persian" || scenario === "transfer-disagree" || scenario === "expense-disagree" ? "هفتاد میلیارد ریال" : "one hundred euros and fifty cents", "Amount in words"),
      language: field(scenario === "transfer-persian" || scenario === "transfer-disagree" || scenario === "expense-disagree" ? "fa" : "en", scenario === "transfer-persian" || scenario === "transfer-disagree" ? "فارسی" : "English"),
      receipt_text: field(scenario === "transfer-persian" || scenario === "transfer-disagree" ? "مبلغ انتقال: ۷۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال\\nتاریخ: ۱۴۰۰/۰۷/۱۴\\nبانک مبدأ: پاسارگاد\\nبانک مقصد: ملی" : "Total: 100,50 €\\nDate: October 14, 2024\\nExample Store", "full receipt")
    };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, is_receipt: true, model: "test-fixture", fields, timings_ms: {}, processing_ms: 5 }) });
  });
  await page.route(/\/api\/finance\/receipts$/, async route => {
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ receipt: { id: randomUUID() } }) });
  });
  const image = { name: "receipt.png", mimeType: "image/png", buffer: Buffer.from("test-image") };
  const scan = async kind => {
    scanScenario = kind; scanReadCount = 0;
    await page.locator('[data-action="scan-receipt"]').click();
    await expect(page.getByTestId("finance-receipt-options")).toBeVisible();
    await page.locator("#finance-receipt-gallery").setInputFiles([]);
    await page.locator("#finance-receipt-gallery").setInputFiles(image);
    if(kind==="expense"||kind==="income")await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("100.50", { timeout: 30000 });else if(kind==="transfer")await expect(page.locator("#finance-transfer-form [name=amount]")).toHaveValue("100.50", { timeout: 30000 });else if(kind==="expense-disagree")await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("",{timeout:30000});else if(kind==="transfer-persian"){await expect(page.locator("#finance-transfer-form [name=amount]")).toHaveValue("70000000000",{timeout:30000});await expect(page.locator("#finance-transfer-form [data-transfer-review-alert]")).toHaveCount(0)}else await expect(page.locator("#finance-transfer-form [data-transfer-review-alert]")).toBeVisible({timeout:40000});
    expect(scanReadCount).toBe(2);
  };
  await scan("expense");
  await expect(page.locator("#finance-transaction-form input[name=kind]")).toHaveValue("expense");
  await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("100.50");
  await expect(page.locator("#finance-transaction-form [data-amount-words]")).toHaveText("one hundred euros and fifty cents");
  await expect(page.locator("#finance-transaction-form [name=occurred_on]")).toHaveValue("2024-10-14");
  await expect(page.locator("#finance-transaction-form [name=note]")).toHaveValue(/Example Store/);
  await page.locator(".finance-transaction-sheet .sheet-x").click();

  await scan("income");
  await expect(page.locator("#finance-transaction-form input[name=kind]")).toHaveValue("income");
  await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("100.50");
  await page.locator(".finance-transaction-sheet .sheet-x").click();

  await scan("transfer");
  await expect(page.getByTestId("finance-transfer-form")).toBeVisible();
  await expect(page.locator("#finance-transfer-form [name=amount]")).toHaveValue("100.50");
  await expect(page.locator("#finance-transfer-form [data-amount-words]")).toHaveText("one hundred euros and fifty cents");
  await expect(page.locator("#finance-transfer-form [name=occurred_on]")).toHaveValue("2024-10-14");
  await expect(page.locator("#finance-transfer-form [name=from_account_id]")).toHaveValue(sourceAccountId);
  await expect(page.locator("#finance-transfer-form [name=to_account_id]")).toHaveValue(destinationAccountId);
  await expect(page.locator("#finance-transfer-form [name=country]")).toHaveValue("DE");
  await expect(page.locator("#finance-transfer-form [name=bank]")).toHaveValue("Bank Alpha");
  await expect(page.locator("#finance-transfer-form [name=counterparty]")).toHaveValue("Example Recipient");
  await expect(page.locator("#finance-transfer-form [name=note]")).toHaveValue(/Example Store/);
  await expect(page.locator("#finance-transfer-form [data-transfer-receipt-review]")).toBeVisible();
  await page.locator("#finance-transfer-form [data-action=open-transfer-receipt]").click();
  await expect(page.locator("[data-transfer-receipt-lightbox]")).toBeVisible();
  await page.locator("[data-transfer-receipt-lightbox]").click({ position: { x: 4, y: 4 } });
  await expect(page.locator("[data-transfer-receipt-lightbox]")).toBeHidden();
  await page.locator("#finance-transfer-form [data-action=open-transfer-receipt]").click();
  await page.locator("[data-transfer-receipt-lightbox] [data-action=close-transfer-receipt]").click();
  await expect(page.locator("[data-transfer-receipt-lightbox]")).toBeHidden();
  await page.locator("#finance-sheet-root .sheet-x").click();

  await scan("transfer-uncertain");
  await expect(page.locator("#finance-transfer-form [name=amount]")).toHaveValue("");
  await expect(page.locator("#finance-transfer-form [name=occurred_on]")).toHaveValue("");
  await expect(page.locator("#finance-transfer-form [data-transfer-review-alert]")).toHaveText(/مورد نیازمند بررسی/);
  await expect(page.locator("#finance-transfer-form [data-transfer-warning-for=amount]")).toContainText("مبلغ با اطمینان خوانده نشد");
  await expect(page.locator("#finance-transfer-form [data-transfer-warning-for=occurred_on]")).toContainText("تاریخ با اطمینان خوانده نشد");
  await expect(page.locator("#finance-transfer-form [data-testid=transfer-submit]")).toBeDisabled();
  await page.locator("#finance-transfer-form [data-transfer-review-alert]").click();
  await expect(page.locator("#finance-transfer-form [name=amount]")).toBeFocused();
  await page.locator("#finance-transfer-form [name=amount]").fill("100.50");
  await page.locator("#finance-transfer-form [name=occurred_on]").fill("2024-10-14");
  await expect(page.locator("#finance-transfer-form [data-testid=transfer-submit]")).toBeEnabled();
  await page.locator("#finance-sheet-root .sheet-x").click();

  await scan("transfer-persian");
  await expect(page.locator("#finance-transfer-form [name=amount]")).toHaveValue("70000000000");
  await expect(page.locator("#finance-transfer-form [name=country]")).toHaveValue("IR");
  await expect(page.locator("#finance-transfer-form [name=occurred_on]")).toHaveValue("2021-10-06");
  await expect(page.locator("#finance-transfer-form [name=bank]")).toHaveValue("بانک پاسارگاد");
  await expect(page.locator("#finance-transfer-form [name=to_bank]")).toHaveValue("بانک ملی");
  await expect(page.locator("#finance-transfer-form [name=counterparty]")).toHaveValue("");
  await expect(page.locator("#finance-transfer-form [data-counterparty-visibility]")).toHaveText("روی رسید دیده نمی‌شود");
  await expect(page.locator("#finance-transfer-form [data-transfer-review-alert]")).toHaveCount(0);
  await page.locator("#finance-transfer-form [name=from_account_id]").selectOption(sourceAccountId);
  await page.locator("#finance-transfer-form [name=to_account_id]").selectOption(destinationAccountId);
  await expect(page.locator("#finance-transfer-form [data-transfer-review-alert]")).toHaveCount(0);
  await expect(page.locator("#finance-transfer-form [data-transfer-warning-for=country]")).toHaveCount(0);
  await expect(page.locator("#finance-transfer-form [data-transfer-account-hint] button[data-action=create-irr-account]")).toBeVisible();
  await page.locator("#finance-transfer-form [name=to_account_id]").selectOption(sourceAccountId);
  await expect(page.locator("#finance-transfer-form [data-transfer-warning-for=to_account_id]")).toContainText("مبدأ و مقصد باید متفاوت باشند");
  await page.locator("#finance-transfer-form [name=to_account_id]").selectOption(destinationAccountId);
  await expect(page.locator("#finance-transfer-form [data-transfer-warning-for=to_account_id]")).toBeHidden();
  await page.locator("#finance-sheet-root .sheet-x").click();

  await scan("transfer-disagree");
  await expect(page.locator("#finance-transfer-form [name=amount]")).toHaveValue("");
  await expect(page.locator("#finance-transfer-form [name=occurred_on]")).toHaveValue("");
  await expect(page.locator("#finance-transfer-form [data-transfer-warning-for=amount]")).toContainText("مبلغ با اطمینان خوانده نشد");
  await page.locator("#finance-sheet-root .sheet-x").click();

  await scan("expense-disagree");
  await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("");
  await expect(page.locator("#finance-transaction-form [name=occurred_on]")).toHaveValue("");
  await expect(page.locator("#finance-transaction-form [data-receipt-field=amount]")).toHaveClass(/receipt-field-uncertain/);
  await expect(page.locator("#finance-transaction-form [data-expense-review-alert]")).toHaveText("3 مورد نیازمند بررسی");
  await page.locator("#finance-transaction-form [data-receipt-field=date] [data-receipt-confidence]").click();
  await expect(page.locator("#finance-transaction-form [name=occurred_on]")).toBeFocused();
  await page.locator("#finance-sheet-root .sheet-x").click();

  // Intentionally never answer either model request. The client watchdog must
  // abort both attempts and replace the waiting screen with actionable timeout UI.
  await page.route(/\\/api\\/finance\\/receipts\\/scan$/, async () => new Promise(() => {}));
  await page.locator('[data-action="scan-receipt"]').click();
  await expect(page.getByTestId("finance-receipt-options")).toBeVisible();
  await page.locator("#finance-receipt-gallery").setInputFiles(image);
  await expect(page.locator(".finance-receipt-wait")).toContainText("تلاش دوباره", { timeout: 45000 });
  await expect(page.locator(".finance-receipt-wait")).toContainText("ثبت دستی");
  await expect(page.locator(".finance-receipt-wait [data-action=copy-receipt-diagnostics]")).toBeVisible();
  await expect(page.locator("#finance-transaction-form, #finance-transfer-form")).toHaveCount(0);
  await expect(page.locator(".finance-receipt-wait")).toContainText("RECEIPT_SCAN_TIMEOUT");
});

test.afterEach(async ({ page }) => {
  if (!page.url().startsWith("http")) return;
  await page.evaluate(async () => {
    const read = async path => {
      const response = await fetch(path, { credentials: "include", cache: "no-store" });
      if (response.status === 401) return null;
      if (!response.ok) throw new Error("Finance actions cleanup read failed: " + path);
      return response.json();
    };
    const [transfers, transactions, categories, accounts] = await Promise.all([
      read("/api/finance/transfers?limit=100"),
      read("/api/finance/transactions?limit=100&offset=0"),
      read("/api/finance/categories?limit=100"),
      read("/api/finance/accounts?limit=100")
    ]);
    if (!transfers || !transactions || !categories || !accounts) return;
    for (const [path, items] of [
      ["/api/finance/transfers/", transfers.items || []],
      ["/api/finance/transactions/", transactions.items || []],
      ["/api/finance/categories/", categories.items || []],
      ["/api/finance/accounts/", accounts.items || []]
    ]) {
      for (const item of items) {
        const response = await fetch(path + encodeURIComponent(item.id), { method: "DELETE", credentials: "include" });
        if (!response.ok && response.status !== 404) throw new Error("Finance actions cleanup failed: " + path);
      }
    }
    const cleanup = await fetch("/api/auth/security", {
      method: "POST", credentials: "include", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "test-cleanup" })
    });
    const body = await cleanup.json().catch(() => ({}));
    if (!cleanup.ok || body.success !== true) throw new Error("Finance actions test-user cleanup failed");
    const session = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
    if (session.status !== 401) throw new Error("Finance actions test session still exists");
  });
});

// Transfer receipt review UI is exercised in the receipt scan test.

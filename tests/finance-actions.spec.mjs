import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const guard = () => ({ website: "", startedAt: Date.now() - 4000 });
const regional = {
  country: "US", language: "en", currency: "USD", currency_unit: "standard",
  calendar: "gregory", timezone: "America/New_York", week_start: 1,
  date_locale: "en", number_locale: "en", numbering_system: "latn"
};

test("finance action sheets handle no-account, expense, income, transfer and validation", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  const email = "finance-actions-" + randomUUID() + "@example.test";
  const password = "SecurePass123";
  const registration = await page.evaluate(async data => {
    const response = await fetch("/api/auth/register", {
      method: "POST", headers: { "content-type": "application/json" },
      credentials: "include", body: JSON.stringify(data)
    });
    return { status: response.status, body: await response.json() };
  }, { ...guard(), ...regional, email, name: "Finance Actions", password, confirm: password, account_type: "personal" });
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
  await expect(page.locator("#homa-personal-shadow-host")).toBeVisible();
  await expect(page.getByTestId("finance-action-pay")).toBeVisible();
  await page.evaluate(async () => { await window.HomaI18n.apply("en"); });

  for (const action of ["finance-action-pay", "finance-action-receive", "finance-action-more", "finance-action-new-transaction"]) {
    await page.getByTestId(action).click();
    await expect(page.getByTestId("finance-account-sheet")).toBeVisible();
    await expect(page.locator("#finance-account-form")).toBeVisible();
    await page.getByTestId("finance-account-sheet").locator("[data-action=close-sheet]").click();
  }
  await expect(page.getByTestId("finance-first-transaction")).toHaveCount(1);

  await page.getByTestId("finance-action-pay").click();
  await page.locator("#finance-account-form input[name=name]").fill("Action wallet");
  await page.locator("#finance-account-form input[name=currency]").fill("USD");
  await page.locator("#finance-account-form input[name=opening]").fill("1000");
  await page.locator("#finance-account-form [data-form-submit]").click();
  await expect(page.getByTestId("finance-account-sheet")).toHaveCount(0);
  const accountId = await page.evaluate(async () => {
    const response = await fetch("/api/finance/accounts?limit=100", { cache: "no-store" });
    return (await response.json()).items.find(item => item.name === "Action wallet")?.id;
  });
  expect(accountId).toBeTruthy();

  await page.getByTestId("finance-action-pay").click();
  await expect(page.getByTestId("finance-transaction-form")).toBeVisible();
  await page.getByTestId("transaction-submit").click();
  await expect(page.locator('#finance-transaction-form [data-error-for="amount"]')).not.toBeEmpty();
  await page.getByTestId("transaction-amount").fill("25.00");
  await page.getByTestId("transaction-submit").click();
  await expect(page.getByTestId("finance-transaction-form")).toHaveCount(0);
  await expect.poll(async () => page.evaluate(async id => {
    const response = await fetch("/api/finance/accounts/" + encodeURIComponent(id), { cache: "no-store" });
    return (await response.json()).item.balance_minor;
  }, accountId)).toBe(97500);
  await expect(page.getByTestId("finance-notifications").locator(".finance-unread-dot")).toHaveText("1");
  await page.getByTestId("finance-notifications").click();
  await expect(page.getByTestId("finance-notifications-sheet")).toContainText(/New transaction|تراکنش جدید/);
  const readState = await page.evaluate(async () => (await (await fetch("/api/finance/notifications?limit=100", { credentials: "include" })).json()).unreadCount);
  expect(readState).toBe(0);
  await page.locator(".finance-notifications-sheet .sheet-x").click();

  await page.getByTestId("finance-action-receive").click();
  await expect(page.getByTestId("finance-transaction-form")).toBeVisible();
  await expect(page.locator("#finance-transaction-form input[name=kind]")).toHaveValue("income");
  await page.getByTestId("transaction-amount").fill("10.00");
  await page.getByTestId("transaction-submit").click();
  await expect(page.getByTestId("finance-transaction-form")).toHaveCount(0);
  await expect.poll(async () => page.evaluate(async id => {
    const response = await fetch("/api/finance/accounts/" + encodeURIComponent(id), { cache: "no-store" });
    return (await response.json()).item.balance_minor;
  }, accountId)).toBe(98500);

  await page.getByTestId("finance-action-more").click();
  const moreSheet = page.getByTestId("finance-more-sheet");
  await expect(moreSheet).toBeVisible();
  await expect(moreSheet.locator(".finance-more-actions button")).toHaveCount(2);
  await expect(moreSheet).not.toContainText(/Activity|Insights/);
  const reportDownload = page.waitForEvent("download");
  await page.getByTestId("more-export-report").click();
  const downloadedReport = await reportDownload;
  expect(downloadedReport.suggestedFilename()).toMatch(/\.csv$/i);
  const reportStream = await downloadedReport.createReadStream();
  const reportChunks = [];
  for await (const chunk of reportStream) reportChunks.push(chunk);
  const reportCsv = Buffer.concat(reportChunks).toString("utf8");
  expect(reportCsv.charCodeAt(0)).toBe(0xfeff);
  expect(reportCsv).toContain("نوع");
  await moreSheet.locator(".sheet-x").click();
  await page.getByTestId("finance-tab-home").click();
  const homeScrollLayout = await page.evaluate(() => {
    const shadow = document.querySelector("#homa-personal-shadow-host")?.shadowRoot;
    const sheet = shadow?.querySelector(".finance-home-transactions");
    const content = sheet?.querySelector(".finance-activity-content");
    const shell = shadow?.querySelector(".home-shell");
    return {
      documentOverflowY: getComputedStyle(document.documentElement).overflowY,
      sheetHeight: sheet?.getBoundingClientRect().height || 0,
      contentOverflowY: content ? getComputedStyle(content).overflowY : "",
      rootPaddingBottom: shell ? parseFloat(getComputedStyle(shell).paddingBottom) || 0 : 0
    };
  });
  expect(homeScrollLayout.documentOverflowY).toBe("auto");
  expect(homeScrollLayout.sheetHeight).toBeGreaterThan(0);
  expect(homeScrollLayout.contentOverflowY).toBe("auto");
  expect(homeScrollLayout.rootPaddingBottom).toBeGreaterThanOrEqual(80);

  await page.getByTestId("finance-action-more").click();
  await page.getByTestId("more-manage-accounts").click();
  await expect(page.getByTestId("finance-tab-accounts")).toHaveClass(/active/);
  await page.locator("#finance-account-form input[name=name]").fill("Destination wallet");
  await page.locator("#finance-account-form input[name=currency]").fill("USD");
  await page.locator("#finance-account-form input[name=opening]").fill("0");
  await page.locator("#finance-account-form [data-form-submit]").click();
  await expect(page.locator(".finance-account-card").filter({ hasText: "Destination wallet" })).toBeVisible();
  const destinationId = await page.evaluate(async () => {
    const response = await fetch("/api/finance/accounts?limit=100", { cache: "no-store" });
    return (await response.json()).items.find(item => item.name === "Destination wallet")?.id;
  });
  expect(destinationId).toBeTruthy();

  await page.getByTestId("finance-tab-home").click();
  await page.getByTestId("finance-action-new-transaction").click();
  await expect(page.locator(".finance-quick-sheet button[data-action]")).toHaveCount(5);
  await page.locator(".finance-quick-sheet [data-action=transfer]").click();
  await expect(page.getByTestId("finance-transfer-form")).toBeVisible();
  const transferForm = page.locator("#finance-sheet-root #finance-transfer-form");
  await expect(page.locator(".finance-transfer-sheet .finance-form-help")).toHaveCount(1);
  const transferLayout = await transferForm.evaluate(form => {
    const date = form.querySelector('input[name="occurred_on"]');
    const submit = form.querySelector("[data-form-submit]");
    const fields = form.querySelector(".finance-transaction-fields");
    const dateBox = date.getBoundingClientRect(), submitBox = submit.getBoundingClientRect(), fieldsBox = fields.getBoundingClientRect();
    return { dateOverlapsSubmit: dateBox.bottom > submitBox.top && dateBox.top < submitBox.bottom, submitAfterScrollArea: submitBox.top >= fieldsBox.bottom - 1, submitHeight: submitBox.height };
  });
  expect(transferLayout.dateOverlapsSubmit).toBe(false);
  expect(transferLayout.submitAfterScrollArea).toBe(true);
  expect(transferLayout.submitHeight).toBeGreaterThanOrEqual(48);
  const fromSelect = transferForm.getByTestId("transfer-from"), toSelect = transferForm.getByTestId("transfer-to");
  await fromSelect.selectOption(accountId);
  await toSelect.selectOption(accountId);
  await expect(fromSelect).toHaveValue(accountId);
  await expect(toSelect).toHaveValue(accountId);
  await page.getByTestId("transfer-amount").fill("5.00");
  await page.getByTestId("transfer-submit").click();
  await expect(transferForm.locator('[data-error-for="to_account_id"]')).not.toBeEmpty();

  await toSelect.selectOption(destinationId);
  await expect(fromSelect).toHaveValue(accountId);
  await expect(toSelect).toHaveValue(destinationId);
  const transferRequestId = await transferForm.locator('input[name="request_id"]').inputValue();
  const transferDate = await transferForm.locator('input[name="occurred_on"]').inputValue();
  await page.getByTestId("transfer-submit").click();
  await expect(page.getByTestId("finance-transfer-form")).toHaveCount(0);
  const replay = await page.evaluate(async payload => {
    const response = await fetch("/api/finance/transfers", { method: "POST", headers: { "content-type": "application/json" }, credentials: "include", body: JSON.stringify(payload) });
    return { status: response.status, body: await response.json() };
  }, { from_account_id: accountId, to_account_id: destinationId, amount_minor: 500, occurred_on: transferDate, note: "", request_id: transferRequestId });
  expect(replay.status).toBe(200); expect(replay.body.replayed).toBe(true);
  const transferCount = await page.evaluate(async () => (await (await fetch("/api/finance/transfers?limit=100")).json()).items.length);
  expect(transferCount).toBe(1);
  const balances = await page.evaluate(async ids => {
    const response = await fetch("/api/finance/accounts?limit=100", { cache: "no-store" });
    const items = (await response.json()).items;
    return ids.map(id => items.find(item => item.id === id)?.balance_minor);
  }, [accountId, destinationId]);
  expect(balances).toEqual([98000, 500]);
  await page.getByTestId("finance-tab-activity").click();
  await expect(page.locator(".finance-transfer-row")).toContainText("Action wallet");
  await expect(page.locator(".finance-transfer-row")).toContainText("Destination wallet");
  await page.locator(".finance-transfer-row [data-action=edit-transfer]").click();
  await expect(page.getByTestId("finance-transfer-form")).toBeVisible();
  await page.getByTestId("transfer-amount").fill("6.00");
  await page.getByTestId("transfer-submit").click();
  await expect(page.getByTestId("finance-transfer-form")).toHaveCount(0);
  const editedBalances = await page.evaluate(async ids => { const items=(await (await fetch("/api/finance/accounts?limit=100",{cache:"no-store"})).json()).items; return ids.map(id=>items.find(item=>item.id===id)?.balance_minor); }, [accountId,destinationId]);
  expect(editedBalances).toEqual([97900,600]);
  await page.getByTestId("finance-tab-activity").click();
  page.once("dialog", dialog => dialog.accept());
  await page.locator(".finance-transfer-row [data-action=delete-transfer]").click();
  await expect.poll(async()=>page.evaluate(async ids=>{const items=(await (await fetch("/api/finance/accounts?limit=100",{cache:"no-store"})).json()).items;return ids.map(id=>items.find(item=>item.id===id)?.balance_minor)},[accountId,destinationId])).toEqual([98500,0]);
});


test("receipt scanner routes multilingual income expense and transfer into the correct forms", async ({ page }) => {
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
  await page.reload();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  const scenarios = ["expense", "income", "transfer"];
  let scenarioIndex = 0;
  await page.route(/\/api\/finance\/receipts\/scan$/, async route => {
    const scenario = scenarios[scenarioIndex++] || "expense";
    const field = (value, evidence = "", confidence = "high") => ({ value, evidence, confidence });
    const fields = {
      direction: field(scenario, scenario === "transfer" ? "bank transfer" : scenario === "income" ? "deposit received" : "purchase payment"),
      currency: field("EUR", "€"),
      amount: field("100.50", "Total: 100,50 €"),
      date: field("2024-10-14", "Date: October 14, 2024"),
      date_raw: field("October 14, 2024", "Date: October 14, 2024"),
      date_calendar: field("gregorian", "Date: October 14, 2024"),
      merchant: field("Example Store", "Example Store"),
      from_bank: field(scenario === "transfer" ? "Bank Alpha" : null, "Source bank"),
      to_bank: field(scenario === "transfer" ? "Bank Beta" : null, "Destination bank"),
      amount_words: field("one hundred euros and fifty cents", "Amount in words"),
      language: field("en", "English"),
      receipt_text: field("Total: 100,50 €\\nDate: October 14, 2024\\nExample Store", "full receipt")
    };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, is_receipt: true, model: "test-fixture", fields, timings_ms: {}, processing_ms: 5 }) });
  });
  await page.route(/\/api\/finance\/receipts$/, async route => {
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ receipt: { id: randomUUID() } }) });
  });
  const image = { name: "receipt.png", mimeType: "image/png", buffer: Buffer.from("test-image") };
  const scan = async kind => {
    await page.locator('[data-action="scan-receipt"]').click();
    await expect(page.getByTestId("finance-receipt-options")).toBeVisible();
    await page.locator("#finance-receipt-gallery").setInputFiles(image);
    await page.waitForFunction(() => { const field = document.querySelector("#finance-transaction-form [name=amount], #finance-transfer-form [name=amount]"); return field?.value === "100.50"; });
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
  await expect(page.locator("#finance-transfer-form [name=note]")).toHaveValue(/Bank Alpha|Source bank/);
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

import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const regional = {
  country: "IR", language: "fa", currency: "IRR", currency_unit: "IRT",
  calendar: "persian", timezone: "Asia/Tehran", week_start: 6,
  date_locale: "fa", number_locale: "fa", numbering_system: "arabext"
};

async function enterFinance(page) {
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  const email = "finance-responsive-" + randomUUID() + "@example.test";
  const password = "SecurePass123";
  const registration = await page.evaluate(async ({ email, password, regional }) => {
    const response = await fetch("/api/auth/register", {
      method: "POST", credentials: "include", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...regional, email, name: "Responsive Finance", password, confirm: password,
        account_type: "personal", website: "", startedAt: Date.now() - 4000 })
    });
    return { status: response.status, body: await response.json() };
  }, { email, password, regional });
  expect(registration.status).toBe(200);
  const securityStatus = await page.evaluate(async () => {
    const response = await fetch("/api/auth/security", {
      method: "POST", credentials: "include", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "setup", method: "none", account_type: "personal" })
    });
    return response.status;
  });
  expect(securityStatus).toBe(200);
  await page.reload();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  await expect(page.locator("#homa-personal-shadow-host")).toBeVisible();
  await expect(page.locator("#finance-app-root")).toHaveAttribute("data-ready", "true");
  await expect(page.locator("#homa-personal-shadow-host .homa-personal-home")).toBeVisible();
}

async function simulateKeyboardViewport(page, submit) {
  await page.evaluate(() => {
    document.documentElement.style.setProperty("--finance-visual-height", "420px");
    document.documentElement.style.setProperty("--finance-keyboard-inset", "320px");
  });
  await submit.scrollIntoViewIfNeeded();
  const rect = await submit.boundingBox();
  expect(rect).not.toBeNull();
  expect(rect.y + rect.height).toBeLessThanOrEqual(420);
  await page.evaluate(() => {
    document.documentElement.style.removeProperty("--finance-visual-height");
    document.documentElement.style.removeProperty("--finance-keyboard-inset");
  });
}

test("360x740 finance scrolling, visible form actions, account card and Persian calendar", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await enterFinance(page);
  const home = page.locator("#homa-personal-shadow-host");
  const formatted = await page.evaluate(() => window.HomaRegional.formatDate("2026-12-12", {
    language: "fa-IR", date_locale: "fa-IR", calendar: "persian",
    timezone: "Asia/Tehran", numbering_system: "arabext"
  }));
  expect(formatted).toContain("۲۱");
  expect(formatted).toContain("آذر");
  expect(formatted).toContain("۱۴۰۵");
  const homeNav = home.getByTestId("bottom-nav");
  await expect(homeNav).toBeVisible();
  await expect(home.locator(".homa-home-actions button")).toHaveCount(4);

  await home.locator('[data-action="expense"]').click();
  const accountSheet = page.getByTestId("finance-account-sheet");
  await expect(accountSheet).toBeVisible();
  await expect(homeNav).toBeHidden();
  const accountSubmit = page.locator("#finance-account-form [data-form-submit]");
  await expect(accountSubmit).toBeVisible();
  await expect(accountSubmit).toBeInViewport();
  await simulateKeyboardViewport(page, accountSubmit);
  await page.locator('#finance-account-form input[name="name"]').fill("NOVYRA Tam");
  await page.locator('#finance-account-form input[name="currency"]').fill("IRR");
  await page.locator('#finance-account-form input[name="opening"]').fill("20000");
  await accountSubmit.click();
  await expect(accountSheet).toHaveCount(0);
  const account = await page.evaluate(async () => {
    const response = await fetch("/api/finance/accounts?limit=100", { credentials: "include", cache: "no-store" });
    return (await response.json()).items.find(item => item.name === "NOVYRA Tam") || null;
  });
  expect(account).not.toBeNull();
  expect(account.currency).toBe("IRR");
  await expect(home.locator(".homa-home-balance")).toBeVisible();

  const initialBalance = account.balance_minor;
  await home.locator('[data-action="expense"]').click();
  const expenseForm = page.locator("#finance-transaction-form");
  await expect(expenseForm).toBeVisible();
  await expect(expenseForm.locator("[data-amount-currency]")).toHaveText("تومان");
  const expenseSubmit = page.getByTestId("transaction-submit");
  await expect(expenseSubmit).toBeVisible();
  await expect(expenseSubmit).toBeInViewport();
  await simulateKeyboardViewport(page, expenseSubmit);
  await page.getByTestId("transaction-amount").fill("10000");
  await expenseSubmit.click();
  await expect(expenseForm).toHaveCount(0);
  const afterExpense = await page.evaluate(async id => {
    const response = await fetch("/api/finance/accounts?limit=100", { credentials: "include", cache: "no-store" });
    return (await response.json()).items.find(item => item.id === id)?.balance_minor;
  }, account.id);
  expect(afterExpense).toBe(initialBalance - 100000);

  await home.locator('[data-action="income"]').click();
  const incomeForm = page.locator("#finance-transaction-form");
  await expect(incomeForm).toBeVisible();
  const incomeSubmit = page.getByTestId("transaction-submit");
  await expect(incomeSubmit).toBeVisible();
  await expect(incomeSubmit).toBeInViewport();
  await simulateKeyboardViewport(page, incomeSubmit);
  await page.getByTestId("transaction-amount").fill("5000");
  await incomeSubmit.click();
  await expect(incomeForm).toHaveCount(0);
  await expect(homeNav).toBeVisible();
  const afterIncome = await page.evaluate(async id => {
    const response = await fetch("/api/finance/accounts/" + encodeURIComponent(id), { credentials: "include", cache: "no-store" });
    return (await response.json()).item.balance_minor;
  }, account.id);
  expect(afterIncome).toBe(afterExpense + 50000);

  for (let i = 0; i < 30; i++) {
    const status = await page.evaluate(async ({ accountId, i }) => {
      const response = await fetch("/api/finance/transactions", {
        method: "POST", credentials: "include", headers: { "content-type": "application/json" },
        body: JSON.stringify({ account_id: accountId, kind: i % 2 ? "income" : "expense",
          amount_minor: 100 + i, occurred_on: "2026-12-12", note: "scroll row " + i, source: "manual" })
      });
      return response.status;
    }, { accountId: account.id, i });
    expect(status).toBe(201);
  }
  await page.evaluate(() => window.HomaFinance.refresh());

  const homeGeometry = await home.evaluate(host => {
    const root = host.shadowRoot;
    const rect = selector => root.querySelector(selector).getBoundingClientRect();
    const nav = rect(".homa-personal-nav");
    const assistant = rect(".homa-home-assistant");
    const actions = rect(".homa-home-actions");
    return {
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      actionsBottom: actions.bottom,
      assistantTop: assistant.top,
      assistantBottom: assistant.bottom,
      navTop: nav.top,
      navPosition: getComputedStyle(root.querySelector(".homa-personal-nav")).position
    };
  });
  expect(homeGeometry.scrollWidth).toBeLessThanOrEqual(homeGeometry.width);
  expect(homeGeometry.actionsBottom).toBeLessThanOrEqual(homeGeometry.assistantTop);
  expect(homeGeometry.navPosition).toBe("fixed");
  expect(homeGeometry.assistantBottom).toBeLessThanOrEqual(homeGeometry.navTop);

  await home.getByTestId("finance-tab-activity").click();
  const activity = page.getByTestId("finance-transactions-sheet");
  await expect(activity).toBeVisible();
  await expect(page.getByTestId("finance-transaction-row")).toHaveCount(20);
  await page.getByTestId("finance-load-more").click();
  await expect(page.getByTestId("finance-transaction-row")).toHaveCount(32);
  await page.locator("[data-action=toggle-filters]").click();
  const activityBody = activity.locator(".finance-activity-content");
  const metrics = await activityBody.evaluate(el => ({
    height: el.clientHeight, scrollHeight: el.scrollHeight, overflowY: getComputedStyle(el).overflowY
  }));
  expect(metrics.overflowY).toMatch(/auto|scroll/);
  expect(metrics.scrollHeight).toBeGreaterThan(metrics.height);
  await activityBody.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect.poll(() => activityBody.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await page.locator("#finance-filter-type").selectOption("expense");
  await expect(page.locator("#finance-filter-type")).toHaveValue("expense");
  await expect(page.getByTestId("finance-transaction-row")).toHaveCount(16);
  await page.locator("#finance-filter-type").selectOption("income");
  await expect(page.getByTestId("finance-transaction-row")).toHaveCount(16);
  await page.locator("#finance-filter-type").selectOption("all");
  await expect(page.getByTestId("finance-transaction-row")).toHaveCount(32);
  await expect(page.getByTestId("finance-transaction-row").first()).toContainText("۲۱ آذر ۱۴۰۵");

  for (const viewport of [{ width: 360, height: 740 }, { width: 390, height: 844 }, { width: 412, height: 915 }]) {
    await page.setViewportSize(viewport);
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth
    }));
    expect(dimensions.scrollWidth, JSON.stringify(viewport) + " no horizontal overflow").toBeLessThanOrEqual(dimensions.width);
    await expect(page.getByTestId("bottom-nav")).toBeVisible();
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const finalLastRow = await page.getByTestId("finance-transaction-row").last().boundingBox();
  const finalNav = await page.getByTestId("bottom-nav").boundingBox();
  expect(finalLastRow).not.toBeNull();
  expect(finalNav).not.toBeNull();
  expect(finalLastRow.y + finalLastRow.height).toBeLessThanOrEqual(finalNav.y + 1);
});

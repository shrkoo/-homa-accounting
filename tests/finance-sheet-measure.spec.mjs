import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const guard = () => ({ website: "", startedAt: Date.now() - 4000 });
const regional = {
  country: "US", language: "en", currency: "USD", currency_unit: "standard",
  calendar: "gregory", timezone: "America/New_York", week_start: 1,
  date_locale: "en", number_locale: "en", numbering_system: "latn"
};

test("home transaction sheet scrolls internally and keeps bottom navigation clear", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);

  const email = "finance-sheet-measure-" + randomUUID() + "@example.test";
  const password = "SecurePass123";
  const registration = await page.evaluate(async data => {
    const response = await fetch("/api/auth/register", {
      method: "POST", headers: { "content-type": "application/json" },
      credentials: "include", body: JSON.stringify(data)
    });
    return { status: response.status, body: await response.json() };
  }, { ...guard(), ...regional, email, name: "Finance Sheet Measure", password, confirm: password, account_type: "personal" });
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
  await page.evaluate(async () => {
    await window.HomaI18n.apply("en");
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
  });
  await expect(page.locator("#homa-personal-shadow-host")).toBeVisible();
  await page.getByTestId("finance-tab-activity").click();
  await expect(page.locator("#homa-personal-shadow-host")).toBeVisible();
  await expect(page.locator("#finance-app-root")).toBeHidden();
  await expect(page.getByTestId("finance-transactions-sheet")).toBeVisible();
  await expect(page.getByTestId("finance-add-account")).toBeVisible();

  const measure = async (state, viewport) => {
    await page.setViewportSize(viewport);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const result = await page.evaluate(() => {
      const shadow = document.querySelector("#homa-personal-shadow-host")?.shadowRoot;
      const sheet = document.querySelector('[data-testid="finance-transactions-sheet"]') || shadow?.querySelector('[data-testid="finance-transactions-sheet"]');
      const nav = document.querySelector('[data-testid="bottom-nav"]') || shadow?.querySelector('[data-testid="bottom-nav"]');
      if (!sheet || !nav) throw new Error("Finance sheet or bottom navigation is missing");
      const rect = element => {
        const r = element.getBoundingClientRect();
        return {
          top: Number(r.top.toFixed(2)),
          bottom: Number(r.bottom.toFixed(2)),
          height: Number(r.height.toFixed(2)),
          left: Number(r.left.toFixed(2)),
          right: Number(r.right.toFixed(2))
        };
      };
      const describe = element => ({
        tag: element.tagName.toLowerCase(),
        id: element.id || null,
        className: typeof element.className === "string" ? element.className : null,
        testId: element.getAttribute("data-testid"),
        text: (element.innerText || element.getAttribute("aria-label") || "").trim().slice(0, 180),
        ...rect(element)
      });
      const descendants = root => {
        if (!root) return [];
        const result = [];
        const visit = element => {
          result.push(describe(element));
          for (const child of element.children) visit(child);
        };
        visit(root);
        return result;
      };
      const empty = sheet.querySelector(".finance-empty");
      const emptyElements = descendants(empty);
      const emptyRect = empty ? empty.getBoundingClientRect() : null;
      const navRect = nav.getBoundingClientRect();
      const overlapsNav = r => !!r && r.right > navRect.left && r.left < navRect.right && r.bottom > navRect.top && r.top < navRect.bottom;
      const emptyClippedBySheet = !!emptyRect && (
        emptyRect.top < sheet.getBoundingClientRect().top - 1 ||
        emptyRect.bottom > sheet.getBoundingClientRect().bottom + 1 ||
        emptyElements.some(item => item.top < sheet.getBoundingClientRect().top - 1 || item.bottom > sheet.getBoundingClientRect().bottom + 1)
      );
      const addButton = sheet.querySelector('[data-testid="finance-add-account"]');
      return {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        sheet: {
          ...describe(sheet),
          scrollHeight: sheet.scrollHeight,
          clientHeight: sheet.clientHeight,
          scrollDifference: sheet.scrollHeight - sheet.clientHeight,
          directChildren: Array.from(sheet.children, describe)
        },
        emptyState: empty ? {
          ...describe(empty),
          elements: emptyElements,
          addAccountButton: addButton ? describe(addButton) : null
        } : null,
        nav: describe(nav),
        emptyClippedBySheet,
        emptyBehindNav: !!emptyRect && (overlapsNav(emptyRect) || overlapsNav(addButton?.getBoundingClientRect()))
      };
    });
    const attachmentName = "sheet-measure-" + state + "-" + viewport.width + "x" + viewport.height + ".json";
    const json = JSON.stringify(result, null, 2);
    const outputPath = testInfo.outputPath(attachmentName);
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, json, "utf8");
    await testInfo.attach(attachmentName, { path: outputPath, contentType: "application/json" });
    console.log("FINANCE_SHEET_MEASURE " + state + " " + viewport.width + "x" + viewport.height + " " + JSON.stringify(result));
    testInfo.annotations.push({
      type: "sheet-measure",
      description: state + " " + viewport.width + "x" + viewport.height + ": " + JSON.stringify(result)
    });
  };

  const viewports = [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 412, height: 915 }
  ];

  for (const viewport of viewports) await measure("empty", viewport);

  const populated = await page.evaluate(async () => {
    const categoriesResponse = await fetch("/api/finance/categories?limit=100", { credentials: "include", cache: "no-store" });
    if (!categoriesResponse.ok) throw new Error("Could not load categories for diagnostic transactions");
    const categories = (await categoriesResponse.json()).items;
    const category = categories.find(item => item.kind === "expense");
    if (!category) throw new Error("No expense category is available for diagnostic transactions");

    const accountResponse = await fetch("/api/finance/accounts", {
      method: "POST", credentials: "include", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Measurement wallet", account_type: "cash", currency: "USD", opening_balance_minor: 0 })
    });
    if (accountResponse.status !== 201) throw new Error("Could not create diagnostic account: " + accountResponse.status);
    const account = (await accountResponse.json()).item;
    const occurred_on = new Date().toISOString().slice(0, 10);
    for (let index = 0; index < 30; index++) {
      const response = await fetch("/api/finance/transactions", {
        method: "POST", credentials: "include", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          account_id: account.id, category_id: category.id, kind: "expense",
          amount_minor: (index + 1) * 125, occurred_on, note: "Measurement transaction " + (index + 1), source: "manual"
        })
      });
      if (response.status !== 201) throw new Error("Could not create diagnostic transaction " + (index + 1) + ": " + response.status);
    }
    return { accountId: account.id, transactionCount: 30 };
  });
  expect(populated.transactionCount).toBe(30);

  await page.reload();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);
  await page.evaluate(async () => {
    await window.HomaI18n.apply("en");
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
  });
  await expect(page.locator("#homa-personal-shadow-host")).toBeVisible();
  await page.getByTestId("finance-tab-activity").click();
  await expect(page.locator("#homa-personal-shadow-host")).toBeVisible();
  await expect(page.locator("#finance-app-root")).toBeHidden();
  await expect(page.getByTestId("finance-transaction-row").first()).toBeVisible();

  for (const viewport of viewports) await measure("transactions", viewport);

  const sheet = page.getByTestId("finance-transactions-sheet");
  const pageMetrics = await page.evaluate(() => ({
    documentHeight: document.documentElement.scrollHeight,
    viewportHeight: window.innerHeight,
    rootPaddingBottom: parseFloat(getComputedStyle(document.querySelector("#homa-personal-shadow-host").shadowRoot.querySelector(".home-shell")).paddingBottom)
  }));
  expect(pageMetrics.documentHeight).toBeGreaterThan(pageMetrics.viewportHeight);
  expect(pageMetrics.rootPaddingBottom).toBeGreaterThanOrEqual(72);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const lastRow = page.getByTestId("finance-transaction-row").last();
  await expect(lastRow).toBeVisible();
  const [lastBox, navBox] = await Promise.all([lastRow.boundingBox(), page.getByTestId("bottom-nav").boundingBox()]);
  expect(lastBox).not.toBeNull(); expect(navBox).not.toBeNull();
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(navBox.y + 1);
});

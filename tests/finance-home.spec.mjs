import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const regional = {
  country: "IR", language: "fa", currency: "IRR", currency_unit: "IRT",
  calendar: "persian", timezone: "Asia/Tehran", week_start: 6,
  date_locale: "fa", number_locale: "fa", numbering_system: "arabext"
};
const guard = () => ({ website: "", startedAt: Date.now() - 4000 });
const iso = date => date.toISOString().slice(0, 10);
const expectCommaDecimalContract = async page => expect(await page.evaluate(() => { const content = [document.body.innerText, ...Array.from(document.querySelectorAll("*"), el => el.shadowRoot?.textContent || "")].join("\n"); return content.includes("\u066c"); })).toBe(false);

test("Iran home uses real 30-day balances, Toman formatting, monthly comparisons and editable full dates", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 360, height: 800 });
  const pageErrors = [];
  const balanceHistoryRequests = [];
  page.on("request", request => {
    if (request.url().includes("/api/finance/balance-history")) {
      const url = new URL(request.url());
      balanceHistoryRequests.push({ from:url.searchParams.get("from"), to:url.searchParams.get("to") });
    }
  });
  page.on("pageerror", error => pageErrors.push(String(error?.stack || error?.message || error)));
  // Respect the 360/390/430 viewports configured by Playwright.
  await page.goto("/");
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true);

  const email = "finance-home-" + randomUUID() + "@example.test";
  const password = "SecurePass123";
  const registration = await page.evaluate(async data => {
    const response = await fetch("/api/auth/register", {
      method: "POST", credentials: "include",
      headers: { "content-type": "application/json" }, body: JSON.stringify(data)
    });
    return { status: response.status, body: await response.json() };
  }, { ...guard(), ...regional, email, name: "Finance Home", password, confirm: password, account_type: "personal" });
  expect(registration.status).toBe(200);

  const security = await page.evaluate(async () => {
    const response = await fetch("/api/auth/security", {
      method: "POST", credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "setup", method: "none", account_type: "personal" })
    });
    return response.status;
  });
  expect(security).toBe(200);
  const securityState = await page.evaluate(async () => {
    const response = await fetch("/api/auth/security", { credentials: "include" });
    return { status: response.status, body: await response.json() };
  });
  expect(securityState.status).toBe(200);
  expect(securityState.body.configured).toBe(true);

  const dates = await page.evaluate(() => {
    const today = new Date();
    const monthKey = date => new Intl.DateTimeFormat("en-US-u-ca-persian", {
      calendar: "persian", year: "numeric", month: "numeric", timeZone: "UTC"
    }).format(date);
    const currentKey = monthKey(today);
    const previous = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    do { previous.setUTCDate(previous.getUTCDate() - 1); } while (monthKey(previous) === currentKey);
    return { today: today.toISOString().slice(0, 10), previous: previous.toISOString().slice(0, 10) };
  });

  const created = await page.evaluate(async ({ dates }) => {
    const accountResponse = await fetch("/api/finance/accounts", {
      method: "POST", credentials: "include", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "کیف پول آزمایشی", account_type: "cash", currency: "IRR", opening_balance_minor: 25000 })
    });
    const accountData = await accountResponse.json();
    if (!accountResponse.ok) return { status: accountResponse.status, body: accountData };
    const accountId = accountData.item.id;
    const results = [];
    const currencyAccounts = [];
    for (const [name, currency, opening_balance_minor] of [["حساب یورویی آزمایشی", "EUR", 123456], ["حساب دلاری آزمایشی", "USD", 78900], ["حساب تومانی واقعی آزمایشی", "IRT", 5000]]) {
      const response = await fetch("/api/finance/accounts", {
        method: "POST", credentials: "include", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, account_type: "bank", currency, opening_balance_minor })
      });
      currencyAccounts.push({ status: response.status, body: await response.json() });
    }
    return { status: accountResponse.status, account: accountData.item, results, currencyAccounts };
  }, { dates });
  expect(created.status).toBe(201);
  expect(created.results.every(item => item.status === 201)).toBe(true);
  expect(created.currencyAccounts.every(item => item.status === 201)).toBe(true);
  await page.evaluate(id => localStorage.setItem("homa-finance-selected-account", id), created.account.id);

  await page.reload();
  await page.waitForFunction(() => window.HomaReady === true && window.HomaRegionalReady === true && document.body.dataset.appState === "app" && !!document.querySelector("#homa-personal-shadow-host"), null, { timeout: 15000 });
  const mountDebug = await page.evaluate(() => ({
    state: document.body.dataset.appState,
    rootReady: document.querySelector("#finance-app-root")?.dataset.ready || null,
    rootParent: document.querySelector("#finance-app-root")?.parentElement?.className || null,
    hostExists: !!document.querySelector("#homa-personal-shadow-host"),
    mountAvailable: typeof window.HomaFinance?.mount,
    regionalCountry: window.HomaRegional?.preferences?.country || null
  }));
  expect(mountDebug.hostExists, JSON.stringify({ mountDebug, pageErrors })).toBe(true);
  const home = page.locator("#homa-personal-shadow-host");
  const openActivityFilters = async () => {
    const toggle = page.getByTestId("finance-transactions-filter");
    if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
    await expect(page.getByTestId("finance-transactions-filters")).toHaveClass(/is-expanded/);
  };
  await expect(home).toBeVisible();
  await expect(home.locator('[data-testid="home-skeleton"]')).toHaveCount(0);
  await expect(home.locator(".homa-personal-home")).toBeVisible();
  // The home can mount before the multi-currency account list finishes hydrating.
  // Wait for the data-backed layout nodes before reading their computed geometry.
  await expect(home.locator(".homa-home-currency-breakdown")).toBeVisible();
  await expect(home.locator(".homa-home-change")).toBeVisible();
  const homeDesign = await home.evaluate(host => {
    const root = host.shadowRoot;
    const element = selector => {
      const found = root.querySelector(selector);
      if (!found) throw new Error("Missing Shadow Home layout element: " + selector);
      return found;
    };
    const style = selector => getComputedStyle(element(selector));
    const rect = selector => element(selector).getBoundingClientRect();
    return {
      direction: style(".homa-personal-home").direction,
      titleFont: style(".homa-home-intro h1").fontSize,
      balanceRadius: style(".homa-home-balance").borderTopLeftRadius,
      amountFont: style(".homa-home-balance-amount").fontSize,
      monthlyFont: style(".homa-home-stat>b").fontSize,
      actionFont: style(".homa-home-actions button>span:last-child").fontSize,
      taglineFont: style(".homa-home-tagline").fontSize,
      navLabelFont: style(".homa-personal-nav button").fontSize,
      avatar: rect(".homa-home-avatar"),
      header: rect(".homa-home-header"),
      feather: Boolean(root.querySelector(".homa-home-feather")),
      background: style(".home-shell").backgroundImage,
      breakdown: rect(".homa-home-currency-breakdown"),
      balance: rect(".homa-home-balance"),
      amount: rect(".homa-home-balance-amount"),
      change: rect(".homa-home-change"),
      breakdownZ: style(".homa-home-currency-breakdown").zIndex
    };
  });
  expect(homeDesign.direction).toBe("rtl");
  expect(homeDesign.titleFont).toBe("30px");
  expect(homeDesign.balanceRadius).toBe("28px");
  expect(homeDesign.amountFont).toBe("28px");
  expect(homeDesign.monthlyFont).toBe("18px");
  expect(homeDesign.actionFont).toBe("14px");
  expect(homeDesign.taglineFont).toBe("12px");
  expect(homeDesign.navLabelFont).toBe("11px");
  expect(homeDesign.avatar.width).toBe(44);
  expect(homeDesign.avatar.height).toBe(44);
  expect(homeDesign.header.height).toBeGreaterThanOrEqual(44);
  expect(homeDesign.feather).toBe(true);
  expect(homeDesign.background).toContain("207, 227, 242");
  expect(homeDesign.breakdown.top).toBeGreaterThan(homeDesign.amount.bottom - 1);
  expect(homeDesign.breakdown.bottom).toBeLessThanOrEqual(homeDesign.balance.bottom + 1);
  expect(homeDesign.breakdownZ).toBe("2");
  expect(homeDesign.breakdown.left).toBeGreaterThanOrEqual(homeDesign.balance.left - 1);
  expect(homeDesign.breakdown.right).toBeLessThanOrEqual(homeDesign.balance.right + 1);
  expect(homeDesign.breakdown.top).toBeGreaterThan(homeDesign.change.bottom - 1);
  const stressLayout = await home.evaluate(host => {
    const root = host.shadowRoot;
    const card = root.querySelector(".homa-home-balance");
    const amount = root.querySelector(".homa-home-balance-amount");
    const breakdown = root.querySelector(".homa-home-currency-breakdown");
    breakdown.replaceChildren();
    const rows = [
      ["USD", "-999999999999999999999999999999999.99"],
      ["EUR", "123456789012345678901234567890.1234"],
      ["IRR", "-999999999999999999999999999999999999"]
    ];
    for (const [code, value] of rows) {
      const item = document.createElement("span");
      const label = document.createElement("b");
      label.textContent = code;
      item.append(label, document.createTextNode(" " + value));
      breakdown.append(item);
    }
    const rect = element => {
      const r = element.getBoundingClientRect();
      return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};
    };
    return {
      card:rect(card),amount:rect(amount),breakdown:rect(breakdown),
      overflow:breakdown.scrollWidth-breakdown.clientWidth,
      rows:[...breakdown.children].map(rect),
      position:getComputedStyle(breakdown).position
    };
  });
  expect(stressLayout.position).toBe("relative");
  expect(stressLayout.breakdown.top).toBeGreaterThan(stressLayout.amount.bottom);
  expect(stressLayout.breakdown.bottom).toBeLessThanOrEqual(stressLayout.card.bottom + 1);
  expect(stressLayout.breakdown.left).toBeGreaterThanOrEqual(stressLayout.card.left - 1);
  expect(stressLayout.breakdown.right).toBeLessThanOrEqual(stressLayout.card.right + 1);
  expect(stressLayout.overflow).toBeLessThanOrEqual(1);
  for (const row of stressLayout.rows) {
    expect(row.left).toBeGreaterThanOrEqual(stressLayout.card.left - 1);
    expect(row.right).toBeLessThanOrEqual(stressLayout.card.right + 1);
  }
  await page.evaluate(async () => { document.documentElement.dir = "ltr"; await window.HomaFinance.refresh(); });
  await expect(home.locator(".homa-personal-home")).toHaveAttribute("dir", "ltr");
  const ltrHeader = await home.evaluate(host => {
    const root = host.shadowRoot;
    return { brand: root.querySelector(".homa-home-brand").getBoundingClientRect(), profile: root.querySelector(".homa-home-profile").getBoundingClientRect() };
  });
  expect(ltrHeader.brand.left).toBeLessThan(ltrHeader.profile.left);
  await page.evaluate(async () => { document.documentElement.dir = "rtl"; await window.HomaFinance.refresh(); });
  await expect(home.locator(".homa-personal-home")).toHaveAttribute("dir", "rtl");
  const rtlHeader = await home.evaluate(host => {
    const root = host.shadowRoot;
    return { brand: root.querySelector(".homa-home-brand").getBoundingClientRect(), profile: root.querySelector(".homa-home-profile").getBoundingClientRect() };
  });
  expect(rtlHeader.brand.left).toBeGreaterThan(rtlHeader.profile.left);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const bottomSafeArea = await home.evaluate(host => {
    const root = host.shadowRoot;
    return { assistantBottom: root.querySelector(".homa-home-assistant").getBoundingClientRect().bottom, navTop: root.querySelector(".homa-personal-nav").getBoundingClientRect().top };
  });
  expect(bottomSafeArea.assistantBottom).toBeLessThanOrEqual(bottomSafeArea.navTop);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('[data-testid="finance-market-section"]')).toHaveCount(0);
  await expect.poll(() => balanceHistoryRequests.length).toBeGreaterThan(0);
  expect(balanceHistoryRequests.some(item => item.from === dates.today.slice(0,8)+"01" && item.to === dates.today)).toBe(true);
  await expect(home.locator(".homa-home-intro h1")).toHaveText("سلام، Finance Home");
  await expect(home.locator(".homa-home-unread")).toHaveCount(0);
  await expect(home.locator(".homa-home-stat .homa-home-change")).toHaveCount(2);
  const initialViewport = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth, homeWidth: document.querySelector("#homa-personal-shadow-host")?.getBoundingClientRect().width || 0 }));
  expect(initialViewport.documentWidth).toBeLessThanOrEqual(initialViewport.width);
  expect(initialViewport.homeWidth).toBeLessThanOrEqual(initialViewport.width);
  const touchTargets = await home.locator(".homa-home-bell,.homa-home-avatar,.homa-home-balance-top button,.homa-home-actions button,.homa-personal-nav button").evaluateAll(nodes => nodes.map(node => ({ selector:node.className || node.getAttribute("data-action") || node.tagName, height:node.getBoundingClientRect().height })));
  expect(touchTargets.every(target => target.height >= 44), JSON.stringify(touchTargets)).toBe(true);
  const emptyChangeTexts = await home.locator(".homa-home-change").allTextContents();
  expect(emptyChangeTexts.filter(value => value.includes("—"))).toHaveLength(2);
  expect(emptyChangeTexts.join(" ")).not.toContain("جدید");
  expect(emptyChangeTexts.join(" ")).not.toMatch(/Infinity|NaN/);
  await home.locator('[data-action="toggle-balance"]').click();
  await expect(home.locator(".homa-home-balance-amount")).toHaveText("••••••");
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.appState === "app" && !!document.querySelector("#homa-personal-shadow-host"));
  await expect(page.locator("#homa-personal-shadow-host [data-testid=home-skeleton]")).toHaveCount(0);
  await expect(page.locator("#homa-personal-shadow-host .homa-home-balance-amount")).toHaveText("••••••");
  await page.locator("#homa-personal-shadow-host [data-action=toggle-balance]").click();
  const addTransactions = async transactions => page.evaluate(async ({ accountId, transactions }) => {
    const results=[];
    for (const transaction of transactions) {
      const response=await fetch("/api/finance/transactions",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({account_id:accountId,...transaction,source:"manual"})});
      results.push({status:response.status,body:await response.json()});
    }
    await window.HomaFinance.refresh();
    return results;
  }, { accountId: created.account.id, transactions });
  const oneMonth = await addTransactions([
    { kind:"expense", amount_minor:15000, occurred_on:dates.today },
    { kind:"income", amount_minor:30000, occurred_on:dates.today }
  ]);
  expect(oneMonth.every(item=>item.status===201)).toBe(true);
  const oneMonthChangeTexts = await home.locator(".homa-home-change").allTextContents();
  expect(oneMonthChangeTexts.filter(value => value.includes("—"))).toHaveLength(2);
  expect(oneMonthChangeTexts.join(" ")).not.toContain("جدید");
  expect(oneMonthChangeTexts.join(" ")).not.toMatch(/Infinity|NaN/);
  const twoMonths = await addTransactions([
    { kind:"expense", amount_minor:10000, occurred_on:dates.previous },
    { kind:"income", amount_minor:20000, occurred_on:dates.previous }
  ]);
  expect(twoMonths.every(item=>item.status===201)).toBe(true);
  await expect(home.locator(".homa-home-balance-amount")).toContainText("تومان");
  await expect(home.locator(".homa-home-balance-amount")).toContainText("۵,۰۰۰");
  await expectCommaDecimalContract(page);
  await expect(home.locator(".homa-home-stat").filter({ hasText: "هزینه این ماه" })).toContainText("تومان");
  await expect(home.locator(".homa-home-stat").filter({ hasText: "درآمد این ماه" })).toContainText("تومان");
  const chartAmountsToman = await home.locator("svg.homa-home-chart path").evaluateAll(paths => paths.map(path => path.getAttribute("d")));
  await page.evaluate(async () => { window.HomaRegional.setPreferences({ ...window.HomaRegional.preferences, currency_unit: "standard" }); await window.HomaFinance.refresh(); });
  await expect(home.locator(".homa-home-balance-amount")).toContainText("﷼");
  await expect(home.locator(".homa-home-balance-amount")).toContainText("۵۰,۰۰۰");
  await expect(home.locator(".homa-home-stat").filter({ hasText: "هزینه این ماه" })).toContainText("﷼");
  await expect(home.locator(".homa-home-stat").filter({ hasText: "درآمد این ماه" })).toContainText("﷼");
  const chartAmountsRial = await home.locator("svg.homa-home-chart path").evaluateAll(paths => paths.map(path => path.getAttribute("d")));
  expect(chartAmountsRial).toEqual(chartAmountsToman);
  await page.evaluate(async () => { window.HomaRegional.setPreferences({ ...window.HomaRegional.preferences, currency_unit: "IRT" }); await window.HomaFinance.refresh(); });
  await expect(home.locator(".homa-home-balance-amount")).toContainText("تومان");
  await expect(home.locator(".homa-home-balance-amount")).toContainText("۵,۰۰۰");
  const currencyBreakdown = home.locator('[data-testid="currency-balance-breakdown"]');
  await expect(currencyBreakdown).toContainText("IRR");
  await expect(currencyBreakdown).toContainText("EUR");
  await expect(currencyBreakdown).toContainText("USD");
  await expect(home.locator(".homa-home-balance-top")).not.toContainText("IRR");
  expect(created.currencyAccounts.find(item => item.body.item.currency === "IRT")?.body.item.opening_balance_minor).toBe(5000);
  await page.getByTestId("finance-tab-accounts").click();
  const realTomanAccount = created.currencyAccounts.find(item => item.body.item.currency === "IRT").body.item;
  const realTomanCard = page.locator(`[data-account-id="${realTomanAccount.id}"]`);
  await expect(realTomanCard).toContainText("تومان");
  await expect(realTomanCard).toContainText("۵,۰۰۰");
  await expect(realTomanCard).not.toContainText("۵۰۰ تومان");
  await page.getByTestId("finance-tab-home").click();

  const expense = home.locator(".homa-home-stat").filter({ hasText: "هزینه این ماه" });
  const income = home.locator(".homa-home-stat").filter({ hasText: "درآمد این ماه" });
  await expect(expense.locator(".homa-home-change")).toContainText("۵۰٪");
  await expect(expense.locator(".homa-home-change")).toHaveClass(/is-negative/);
  await expect(income.locator(".homa-home-change")).toContainText("۵۰٪");
  await expect(income.locator(".homa-home-change")).toHaveClass(/is-positive/);
  expect(await expense.locator(".homa-home-change").evaluate(el => getComputedStyle(el).color)).toBe("rgb(214, 58, 65)");
  expect(await income.locator(".homa-home-change").evaluate(el => getComputedStyle(el).color)).toBe("rgb(26, 143, 94)");

  const chart = home.locator("svg.homa-home-chart");
  await expect(chart).toBeVisible();
  expect(await chart.evaluate(node => getComputedStyle(node).zIndex)).toBe("0");
  await expect(home.locator(".homa-home-assistant")).toContainText("تحلیل دخل و خرج شما");
  await home.locator(".homa-home-assistant").click();
  await expect(page.locator('[data-finance-panel="stats"]')).toBeVisible();
  await page.getByTestId("finance-tab-home").click();
  await home.locator('.homa-home-stat[data-action="home-expense-list"]').click();
  await expect(page.locator('[data-finance-panel="activity"]')).toBeVisible();
  await expect(page.locator("#finance-filter-type")).toHaveValue("expense");
  await page.getByTestId("finance-tab-home").click();
  await home.locator('.homa-home-stat[data-action="home-income-list"]').click();
  await expect(page.locator("#finance-filter-type")).toHaveValue("income");
  await page.getByTestId("finance-tab-home").click();
  await page.getByTestId("finance-tab-stats").click();
  const marketSection = page.getByTestId("finance-market-section");
  await expect(marketSection).toBeVisible();
  for (const symbol of ["USDT", "BTC", "ETH"]) {
    const card = page.getByTestId("finance-market-" + symbol);
    await expect(card).toBeVisible();
    await expect(card).toContainText("منبع");
    await expect(card).toContainText("زمان");
  }
  const financeChart = page.locator('.finance-currency-stats[data-currency="IRR"] .finance-bars');
  await expect(financeChart).toBeVisible();
  await expect(financeChart).toContainText("تومان");
  await expectCommaDecimalContract(page);
  const statBarHeightsToman = await financeChart.locator(".finance-bar-col > span").evaluateAll(nodes => nodes.map(node => node.getAttribute("style")));
  await page.evaluate(async () => { window.HomaRegional.setPreferences({ ...window.HomaRegional.preferences, currency_unit: "standard" }); await window.HomaFinance.refresh(); });
  const financeChartRial = page.locator('.finance-currency-stats[data-currency="IRR"] .finance-bars');
  await expect(financeChartRial).toContainText("﷼");
  const statBarHeightsRial = await financeChartRial.locator(".finance-bar-col > span").evaluateAll(nodes => nodes.map(node => node.getAttribute("style")));
  expect(statBarHeightsRial).toEqual(statBarHeightsToman);
  await page.evaluate(async () => { window.HomaRegional.setPreferences({ ...window.HomaRegional.preferences, currency_unit: "IRT" }); await window.HomaFinance.refresh(); });
  await page.getByTestId("finance-tab-home").click();
  const chartWidth = await chart.evaluate(node => node.getBoundingClientRect().width);
  const cardWidth = await home.locator(".homa-home-balance").evaluate(node => node.getBoundingClientRect().width);
  expect(chartWidth).toBeGreaterThan(cardWidth * 0.60);
  expect(chartWidth).toBeLessThan(cardWidth * 0.75);
  const history = await page.evaluate(async () => {
    const response = await fetch("/api/finance/balance-history?currency=IRR", { credentials: "include" });
    return { status: response.status, body: await response.json() };
  });
  expect(history.status).toBe(200);
  expect(history.body.items).toHaveLength(30);
  expect(history.body.items.at(-1).balance_minor).toBe(50000);

  await home.locator('[data-action="expense"]').click();
  const form = page.locator("#finance-transaction-form");
  await expect(form).toBeVisible();
  const dateInput = form.locator('[name="occurred_on"]');
  await expect(dateInput).toHaveValue(dates.today);
  await expect(form.locator("[data-date-readable]")).toBeVisible();
  await dateInput.fill(dates.previous);
  await expect(form.locator("[data-date-readable]")).not.toContainText(dates.today);
  await form.locator('[name="amount"]').fill("7000");
  await expect(form.locator("[data-amount-words]")).toContainText("هفت هزار تومان");
  await form.locator('[name="merchant"]').fill("فروشگاه آزمایشی");
  await form.locator("[data-form-submit]").click();

  await expect(page.locator("#finance-undo-toast")).toContainText("بازگرداندن");
  const saved = await page.evaluate(async () => {
    const response = await fetch("/api/finance/transactions?limit=100&offset=0", { credentials: "include" });
    const data = await response.json();
    return data.items.find(item => item.merchant === "فروشگاه آزمایشی");
  });
  expect(saved.amount_minor).toBe(70000);
  expect(saved.occurred_on).toBe(dates.previous);
  await page.getByTestId("finance-tab-activity").click();
  await openActivityFilters();
  const activitySheetGeometry = await page.locator(".finance-activity-sheet").evaluate(el => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const filterButton = el.querySelector(".finance-activity-head .finance-tool-button");
    const filterControl = el.querySelector(".finance-filter select,.finance-filter input");
    const filterLabel = el.querySelector(".finance-filter label");
    return { width: rect.width, radius: style.borderTopLeftRadius, buttonHeight: filterButton?.getBoundingClientRect().height, controlHeight: filterControl?.getBoundingClientRect().height, labelFont: filterLabel ? getComputedStyle(filterLabel).fontSize : null };
  });
  expect(Math.abs(activitySheetGeometry.width - 360)).toBeLessThanOrEqual(1);
  expect(activitySheetGeometry.radius).toBe("28px");
  expect(activitySheetGeometry.buttonHeight).toBe(36);
  expect(activitySheetGeometry.controlHeight).toBe(36);
  expect(activitySheetGeometry.labelFont).toBe("11px");
  // The preceding Home shortcut intentionally leaves the activity kind filter on income; this saved transaction is an expense.
  await page.locator("#finance-filter-type").selectOption("expense");
  // The saved transaction is intentionally dated in the previous month; set the activity date range explicitly instead of assuming the default current-month view includes it.
  await page.getByTestId("finance-filter-from").fill(dates.previous);
  await page.getByTestId("finance-filter-to").fill(dates.previous);
  const expenseActivityRow = page.locator(`[data-testid="finance-transaction-row"][data-id="${saved.id}"]`);
  await expect(expenseActivityRow).toHaveCount(1);
  await expect(expenseActivityRow).toContainText("تومان");
  expect(await expenseActivityRow.locator(".tx-value.expense").evaluate(el => getComputedStyle(el).color)).toBe("rgb(214, 58, 65)");
  expect(await expenseActivityRow.locator(".tx-kind-label").evaluate(el => getComputedStyle(el).color)).toBe("rgb(214, 58, 65)");
  expect(await expenseActivityRow.locator(".tx-kind-label").evaluate(el => getComputedStyle(el).fontSize)).toBe("11px");
  await expectCommaDecimalContract(page);
  await page.getByTestId("finance-tab-home").click();

  await home.locator('[data-action="income"]').click();
  const incomeForm = page.locator("#finance-transaction-form");
  await expect(incomeForm).toBeVisible();
  await incomeForm.locator('[name="amount"]').fill("4000");
  await expect(incomeForm.locator("[data-amount-words]")).toContainText("چهار هزار تومان");
  await incomeForm.locator('[name="merchant"]').fill("درآمد آزمایشی");
  await incomeForm.locator("[data-form-submit]").click();
  const savedIncome = await page.evaluate(async () => { const response = await fetch("/api/finance/transactions?limit=100&offset=0", { credentials: "include" }); const data = await response.json(); return data.items.find(item => item.merchant === "درآمد آزمایشی"); });
  expect(savedIncome.amount_minor).toBe(40000);
  await page.getByTestId("finance-tab-activity").click();
  await openActivityFilters();
  await page.getByTestId("finance-filter-clear").click();
  await page.locator("#finance-filter-type").selectOption("income");
  const incomeActivityRow = page.getByTestId("finance-transaction-row").filter({ hasText: "۴,۰۰۰" });
  await expect(incomeActivityRow).toHaveCount(1);
  await expect(incomeActivityRow).toContainText("تومان");
  expect(await incomeActivityRow.locator(".tx-value.income").evaluate(el => getComputedStyle(el).color)).toBe("rgb(26, 143, 94)");
  expect(await incomeActivityRow.locator(".tx-kind-label").evaluate(el => getComputedStyle(el).color)).toBe("rgb(26, 143, 94)");
  await page.getByTestId("finance-tab-home").click();

  await home.locator('[data-action="expense"]').click();
  const largeForm = page.locator("#finance-transaction-form");
  const languageCases = [
    ["tr", "bin iki yüz otuz dört"],
    ["es", "mil doscientos treinta y cuatro"],
    ["fr", "mille deux cent trente-quatre"],
    ["de", "eintausend zweihundertvierunddreißig"],
    ["ar", "ألف"]
  ];
  for (const [language, expectedWords] of languageCases) {
    await page.evaluate(language => { document.documentElement.lang = language; }, language);
    await largeForm.locator('[name="amount"]').fill("1234");
    await expect(largeForm.locator("[data-amount-words]"), language).toContainText(expectedWords);
  }
  await page.evaluate(() => { document.documentElement.lang = "fa"; });
  await largeForm.locator('[name="amount"]').fill("70,000,000,000");
  await expect(largeForm.locator("[data-amount-words]")).toContainText("میلیارد");
  await largeForm.locator('[name="merchant"]').fill("آزمایش مبلغ بزرگ");
  await largeForm.locator("[data-form-submit]").click();
  await expect(page.locator("#finance-undo-toast")).toContainText("بازگرداندن");
  await expect.poll(async () => page.evaluate(async () => {
    const response = await fetch("/api/finance/transactions?limit=100&offset=0", { credentials: "include", cache: "no-store" });
    const data = await response.json();
    return data.items.find(item => item.merchant === "آزمایش مبلغ بزرگ")?.amount_minor ?? null;
  }), { timeout: 10000 }).toBe(700000000000);
  await page.getByTestId("finance-tab-home").click();
  const hugeBalance = page.locator("#homa-personal-shadow-host .homa-home-balance-amount");
  await expect(hugeBalance).toContainText("−");
  const hugeLayout = await hugeBalance.evaluate(node => ({ scrollWidth:node.scrollWidth,clientWidth:node.clientWidth,whiteSpace:getComputedStyle(node).whiteSpace }));
  expect(hugeLayout.whiteSpace).toBe("nowrap");
  expect(hugeLayout.scrollWidth).toBeLessThanOrEqual(hugeLayout.clientWidth);

  await home.locator('[data-action="expense"]').click();
  const fractionalForm = page.locator("#finance-transaction-form");
  await expect(fractionalForm.locator("[data-amount-unit]")).toBeHidden();await fractionalForm.locator('[name="amount"]').fill("0.5");
  await expect(fractionalForm.locator("[data-amount-words]")).toContainText("صفر تومان و پنج ریال");
  await fractionalForm.locator('[name="merchant"]').fill("نیم تومان آزمایشی");
  await fractionalForm.locator("[data-form-submit]").click();
  await expect.poll(async () => page.evaluate(async () => { const response = await fetch("/api/finance/transactions?limit=100&offset=0", { credentials: "include", cache: "no-store" }); const data = await response.json(); return data.items.find(item => item.merchant === "نیم تومان آزمایشی")?.amount_minor ?? null; }), { timeout: 10000 }).toBe(5);
  await page.getByTestId("finance-tab-activity").click();
  await openActivityFilters();
  await page.getByTestId("finance-filter-clear").click();
  await page.locator("#finance-filter-type").selectOption("expense");
  const fractionalRow = page.getByTestId("finance-transaction-row").filter({ hasText: "۰.۵" });
  await expect(fractionalRow).toHaveCount(1);
  await expect(fractionalRow).toContainText("تومان");
});

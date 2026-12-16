import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const regional={country:"IR",language:"fa",currency:"IRR",currency_unit:"IRT",calendar:"persian",timezone:"Asia/Tehran",week_start:6,date_locale:"fa",number_locale:"fa",numbering_system:"arabext"};
async function enterFinance(page){
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="finance-responsive-"+randomUUID()+"@example.test",password="SecurePass123";
 const registration=await page.evaluate(async({email,password,regional})=>{
  const response=await fetch("/api/auth/register",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({...regional,email,name:"Responsive Finance",password,confirm:password,account_type:"personal",website:"",startedAt:Date.now()-4000})});
  return {status:response.status,body:await response.json()};
 },{email,password,regional});
 expect.soft(registration.status).toBe(200);
 const securityStatus=await page.evaluate(async()=>{const response=await fetch("/api/auth/security",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return response.status});
 expect.soft(securityStatus).toBe(200);
 await page.reload();
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expect.soft(page.locator("#finance-app-root")).toBeVisible();
 await expect.soft.poll(()=>page.locator("#finance-app-root").getAttribute("data-ready")).toBe("true");
}
async function simulateKeyboardViewport(page,submit){
 await page.evaluate(()=>{document.documentElement.style.setProperty("--finance-visual-height","420px");document.documentElement.style.setProperty("--finance-keyboard-inset","320px")});
 await submit.scrollIntoViewIfNeeded();
 const rect=await submit.boundingBox();expect.soft(rect).not.toBeNull();expect.soft(rect.y+rect.height).toBeLessThanOrEqual(420);
 await page.evaluate(()=>{document.documentElement.style.removeProperty("--finance-visual-height");document.documentElement.style.removeProperty("--finance-keyboard-inset")});
}
test("360x740 finance scrolling, visible form actions, account card and Persian calendar",async({page})=>{
 await page.setViewportSize({width:360,height:740});await enterFinance(page);
 const formatted=await page.evaluate(()=>window.HomaRegional.formatDate("2026-12-12",{language:"fa-IR",date_locale:"fa-IR",calendar:"persian",timezone:"Asia/Tehran",numbering_system:"arabext"}));
 expect.soft(formatted).toContain("۲۱");expect.soft(formatted).toContain("آذر");expect.soft(formatted).toContain("۱۴۰۵");
 const nav=page.getByTestId("bottom-nav");await expect.soft(nav).toBeVisible();
 await page.getByTestId("finance-action-new-transaction").click();
 const accountSheet=page.getByTestId("finance-account-sheet");await expect.soft(accountSheet).toBeVisible();await expect.soft(nav).toBeHidden();
 const accountSubmit=page.locator("#finance-account-form [data-form-submit]");await expect.soft(accountSubmit).toBeVisible();await expect.soft(accountSubmit).toBeInViewport();await simulateKeyboardViewport(page,accountSubmit);
 await page.locator('#finance-account-form input[name="name"]').fill("NOVYRA Tam");
 await page.locator('#finance-account-form input[name="currency"]').fill("IRR");
 await page.locator('#finance-account-form input[name="opening"]').fill("20000");
 await accountSubmit.click();await expect.soft(accountSheet).toHaveCount(0);await expect.soft(page.getByTestId("finance-balance-card")).toContainText("NOVYRA Tam");
 await page.getByTestId("finance-action-pay").click();await expect.soft(nav).toBeHidden();await expect.soft(page.getByTestId("finance-transaction-form")).toBeVisible();
 await expect.soft(page.locator("[data-amount-currency]")).toHaveText("تومان");
 const expenseSubmit=page.getByTestId("transaction-submit");await expect.soft(expenseSubmit).toBeVisible();await expect.soft(expenseSubmit).toBeInViewport();await simulateKeyboardViewport(page,expenseSubmit);
 await page.getByTestId("transaction-amount").fill("10000");await expenseSubmit.click();await expect.soft(page.getByTestId("finance-transaction-form")).toHaveCount(0);
 const testAccountId=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{credentials:"include",cache:"no-store"});return (await r.json()).items.find(a=>a.name==="NOVYRA Tam")?.id});
 const afterTomanExpense=await page.evaluate(async id=>{const r=await fetch("/api/finance/accounts/"+encodeURIComponent(id),{credentials:"include",cache:"no-store"});return (await r.json()).item.balance_minor},testAccountId);
 expect.soft(afterTomanExpense).toBe(10000);
 await page.getByTestId("finance-action-receive").click();await expect.soft(nav).toBeHidden();await expect.soft(page.getByTestId("finance-transaction-form")).toBeVisible();
 const incomeSubmit=page.getByTestId("transaction-submit");await expect.soft(incomeSubmit).toBeVisible();await expect.soft(incomeSubmit).toBeInViewport();await simulateKeyboardViewport(page,incomeSubmit);
 await page.getByTestId("transaction-amount").fill("5000");await incomeSubmit.click();await expect.soft(page.getByTestId("finance-transaction-form")).toHaveCount(0);await expect.soft(nav).toBeVisible();
 const accountId=await page.evaluate(async()=>{const response=await fetch("/api/finance/accounts?limit=100",{credentials:"include",cache:"no-store"});return (await response.json()).items.find(item=>item.name==="NOVYRA Tam")?.id});
 expect.soft(accountId).toBeTruthy();
 for(let i=0;i<30;i++){const status=await page.evaluate(async({accountId,i})=>{const response=await fetch("/api/finance/transactions",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({account_id:accountId,kind:i%2?"income":"expense",amount_minor:100+i,occurred_on:"2026-12-12",note:"scroll row "+i,source:"manual"})});return response.status},{accountId,i});expect.soft(status).toBe(201)}
 await page.evaluate(()=>window.HomaFinance.refresh());
 const quick=await page.getByTestId("finance-quick-actions").boundingBox(),transactions=await page.getByTestId("finance-transactions-sheet").boundingBox();
 expect.soft(quick).not.toBeNull();expect.soft(transactions).not.toBeNull();expect.soft(quick.y+quick.height).toBeLessThanOrEqual(transactions.y+2);
 const homeScroll=await page.evaluate(()=>({height:document.documentElement.scrollHeight,viewport:document.documentElement.clientHeight,scrollY:window.scrollY}));expect.soft(homeScroll.scrollY).toBe(0);expect.soft(homeScroll.height).toBeLessThanOrEqual(homeScroll.viewport+2);
 const activityBody=page.locator(".finance-home-transactions .finance-activity-content");await expect.soft.poll(()=>activityBody.evaluate(el=>getComputedStyle(el).overflowY)).toMatch(/auto|scroll/);const metrics=await activityBody.evaluate(el=>({height:el.clientHeight,scrollHeight:el.scrollHeight}));expect.soft(metrics.scrollHeight).toBeGreaterThan(metrics.height);await activityBody.evaluate(el=>{el.scrollTop=el.scrollHeight});await expect.soft.poll(()=>activityBody.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
 await page.getByTestId("finance-transactions-filter").click();await expect.soft(page.getByTestId("finance-filter-type-expense")).toBeVisible();await page.getByTestId("finance-filter-type-income").click();await expect.soft(page.getByTestId("finance-filter-type-income")).toHaveClass(/active/);await page.getByTestId("finance-filter-range-month").click();await page.getByTestId("finance-filter-clear").click();
 await page.getByTestId("finance-tab-activity").click();await expect.soft(page.getByTestId("finance-transaction-row").first()).toBeVisible();
 await expect.soft(page.getByTestId("finance-transaction-row").first()).toContainText("۲۱ آذر ۱۴۰۵");
 const activityScroll=await page.evaluate(()=>({height:document.documentElement.scrollHeight,viewport:document.documentElement.clientHeight}));expect.soft(activityScroll.height).toBeGreaterThan(activityScroll.viewport);
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await expect.soft.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(0);
});

import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const guard=()=>({website:"",startedAt:Date.now()-4000});
const regional={country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"};
test("personal finance UI creates accounts and transactions and refreshes balance, activity and stats",async({page},testInfo)=>{
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="finance-ui-"+randomUUID()+"@example.test",password="SecurePass123";
 const created=await page.evaluate(async data=>{let r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return {status:r.status,body:await r.json()}},{...guard(),...regional,email,name:"Finance UI",password,confirm:password,account_type:"personal"});
 expect(created.status).toBe(200);
 const security=await page.evaluate(async()=>{let r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return {status:r.status,body:await r.json()}});
 expect(security.status).toBe(200);
 const initialFinanceLoad=Promise.all([
  "accounts?limit=100",
  "categories?limit=100",
  "settings",
  "transfers?limit=100",
  "transactions?limit=100&offset=0"
 ].map(path=>{
  const [endpoint,query=""]=path.split("?");
  return page.waitForResponse(response=>{
   const request=response.request(),url=new URL(response.url());
   return request.method()==="GET"&&url.pathname==="/api/finance/"+endpoint&&url.search===(query?"?"+query:"")&&response.status()===200;
  });
 }));
 let rateRequests=0;
 await page.route("**/api/finance/rates",async route=>{rateRequests++;await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({available:true,rates:[{symbol:"USDT",name:"Tether",price_toman:125000},{symbol:"BTC",name:"Bitcoin",price_toman:4200000000},{symbol:"ETH",name:"Ethereum",price_toman:125000000}],source:"Wallex",sourceUrl:"https://api.wallex.ir/v1/markets",fetchedAt:Date.now(),stale:false,globalRates:[{symbol:"EUR",name:"Euro",category:"currency",display_base:"USD",display_quote:"EUR",display_rate:0.92,date:"2026-12-12"},{symbol:"XAU",name:"Gold",category:"metal",display_base:"XAU",display_quote:"USD",display_rate:4200,date:"2026-12-12"}]})})}); await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);await page.evaluate(async()=>{await window.HomaI18n.apply("en");document.documentElement.lang="en";document.documentElement.dir="ltr"});
 await initialFinanceLoad;
 await expect(page.locator("#finance-app-root")).toBeVisible();
 await expect(page.getByTestId("finance-rate-USDT")).toBeVisible();
 await expect(page.getByTestId("finance-rate-BTC")).toBeVisible();
 await expect(page.getByTestId("finance-rate-ETH")).toBeVisible();
 await page.getByTestId("finance-all-rates").click();
 await expect(page.getByTestId("finance-rates-sheet")).toBeVisible();
 await page.getByTestId("finance-rates-search").fill("BTC");
 await expect(page.getByTestId("finance-rates-row")).toHaveCount(1);
 await expect(page.getByTestId("finance-rates-row").first()).toContainText("BTC");
 await page.getByTestId("finance-rates-search").fill("EUR");
 await expect(page.getByTestId("finance-rates-row")).toHaveCount(1);
 await expect(page.getByTestId("finance-rates-row").first()).toContainText("1 USD = 0.92 EUR");
 await page.getByTestId("finance-rates-search").fill("XAU");
 await expect(page.getByTestId("finance-rates-row")).toContainText("1 XAU = 4,200 USD");
 await page.locator(".finance-rates-sheet .sheet-x").click();
 const rateRequestBeforeRetry=rateRequests;
 await page.getByTestId("finance-rate-retry").click();
 await expect.poll(()=>rateRequests).toBeGreaterThan(rateRequestBeforeRetry);
 const nav=page.getByTestId("bottom-nav");
 await expect(nav.locator("[data-tab]")).toHaveCount(5);
 await expect(nav).toHaveAttribute("aria-label","Main navigation");
 for(const viewport of [{width:360,height:640},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await expect(page.getByTestId("bottom-nav")).toBeVisible();
  const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,navWidth:document.querySelector("[data-testid=bottom-nav]")?.getBoundingClientRect().width}));
  expect(layout.scrollWidth,JSON.stringify(viewport)+" no horizontal page overflow").toBeLessThanOrEqual(layout.width);
  expect(layout.navWidth,JSON.stringify(viewport)+" visible five-tab navigation").toBeGreaterThan(0);
 }
 await page.setViewportSize({width:390,height:844});
 await expect(nav.locator('[data-testid^="finance-tab-"]')).toHaveCount(5);
 for(const [tab,panel] of [["home","home"],["stats","stats"],["accounts","accounts"],["activity","activity"]]){
  const control=page.getByTestId("finance-tab-"+tab);await control.click();
  await expect(page.locator(".finance-view")).toHaveAttribute("data-finance-panel",panel);
  await expect(control).toHaveClass(/active/);
  await expect.poll(()=>control.evaluate(el=>getComputedStyle(el).color)).toBe("rgb(7, 88, 63)");
 }
 await page.getByTestId("finance-tab-more").click();await expect(page.getByTestId("finance-more-sheet")).toBeVisible();await expect(page.getByTestId("more-add-account")).toBeVisible();await expect(page.getByTestId("more-export-report")).toBeVisible();await expect(page.getByTestId("more-settings")).toBeVisible();await page.getByTestId("more-settings").click();await expect(page.locator(".finance-view")).toHaveAttribute("data-finance-panel","settings");await expect(page.getByTestId("finance-tab-more")).toHaveClass(/active/);await page.getByTestId("finance-tab-home").click();await expect(page.locator(".finance-view")).toHaveAttribute("data-finance-panel","home");
 await expect(page.getByTestId("finance-brand")).toContainText(/هما|هۆما|Homa/i);
 await expect(page.getByTestId("finance-notifications")).toBeVisible();await page.getByTestId("finance-notifications").click();await expect(page.getByTestId("finance-notifications-sheet")).toContainText(/اعلانی ندارید|No notifications|هیچ ئاگادارکردنەوەیەک نییە/i);await page.locator(".finance-notifications-sheet .sheet-x").click();await expect(page.getByTestId("finance-profile")).toBeVisible();
 await page.getByTestId("finance-profile").click();
 await expect(page.getByTestId("finance-profile-sheet")).toBeVisible();
 await expect(page.getByTestId("finance-avatar-gallery-action")).toBeVisible();
 await expect(page.getByTestId("finance-avatar-camera-action")).toBeVisible();
 const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lV8AAAAASUVORK5CYII=","base64");
 await page.locator("#finance-avatar-gallery").setInputFiles({name:"avatar.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("finance-profile-sheet")).toHaveCount(0);
 await expect(page.getByTestId("finance-profile").locator("img")).toBeVisible();
 const savedAvatar=await page.evaluate(async()=>{const r=await fetch("/api/finance/profile",{credentials:"include",cache:"no-store"});return (await r.json()).avatar});
 expect(savedAvatar).toContain("data:image/");
 await page.reload();
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expect(page.getByTestId("finance-profile").locator("img")).toBeVisible();
 await page.getByTestId("finance-profile").click();
 await page.getByTestId("finance-avatar-camera-action").click();
 await page.locator("#finance-avatar-camera").setInputFiles({name:"camera.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("finance-profile").locator("img")).toBeVisible();
 await page.getByTestId("finance-profile").click();
 page.once("dialog",dialog=>dialog.accept());
 await page.getByTestId("finance-avatar-delete").click();
 await expect(page.getByTestId("finance-profile").locator("img")).toHaveCount(0);
 const deletedAvatar=await page.evaluate(async()=>{const r=await fetch("/api/finance/profile",{credentials:"include",cache:"no-store"});return (await r.json()).avatar});
 expect(deletedAvatar).toBeNull();
 for(const size of [{width:360,height:640},{width:390,height:844},{width:412,height:915}]){
  await page.setViewportSize(size);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 }
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:testInfo.outputPath("finance-01-home.png"),fullPage:true});
 await expect(page.locator(".finance-empty-balance-card")).toBeVisible();await expect(page.locator(".finance-empty-balance-card .finance-balance-footer")).toContainText(/\S/);
 const cardLayout=await page.locator(".finance-empty-balance-card").evaluate(el=>({overflow:getComputedStyle(el).overflow,pseudo:getComputedStyle(el,"::before").backgroundImage,footerBottom:el.querySelector(".finance-balance-footer")?.getBoundingClientRect().bottom,cardBottom:el.getBoundingClientRect().bottom}));
 expect(cardLayout.overflow).toBe("visible");
 expect(cardLayout.pseudo).toContain("radial-gradient");
 expect(cardLayout.footerBottom).toBeLessThanOrEqual(cardLayout.cardBottom+1);
 await page.getByTestId("finance-tab-accounts").click();
 await page.screenshot({path:testInfo.outputPath("finance-02-accounts.png"),fullPage:true});
 const formBinding=await page.locator("#finance-account-form button[data-form-submit]").evaluate(b=>({onclick:typeof b.onclick,hasForm:!!b.closest("form"),formId:b.closest("form")?.getAttribute("id")}));expect(formBinding).toEqual({onclick:"function",hasForm:true,formId:"finance-account-form"});
 await page.locator("#finance-account-form input[name=name]").fill("Primary wallet");
 await page.locator("#finance-account-form input[name=currency]").fill("USD");
 await page.locator("#finance-account-form input[name=opening]").fill("1000");
 await page.locator("#finance-account-form button[data-form-submit]").click();
 await expect(page.locator(".finance-account-card")).toContainText("Primary wallet");
 await page.getByTestId("finance-tab-home").click();
 const balanceBefore=await page.locator('[data-testid="finance-balance-amount"][data-currency="USD"]').textContent();
 await page.getByTestId("finance-balance-visibility").first().click();
 await expect(page.locator('[data-testid="finance-balance-amount"][data-currency="USD"]')).toContainText("••••");
 await expect(page.locator(".finance-month-overview .finance-month-metric b").first()).toHaveText("••••");
 await page.getByTestId("finance-balance-visibility").first().click();
 await expect(page.locator('[data-testid="finance-balance-amount"][data-currency="USD"]')).toHaveText(balanceBefore);
 await page.getByTestId("finance-tab-accounts").click();
 await page.locator("#finance-account-form input[name=name]").fill("Euro wallet");
 await page.locator("#finance-account-form input[name=currency]").fill("EUR");
 await page.locator("#finance-account-form input[name=opening]").fill("100");
 await page.locator("#finance-account-form button[data-form-submit]").click();
 await expect.poll(async()=>await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});const d=await r.json();return d.items.find(a=>a.name==="Euro wallet")?.balance_minor}),{timeout:15000}).toBe(10000);
 let createdAccounts=await page.evaluate(async()=>{let r=await fetch("/api/finance/accounts?limit=100");return (await r.json()).items});
 expect(createdAccounts.find(a=>a.name==="Primary wallet").balance_minor).toBe(100000);
 expect(createdAccounts.find(a=>a.name==="Euro wallet").balance_minor).toBe(10000);
 await page.locator(".finance-account-card").filter({hasText:"Euro wallet"}).locator('[data-action="edit-account"]').click();
 await page.locator("#finance-account-form input[name=name]").fill("Euro wallet revised");
 await page.locator("#finance-account-form button[data-form-submit]").click();
 await expect.poll(async()=>await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});const d=await r.json();return d.items.find(a=>a.name==="Euro wallet revised")?.balance_minor}),{timeout:15000}).toBe(10000);
 createdAccounts=await page.evaluate(async()=>{let r=await fetch("/api/finance/accounts?limit=100");return (await r.json()).items});
 expect(createdAccounts.find(a=>a.name==="Euro wallet revised").balance_minor).toBe(10000);
 await page.getByTestId("finance-tab-home").click();
 await expect(page.getByTestId("finance-balance-card")).toHaveCount(2);
 await expect(page.locator('[data-testid="finance-balance-amount"][data-currency="USD"]')).toBeVisible();
 await expect(page.locator('[data-testid="finance-balance-amount"][data-currency="EUR"]')).toBeVisible();
 await expect(page.locator('[data-testid="finance-balance-amount"][data-currency="USD"]')).toHaveText("$ 1,000");
 await expect(page.locator('[data-testid="finance-balance-amount"][data-currency="EUR"]')).toHaveText("€ 100");
 await expect(page.getByTestId("finance-balance-visibility")).toHaveCount(2);
 await expect(page.locator(".finance-home-transactions")).toBeVisible();await expect(page.locator(".finance-month-overview .finance-month-metric")).toHaveCount(0);await page.getByTestId("finance-tab-stats").click();await expect(page.locator(".finance-month-overview .finance-month-metric")).toHaveCount(2);await page.getByTestId("finance-tab-home").click();
 await expect(page.locator(".finance-month-overview")).not.toContainText("0.00");
 await expect(page.getByTestId("finance-action-pay")).toBeVisible();
 await expect(page.getByTestId("finance-action-receive")).toBeVisible();
 await expect(page.getByTestId("finance-action-new-transaction")).toBeVisible();
 const euroAccountId=createdAccounts.find(a=>a.name==="Euro wallet revised").id;
 await page.getByTestId("finance-balance-carousel").evaluate(carousel=>{carousel.scrollLeft=carousel.scrollWidth;carousel.dispatchEvent(new Event("scroll"))});
 await expect.poll(()=>page.locator('[data-testid="finance-balance-card"].is-selected').getAttribute("data-balance-account")).toBe(euroAccountId);
 await page.getByTestId("finance-action-pay").click();
 await expect(page.locator("#finance-transaction-form select[name=account_id]")).toHaveValue(euroAccountId);
 await page.locator(".finance-transaction-sheet .sheet-x").click();
 await page.getByTestId("finance-action-more").click();
 await expect(page.getByTestId("finance-more-sheet")).toBeVisible();
 await expect(page.getByTestId("finance-more-sheet").locator("[data-action=transfer]")).toBeVisible();
 await page.locator(".finance-more-sheet .sheet-x").click();
 await page.getByTestId("finance-action-new-transaction").click();
 await expect(page.getByTestId("finance-quick-sheet")).toBeVisible();
 await page.locator(".finance-quick-sheet [data-action=expense]").click();
 await expect(page.locator("#finance-transaction-form")).toBeVisible();
 await page.locator(".sheet-x").click();
 await page.getByTestId("finance-action-pay").click();
 await expect(page.locator("#finance-transaction-form")).toBeVisible();
 await page.screenshot({path:testInfo.outputPath("finance-03-transaction-sheet.png"),fullPage:true});
 await page.locator('#finance-transaction-form select[name=account_id]').selectOption({label:"Primary wallet · USD"});
 await expect(page.locator("[data-amount-currency]")).toHaveText("USD");
 await page.locator('#finance-transaction-form input[name=amount]').fill("10.25");
 await page.locator('#finance-transaction-form select[name=category_id]').selectOption({index:1});
 await page.locator('#finance-transaction-form input[name=note]').fill("Lunch expense");
 await page.locator('#finance-transaction-form button[data-form-submit]').click();
 await expect(page.locator("#finance-transaction-form")).toHaveCount(0);
 await page.getByTestId("finance-action-pay").click();
 await page.locator('#finance-transaction-form select[name=account_id]').selectOption("Euro wallet revised · EUR");
 await expect(page.locator("[data-amount-currency]")).toHaveText("EUR");
 await page.locator('#finance-transaction-form input[name=amount]').fill("20.00");
 await page.locator('#finance-transaction-form select[name=category_id]').selectOption({index:1});
 await page.locator('#finance-transaction-form button[data-form-submit]').click();
 await expect(page.locator("#finance-transaction-form")).toHaveCount(0);
 await page.getByTestId("finance-tab-activity").click();
 await expect(page.locator(".finance-day-group")).toHaveCount(1);
 await page.locator("#finance-activity-search").fill("Primary wallet");
 await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1);
 await expect(page.getByTestId("finance-transaction-row").first()).toContainText("Primary wallet");
 await expect(page.getByTestId("finance-transaction-row")).not.toContainText("Euro wallet revised");
 await page.locator("#finance-activity-search").fill("");
 await expect(page.getByTestId("finance-transaction-row")).toHaveCount(2);
 await page.getByTestId("finance-transaction-row").first().click();
 await expect(page.locator(".finance-detail-sheet")).toContainText(/جزئیات تراکنش|Transaction details|وردەکاری مامەڵە|تفاصيل المعاملة|İşlem ayrıntıları|Detalles de la transacción|Détails de la transaction|Transaktionsdetails/);
 await page.locator(".finance-detail-sheet [data-action=edit-tx]").click();
 await expect(page.locator("#finance-transaction-form")).toContainText(/ذخیره تغییرات|Save changes|پاشەکەوتکردنی گۆڕانکارییەکان|حفظ التغييرات|Değişiklikleri kaydet|Guardar cambios|Enregistrer les modifications|Änderungen speichern/);
 await page.locator("#finance-transaction-form input[name=amount]").fill("25.00");
 await page.locator('#finance-transaction-form button[data-form-submit]').click();
 await expect(page.locator("#finance-transaction-form")).toHaveCount(0);
 await page.getByTestId("finance-tab-home").click();
 const homeDate=await page.evaluate(()=>{const day=new Date().toISOString().slice(0,10);return new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(day+"T12:00:00Z"))});
 const homeExpense=page.getByTestId("finance-transaction-row").filter({hasText:"Lunch expense"});
 await expect(homeExpense.locator(".tx-copy b")).toHaveText("Lunch expense");
 await expect(homeExpense.locator(".tx-copy small").first()).toContainText(homeDate);
 const balanceAmounts=page.getByTestId("finance-balance-amount");await expect(balanceAmounts).toHaveCount(2);await expect(balanceAmounts.nth(0)).toBeVisible();await expect(balanceAmounts.nth(1)).toBeVisible();
 const afterExpense=await page.evaluate(async()=>{let r=await fetch("/api/finance/accounts?limit=100");return (await r.json()).items});expect(afterExpense.find(a=>a.name==="Primary wallet").balance_minor).toBe(98975);expect(afterExpense.find(a=>a.name==="Euro wallet revised").balance_minor).toBe(7500);
 await page.getByTestId("finance-tab-activity").click();
 await expect(page.getByTestId("finance-transaction-row").first()).toContainText("−");
 await page.getByTestId("finance-tab-stats").click();
 await expect(page.locator(".finance-stat.expense b").first()).toBeVisible();
 await expect(page.getByTestId("finance-market-section")).toBeVisible();
 await expect(page.locator(".finance-market-row").first()).toContainText("EUR");
 await expect(page.getByTestId("finance-market-section")).toContainText("Coming soon");
 const transactions=await page.evaluate(async()=>{let r=await fetch("/api/finance/transactions?limit=100&offset=0");return (await r.json()).items});expect(transactions.find(x=>x.currency==="USD").amount_minor).toBe(1025);expect(transactions.find(x=>x.currency==="EUR").amount_minor).toBe(2500);await expect(page.locator(".finance-currency-stats[data-currency=USD] .finance-stat.expense b")).toContainText("10.25");await expect(page.locator(".finance-currency-stats[data-currency=EUR] .finance-stat.expense b")).toContainText("25.00");
 await expect(page.locator(".finance-bars").first()).toBeVisible();
 await page.screenshot({path:testInfo.outputPath("finance-04-stats.png"),fullPage:true});
 await page.getByTestId("finance-tab-activity").click();
 await expect(page.getByTestId("finance-transaction-row").filter({hasText:"Primary wallet"}).first()).toBeVisible();
 await page.screenshot({path:testInfo.outputPath("finance-05-activity.png"),fullPage:true});
 for(let i=0;i<2;i++){await page.getByTestId("finance-transaction-row").first().click();await expect(page.locator(".finance-detail-sheet")).toBeVisible();page.once("dialog",dialog=>dialog.accept());await page.locator(".finance-detail-sheet [data-action=delete-tx]").click();await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1-i);}
 await expect(page.locator(".finance-empty")).toBeVisible();
 await page.getByTestId("finance-tab-accounts").click();
 await page.locator("#finance-account-form input[name=name]").fill("Reserve wallet");
 await page.locator("#finance-account-form input[name=currency]").fill("USD");
 await page.locator("#finance-account-form input[name=opening]").fill("0");
 await page.locator("#finance-account-form button[data-form-submit]").click();
 await expect.poll(async()=>await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});const d=await r.json();return !!d.items.find(a=>a.name==="Reserve wallet")}),{timeout:15000}).toBe(true);
 let transferAccounts=await page.evaluate(async()=> (await (await fetch("/api/finance/accounts?limit=100")).json()).items);
 const transferFrom=transferAccounts.find(a=>a.name==="Primary wallet"),transferTo=transferAccounts.find(a=>a.name==="Reserve wallet");
 expect(transferFrom&&transferTo).toBeTruthy();
 await expect(page.locator("#finance-transfer-form select[name=from_account_id] option[value=\""+transferFrom.id+"\"]")).toHaveCount(1);
 await expect(page.locator("#finance-transfer-form select[name=to_account_id] option[value=\""+transferTo.id+"\"]")).toHaveCount(1);
 await page.locator("#finance-transfer-form select[name=from_account_id]").selectOption(transferFrom.id);
 await page.locator("#finance-transfer-form select[name=to_account_id]").selectOption(transferTo.id);
 await page.locator("#finance-transfer-form input[name=amount]").fill("5.00");
 await page.locator("#finance-transfer-form button[data-form-submit]").click();
 await expect.poll(async()=>await page.evaluate(async id=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});const d=await r.json();return d.items.find(a=>a.id===id)?.balance_minor},transferFrom.id),{timeout:15000}).toBe(100000 - 500);
 await expect.poll(async()=>await page.evaluate(async id=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});const d=await r.json();return d.items.find(a=>a.id===id)?.balance_minor},transferTo.id),{timeout:15000}).toBe(500);
 transferAccounts=await page.evaluate(async()=> (await (await fetch("/api/finance/accounts?limit=100")).json()).items);
 expect(transferAccounts.find(a=>a.id===transferFrom.id).balance_minor).toBe(100000 - 500);
 expect(transferAccounts.find(a=>a.id===transferTo.id).balance_minor).toBe(500);
 expect(transferAccounts.find(a=>a.id===transferFrom.id).balance_minor+transferAccounts.find(a=>a.id===transferTo.id).balance_minor).toBe(100000);
 await page.getByTestId("finance-tab-activity").click();
 await expect(page.locator(".finance-transfer-row")).toContainText("Primary wallet");
 await expect(page.locator(".finance-transfer-row")).toContainText("Reserve wallet");
 await page.locator("[data-action=toggle-filters]").click();await page.getByTestId("finance-filter-type").selectOption("transfer");
 await expect(page.locator(".finance-transfer-row")).toHaveCount(1);
 page.once("dialog",dialog=>dialog.accept());
 await page.locator(".finance-transfer-row [data-action=delete-transfer]").click();
 await expect(page.locator(".finance-transfer-row")).toHaveCount(0);
 transferAccounts=await page.evaluate(async()=> (await (await fetch("/api/finance/accounts?limit=100")).json()).items);
 expect(transferAccounts.find(a=>a.id===transferFrom.id).balance_minor).toBe(100000);
 expect(transferAccounts.find(a=>a.id===transferTo.id).balance_minor).toBe(0);
 await page.getByTestId("finance-tab-more").click();
 await expect(page.locator("#finance-settings-form")).toBeVisible();
 await page.screenshot({path:testInfo.outputPath("finance-06-settings.png"),fullPage:true});
 await page.locator("#finance-settings-form input[name=default_currency]").fill("USD");
 await page.locator("#finance-settings-form button[data-form-submit]").click();
 await expect(page.locator("#global-alert-message")).toContainText("Financial settings saved.");
});



test("finance home layout stays inside mobile viewport and follows the selected language",async({page},testInfo)=>{
 await page.setViewportSize({width:360,height:640});await page.goto("/");await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="finance-home-"+randomUUID()+"@example.test",password="SecurePass123";
 const created=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return {status:r.status,body:await r.json()}},{...guard(),...regional,country:"US",language:"fa",date_locale:"fa",number_locale:"fa",numbering_system:"arabext",email,name:"Home Layout",password,confirm:password,account_type:"personal"});expect(created.status).toBe(200);
 const security=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return {status:r.status,body:await r.json()}});expect(security.status).toBe(200);
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);await expect(page.locator("#finance-app-root")).toBeVisible();
 for(const locale of ["fa","en","fr"]){await page.evaluate(async value=>{await window.HomaI18n.apply(value);await window.HomaFinance.refresh()},locale);
  for(const viewport of [{width:360,height:640},{width:390,height:844},{width:412,height:915}]){await page.setViewportSize(viewport);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.scrollTo(0,document.documentElement.scrollHeight);resolve()}))));await expect(page.locator(".finance-view")).toHaveCount(1);await expect(page.locator(".finance-nav")).toBeVisible();await expect(page.getByTestId("finance-balance-card")).toHaveCount(1);await expect(page.getByTestId("finance-balance-amount")).toContainText(/0|۰|٠/);await expect(page.getByTestId("finance-action-pay")).toBeVisible();await expect(page.getByTestId("finance-action-receive")).toBeVisible();await expect(page.getByTestId("finance-action-more")).toBeVisible();await expect(page.getByTestId("finance-action-new-transaction")).toBeVisible();await expect(page.getByTestId("finance-first-transaction")).toHaveCount(1);
   const state=await page.evaluate(()=>{const visible=el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"&&Number(s.opacity||1)>.01};const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};const nav=document.querySelector(".finance-nav"),logo=document.querySelector(".finance-logo"),brand=document.querySelector(".finance-brand"),avatar=document.querySelector(".finance-avatar"),card=document.querySelector(".finance-balance-card");return {width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,bodyWidth:document.body.clientWidth,bodyScrollWidth:document.body.scrollWidth,dir:document.documentElement.dir,locale:document.documentElement.lang,navPosition:getComputedStyle(nav).position,nav:rect(nav),logo:rect(logo),brand:rect(brand),avatar:rect(avatar),card:rect(card),logoBg:getComputedStyle(logo).backgroundColor,logoColor:getComputedStyle(logo).color,otherPanels:["#app-settings-details","#security-biometric-settings",".security-change-pin",".security-auto-lock-field"].filter(s=>{const el=document.querySelector(s);return el&&visible(el)}),activePanels:document.querySelectorAll(".finance-view").length,addAccountButtons:[...document.querySelectorAll('#finance-app-root [data-testid="finance-first-transaction"]')].filter(visible).length}});
   const visual=await page.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};const root=document.querySelector("#finance-app-root"),dashboard=document.querySelector("#account-dashboard"),card=document.querySelector("[data-testid=finance-balance-card]"),sheet=document.querySelector("[data-testid=finance-transactions-sheet]"),nav=document.querySelector("[data-testid=bottom-nav]");const view=document.querySelector(".finance-view"),sheetEl=document.querySelector("[data-testid=finance-transactions-sheet]"),actionsEl=document.querySelector("[data-testid=finance-quick-actions]");return {header:rect("[data-testid=finance-home-header]"),card:rect("[data-testid=finance-balance-card]"),actions:rect("[data-testid=finance-quick-actions]"),sheet:rect("[data-testid=finance-transactions-sheet]"),carousel:rect(".finance-balance-carousel"),view:rect(".finance-view"),layout:{viewDisplay:getComputedStyle(view).display,viewDirection:getComputedStyle(view).flexDirection,viewGap:getComputedStyle(view).gap,sheetPosition:getComputedStyle(sheetEl).position,sheetTop:getComputedStyle(sheetEl).top,sheetMarginTop:getComputedStyle(sheetEl).marginTop,sheetTransform:getComputedStyle(sheetEl).transform,sheetOrder:getComputedStyle(sheetEl).order,actionsPosition:getComputedStyle(actionsEl).position,actionsTop:getComputedStyle(actionsEl).top,actionsMarginTop:getComputedStyle(actionsEl).marginTop,actionsTransform:getComputedStyle(actionsEl).transform,actionsOrder:getComputedStyle(actionsEl).order},nav:rect("[data-testid=bottom-nav]"),cardHeight:card.getBoundingClientRect().height,rootBg:getComputedStyle(root).backgroundColor,rootPaddingBottom:parseFloat(getComputedStyle(root).paddingBottom),documentScrollHeight:document.documentElement.scrollHeight,bodyScrollHeight:document.body.scrollHeight,rootScrollHeight:root.scrollHeight,dashboardBg:getComputedStyle(dashboard).backgroundColor,dashboardBorder:getComputedStyle(dashboard).borderTopWidth,cardChildren:[...card.children].map(x=>x.className),sheetRows:sheet.querySelectorAll("[data-testid=finance-transaction-row]").length,emptyVisible:!!sheet.querySelector(".finance-empty")&&getComputedStyle(sheet.querySelector(".finance-empty")).display!=="none",sheetScroll:getComputedStyle(sheet).overflowY==="auto",addButtons:[...document.querySelectorAll('#finance-app-root [data-testid="finance-first-transaction"]')].filter(b=>b.getBoundingClientRect().height>0).length,navTop:nav.getBoundingClientRect().top,dir:document.documentElement.dir}});console.log("FINANCE_HOME_RECT",JSON.stringify({viewport,header:visual.header,card:visual.card,carousel:visual.carousel,actions:visual.actions,sheet:visual.sheet,view:visual.view,layout:visual.layout}));expect(Math.abs(visual.actions.left-visual.header.left),"quick actions aligned at inline-start").toBeLessThanOrEqual(1);expect(Math.abs(visual.actions.right-visual.header.right),"quick actions aligned at inline-end").toBeLessThanOrEqual(1);const inlineStart=visual.dir==="rtl"?"right":"left";expect(Math.abs(visual.card[inlineStart]-visual.header[inlineStart]),"balance card aligned at inline-start").toBeLessThanOrEqual(1);expect(Math.abs(visual.card.width-visual.carousel.width),"balance card matches the full content block width").toBeLessThanOrEqual(1);expect(Math.abs(visual.card.left-visual.carousel.left),"balance card inline-start matches carousel").toBeLessThanOrEqual(1);expect(Math.abs(visual.sheet.left), "full-width transaction sheet left edge").toBeLessThanOrEqual(1);expect(Math.abs(visual.sheet.right-viewport.width),"full-width transaction sheet right edge").toBeLessThanOrEqual(1);expect(visual.cardHeight).toBeGreaterThanOrEqual(220);expect(visual.actions.bottom).toBeLessThanOrEqual(visual.sheet.top+1);expect(visual.sheet.top).toBeLessThanOrEqual(visual.nav.top+1);expect(visual.rootPaddingBottom).toBeGreaterThanOrEqual(72);expect(Math.max(visual.documentScrollHeight,visual.bodyScrollHeight,visual.rootScrollHeight)).toBeGreaterThanOrEqual(visual.sheet.bottom+70);expect(visual.sheetRows>=1||visual.emptyVisible).toBeTruthy();expect(await page.getByTestId("finance-transactions-sheet").evaluate(el=>getComputedStyle(el).borderTopLeftRadius)).toBe("28px");expect(visual.documentScrollHeight,JSON.stringify(viewport)+" home page must scroll vertically").toBeGreaterThan(viewport.height);expect(visual.sheet.bottom,JSON.stringify(viewport)+" transaction content must clear the fixed navigation").toBeLessThanOrEqual(visual.nav.top+1);expect(visual.addButtons).toBe(1);expect(visual.cardChildren).toEqual(["balance-top","finance-balance-main","finance-balance-footer"]);expect(visual.rootBg).toBe("rgba(0, 0, 0, 0)");expect(visual.dashboardBg).toBe("rgba(0, 0, 0, 0)");expect(visual.dashboardBorder).toBe("0px");expect(state.scrollWidth,JSON.stringify(viewport)+" no horizontal document overflow").toBeLessThanOrEqual(state.width);expect(state.bodyScrollWidth,JSON.stringify(viewport)+" no horizontal body overflow").toBeLessThanOrEqual(state.bodyWidth);expect(state.navPosition).toBe("fixed");expect(state.nav.bottom).toBeGreaterThanOrEqual(viewport.height-2);expect(state.nav.bottom).toBeLessThanOrEqual(viewport.height+1);
   for(const key of ["logo","brand","avatar","card"]){expect(state[key].left,key+" safe left margin").toBeGreaterThanOrEqual(15);expect(state[key].right,key+" safe right margin").toBeLessThanOrEqual(viewport.width-15)}
   expect(state.otherPanels).toEqual([]);expect(state.activePanels).toBe(1);expect(state.addAccountButtons).toBe(1);expect(state.logoBg).toBe("rgb(215, 245, 232)");expect(state.logoColor).toBe("rgb(7, 84, 61)");
   const expected=locale==="fa"?"نمای مالی شما":locale==="en"?"Your financial overview":"Aperçu financier";await expect(page.locator(".finance-eyebrow")).toHaveText(expected);
   if(locale==="fa"){expect(state.dir).toBe("rtl");await expect(page.locator(".finance-heading h2")).toContainText("سلام،");await expect(page.locator("body")).not.toContainText("Bonjour");await expect(page.locator("body")).not.toContainText("Aperçu financier")}else{expect(state.dir).toBe("ltr");await expect(page.locator(".finance-heading h2")).toContainText(locale==="en"?"Hello,":"Bonjour,")}
   await page.screenshot({path:testInfo.outputPath("finance-home-"+locale+"-"+viewport.width+"x"+viewport.height+".png"),fullPage:true,animations:"disabled"});
  }
 }
 await page.getByTestId("finance-tab-more").click();await expect(page.getByTestId("finance-more-sheet")).toBeVisible();await page.getByTestId("more-settings").click();await expect(page.locator(".finance-view")).toHaveAttribute("data-finance-panel","settings");await expect(page.locator("#app-settings-details")).toBeVisible();await page.getByTestId("finance-tab-home").click();await expect(page.locator(".finance-view")).toHaveAttribute("data-finance-panel","home");await expect(page.locator("#app-settings-details")).toBeHidden();
 for(const action of ["finance-action-pay","finance-action-receive","finance-action-more","finance-action-new-transaction"]){await page.getByTestId(action).click();await expect(page.locator(".finance-sheet")).toContainText(/افزودن حساب|Add account|Ajouter un compte/);await page.locator(".finance-sheet [data-action=close-sheet]").first().click()}
});


test("transaction history sheet supports search, filters, day grouping and expansion",async({page})=>{
 await page.goto("/");await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="finance-history-"+randomUUID()+"@example.test",password="SecurePass123";
 const created=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return {status:r.status,body:await r.json()}},{...guard(),...regional,email,name:"Finance History",password,confirm:password,account_type:"personal"});expect(created.status).toBe(200);
 const security=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return {status:r.status,body:await r.json()}});expect(security.status).toBe(200);
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);await page.evaluate(async()=>{await window.HomaI18n.apply("fa");document.documentElement.lang="fa";document.documentElement.dir="rtl"});
 await page.getByTestId("finance-action-pay").click();await page.locator("#finance-account-form input[name=name]").fill("کیف پول آزمایشی");await page.locator("#finance-account-form input[name=currency]").fill("USD");await page.locator("#finance-account-form input[name=opening]").fill("100");await page.locator("#finance-account-form [data-form-submit]").click();await expect(page.getByTestId("finance-balance-card").filter({hasText:"کیف پول آزمایشی"})).toBeVisible();
 await page.getByTestId("finance-action-pay").click();await page.getByTestId("transaction-amount").fill("12.00");await page.locator("#finance-transaction-form details.finance-note-details summary").click();await page.locator("#finance-transaction-form textarea[name=note]").fill("خرید آزمایشی");await page.getByTestId("transaction-submit").click();
 await page.getByTestId("finance-tab-activity").click();const sheet=page.getByTestId("finance-transactions-sheet");await expect(sheet).toBeVisible();await expect(sheet).toContainText("تراکنش‌ها");await expect(sheet).toContainText("امروز");
 await page.getByTestId("finance-transactions-handle").click();await expect(sheet).toHaveClass(/is-expanded/);await page.getByTestId("finance-transactions-handle").click();await expect(sheet).not.toHaveClass(/is-expanded/);
 const handle=page.getByTestId("finance-transactions-handle");await handle.dispatchEvent("pointerdown",{pointerId:7,pointerType:"touch",clientY:110,button:0,buttons:1});await handle.dispatchEvent("pointerup",{pointerId:7,pointerType:"touch",clientY:55,button:0,buttons:0});await expect(sheet).toHaveClass(/is-expanded/);
 await handle.dispatchEvent("pointerdown",{pointerId:8,pointerType:"touch",clientY:55,button:0,buttons:1});await handle.dispatchEvent("pointerup",{pointerId:8,pointerType:"touch",clientY:110,button:0,buttons:0});await expect(sheet).not.toHaveClass(/is-expanded/);
 await page.getByTestId("finance-transactions-filter").click();await expect(page.getByTestId("finance-transactions-filters")).toHaveClass(/is-expanded/);
 await page.getByTestId("finance-filter-type").selectOption("expense");await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1);
 await page.getByTestId("finance-filter-account").selectOption({label:"کیف پول آزمایشی"});await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1);
 await page.getByTestId("finance-transactions-search").fill("خرید آزمایشی");await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1);await page.getByTestId("finance-search-clear").click();await expect(page.getByTestId("finance-transactions-search")).toHaveValue("");
 await page.getByTestId("finance-filter-clear").click();await expect(page.getByTestId("finance-filter-type")).toHaveValue("all");
 await expect(page.locator("body")).not.toContainText("Bonjour");await expect(page.locator("body")).not.toContainText("Aperçu financier");
 for(const viewport of [{width:360,height:640},{width:390,height:844}]){await page.setViewportSize(viewport);const dims=await page.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));expect(dims.s).toBeLessThanOrEqual(dims.w);await expect(page.getByTestId("bottom-nav")).toBeVisible()}
 await page.getByTestId("finance-tab-home").click();
 const largeAccountId=await page.evaluate(async()=>{const items=(await (await fetch("/api/finance/accounts?limit=100",{cache:"no-store"})).json()).items;return items.find(item=>item.name==="کیف پول آزمایشی")?.id});
 expect(largeAccountId).toBeTruthy();
 const balanceBeforeLarge=await page.evaluate(async id=>(await (await fetch("/api/finance/accounts/"+id,{cache:"no-store"})).json()).item.balance_minor,largeAccountId);
 await page.getByTestId("finance-action-receive").click();
 await page.getByTestId("transaction-amount").fill("70,000,000,000");
 await expect(page.locator("#finance-transaction-form [data-amount-words]")).toContainText("هفتاد میلیارد");
 await page.getByTestId("transaction-submit").click();
 await expect.poll(async()=>page.evaluate(async id=>(await (await fetch("/api/finance/accounts/"+id,{cache:"no-store"})).json()).item.balance_minor,largeAccountId)).toBe(balanceBeforeLarge+7000000000000);
});

test.afterEach(async ({page}) => {
 if(!page.url().startsWith("http")) return;
 await page.evaluate(async()=>{
  async function read(path){
   const response=await fetch(path,{credentials:"include",cache:"no-store"});
   if(response.status===401)return null;
   if(!response.ok)throw new Error("Finance smoke cleanup read failed: "+path+" ("+response.status+")");
   return response.json();
  }
  const [transfers,transactions,categories,accounts]=await Promise.all([
   read("/api/finance/transfers?limit=100"),
   read("/api/finance/transactions?limit=100&offset=0"),
   read("/api/finance/categories?limit=100"),
   read("/api/finance/accounts?limit=100")
  ]);
  if(!transfers||!transactions||!categories||!accounts)return;
  async function remove(path){
   const response=await fetch(path,{method:"DELETE",credentials:"include"});
   if(!response.ok&&response.status!==404)throw new Error("Finance smoke cleanup delete failed: "+path+" ("+response.status+")");
  }
  for(const item of transfers.items||[])await remove("/api/finance/transfers/"+encodeURIComponent(item.id));
  for(const item of transactions.items||[])await remove("/api/finance/transactions/"+encodeURIComponent(item.id));
  for(const item of categories.items||[])await remove("/api/finance/categories/"+encodeURIComponent(item.id));
  for(const item of accounts.items||[])await remove("/api/finance/accounts/"+encodeURIComponent(item.id));
  const authCleanup=await fetch("/api/auth/security",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({action:"test-cleanup"})});
  const authResult=await authCleanup.json().catch(()=>({}));
  if(!authCleanup.ok||authResult.success!==true)throw new Error("Finance smoke test-user cleanup failed ("+authCleanup.status+")");
  const sessionCheck=await fetch("/api/auth/me",{credentials:"include",cache:"no-store"});
  if(sessionCheck.status!==401)throw new Error("Finance smoke test session still exists after cleanup ("+sessionCheck.status+")");
 });
});

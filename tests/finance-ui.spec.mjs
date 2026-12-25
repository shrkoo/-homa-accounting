import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const guard=()=>({website:"",startedAt:Date.now()-4000});
const regional={country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"};
test("personal finance UI creates accounts and transactions and refreshes balance, activity and stats",async({page},testInfo)=>{
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="finance-ui-"+randomUUID()+"@example.test",password="SecurePass123";
 const registration=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return {status:r.status,body:await r.json()}},{...guard(),...regional,email,name:"Finance UI",password,confirm:password,account_type:"personal"});
 expect(registration.status).toBe(200);
 const security=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return r.status});
 expect(security).toBe(200);
 let rateRequests=0;
 await page.route("**/api/finance/rates",async route=>{rateRequests++;await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({available:true,rates:[{symbol:"USDT",name:"Tether",price_toman:125000},{symbol:"BTC",name:"Bitcoin",price_toman:4200000000},{symbol:"ETH",name:"Ethereum",price_toman:125000000}],source:"Wallex",fetchedAt:Date.now(),stale:false,globalRates:[{symbol:"EUR",name:"Euro",category:"currency",display_base:"USD",display_quote:"EUR",display_rate:0.92,date:"2026-12-12"},{symbol:"XAU",name:"Gold",category:"metal",display_base:"XAU",display_quote:"USD",display_rate:4200,date:"2026-12-12"}]})})});
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await page.evaluate(async()=>{await window.HomaI18n.apply("en");document.documentElement.lang="en";document.documentElement.dir="ltr";await window.HomaFinance.refresh()});
 const home=page.locator("#homa-personal-shadow-host");
 await expect(home).toBeVisible();
 await home.getByTestId("finance-tab-stats").click();
 await expect(page.getByTestId("finance-rate-USDT")).toBeVisible();
 await expect(page.getByTestId("finance-rate-BTC")).toBeVisible();
 await expect(page.getByTestId("finance-rate-ETH")).toBeVisible();
 await page.getByTestId("finance-all-rates").click();
 await expect(page.getByTestId("finance-rates-sheet")).toBeVisible();
 await page.getByTestId("finance-rates-search").fill("BTC");
 await expect(page.getByTestId("finance-rates-row")).toHaveCount(1);
 await page.getByTestId("finance-rates-search").fill("EUR");
 await expect(page.getByTestId("finance-rates-row")).toContainText("1 USD = 0.92 EUR");
 await page.getByTestId("finance-rates-search").fill("XAU");
 await expect(page.getByTestId("finance-rates-row")).toContainText("1 XAU = 4,200 USD");
 await page.locator(".finance-rates-sheet .sheet-x").click();
 const previousRateRequests=rateRequests;
 await page.getByTestId("finance-rate-retry").click();
 await expect.poll(()=>rateRequests).toBeGreaterThan(previousRateRequests);
 await page.getByTestId("finance-tab-home").click();
 await expect(home.locator(".homa-personal-home")).toBeVisible();
 await home.getByTestId("finance-tab-more").click();
 await expect(page.getByTestId("finance-more-sheet")).toBeVisible();
 await expect(page.getByTestId("more-add-account")).toBeVisible();
 await expect(page.getByTestId("more-export-report")).toBeVisible();
 await page.locator(".finance-more-sheet .sheet-x").click();

 await home.locator('[data-action="notifications"]').click();
 await expect(page.getByTestId("finance-notifications-sheet")).toContainText(/No notifications|اعلانی ندارید/);
 await page.locator(".finance-notifications-sheet .sheet-x").click();
 const profile=home.locator('[data-action="choose-avatar"]');
 await profile.click();
 await expect(page.getByTestId("finance-profile-sheet")).toBeVisible();
 const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lV8AAAAASUVORK5CYII=","base64");
 await page.locator("#finance-avatar-gallery").setInputFiles({name:"avatar.png",mimeType:"image/png",buffer:png});
 await expect(profile.locator("img")).toBeVisible();
 const savedAvatar=await page.evaluate(async()=>{const r=await fetch("/api/finance/profile",{credentials:"include",cache:"no-store"});return (await r.json()).avatar});
 expect(savedAvatar).toContain("data:image/");
 await home.locator('[data-action="choose-avatar"]').click();
 page.once("dialog",dialog=>dialog.accept());
 await page.getByTestId("finance-avatar-delete").click();
 await expect(profile.locator("img")).toHaveCount(0);
 const deletedAvatar=await page.evaluate(async()=>{const r=await fetch("/api/finance/profile",{credentials:"include",cache:"no-store"});return (await r.json()).avatar});
 expect(deletedAvatar).toBeNull();

 await page.getByTestId("finance-tab-accounts").click();
 await page.locator("#finance-account-form input[name=name]").fill("Primary wallet");
 await page.locator("#finance-account-form input[name=currency]").fill("USD");
 await page.locator("#finance-account-form input[name=opening]").fill("1000");
 await page.locator("#finance-account-form button[data-form-submit]").click();
 await expect(page.locator(".finance-account-card")).toContainText("Primary wallet");
 await page.locator("#finance-account-form input[name=name]").fill("Euro wallet");
 await page.locator("#finance-account-form input[name=currency]").fill("EUR");
 await page.locator("#finance-account-form input[name=opening]").fill("100");
 await page.locator("#finance-account-form button[data-form-submit]").click();
 await page.locator(".finance-account-card").filter({hasText:"Euro wallet"}).locator('[data-action="edit-account"]').click();
 await page.locator("#finance-account-form input[name=name]").fill("Euro wallet revised");
 await page.locator("#finance-account-form button[data-form-submit]").click();
 let accounts=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});return (await r.json()).items});
 const primary=accounts.find(a=>a.name==="Primary wallet"),euro=accounts.find(a=>a.name==="Euro wallet revised");
 expect(primary.balance_minor).toBe(100000);expect(euro.balance_minor).toBe(10000);

 await page.getByTestId("finance-tab-home").click();
 await expect(home.locator(".homa-home-currency-breakdown")).toContainText("USD");
 await expect(home.locator(".homa-home-currency-breakdown")).toContainText("EUR");
 const visibleBalance=await home.locator(".homa-home-balance-amount").textContent();
 await home.locator('[data-action="toggle-balance"]').click();
 await expect(home.locator(".homa-home-balance-amount")).toHaveText("••••••");
 await home.locator('[data-action="toggle-balance"]').click();
 await expect(home.locator(".homa-home-balance-amount")).toHaveText(visibleBalance);

 const saveTransaction=async(accountId,kind,amount,note)=>{
  await home.locator('[data-action="'+kind+'"]').click();
  const form=page.locator("#finance-transaction-form");
  await expect(form).toBeVisible();
  await form.locator('select[name="account_id"]').selectOption(accountId);
  await form.locator('input[name="amount"]').fill(amount);
  await form.locator('input[name="merchant"]').fill(note);
  await form.locator("details.finance-note-details summary").click();
  await form.locator('textarea[name="note"]').fill(note);
  await form.locator("[data-form-submit]").click();
  await expect(form).toHaveCount(0);
 };
 await saveTransaction(primary.id,"expense","10.25","Lunch expense");
 await saveTransaction(euro.id,"expense","25.00","Euro lunch");
 await saveTransaction(primary.id,"income","5.00","Paycheck");
 accounts=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});return (await r.json()).items});
 expect(accounts.find(a=>a.name==="Primary wallet").balance_minor).toBe(99475);
 expect(accounts.find(a=>a.name==="Euro wallet revised").balance_minor).toBe(7500);
 const transactions=await page.evaluate(async()=>{const r=await fetch("/api/finance/transactions?limit=100&offset=0",{credentials:"include",cache:"no-store"});return (await r.json()).items});
 expect(transactions.find(x=>x.note==="Lunch expense").amount_minor).toBe(1025);
 expect(transactions.find(x=>x.note==="Euro lunch").amount_minor).toBe(2500);
 expect(transactions.find(x=>x.note==="Paycheck").kind).toBe("income");

 await page.getByTestId("finance-tab-activity").click();
 await expect(page.getByTestId("finance-transaction-row")).toHaveCount(3);
 await page.locator("[data-action=toggle-filters]").click();
 await page.locator("#finance-filter-account").selectOption(primary.id);
 await expect(page.getByTestId("finance-transaction-row")).toHaveCount(2);
 await page.locator("#finance-activity-search").fill("Lunch expense");
 await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1);
 await page.locator("#finance-activity-search").fill("");
 await page.locator("#finance-filter-account").selectOption("");
 await page.getByTestId("finance-transaction-row").filter({hasText:"Lunch expense"}).click();
 await expect(page.locator(".finance-detail-sheet")).toBeVisible();
 await page.locator(".finance-detail-sheet [data-action=edit-tx]").click();
 await page.locator('#finance-transaction-form input[name="amount"]').fill("12.00");
 await page.locator('#finance-transaction-form button[data-form-submit]').click();
 await expect(page.locator("#finance-transaction-form")).toHaveCount(0);
 accounts=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});return (await r.json()).items});
 expect(accounts.find(a=>a.name==="Primary wallet").balance_minor).toBe(99300);

 await page.getByTestId("finance-tab-stats").click();
 await expect(page.locator(".finance-stat.expense b").first()).toBeVisible();
 await expect(page.locator(".finance-stat.income b").first()).toBeVisible();
 await expect(page.getByTestId("finance-market-section")).toBeVisible();
 await expect(page.getByTestId("finance-market-section")).toContainText("Coming soon");
 await expect(page.locator(".finance-bars").first()).toBeVisible();
 await page.screenshot({path:testInfo.outputPath("finance-stats-shadow-home.png"),fullPage:true});

 await page.getByTestId("finance-tab-accounts").click();
 await page.locator("#finance-account-form input[name=name]").fill("Reserve wallet");
 await page.locator("#finance-account-form input[name=currency]").fill("USD");
 await page.locator("#finance-account-form input[name=opening]").fill("0");
 await page.locator("#finance-account-form button[data-form-submit]").click();
 accounts=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});return (await r.json()).items});
 const transferFrom=accounts.find(a=>a.name==="Primary wallet"),transferTo=accounts.find(a=>a.name==="Reserve wallet");
 expect(transferFrom&&transferTo).toBeTruthy();
 await page.getByTestId("finance-tab-home").click();
 await home.locator('[data-action="transfer"]').click();
 const transferForm=page.locator("#finance-transfer-form");
 await expect(transferForm).toBeVisible();
 await transferForm.locator('select[name="from_account_id"]').selectOption(transferFrom.id);
 await transferForm.locator('select[name="to_account_id"]').selectOption(transferTo.id);
 await transferForm.locator('input[name="amount"]').fill("5.00");
 const requestId=await transferForm.locator('input[name="request_id"]').inputValue();
 const occurredOn=await transferForm.locator('input[name="occurred_on"]').inputValue();
 await transferForm.locator("[data-form-submit]").click();
 await expect(transferForm).toHaveCount(0);
 const replay=await page.evaluate(async payload=>{const r=await fetch("/api/finance/transfers",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(payload)});return {status:r.status,body:await r.json()}},{from_account_id:transferFrom.id,to_account_id:transferTo.id,amount_minor:500,occurred_on:occurredOn,note:"",request_id:requestId});
 expect(replay.status).toBe(200);expect(replay.body.replayed).toBe(true);
 accounts=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});return (await r.json()).items});
 expect(accounts.find(a=>a.id===transferFrom.id).balance_minor).toBe(98800);
 expect(accounts.find(a=>a.id===transferTo.id).balance_minor).toBe(500);
 await page.getByTestId("finance-tab-activity").click();
 await page.locator("#finance-filter-type").selectOption("transfer");
 await expect(page.locator(".finance-transfer-row")).toHaveCount(1);
 page.once("dialog",dialog=>dialog.accept());
 await page.locator(".finance-transfer-row [data-action=delete-transfer]").click();
 await expect(page.locator(".finance-transfer-row")).toHaveCount(0);
 accounts=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});return (await r.json()).items});
 expect(accounts.find(a=>a.id===transferFrom.id).balance_minor).toBe(99300);
 expect(accounts.find(a=>a.id===transferTo.id).balance_minor).toBe(0);

 await page.getByTestId("finance-tab-home").click();
 await expect(home.locator(".homa-home-balance-amount")).toContainText("993");
 await page.getByTestId("finance-tab-activity").click();
 await page.locator("#finance-filter-type").selectOption("all");
 for(const note of ["Lunch expense","Euro lunch","Paycheck"]){
  const row=page.getByTestId("finance-transaction-row").filter({hasText:note});
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.locator(".finance-detail-sheet")).toBeVisible();
  page.once("dialog",dialog=>dialog.accept());
  await page.locator(".finance-detail-sheet [data-action=delete-tx]").click();
 }
 await expect(page.getByTestId("finance-transaction-row")).toHaveCount(0);
 await expect(page.locator(".finance-empty")).toBeVisible();
 accounts=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{cache:"no-store"});return (await r.json()).items});
 expect(accounts.find(a=>a.name==="Primary wallet").balance_minor).toBe(100000);
 expect(accounts.find(a=>a.name==="Euro wallet revised").balance_minor).toBe(10000);
 await page.getByTestId("finance-tab-home").click();
 await expect(home.locator(".homa-home-balance-amount")).toContainText("1,000");
 await home.getByTestId("finance-tab-more").click();
 const reportDownload=page.waitForEvent("download");
 await page.getByTestId("more-export-report").click();
 const report=await reportDownload;
 expect(report.suggestedFilename()).toMatch(/\.csv$/i);
 await home.getByTestId("finance-tab-more").click();
 await page.getByTestId("more-settings").click();
 await expect(page.locator("#finance-settings-form")).toBeVisible();
 await page.locator("#finance-settings-form input[name=default_currency]").fill("USD");
 await page.locator("#finance-settings-form button[data-form-submit]").click();
 await expect(page.locator("#global-alert-message")).toContainText("Financial settings saved.");
});

test("finance home layout stays inside mobile viewport and follows the selected language",async({page},testInfo)=>{
 await page.setViewportSize({width:360,height:640});
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="finance-home-"+randomUUID()+"@example.test",password="SecurePass123";
 const created=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return {status:r.status,body:await r.json()}},{...guard(),...regional,country:"US",language:"fa",date_locale:"fa",number_locale:"fa",numbering_system:"arabext",email,name:"Home Layout",password,confirm:password,account_type:"personal"});
 expect(created.status).toBe(200);
 const security=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return r.status});
 expect(security).toBe(200);
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const home=page.locator("#homa-personal-shadow-host");
 await expect(home).toBeVisible();
 for(const locale of ["fa","en","fr"]){
  await page.evaluate(async value=>{await window.HomaI18n.apply(value);document.documentElement.lang=value;document.documentElement.dir=value==="fa"?"rtl":"ltr";await window.HomaFinance.refresh()},locale);
  for(const viewport of [{width:360,height:640},{width:390,height:844},{width:412,height:915}]){
   await page.setViewportSize(viewport);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await expect(home.locator(".homa-personal-home")).toBeVisible();
   await expect(home.locator(".homa-home-balance")).toBeVisible();
   await expect(home.locator(".homa-home-actions")).toBeVisible();
   await expect(home.locator(".homa-personal-nav")).toBeVisible();
   const layout=await home.evaluate(host=>{
    const root=host.shadowRoot;
    const rect=selector=>{const r=root.querySelector(selector).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
    const nav=root.querySelector(".homa-personal-nav");
    const targets=[...root.querySelectorAll(".homa-home-bell,.homa-home-avatar,.homa-home-balance-top button,.homa-home-actions button,.homa-personal-nav button")].map(el=>el.getBoundingClientRect().height);
    return {width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,dir:root.querySelector(".homa-personal-home").getAttribute("dir"),header:rect(".homa-home-header"),brand:rect(".homa-home-brand"),avatar:rect(".homa-home-avatar"),balance:rect(".homa-home-balance"),actions:rect(".homa-home-actions"),assistant:rect(".homa-home-assistant"),nav:rect(".homa-personal-nav"),navPosition:getComputedStyle(nav).position,targets};
   });
   expect(layout.scrollWidth,JSON.stringify(viewport)+" no horizontal overflow").toBeLessThanOrEqual(layout.width);
   expect(layout.header.left).toBeGreaterThanOrEqual(14);
   expect(layout.header.right).toBeLessThanOrEqual(viewport.width-14);
   expect(layout.avatar.left).toBeGreaterThanOrEqual(14);
   expect(layout.avatar.right).toBeLessThanOrEqual(viewport.width-14);
   expect(layout.balance.width).toBeGreaterThan(0);
   expect(layout.balance.height).toBeGreaterThanOrEqual(160);
   expect(Math.abs(layout.actions.left-layout.balance.left)).toBeLessThanOrEqual(1);
   expect(Math.abs(layout.actions.right-layout.balance.right)).toBeLessThanOrEqual(1);
   expect(layout.navPosition).toBe("fixed");
   expect(layout.nav.bottom).toBeGreaterThanOrEqual(viewport.height-2);
   expect(layout.nav.bottom).toBeLessThanOrEqual(viewport.height+1);
   expect(layout.targets.every(height=>height>=44),JSON.stringify(layout.targets)).toBe(true);
   if(locale==="fa"){expect(layout.dir).toBe("rtl");await expect(home.locator(".homa-home-intro h1")).toContainText("سلام،")}
   else {expect(layout.dir).toBe("ltr");await expect(home.locator(".homa-home-intro h1")).toContainText(locale==="en"?"Hello,":"Bonjour,")}
   await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   const bottom=await home.evaluate(host=>({assistant:host.shadowRoot.querySelector(".homa-home-assistant").getBoundingClientRect().bottom,nav:host.shadowRoot.querySelector(".homa-personal-nav").getBoundingClientRect().top}));
   expect(bottom.assistant).toBeLessThanOrEqual(bottom.nav);
   await page.screenshot({path:testInfo.outputPath("finance-home-"+locale+"-"+viewport.width+"x"+viewport.height+".png"),fullPage:true,animations:"disabled"});
  }
 }
 await page.evaluate(()=>window.scrollTo(0,0));
 await home.getByTestId("finance-tab-more").click();
 await expect(page.getByTestId("finance-more-sheet")).toBeVisible();
 await page.getByTestId("more-settings").click();
 await expect(page.locator(".finance-view")).toHaveAttribute("data-finance-panel","settings");
 await expect(page.locator("#app-settings-details")).toBeVisible();
 await page.getByTestId("finance-tab-home").click();
 await expect(home.locator(".homa-personal-home")).toBeVisible();
});

test("transaction history sheet supports search, filters, day grouping and expansion",async({page})=>{
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="finance-history-"+randomUUID()+"@example.test",password="SecurePass123";
 const created=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return {status:r.status,body:await r.json()}},{...guard(),...regional,email,name:"Finance History",password,confirm:password,account_type:"personal"});
 expect(created.status).toBe(200);
 const security=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return r.status});
 expect(security).toBe(200);
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const home=page.locator("#homa-personal-shadow-host");
 await expect(home).toBeVisible();
 await page.evaluate(async()=>{await window.HomaI18n.apply("fa");document.documentElement.lang="fa";document.documentElement.dir="rtl"});
 await home.locator('[data-action="expense"]').click();
 await expect(page.getByTestId("finance-account-sheet")).toBeVisible();
 await page.locator("#finance-account-form input[name=name]").fill("کیف پول آزمایشی");
 await page.locator("#finance-account-form input[name=currency]").fill("USD");
 await page.locator("#finance-account-form input[name=opening]").fill("100");
 await page.locator("#finance-account-form [data-form-submit]").click();
 await expect(page.getByTestId("finance-account-sheet")).toHaveCount(0);
 const account=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts?limit=100",{credentials:"include",cache:"no-store"});return (await r.json()).items.find(item=>item.name==="کیف پول آزمایشی")||null});
 expect(account).not.toBeNull();
 await home.locator('[data-action="expense"]').click();
 const form=page.locator("#finance-transaction-form");
 await expect(form).toBeVisible();
 await page.getByTestId("transaction-amount").fill("12.00");
 await form.locator("details.finance-note-details summary").click();
 await form.locator("textarea[name=note]").fill("خرید آزمایشی");
 await page.getByTestId("transaction-submit").click();
 await expect(form).toHaveCount(0);
 await page.getByTestId("finance-tab-activity").click();
 const sheet=page.getByTestId("finance-transactions-sheet");
 await expect(sheet).toBeVisible();
 await expect(sheet).toContainText("تراکنش‌ها");
 await expect(sheet).toContainText("امروز");
 await page.getByTestId("finance-transactions-handle").click();
 await expect(sheet).toHaveClass(/is-expanded/);
 await page.getByTestId("finance-transactions-handle").click();
 await expect(sheet).not.toHaveClass(/is-expanded/);
 const handle=page.getByTestId("finance-transactions-handle");
 await handle.dispatchEvent("pointerdown",{pointerId:7,pointerType:"touch",clientY:110,button:0,buttons:1});
 await handle.dispatchEvent("pointerup",{pointerId:7,pointerType:"touch",clientY:55,button:0,buttons:0});
 await expect(sheet).toHaveClass(/is-expanded/);
 await handle.dispatchEvent("pointerdown",{pointerId:8,pointerType:"touch",clientY:55,button:0,buttons:1});
 await handle.dispatchEvent("pointerup",{pointerId:8,pointerType:"touch",clientY:110,button:0,buttons:0});
 await expect(sheet).not.toHaveClass(/is-expanded/);
 await page.getByTestId("finance-transactions-filter").click();
 await expect(page.getByTestId("finance-transactions-filters")).toHaveClass(/is-expanded/);
 await page.getByTestId("finance-filter-type").selectOption("expense");
 await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1);
 await page.getByTestId("finance-filter-account").selectOption({label:"کیف پول آزمایشی"});
 await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1);
 await page.getByTestId("finance-transactions-search").fill("خرید آزمایشی");
 await expect(page.getByTestId("finance-transaction-row")).toHaveCount(1);
 await page.getByTestId("finance-search-clear").click();
 await expect(page.getByTestId("finance-transactions-search")).toHaveValue("");
 await page.getByTestId("finance-filter-clear").click();
 await expect(page.getByTestId("finance-filter-type")).toHaveValue("all");
 await expect(page.locator("body")).not.toContainText("Bonjour");
 await expect(page.locator("body")).not.toContainText("Aperçu financier");
 for(const viewport of [{width:360,height:640},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  const dims=await page.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}));
  expect(dims.scrollWidth).toBeLessThanOrEqual(dims.width);
  await expect(page.getByTestId("bottom-nav")).toBeVisible();
 }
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

import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const guard = () => ({ website: "", startedAt: Date.now() - 4000 });
const regional = { country:"US",language:"en",currency:"EUR",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn" };
async function openReceiptScanner(page){
 const financeSheet=page.locator("#finance-sheet-root");
 if(await financeSheet.isVisible().catch(()=>false)){
  await page.keyboard.press("Escape");
  if(await financeSheet.isVisible().catch(()=>false)){
   const close=financeSheet.locator(".sheet-x,[data-sheet-close],button[aria-label='Close'],button[aria-label='بستن']").first();
   if(await close.isVisible().catch(()=>false))await close.click({force:true});
  }
  await expect(financeSheet).toBeHidden({timeout:10000});
 }
 await page.locator('[data-action="scan-receipt"]').click();
}

// Manual receipt mode: attachment is stored as-is after compression; OCR is never requested.
test("manual receipt attachment and expense/income/transfer ledger stay consistent",async({page})=>{
 test.setTimeout(120000);
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="manual-ledger-"+randomUUID()+"@example.test",password="SecurePass123";
 const registration=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return{status:r.status,body:await r.json()}},{...guard(),...regional,email,name:"Manual Test",password,confirm:password,account_type:"personal"});
 expect(registration.status).toBe(200);
 const security=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return r.status});
 expect(security).toBe(200);
 const accounts=await page.evaluate(async()=>Promise.all(["Source","Destination"].map(async name=>{const r=await fetch("/api/finance/accounts",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({name,account_type:"bank",currency:"EUR",opening_balance_minor:100000})});return{status:r.status,body:await r.json()}})));
 expect(accounts.map(x=>x.status)).toEqual([201,201]);
 const source=accounts[0].body.item.id,destination=accounts[1].body.item.id;
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 let scanRequests=0;
 await page.route("**/api/finance/receipts/scan",async route=>{scanRequests++;await route.fulfill({status:500,body:"unexpected OCR request"})});
 const pngBase64=await page.evaluate(()=>{const canvas=document.createElement("canvas");canvas.width=900;canvas.height=600;const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,900,600);ctx.fillStyle="#111";ctx.font="bold 32px sans-serif";ctx.fillText("MANUAL RECEIPT",40,80);ctx.font="24px sans-serif";ctx.fillText("EUR 10.00",40,160);return canvas.toDataURL("image/png").split(",")[1]});
 const png=Buffer.from(pngBase64,"base64");
 // The former home receipt entry opens the expense form directly; no waiting/review screen is shown.
 await page.locator('[data-action="scan-receipt"]').click();
 await expect(page.getByTestId("finance-transaction-form")).toBeVisible();
 await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("");
 await expect(page.locator("#finance-transaction-form [name=occurred_on]")).not.toHaveValue("");
 await page.locator("#finance-transaction-form [data-action=receipt-attach]").click();
 await page.locator("#finance-receipt-attach").setInputFiles({name:"receipt.png",mimeType:"image/png",buffer:png});
 await expect(page.locator("#finance-transaction-form [name=receipt_id]")).not.toHaveValue("",{timeout:20000});
 await expect(page.locator("#finance-transaction-form [data-receipt-upload-status]")).toContainText("تصویر رسید پیوست شد");
 await expect(page.locator("#finance-transaction-form #finance-receipt-preview")).toBeVisible();
 await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("");
 await expect(page.locator("#finance-transaction-form [name=occurred_on]")).not.toHaveValue("");
 await page.locator("#finance-transaction-form [name=account_id]").selectOption(source);
 await page.locator("#finance-transaction-form [name=amount]").fill("10.00");
 await page.locator("#finance-transaction-form [name=occurred_on]").fill("2026-12-15");
 const readiness=await page.locator("#finance-transaction-form").evaluate(form=>({valid:form.checkValidity(),required:[...form.elements].filter(el=>el.required).map(el=>({name:el.name,value:el.value,valid:el.checkValidity(),type:el.type})),account:form.elements.account_id?.value,kind:form.elements.kind?.value,buttonDisabled:form.querySelector("[data-form-submit]")?.disabled,guard:form.querySelector("[data-form-submit]")?.dataset.manualGuardState||null,minorDebug:window.__HomaMinorDebug||null}));
 console.log("MANUAL_FORM_READINESS",JSON.stringify(readiness));
 await expect(page.locator("#finance-transaction-form [data-form-submit]")).toBeEnabled({timeout:5000});
 await page.locator("#finance-transaction-form [data-form-submit]").click();
 await expect(page.locator("#finance-transaction-form")).toHaveCount(0);
 // Record income on the same account.
 await page.locator('[data-action="income"]').click();
 await expect(page.getByTestId("finance-transaction-form")).toBeVisible();
 await page.locator("#finance-transaction-form [name=account_id]").selectOption(source);
 await page.locator("#finance-transaction-form [name=amount]").fill("20.00");
 await page.locator("#finance-transaction-form [name=occurred_on]").fill("2026-12-15");
 await page.locator("#finance-transaction-form [data-form-submit]").click();
 await expect(page.locator("#finance-transaction-form")).toHaveCount(0);
 // Transfer must affect both balances but remain outside transaction income/expense totals.
 await page.locator('[data-action="transfer"]').click();
 await expect(page.getByTestId("finance-transfer-form")).toBeVisible();
 await page.locator("#finance-transfer-form [name=from_account_id]").selectOption(source);
 await page.locator("#finance-transfer-form [name=to_account_id]").selectOption(destination);
 await page.locator("#finance-transfer-form [name=amount]").fill("5.00");
 await page.locator("#finance-transfer-form [name=occurred_on]").fill("2026-12-15");
 await page.locator("#finance-transfer-form [data-form-submit]").click();
 await expect(page.locator("#finance-transfer-form")).toHaveCount(0);
 const ledger=await page.evaluate(async()=>{const [a,t,x]=await Promise.all([fetch("/api/finance/accounts?limit=100",{credentials:"include",cache:"no-store"}),fetch("/api/finance/transactions?limit=100",{credentials:"include",cache:"no-store"}),fetch("/api/finance/transfers?limit=100",{credentials:"include",cache:"no-store"})]);return{accounts:(await a.json()).items||[],transactions:(await t.json()).items||[],transfers:(await x.json()).items||[]}});
 const src=ledger.accounts.find(x=>x.id===source),dst=ledger.accounts.find(x=>x.id===destination);
 expect(Number(src.balance_minor)).toBe(100000-1000+2000-500);
 expect(Number(dst.balance_minor)).toBe(100000+500);
 expect(ledger.transactions.some(x=>x.kind==="expense"&&Number(x.amount_minor)===1000)).toBeTruthy();
 expect(ledger.transactions.some(x=>x.kind==="income"&&Number(x.amount_minor)===2000)).toBeTruthy();
 expect(ledger.transactions.some(x=>x.kind==="transfer")).toBeFalsy();
 expect(ledger.transfers.some(x=>x.from_account_id===source&&x.to_account_id===destination&&Number(x.amount_minor)===500)).toBeTruthy();
 // The server rejects OCR while the feature flag is absent/false.
 const disabled=await page.evaluate(async()=>{const body=new FormData();body.append("file",new Blob(["not-an-image"],{type:"image/png"}),"disabled.png");const r=await fetch("/api/finance/receipts/scan",{method:"POST",credentials:"include",body});return{status:r.status,body:await r.json()}}); 
 expect(disabled.status).toBe(409);expect(disabled.body.code).toBe("RECEIPT_AI_DISABLED");
 expect(scanRequests).toBe(0);
 await page.setViewportSize({width:360,height:780});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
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
    for (const transfer of transfers.items || []) {
      if (transfer.receipt_id) {
        const receipt = await fetch("/api/finance/receipts/" + encodeURIComponent(transfer.receipt_id), { method: "DELETE", credentials: "include" });
        if (!receipt.ok && receipt.status !== 404) throw new Error("Receipt cleanup failed");
      }
    }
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

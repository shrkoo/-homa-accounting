import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const guard = () => ({ website: "", startedAt: Date.now() - 4000 });
const regional = { country:"US",language:"en",currency:"EUR",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn" };
// A 1600px synthetic bank receipt exercises image preparation; the scan endpoint is stubbed so this test does not claim live model OCR.
test("smart receipt scan classifies a transfer and persists the linked image",async({page})=>{
 test.setTimeout(120000);
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="manual-receipt-"+randomUUID()+"@example.test",password="SecurePass123";
 const registration=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return{status:r.status,body:await r.json()}},{...guard(),...regional,email,name:"Manual Receipt",password,confirm:password,account_type:"personal"});
 expect(registration.status).toBe(200);
 const security=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return r.status});
 expect(security).toBe(200);
 const accounts=await page.evaluate(async()=>Promise.all(["Source","Destination"].map(async name=>{const r=await fetch("/api/finance/accounts",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({name,account_type:"bank",currency:"EUR",opening_balance_minor:0})});return{status:r.status,body:await r.json()}})));
 expect(accounts.map(x=>x.status)).toEqual([201,201]);
 const source=accounts[0].body.item.id,destination=accounts[1].body.item.id;
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 let scanRequests=0,scanFixture={success:true,request_id:"fixture-receipt-scan",model:"gemini-4-argon",provider:"gemini",is_receipt:true,processing_ms:42,timings_ms:{lookup:2,image_encode:3,model:30,server_total:42},technical_details:[{provider:"Gemini",model:"gemini-4-argon",http_status:200,stage:"complete",duration_ms:30,message:"fixture success"}],fields:{is_receipt:{value:true,confidence:"high",evidence:"receipt"},direction:{value:"transfer",confidence:"high",evidence:"transfer between own accounts"},amount:{value:"12.34",confidence:"high",evidence:"Amount 12.34 EUR"},currency:{value:"EUR",confidence:"high",evidence:"EUR"},date:{value:"2024-10-14",confidence:"high",evidence:"Date 14 Oct 2024"},date_raw:{value:"14 Oct 2024",confidence:"high",evidence:"Date 14 Oct 2024"},from_account_id:{value:source,confidence:"high",evidence:"Source"},to_account_id:{value:destination,confidence:"high",evidence:"Destination"},receipt_text:{value:"Transfer between own accounts",confidence:"high",evidence:"Transfer"}}};
 await page.route(/\\/api\\/finance\\/receipts\\/scan$/,async route=>{scanRequests++;await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(scanFixture)})});
 const pngBase64=await page.evaluate(()=>{const canvas=document.createElement("canvas");canvas.width=1600;canvas.height=1000;const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,1600,1000);ctx.fillStyle="#111";ctx.font="bold 54px sans-serif";ctx.fillText("BANK TRANSFER RECEIPT",90,140);ctx.font="36px sans-serif";["Date: 14 Oct 2024","Amount: 12.34 EUR","From account: Source","To account: Destination","Reference: SAMPLE-2026"].forEach((line,index)=>ctx.fillText(line,100,260+index*110));return canvas.toDataURL("image/png").split(",")[1]});const png=Buffer.from(pngBase64,"base64");
 await page.locator('[data-action="scan-receipt"]').click();
 await expect(page.getByTestId("finance-receipt-options")).toBeVisible();
 await expect(page.getByTestId("finance-receipt-options")).not.toContainText("راهنمای اسکن رسید");
 await page.locator("#finance-receipt-gallery").setInputFiles({name:"transfer.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("finance-transfer-form")).toBeVisible();
 await expect(page.locator("#finance-transfer-form [data-transfer-receipt-review]")).toContainText("12.34");
 const receiptInput=page.locator("#finance-transfer-form [name=receipt_id]");
 await expect(receiptInput).not.toHaveValue("",{timeout:20000});
 await expect(page.locator("#finance-transfer-form [data-receipt-upload-status]")).toContainText("تصویر رسید ذخیره شد");
 await page.locator('#finance-transfer-form [name="from_account_id"]').selectOption(source);
 await page.locator('#finance-transfer-form [name="to_account_id"]').selectOption(destination);
 await page.locator('#finance-transfer-form [name="amount"]').fill("12.34");
 await page.locator('#finance-transfer-form [name="occurred_on"]').fill("2024-10-14");
 await page.locator('#finance-transfer-form [data-form-submit]').click();
 await expect(page.locator("#finance-transfer-form")).toHaveCount(0);
 expect(scanRequests).toBe(1);
 const saved=await page.evaluate(async()=>{const r=await fetch("/api/finance/transfers?limit=100",{credentials:"include",cache:"no-store"});const b=await r.json();return (b.items||[]).find(x=>x.receipt_id)});
 expect(saved).toBeTruthy();expect(saved.receipt_id).toBeTruthy();
 const receipt=await page.evaluate(async id=>{const r=await fetch("/api/finance/receipts/"+encodeURIComponent(id),{credentials:"include",cache:"no-store"});return{status:r.status,type:r.headers.get("content-type"),bytes:(await r.arrayBuffer()).byteLength}},saved.receipt_id);
 expect(receipt.status).toBe(200);expect(receipt.type).toContain("image/png");expect(receipt.bytes).toBeGreaterThan(20);
 // A fallback-provider European receipt: an absent amount-in-words field must not invalidate its numeric amount.
 scanFixture={success:true,request_id:"fixture-european-fallback",model:"qwen/qwen3.8-27b",provider:"groq",is_receipt:true,processing_ms:3200,timings_ms:{lookup:2,image_encode:3,model:3100,server_total:3200},technical_details:[{provider:"Gemini",model:"gemini-4-argon",http_status:429,stage:"http",duration_ms:1200,message:"Gemini quota exceeded; fallback used"},{provider:"Groq",model:"qwen/qwen3.8-27b",http_status:200,stage:"complete",duration_ms:1900,message:"fallback success"}],fields:{is_receipt:{value:true,confidence:"high",evidence:"receipt"},direction:{value:"expense",confidence:"low",evidence:"classification uncertain"},amount:{value:"1234.56",confidence:"high",evidence:"Total: € 1.234,56"},currency:{value:"EUR",confidence:"high",evidence:"€"},date:{value:"2026-12-15",confidence:"high",evidence:"24 آذر 1405"},date_raw:{value:"24 آذر 1405",confidence:"high",evidence:"24 آذر 1405"},amount_words:{value:null,confidence:"low",evidence:""},receipt_text:{value:"Total: € 1.234,56\\nDate: 24 آذر 1405\\nPayment",confidence:"high",evidence:""}}};
 await page.locator('[data-action="scan-receipt"]').click();
 await expect(page.getByTestId("finance-receipt-options")).toBeVisible();
 await page.locator("#finance-receipt-gallery").setInputFiles({name:"european.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("finance-transaction-form")).toBeVisible();
 await expect(page.locator("#finance-transaction-form [name=kind]")).toHaveValue("expense");
 await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("1234.56");
 await expect(page.locator("#finance-transaction-form [name=occurred_on]")).toHaveValue("2026-12-15");
 await expect(page.locator("#finance-transaction-form [data-amount-words]")).toHaveText("");
 await expect(page.locator("#finance-transaction-form [data-receipt-ocr-status]")).toContainText("مدل جایگزین");
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await page.locator('[data-testid="finance-tab-activity"]').click();
 await expect(page.locator(".finance-transfer-row .finance-receipt-download")).toBeVisible();
});

test("European receipt fallback fills amount, named-month date, and selected expense kind",async({page})=>{
 test.setTimeout(120000);
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="euro-receipt-"+randomUUID()+"@example.test",password="SecurePass123";
 const registration=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return{status:r.status,body:await r.json()}},{...guard(),...regional,email,name:"Euro Receipt",password,confirm:password,account_type:"personal"});
 expect(registration.status).toBe(200);
 const security=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return r.status});
 expect(security).toBe(200);
 const accountResult=await page.evaluate(async()=>{const r=await fetch("/api/finance/accounts",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({name:"Euro checking",account_type:"bank",currency:"EUR",opening_balance_minor:0})});return{status:r.status,body:await r.json()}});
 expect(accountResult.status).toBe(201);
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expect(page.locator(".homa-home-change").first()).toContainText("جدید");
 const payload={success:true,request_id:"euro-fallback-fixture",model:"qwen/qwen3.8-27b",provider:"groq",is_receipt:true,processing_ms:5200,timings_ms:{lookup:2,image_encode:3,model:5200,server_total:5210},technical_details:[{provider:"Gemini",model:"gemini-4-argon",http_status:400,stage:"http",duration_ms:15000,message:"Gemini request rejected (fixture)"},{provider:"Groq",model:"qwen/qwen3.8-27b",http_status:200,stage:"complete",duration_ms:5200,message:"Valid fallback response"}],fields:{is_receipt:{value:true,confidence:"high",evidence:"receipt"},direction:{value:"expense",confidence:"low",evidence:"Payment receipt"},amount:{value:"1234.56",confidence:"medium",evidence:"Total amount: € 1.234,56"},currency:{value:"EUR",confidence:"high",evidence:"EUR"},date:{value:"2026-12-15",confidence:"medium",evidence:"24 آذر 1405"},date_raw:{value:"24 آذر 1405",confidence:"medium",evidence:"24 آذر 1405"},amount_words:{value:null,confidence:"low",evidence:""},receipt_text:{value:"Payment receipt\\nTotal amount: € 1.234,56\\nDate: 24 آذر 1405",confidence:"high",evidence:"receipt text"},document_type:{value:"payment receipt",confidence:"high",evidence:"Payment receipt"}}};
 await page.route(/\\/api\\/finance\\/receipts\\/scan$/,route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(payload)}));
 const pngBase64=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=1600;c.height=1000;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,1600,1000);x.fillStyle="#111";x.font="bold 48px sans-serif";x.fillText("PAYMENT RECEIPT",80,130);x.font="36px sans-serif";x.fillText("Total amount: EUR 1.234,56",80,280);x.fillText("Date: 24 Azar 1405",80,400);return c.toDataURL("image/png").split(",")[1]});
 await page.locator('[data-action="scan-receipt"]').click();
 await page.locator("#finance-receipt-gallery").setInputFiles({name:"european-receipt.png",mimeType:"image/png",buffer:Buffer.from(pngBase64,"base64")});
 await expect(page.getByTestId("finance-transaction-form")).toBeVisible();
 const form=page.locator("#finance-transaction-form");
 await expect(form.locator('[name="kind"]')).toHaveValue("expense");
 await expect(form.locator('[data-transaction-kind="expense"]')).toHaveClass(/active/);
 await expect(form.locator('[name="amount"]')).toHaveValue("1234.56");
 await expect(form.locator('[name="occurred_on"]')).toHaveValue("2026-12-15");
 await expect(form.locator("[data-amount-words]")).toBeHidden();
 await expect(form).toContainText("جزئیات فنی خواندن رسید");
 await expect(form).toContainText("HTTP 400");
 await expect(form).toContainText("15000ms");
 const receiptId=await form.locator('[name="receipt_id"]').inputValue();
 if(receiptId)await page.evaluate(async id=>{const r=await fetch("/api/finance/receipts/"+encodeURIComponent(id),{method:"DELETE",credentials:"include"});if(!r.ok&&r.status!==404)throw new Error("receipt cleanup failed")},receiptId);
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

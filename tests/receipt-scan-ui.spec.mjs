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

// A 1600px synthetic bank receipt exercises image preparation; the scan endpoint is stubbed so this test does not claim live model OCR.
test("smart receipt scan classifies a transfer and persists the linked image",async({page})=>{
 test.setTimeout(120000);
 await page.goto("/");
 await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 const email="manual-receipt-"+randomUUID()+"@example.test",password="SecurePass123";
 const registration=await page.evaluate(async data=>{const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify(data)});return{status:r.status,body:await r.json()}},{...guard(),...regional,email,name:"رسول علی زاده",password,confirm:password,account_type:"personal"});
 expect(registration.status).toBe(200);
 const security=await page.evaluate(async()=>{const r=await fetch("/api/auth/security",{method:"POST",headers:{"content-type":"application/json"},credentials:"include",body:JSON.stringify({action:"setup",method:"none",account_type:"personal"})});return r.status});
 expect(security).toBe(200);
 const accounts=await page.evaluate(async()=>Promise.all(["Source","Destination"].map(async name=>{const r=await fetch("/api/finance/accounts",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({name,account_type:"bank",currency:"EUR",opening_balance_minor:0})});return{status:r.status,body:await r.json()}})));
 expect(accounts.map(x=>x.status)).toEqual([201,201]);
 const source=accounts[0].body.item.id,destination=accounts[1].body.item.id;
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await expect(page.locator(".homa-home-change").first()).toContainText("جدید");
 let scanRequests=0,scanFixture={success:true,request_id:"fixture-receipt-scan",model:"gemini-4-carbon",provider:"gemini",is_receipt:true,processing_ms:42,timings_ms:{lookup:2,image_encode:3,model:30,server_total:42},technical_details:[{provider:"Gemini",model:"gemini-4-carbon",http_status:200,stage:"complete",duration_ms:30,message:"fixture success"}],fields:{is_receipt:{value:true,confidence:"high",evidence:"receipt"},direction:{value:"transfer",confidence:"high",evidence:"transfer between own accounts"},amount:{value:"12.34",confidence:"high",evidence:"Amount 12.34 EUR"},currency:{value:"EUR",confidence:"high",evidence:"EUR"},date:{value:"2024-10-14",confidence:"high",evidence:"Date 14 Oct 2024"},date_raw:{value:"14 Oct 2024",confidence:"high",evidence:"Date 14 Oct 2024"},from_account_id:{value:source,confidence:"high",evidence:"Source"},to_account_id:{value:destination,confidence:"high",evidence:"Destination"},receipt_text:{value:"Transfer between own accounts",confidence:"high",evidence:"Transfer"}}};
 await page.route(new RegExp("api/finance/receipts/scan$"),async route=>{scanRequests++;await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(scanFixture)})});
 const pngBase64=await page.evaluate(()=>{const canvas=document.createElement("canvas");canvas.width=1600;canvas.height=1000;const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,1600,1000);ctx.fillStyle="#111";ctx.font="bold 54px sans-serif";ctx.fillText("BANK TRANSFER RECEIPT",90,140);ctx.font="36px sans-serif";["Date: 14 Oct 2024","Amount: 12.34 EUR","From account: Source","To account: Destination","Reference: SAMPLE-2026"].forEach((line,index)=>ctx.fillText(line,100,260+index*110));return canvas.toDataURL("image/png").split(",")[1]});const png=Buffer.from(pngBase64,"base64");
 await openReceiptScanner(page);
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
 // The Windmill sample: retired Gemini model is retried with a current vision model; Groq remains the comparison read.
 scanFixture={success:true,request_id:"fixture-windmill-gemini-retry",model:"gemini-4-carbon",provider:"gemini",is_receipt:true,processing_ms:5100,timings_ms:{lookup:2,image_encode:3,model:5000,server_total:5100},technical_details:[
  {provider:"Gemini",model:"gemini-retired-vision",http_status:404,stage:"http",duration_ms:120,message:"This Gemini vision model is no longer available to new users. LONG_DIAGNOSTIC_WITHOUT_SPACES_0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"},
  {provider:"Gemini",model:"gemini-4-carbon",http_status:200,stage:"complete",duration_ms:2800,message:"پاسخ JSON معتبر دریافت شد."},
  {provider:"Groq",model:"qwen/qwen3.8-27b",http_status:200,stage:"complete",duration_ms:2100,message:"comparison success"}
 ],fields:{is_receipt:{value:true,confidence:"high",evidence:"receipt"},direction:{value:"income",confidence:"high",evidence:"Received from"},counterparty:{value:"Windmill Fashion Imports B.V.",confidence:"high",evidence:"Received from Windmill Fashion Imports B.V."},merchant:{value:"Windmill Fashion Imports B.V.",confidence:"high",evidence:"Received from Windmill Fashion Imports B.V."},amount:{value:null,confidence:"low",evidence:"",review_options:[{value:"340.50",source:"Gemini",label:"340.50"},{value:"304.50",source:"Groq",label:"304.50"}],review_reason:"دو خواندن مستقل متفاوت است"},currency:{value:"EUR",confidence:"high",evidence:"EUR"},date:{value:null,confidence:"low",evidence:"",review_options:[{value:"2026-11-23",source:"Gemini",label:"2026-11-23"},{value:"2026-11-13",source:"Groq",label:"2026-11-13"}],review_reason:"دو خواندن مستقل متفاوت است"},date_raw:{value:"23-Nov-2026",confidence:"high",evidence:"23-Nov-2026"},amount_words:{value:null,confidence:"low",evidence:""},amount_bbox:{x:.12,y:.28,width:.28,height:.07},date_bbox:{x:.12,y:.52,width:.22,height:.06},receipt_text:{value:"Receipt / Received from Windmill Fashion Imports B.V. / EUR 340.50 / 23-Nov-2026",confidence:"high",evidence:""}}};
 await openReceiptScanner(page);
 await expect(page.getByTestId("finance-receipt-options")).toBeVisible();
 await page.locator("#finance-receipt-gallery").setInputFiles({name:"european.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("finance-transaction-form")).toBeVisible();
 await expect(page.locator("#finance-transaction-form [name=kind]")).toHaveValue("income");
 await expect(page.locator("#finance-transaction-form [data-receipt-field=direction] [data-receipt-confidence]")).toHaveCount(0);
 await expect(page.locator("#finance-transaction-form [data-receipt-choice=amount]")).toBeVisible();
 await expect(page.locator("#finance-transaction-form [data-receipt-choice=date]")).toBeVisible();
 await page.locator("#finance-transaction-form [data-receipt-choice=amount] button").filter({hasText:"340.50"}).click();
 await page.locator("#finance-transaction-form [data-receipt-choice=date] button").filter({hasText:"2026-11-23"}).click();
 await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("340.50");
 await expect(page.locator("#finance-transaction-form [name=occurred_on]")).toHaveValue("2026-11-23");
 await expect(page.locator("#finance-transaction-form [name=merchant]")).toHaveValue("Windmill Fashion Imports B.V.");
 await expect(page.locator("#finance-transaction-form [data-amount-words]")).toHaveText("");
 await expect(page.locator("#finance-transaction-form [data-amount-words]")).toHaveClass(/hidden/);
 await expect(page.locator("#finance-receipt-ocr-status")).not.toContainText("مدل جایگزین");
 expect(scanRequests).toBe(3);
 await expect(page.locator("#finance-receipt-ocr-status details pre")).toContainText("HTTP 404");
 await expect(page.locator("#finance-receipt-ocr-status details pre")).toContainText("gemini-4-carbon");
 await expect(page.locator("#finance-receipt-ocr-status details pre")).toContainText("success");
 await expect(page.locator("#finance-receipt-ocr-status details pre")).toContainText("Gemini gemini-4-carbon: success / gemini-4-carbon / HTTP 200");
 await expect(page.locator("#finance-receipt-ocr-status details pre")).toContainText("2800ms");
 await expect(page.locator("#finance-receipt-ocr-status details pre")).toContainText("qwen/qwen3.8-27b");
 await expect(page.locator("#finance-transaction-form")).toContainText("HTTP 404");
 await expect(page.locator("#finance-transaction-form")).toContainText("2800ms");
 await page.setViewportSize({width:360,height:780});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
 await expect(page.locator("#finance-receipt-ocr-status details pre")).toContainText("qwen/qwen3.8-27b");
 await page.setViewportSize({width:1280,height:900});
 await expect(page.locator("#finance-transaction-form [name=receipt_id]")).not.toHaveValue("",{timeout:20000});
 const euroReceiptId=await page.locator("#finance-transaction-form [name=receipt_id]").inputValue();
 if(euroReceiptId)await page.evaluate(async id=>{const r=await fetch("/api/finance/receipts/"+encodeURIComponent(id),{method:"DELETE",credentials:"include"});if(!r.ok&&r.status!==404)throw new Error("European fixture receipt cleanup failed")},euroReceiptId);
 await page.locator("#finance-sheet-root .sheet-x").click();
 scanFixture={success:true,request_id:"fixture-manual-entry",model:"qwen/qwen3.8-27b",provider:"groq",gemini_quota_exhausted:true,is_receipt:true,processing_ms:1800,timings_ms:{lookup:2,image_encode:3,model:1700,server_total:1800},technical_details:[{provider:"Gemini",model:"gemini-4-carbon",http_status:429,stage:"http",duration_ms:500,message:"Quota exceeded for your tier. Check billing at https://aistudio.google.com/rate-limit."},{provider:"Gemini",model:"gemini-4-carbon",http_status:429,stage:"http",duration_ms:500,message:"Quota exceeded for your tier. Check billing at https://aistudio.google.com/rate-limit."},{provider:"Groq",model:"qwen/qwen3.8-27b",http_status:200,stage:"complete",duration_ms:1700,message:"fallback success"}],fields:{is_receipt:{value:true,confidence:"high",evidence:"receipt"},direction:{value:null,confidence:"low",evidence:""},amount:{value:null,confidence:"low",evidence:"",review_options:[{value:"200.00",source:"Gemini",label:"200.00"},{value:"201.00",source:"Groq",label:"201.00"}]},currency:{value:"EUR",confidence:"high",evidence:"EUR"},date:{value:null,confidence:"low",evidence:"",review_options:[{value:"2026-11-20",source:"Gemini",label:"2026-11-20"},{value:"2026-11-21",source:"Groq",label:"2026-11-21"}]},receipt_text:{value:"Receipt / EUR / manual review required",confidence:"high",evidence:""}}};
 await openReceiptScanner(page);
 await page.locator("#finance-receipt-gallery").setInputFiles({name:"manual.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("finance-transaction-form")).toBeVisible();
 await expect(page.locator("#finance-transaction-form [name=kind]")).toHaveValue("");
 await expect(page.locator("#finance-transaction-form [data-transaction-kind].active")).toHaveCount(0);
 await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("");
 await expect(page.locator("#finance-transaction-form [name=occurred_on]")).toHaveValue("");
 await expect(page.locator("#finance-transaction-form [data-receipt-choice=amount]")).toContainText("Gemini");
 await expect(page.locator("#finance-transaction-form [data-receipt-choice=amount]")).toContainText("Qwen");
 await expect(page.locator("#finance-receipt-ocr-status")).toContainText("سهمیه Gemini");
 await page.locator("#finance-transaction-form [name=account_id]").selectOption(source);
 await page.locator("#finance-transaction-form [data-transaction-kind=expense]").click();
 await page.locator("#finance-transaction-form [name=amount]").fill("200.00");
 await page.locator("#finance-transaction-form [name=occurred_on]").fill("2026-11-20");
 const receiptSubmitDebug=await page.locator("#finance-transaction-form").evaluate(form=>({kind:form.elements.kind?.value,account:form.elements.account_id?.value,amount:form.elements.amount?.value,date:form.elements.occurred_on?.value,disabled:form.querySelector("[data-form-submit]")?.disabled,pending:[...form.querySelectorAll('[data-receipt-choice-pending="true"]')].map(x=>x.dataset.receiptChoice),currencyLabel:form.querySelector("[data-amount-currency]")?.textContent,uncertain:form.querySelectorAll(".receipt-field-uncertain,[data-receipt-confidence]").length,summary:form.querySelector("[data-receipt-final-summary]")?.textContent}));
 console.log("RECEIPT_SUBMIT_DEBUG",JSON.stringify(receiptSubmitDebug));
 await expect(page.locator("#finance-transaction-form [data-form-submit]")).toBeEnabled();
 await expect(page.locator("#finance-transaction-form [data-receipt-final-summary]")).toContainText("200.00");
 const manualReceiptId=await page.locator("#finance-transaction-form [name=receipt_id]").inputValue();
 if(manualReceiptId)await page.evaluate(async id=>{const r=await fetch("/api/finance/receipts/"+encodeURIComponent(id),{method:"DELETE",credentials:"include"});if(!r.ok&&r.status!==404)throw new Error("Manual fixture receipt cleanup failed")},manualReceiptId);
 await page.locator("#finance-sheet-root .sheet-x").click();
 scanFixture={success:true,request_id:"fixture-blubank-user-roles",model:"gemini-4-carbon",provider:"gemini",is_receipt:true,processing_ms:4200,timings_ms:{lookup:2,image_encode:3,model:4100,server_total:4200},technical_details:[{provider:"Gemini",model:"gemini-4-carbon",http_status:200,stage:"complete",duration_ms:2200,message:"fixture success"},{provider:"Groq",model:"qwen/qwen3.8-27b",http_status:200,stage:"complete",duration_ms:1900,message:"comparison success"}],fields:{is_receipt:{value:true,confidence:"high",evidence:"receipt"},direction:{value:"transfer",confidence:"high",evidence:"انتقال بین حساب‌ها"},sender:{value:"شیردل علی زاده",confidence:"high",evidence:"انتقال‌دهنده شیردل علی زاده"},recipient:{value:"رسول علی زاده",confidence:"high",evidence:"گیرنده رسول علی زاده"},counterparty:{value:"رسول علی زاده",confidence:"high",evidence:"گیرنده رسول علی زاده"},merchant:{value:"رسول علی زاده",confidence:"high",evidence:"گیرنده رسول علی زاده"},amount:{value:"50000",confidence:"high",evidence:"۵۰٬۰۰۰ ریال"},currency:{value:"IRR",confidence:"high",evidence:"ریال"},date:{value:"2026-12-15",confidence:"high",evidence:"۲۴ آذر ۱۴۰۵"},date_raw:{value:"سه‌شنبه، ۲۴ آذر ۱۴۰۵",confidence:"high",evidence:"سه‌شنبه، ۲۴ آذر ۱۴۰۵"},time:{value:"11:33",confidence:"high",evidence:"۱۱:۳۳"},amount_words:{value:null,confidence:"low",evidence:""},receipt_text:{value:"رسید انتقال موفق / سه‌شنبه، ۲۴ آذر ۱۴۰۵ ۱۱:۳۳ / ۵۰٬۰۰۰ ریال / انتقال‌دهنده شیردل علی زاده / گیرنده رسول علی زاده / بلو به بلو / blubank.com / IR-40...",confidence:"high",evidence:""}}};
 await openReceiptScanner(page);
 await expect(page.getByTestId("finance-receipt-options")).toBeVisible();
 await page.locator("#finance-receipt-gallery").setInputFiles({name:"blubank.png",mimeType:"image/png",buffer:png});
 await expect(page.getByTestId("finance-transaction-form")).toBeVisible();
 await expect(page.locator("#finance-transaction-form [name=kind]")).toHaveValue("income");
 await expect(page.locator("#finance-transaction-form [name=merchant]")).toHaveValue("شیردل علی زاده");
 await expect(page.locator("#finance-transaction-form [name=amount]")).toHaveValue("50000");
 await expect(page.locator("#finance-transaction-form [name=occurred_on]")).toHaveValue("2026-12-15");
 await expect(page.locator("#finance-transaction-form [data-amount-currency]")).toHaveText("ریال");
 await expect(page.locator("#finance-transaction-form")).toContainText("ساخت حساب ریالی");
 const blueReceiptId=await page.locator("#finance-transaction-form [name=receipt_id]").inputValue();
 if(blueReceiptId)await page.evaluate(async id=>{const r=await fetch("/api/finance/receipts/"+encodeURIComponent(id),{method:"DELETE",credentials:"include"});if(!r.ok&&r.status!==404)throw new Error("Blue fixture receipt cleanup failed")},blueReceiptId);
 await page.reload();await page.waitForFunction(()=>window.HomaReady===true&&window.HomaRegionalReady===true);
 await page.locator('[data-testid="finance-tab-activity"]').click();
 await expect(page.locator(".finance-transfer-row .finance-receipt-download")).toBeVisible();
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

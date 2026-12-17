test("crypto rates use a verified exchange source and never invent prices",async({request})=>{
 const response=await request.get("/api/finance/rates");
 expect([200,503]).toContain(response.status());
 const data=await response.json();
 if(data.available){
  expect(["Wallex","Nobitex"]).toContain(data.source);
  expect(data.sourceUrl).toMatch(/^https:\/\//);
  expect(data.fetchedAt).toBeGreaterThan(0);
  expect(data.rates.length).toBeLessThanOrEqual(50);
  const usdt=data.rates.find(rate=>rate.symbol==="USDT");
  expect(usdt,"USDT live price is required").toBeTruthy();
  expect(Number(usdt.price_toman)).toBeGreaterThan(0);
  for(const symbol of ["BTC","ETH"]){const item=data.rates.find(rate=>rate.symbol===symbol);if(item)expect(Number(item.price_toman)).toBeGreaterThan(0)}
 }else{
  expect(response.status()).toBe(503);
  expect(data.rates).toEqual([]);
  expect(data.providers.map(provider=>provider.name)).toEqual(["Wallex","Nobitex"]);
  expect(data.providers.every(provider=>provider.endpoint.startsWith("https://"))).toBe(true);
 }
});

import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const guard=()=>({website:"",startedAt:Date.now()-4000});
const regional={country:"US",language:"en",currency:"USD",currency_unit:"standard",calendar:"gregory",timezone:"America/New_York",week_start:1,date_locale:"en",number_locale:"en",numbering_system:"latn"};
async function register(request,label){
 const email="finance-"+label+"-"+Date.now()+"@example.test",password="SecurePass123";
 const r=await request.post("/api/auth/register",{data:{...guard(),...regional,email,name:"Finance "+label,password,confirm:password,account_type:"personal"}});
 expect(r.status()).toBe(200);return email;
}
test("health contract reports localized financial category schema version",async({request})=>{
 const response=await request.get("/api/health");
 expect(response.status()).toBe(200);
 const body=await response.json();
 expect(body.schemaVersion).toBe("0019_transaction_merchant_and_receipt_ai");
 expect(body.database.schemaOk).toBe(true);
 expect(body.database.missingColumns).toEqual({});
});

test("financial CRUD, exact balances, pagination and strict per-user isolation",async({request},testInfo)=>{
 const emailA=await register(request,"owner-a");
 const empty=await request.get("/api/finance/transactions");
 expect(empty.status()).toBe(200);expect((await empty.json()).items).toEqual([]);
 const defaultCats=await request.get("/api/finance/categories");
 expect(defaultCats.status()).toBe(200);
 const cats=(await defaultCats.json()).items;
 expect(cats.some(x=>x.kind==="income"&&x.name_fa&&x.name_en&&x.name_ku)).toBe(true);
 const localizedFields=["name_fa","name_en","name_ku","name_ar","name_tr","name_es","name_fr","name_de"];
 expect(cats.every(x=>localizedFields.every(field=>typeof x[field]==="string"&&x[field].length>0))).toBe(true);
 const category=await request.post("/api/finance/categories",{data:{kind:"expense",name_fa:"آزمایشی",name_en:"Test",name_ku:"تاقیکردن",name_ar:"اختبار",name_tr:"Deneme",name_es:"Prueba",name_fr:"Essai",name_de:"Test"}});
 expect(category.status()).toBe(201);const categoryId=(await category.json()).item.id;
 const catUpdate=await request.patch("/api/finance/categories/"+categoryId,{data:{name_fa:"ویرایش‌شده",name_ar:"تم التعديل"}});
 expect(catUpdate.status()).toBe(200);expect((await catUpdate.json()).item.name_fa).toBe("ویرایش‌شده");expect((await catUpdate.json()).item.name_ar).toBe("تم التعديل");
 const acc=await request.post("/api/finance/accounts",{data:{name:"Wallet A",account_type:"cash",currency:"USD",opening_balance_minor:12500}});
 expect(acc.status()).toBe(201);const accountId=(await acc.json()).item.id;
 const accUpdate=await request.patch("/api/finance/accounts/"+accountId,{data:{name:"Wallet Updated"}});
 expect(accUpdate.status()).toBe(200);expect((await accUpdate.json()).item.name).toBe("Wallet Updated");
 const tx=await request.post("/api/finance/transactions",{data:{account_id:accountId,category_id:categoryId,kind:"expense",amount_minor:2550,occurred_on:"2026-12-10",note:"first",source:"manual"}});
 expect(tx.status()).toBe(201);const transactionId=(await tx.json()).item.id;
 let account=await request.get("/api/finance/accounts/"+accountId);expect((await account.json()).item.balance_minor).toBe(9950);
 const txUpdate=await request.patch("/api/finance/transactions/"+transactionId,{data:{amount_minor:3000,note:"updated"}});
 expect(txUpdate.status()).toBe(200);expect((await txUpdate.json()).item.amount_minor).toBe(3000);
 const paged=await request.get("/api/finance/transactions?limit=1&offset=0");
 expect(paged.status()).toBe(200);expect((await paged.json()).total).toBe(1);
 account=await request.get("/api/finance/accounts/"+accountId);expect((await account.json()).item.balance_minor).toBe(9500);
 const deletedTx=await request.delete("/api/finance/transactions/"+transactionId);expect(deletedTx.status()).toBe(200);
 account=await request.get("/api/finance/accounts/"+accountId);expect((await account.json()).item.balance_minor).toBe(12500);
 const income=await request.post("/api/finance/transactions",{data:{account_id:accountId,kind:"income",amount_minor:2000,occurred_on:"2026-12-10",source:"manual"}});
 expect(income.status()).toBe(201);const incomeId=(await income.json()).item.id;
 expect((await (await request.get("/api/finance/accounts/"+accountId)).json()).item.balance_minor).toBe(14500);
 const incomeEdit=await request.patch("/api/finance/transactions/"+incomeId,{data:{amount_minor:2500}});
 expect(incomeEdit.status()).toBe(200);
 expect((await (await request.get("/api/finance/accounts/"+accountId)).json()).item.balance_minor).toBe(15000);
 expect((await request.delete("/api/finance/transactions/"+incomeId)).status()).toBe(200);
 expect((await (await request.get("/api/finance/accounts/"+accountId)).json()).item.balance_minor).toBe(12500);
 const second=await request.post("/api/finance/accounts",{data:{name:"Wallet B",account_type:"bank",currency:"USD",opening_balance_minor:0}});
 expect(second.status()).toBe(201);const secondId=(await second.json()).item.id;
 const requestId=randomUUID(),transferPayload={from_account_id:accountId,to_account_id:secondId,amount_minor:5000,occurred_on:"2026-12-10",request_id:requestId};
 const transfer=await request.post("/api/finance/transfers",{data:transferPayload});
 expect(transfer.status()).toBe(201);const transferId=(await transfer.json()).item.id;
 const duplicateTransfer=await request.post("/api/finance/transfers",{data:transferPayload});
 expect(duplicateTransfer.status()).toBe(200);expect((await duplicateTransfer.json()).replayed).toBe(true);
 expect((await (await request.get("/api/finance/transfers")).json()).items).toHaveLength(1);
 const from=await request.get("/api/finance/accounts/"+accountId),to=await request.get("/api/finance/accounts/"+secondId);
 expect((await from.json()).item.balance_minor).toBe(7500);expect((await to.json()).item.balance_minor).toBe(5000);
 expect((await from.json()).item.balance_minor+(await to.json()).item.balance_minor).toBe(12500);
 const editedTransfer=await request.patch("/api/finance/transfers/"+transferId,{data:{amount_minor:6000}});
 expect(editedTransfer.status()).toBe(200);expect((await editedTransfer.json()).item.amount_minor).toBe(6000);
 expect((await (await request.get("/api/finance/accounts/"+accountId)).json()).item.balance_minor).toBe(6500);
 expect((await (await request.get("/api/finance/accounts/"+secondId)).json()).item.balance_minor).toBe(6000);
 // One canonical transfer row drives both balances. Rejecting its insert must
 // leave both derived balances and the transfer collection unchanged.
 const failedTransfer=await request.post("/api/finance/transfers",{data:{from_account_id:accountId,to_account_id:secondId,amount_minor:1,occurred_on:"2026-12-10",note:"__homa_test_force_transfer_failure__"}});
 expect(failedTransfer.status()).toBe(500);
 const afterFailedFrom=await request.get("/api/finance/accounts/"+accountId),afterFailedTo=await request.get("/api/finance/accounts/"+secondId);
 expect((await afterFailedFrom.json()).item.balance_minor).toBe(6500);expect((await afterFailedTo.json()).item.balance_minor).toBe(6000);
 expect((await (await request.get("/api/finance/transfers")).json()).items).toHaveLength(1);
 const transferRead=await request.get("/api/finance/transfers/"+transferId);expect(transferRead.status()).toBe(200);
 const activeTx=await request.post("/api/finance/transactions",{data:{account_id:accountId,category_id:categoryId,kind:"expense",amount_minor:123,occurred_on:"2026-12-10"}});
 expect(activeTx.status()).toBe(201);const activeTransactionId=(await activeTx.json()).item.id;
 const largeAccountResponse=await request.post("/api/finance/accounts",{data:{name:"Large Toman Wallet",account_type:"cash",currency:"IRR",opening_balance_minor:0}});
 expect(largeAccountResponse.status()).toBe(201);const largeAccountId=(await largeAccountResponse.json()).item.id;
 const largeIncome=await request.post("/api/finance/transactions",{data:{account_id:largeAccountId,kind:"income",amount_minor:70000000000,occurred_on:"2026-12-10",source:"manual"}});
 expect(largeIncome.status()).toBe(201);const largeIncomeId=(await largeIncome.json()).item.id;
 expect((await (await request.get("/api/finance/accounts/"+largeAccountId)).json()).item.balance_minor).toBe(70000000000);
 const largeHistory=await request.get("/api/finance/balance-history?currency=IRR&from=2026-12-10&to=2026-12-10");
 expect(largeHistory.status()).toBe(200);expect((await largeHistory.json()).items.at(-1).balance_minor).toBe(70000000000);
 const tenTrillion=await request.post("/api/finance/transactions",{data:{account_id:largeAccountId,kind:"income",amount_minor:10000000000000,occurred_on:"2026-12-10",source:"manual"}});
 expect(tenTrillion.status()).toBe(201);const tenTrillionId=(await tenTrillion.json()).item.id;
 expect((await (await request.get("/api/finance/accounts/"+largeAccountId)).json()).item.balance_minor).toBe(10070000000000);
 expect((await request.delete("/api/finance/transactions/"+tenTrillionId)).status()).toBe(200);
 expect((await (await request.get("/api/finance/accounts/"+largeAccountId)).json()).item.balance_minor).toBe(70000000000);
 const overLimit=await request.post("/api/finance/transactions",{data:{account_id:largeAccountId,kind:"income",amount_minor:Number.MAX_SAFE_INTEGER+1,occurred_on:"2026-12-10",source:"manual"}});
 expect(overLimit.status()).toBe(400);expect((await overLimit.json()).code).toBe("AMOUNT_LIMIT_EXCEEDED");
 expect((await request.delete("/api/finance/transactions/"+largeIncomeId)).status()).toBe(200);
 expect((await request.delete("/api/finance/accounts/"+largeAccountId)).status()).toBe(200);
 const emailB=await register(request,"owner-b");expect(emailB).not.toBe(emailA);
 for(const url of ["/api/finance/accounts/"+accountId,"/api/finance/categories/"+categoryId,"/api/finance/transactions/"+activeTransactionId,"/api/finance/transfers/"+transferId]){
  const response=await request.get(url);expect(response.status()).toBe(404);
 }
 const crossWrite=await request.post("/api/finance/transactions",{data:{account_id:accountId,kind:"expense",amount_minor:1,occurred_on:"2026-12-10"}});
 expect(crossWrite.status()).toBe(400);
 const crossTransfer=await request.post("/api/finance/transfers",{data:{from_account_id:accountId,to_account_id:secondId,amount_minor:100,occurred_on:"2026-12-10"}});
 expect(crossTransfer.status()).toBe(400);
 const crossDelete=await request.delete("/api/finance/transfers/"+transferId);
 expect(crossDelete.status()).toBe(404);
 const own=await request.get("/api/finance/accounts");expect((await own.json()).items).toEqual([]);
 const settings=await request.get("/api/finance/settings");expect(settings.status()).toBe(200);
 expect((await settings.json()).item.user_id).toBeTruthy();
 for(const locale of ["fa","en","ckb","ar","tr","es","fr","de"]){
  const savedSettings=await request.patch("/api/finance/settings",{data:{default_currency:"USD",week_start:1,calendar:"gregory",locale}});
  expect(savedSettings.status()).toBe(200);expect((await savedSettings.json()).item.locale).toBe(locale);
 }
 const ownerLogin=await request.post("/api/auth/login",{data:{...guard(),email:emailA,password:"SecurePass123",remember:true}});
 expect(ownerLogin.status()).toBe(200);
 expect((await request.delete("/api/finance/transactions/"+activeTransactionId)).status()).toBe(200);
 const transferDelete=await request.delete("/api/finance/transfers/"+transferId);expect(transferDelete.status()).toBe(200);
 expect((await (await request.get("/api/finance/accounts/"+accountId)).json()).item.balance_minor).toBe(12500);
 expect((await (await request.get("/api/finance/accounts/"+secondId)).json()).item.balance_minor).toBe(0);
 expect((await request.get("/api/finance/transfers/"+transferId)).status()).toBe(404);
 expect((await request.delete("/api/finance/categories/"+categoryId)).status()).toBe(200);
 expect((await request.delete("/api/finance/accounts/"+accountId)).status()).toBe(200);
 expect((await request.delete("/api/finance/accounts/"+secondId)).status()).toBe(200);
});

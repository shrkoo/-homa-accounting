import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ACCOUNT_BALANCE_SQL } from "../functions/api/finance/ledger.mjs";
import { receiptDigits, receiptAmountDigits, receiptDateToISO, normalizeReceiptDirection, receiptImageDimensions } from "../functions/api/finance/[[path]].js";

function ledger(){
 const db=new DatabaseSync(":memory:");
 db.exec(`
  CREATE TABLE financial_accounts(id TEXT PRIMARY KEY,user_id TEXT,opening_balance_minor INTEGER,currency TEXT);
  CREATE TABLE financial_transactions(id TEXT PRIMARY KEY,user_id TEXT,account_id TEXT,kind TEXT,amount_minor INTEGER,currency TEXT,deleted_at INTEGER);
  CREATE TABLE financial_transfers(id TEXT PRIMARY KEY,user_id TEXT,from_account_id TEXT,to_account_id TEXT,amount_minor INTEGER,deleted_at INTEGER);
  CREATE TABLE financial_checks(id TEXT PRIMARY KEY,user_id TEXT,account_id TEXT,direction TEXT,amount_minor INTEGER,status TEXT,deleted_at INTEGER);
 `);
 const addAccount=db.prepare("INSERT INTO financial_accounts VALUES(?,?,?,?)");
 addAccount.run("a","u",100000,"EUR");addAccount.run("b","u",5000,"EUR");
 const balance=id=>db.prepare(`SELECT ${ACCOUNT_BALANCE_SQL} AS balance_minor FROM financial_accounts a WHERE a.id=?`).get(id).balance_minor;
 return {db,balance};
}

test("expense and income create, edit and delete keep the account balance exact",()=>{
 const {db,balance}=ledger();
 const tx=db.prepare("INSERT INTO financial_transactions VALUES(?,?,?,?,?,?,?)");
 tx.run("expense","u","a","expense",2500,"EUR",null);
 assert.equal(balance("a"),97500);
 db.prepare("UPDATE financial_transactions SET amount_minor=? WHERE id=?").run(3000,"expense");
 assert.equal(balance("a"),97000);
 db.prepare("UPDATE financial_transactions SET deleted_at=1 WHERE id=?").run("expense");
 assert.equal(balance("a"),100000);
 tx.run("income","u","a","income",10000,"EUR",null);
 assert.equal(balance("a"),110000);
 db.prepare("UPDATE financial_transactions SET amount_minor=? WHERE id=?").run(12500,"income");
 assert.equal(balance("a"),112500);
 db.prepare("UPDATE financial_transactions SET deleted_at=1 WHERE id=?").run("income");
 assert.equal(balance("a"),100000);
});

test("a receipt in another currency is stored without changing the account's currency balance",()=>{ 
 const {db,balance}=ledger();
 db.prepare("INSERT INTO financial_transactions VALUES(?,?,?,?,?,?,?)").run("receipt","u","a","expense",70000000000,"IRR",null);
 assert.equal(balance("a"),100000);
});

test("transfer create, edit and delete debit source and credit destination exactly once",()=>{
 const {db,balance}=ledger();
 const add=db.prepare("INSERT INTO financial_transfers VALUES(?,?,?,?,?,NULL)");
 add.run("transfer-1","u","a","b",5000);
 assert.equal(balance("a"),95000);assert.equal(balance("b"),10000);
 db.prepare("UPDATE financial_transfers SET amount_minor=? WHERE id=?").run(7500,"transfer-1");
 assert.equal(balance("a"),92500);assert.equal(balance("b"),12500);
 db.prepare("UPDATE financial_transfers SET deleted_at=1 WHERE id=?").run("transfer-1");
 assert.equal(balance("a"),100000);assert.equal(balance("b"),5000);
 assert.equal(balance("a")+balance("b"),105000);
});

test("only collected incoming and paid outgoing checks affect the account balance",()=>{
 const {db,balance}=ledger();
 const add=db.prepare("INSERT INTO financial_checks VALUES(?,?,?,?,?,?,NULL)");
 add.run("incoming-pending","u","a","incoming",8000,"pending");
 add.run("incoming-collected","u","a","incoming",12000,"collected");
 add.run("outgoing-pending","u","a","outgoing",4000,"pending");
 add.run("outgoing-paid","u","a","outgoing",3000,"paid");
 assert.equal(balance("a"),109000);
 db.prepare("UPDATE financial_checks SET status='paid' WHERE id='incoming-pending'").run();
 assert.equal(balance("a"),109000);
 db.prepare("UPDATE financial_checks SET deleted_at=1 WHERE id='outgoing-paid'").run();
 assert.equal(balance("a"),112000);
});

test("bank receipt sample preserves exact amount, Jalali date, IDs and banks", () => {
 assert.deepEqual({
  currency: "IRR",
  amount: receiptAmountDigits("۷۰٬۰۰۰٬۰۰۰٬۰۰۰"),
  date: receiptDateToISO("۱۴۰۰/۰۷/۱۴"),
  transaction: receiptDigits("۱۰۲۴"),
  tracking: receiptDigits("۲۳۰۷۹۷"),
  reference: receiptDigits("۲۹۸۷۱۱۵۷۹۷۴"),
  fromBank: "پاسارگاد",
  toBank: "ملی"
 }, {
  currency: "IRR", amount: "70000000000", date: "2021-10-06",
  transaction: "1024", tracking: "230797", reference: "29871157974",
  fromBank: "پاسارگاد", toBank: "ملی"
 });
});

test("card-to-card alone is not classified as an own-account transfer", () => {
 assert.equal(normalizeReceiptDirection("کارت به کارت"), null);
});

test("receipt image ingress records exact PNG pixel dimensions",()=>{
 const png=new Uint8Array(24);
 png.set([137,80,78,71,13,10,26,10],0);
 new DataView(png.buffer).setUint32(16,709);
 new DataView(png.buffer).setUint32(20,1536);
 assert.deepEqual(receiptImageDimensions(png),{width:709,height:1536});
});

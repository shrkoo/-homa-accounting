import test from "node:test";
import assert from "node:assert/strict";
import { receiptDigits, receiptDateToISO, normalizeReceiptDirection } from "../functions/api/finance/[[path]].js";

test("Persian receipt digits normalize without changing their order", () => {
  assert.equal(receiptDigits("۷۰٬۰۰۰٬۰۰۰٬۰۰۰"), "70٬000٬000٬000");
  assert.equal(receiptDigits("۱۰۲۴"), "1024");
  assert.equal(receiptDigits("۲۳۰۷۹۷"), "230797");
  assert.equal(receiptDigits("۲۹۸۷۱۱۵۷۹۷۴"), "29871157974");
});

test("Jalali receipt date converts deterministically in server code", () => {
  assert.equal(receiptDateToISO("۱۴۰۰/۰۷/۱۴"), "2021-10-06");
  assert.equal(receiptDateToISO("1400/07/14"), "2021-10-06");
  assert.equal(receiptDateToISO("۱۴۰۰/۱۳/۱۴"), null);
});

test("card-to-card does not imply transfer between the user's own accounts", () => {
  assert.equal(normalizeReceiptDirection("کارت به کارت"), null);
  assert.equal(normalizeReceiptDirection("پایا"), null);
  assert.equal(normalizeReceiptDirection("انتقال بین حساب"), "transfer");
});

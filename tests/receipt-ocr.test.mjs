import test from "node:test";
import assert from "node:assert/strict";
import { receiptDigits, receiptAmountDigits, receiptDateToISO, receiptAmountFromEvidence, receiptParseAmountToken, receiptHasAmountWordsEvidence, receiptDateFromEvidence, receiptCurrencyFromEvidence, receiptCurrencyEvidenceSupportsCode, receiptEvidenceRules, normalizeReceiptDirection, receiptInferDirection, receiptPercentChange, receiptPartiesFromEvidence, receiptTransferDetailsFromEvidence, receiptRoleDirectionFromEvidence, receiptCounterpartyFromEvidence, receiptInferCategoryId, receiptAmountFromGroups, receiptCardLastFour, receiptClassifyDirectionForUser, receiptWeekdayValidation, receiptTimeTo24h, receiptBankNamesFromEvidence, receiptBuildReviewOptions, resolveReceiptGeminiModel, selectGeminiVisionFallbackModels, isGeminiModelUnavailable, isGeminiQuotaError, createReceiptModelDeadline, RECEIPT_MODEL_ID, RECEIPT_MODEL_TIMEOUT_MS, RECEIPT_GROQ_TIMEOUT_MS, RECEIPT_TOTAL_TIMEOUT_MS } from "../functions/api/finance/[[path]].js";
import { ACCOUNT_BALANCE_SQL } from "../functions/api/finance/ledger.mjs";


test("receipt model deadline aborts a deliberately stalled upstream request", async () => {
  const deadline = createReceiptModelDeadline(20);
  const stalledRequest = new Promise((resolve, reject) => {
    deadline.signal.addEventListener("abort", () => reject(deadline.signal.reason), { once: true });
  });
  await assert.rejects(stalledRequest, /RECEIPT_MODEL_TIMEOUT/);
  assert.equal(deadline.signal.aborted, true);
  deadline.clear();
});

test("Persian receipt digits normalize without changing their order", () => {
  assert.equal(receiptDigits("۷۰٬۰۰۰٬۰۰۰٬۰۰۰"), "70٬000٬000٬000");
  assert.equal(receiptDigits("۱۰۲۴"), "1024");
  assert.equal(receiptDigits("۲۳۰۷۹۷"), "230797");
  assert.equal(receiptDigits("۲۹۸۷۱۱۵۷۹۷۴"), "29871157974");
});

test("receipt amount is normalized without changing the numeric value", () => {
  assert.equal(receiptAmountDigits("۷۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال".replace(" ریال", "")), "70000000000");
  assert.equal(receiptAmountDigits("۷۰٬۰۰۰٬۰۰۰٬۰۰۰"), "70000000000");
});

test("Jalali receipt date converts deterministically in server code", () => {
  assert.equal(receiptDateToISO("۱۴۰۰/۰۷/۱۴"), "2021-10-06");
  assert.equal(receiptDateToISO("1400/07/14"), "2021-10-06");
  assert.equal(receiptDateToISO("۱۴۰۰/۱۳/۱۴"), null);
});


test("Pasargad receipt fixture keeps the original Jalali date and high-value amount", () => {
  assert.equal(receiptAmountFromEvidence("مبلغ انتقال: ۷۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال"), "70000000000");
  assert.equal(receiptCurrencyFromEvidence("مبلغ انتقال: ۷۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال"), "IRR");
  assert.equal(receiptDateFromEvidence("تاریخ: ۱۴۰۰/۰۷/۱۴", "jalali"), "2021-10-06");
  assert.equal(receiptDateFromEvidence("۱۴۰۰/۰۷/۱۴", "jalali"), "2021-10-06");
});

test("card-to-card does not imply transfer between the user's own accounts", () => {
  assert.equal(normalizeReceiptDirection("کارت به کارت"), null);
  assert.equal(normalizeReceiptDirection("پایا"), null);
  assert.equal(normalizeReceiptDirection("انتقال بین حساب"), "transfer");
  assert.equal(normalizeReceiptDirection("Virement"), "transfer");
  assert.equal(normalizeReceiptDirection("Überweisung"), "transfer");
  assert.equal(normalizeReceiptDirection("تحويل بين الحسابات"), "transfer");
  assert.equal(normalizeReceiptDirection("Ingreso"), "income");
  assert.equal(normalizeReceiptDirection("Einzahlung"), "income");
  assert.equal(normalizeReceiptDirection("Pago"), "expense");
  assert.equal(normalizeReceiptDirection("付款"), "expense");
});

test("the supplied bank receipt fixture retains all exact printed values", () => {
  const receipt = {
    currency: "IRR",
    amount: receiptAmountDigits("۷۰٬۰۰۰٬۰۰۰٬۰۰۰"),
    date: receiptDateToISO("۱۴۰۰/۰۷/۱۴"),
    transaction_number: receiptDigits("۱۰۲۴"),
    tracking_number: receiptDigits("۲۳۰۷۹۷"),
    reference_number: receiptDigits("۲۹۸۷۱۱۵۷۹۷۴"),
    from_bank: "پاسارگاد",
    to_bank: "ملی"
  };
  assert.deepEqual(receipt, {
    currency: "IRR",
    amount: "70000000000",
    date: "2021-10-06",
    transaction_number: "1024",
    tracking_number: "230797",
    reference_number: "29871157974",
    from_bank: "پاسارگاد",
    to_bank: "ملی"
  });
});


test("dark BluBank Persian receipt fixture extracts exact amount, date, parties, method and document number", () => {
  const text = "رسید انتقال موفق\nسه‌شنبه، ۲۴ آذر ۱۴۰۵ ۱۱:۳۳\n۵۰,۰۰۰ ریالمبلغ انتقال\nانتقال‌دهندهشیردل علی‌زادهگیرنده رسول علی‌زادهروش انتقالبلو به بلوسپرده مبدأIR-40...\nشماره سند 1405822170766 7\nblubank.com\nکشور: IR";
  assert.equal(receiptAmountFromEvidence("۵۰,۰۰۰ ریال"), "50000");
  assert.equal(receiptAmountFromEvidence(text), "50000");
  assert.equal(receiptCurrencyFromEvidence(text), "IRR");
  assert.equal(receiptDateFromEvidence("سه‌شنبه، ۲۴ آذر ۱۴۰۵ ۱۱:۳۳"), "2026-12-15");
  assert.equal(receiptDateFromEvidence("24 آذر 1405"), "2026-12-15");
  const parties = receiptPartiesFromEvidence(text);
  assert.equal(parties.sender.value, "شیردل علی‌زاده");
  assert.equal(parties.recipient.value, "رسول علی‌زاده");
  const details = receiptTransferDetailsFromEvidence(text);
  assert.equal(details.bank, "بلوبانک");
  assert.equal(details.method, "بلو به بلو");
  assert.equal(details.document, "1405822170766 7");
  assert.equal(details.country.value, "IR");
  assert.equal(details.to_bank, undefined);
});
test("receipt parser accepts currency adjacent to amount and does not invent a destination bank from IBAN", () => {
  assert.equal(receiptAmountFromEvidence("مبلغ انتقال: ۵۰,۰۰۰ ریال"), "50000");
  assert.equal(receiptCurrencyFromEvidence("مبلغ انتقال: ۵۰,۰۰۰ ریال"), "IRR");
  const details = receiptTransferDetailsFromEvidence("سپرده مبدأ IR-40... blubank.com");
  assert.equal(details.bank, "بلوبانک");
  assert.equal(details.to_bank, undefined);
});

test("uploaded foreign freight receipt extracts EUR amount and hyphenated date", () => {
  const evidence = "Amount received EUR 340.50\\nDate 23-Nov-2026\\nStatus Posted";
  assert.equal(receiptAmountFromEvidence(evidence), "340.50");
  assert.equal(receiptCurrencyFromEvidence(evidence), "EUR");
  assert.equal(receiptDateFromEvidence(evidence, "gregorian"), "2026-11-23");
});

test("foreign-currency transactions do not change the account's own-currency balance", () => {
  assert.match(ACCOUNT_BALANCE_SQL, /t\.currency=a\.currency/);
});

test("multilingual receipt amounts preserve locale-specific decimal and grouping separators", () => {
  assert.equal(receiptAmountFromEvidence("Total: 7.000,50 EUR"), "7000.50");
  assert.equal(receiptAmountFromEvidence("Montant: 7 000,50 €"), "7000.50");
  assert.equal(receiptAmountFromEvidence("المبلغ الإجمالي: ٧٬٠٠٠٫٥٠ ريال"), "7000.50");
  assert.equal(receiptAmountFromEvidence("Amount: 7,000.50 USD"), "7000.50");
  assert.equal(receiptAmountFromEvidence("۱۴۵۷ ۰۱۵۰,۰۰۰ ریالمبلغ انتقال"), "150000");
});

test("European and American amounts, apostrophe grouping and printed amount-in-words detection", () => {
  assert.equal(receiptParseAmountToken("€ 1.234,56"), "1234.56");
  assert.equal(receiptParseAmountToken("USD 1,234.56"), "1234.56");
  assert.equal(receiptParseAmountToken("1 234,56 EUR"), "1234.56");
  assert.equal(receiptParseAmountToken("AED 1'234.56"), "1234.56");
  assert.equal(receiptParseAmountToken("١٬٢٣٤٫٥٦ AED"), "1234.56");
  assert.equal(receiptParseAmountToken("0"), null);
  assert.equal(receiptHasAmountWordsEvidence("Total amount: € 1.234,56"), false);
  assert.equal(receiptHasAmountWordsEvidence("Amount in words: one thousand two hundred thirty four euros"), true);
  assert.equal(receiptHasAmountWordsEvidence("مبلغ به حروف: هزار و دویست یورو"), true);
});

test("receipt date evidence accepts common Gregorian month names across languages", () => {
  assert.equal(receiptDateFromEvidence("Date: October 14, 2024"), "2024-10-14");
  assert.equal(receiptDateFromEvidence("التاريخ: 2024/10/14"), "2024-10-14");
  assert.equal(receiptDateFromEvidence("Fecha: 14 octubre 2024"), "2024-10-14");
  assert.equal(receiptDateFromEvidence("Datum: 14 Oktober 2024"), "2024-10-14");
  assert.equal(receiptDateFromEvidence("تاریخ چاپ‌شده: ۱۴۰۵ آذر ۲۴"), "2026-12-15");
});


test("receipt date parser handles weekday, time, Gregorian month names and Hijri month names", () => {
  assert.equal(receiptDateFromEvidence("Tuesday, 24 December 2024 11:33"), "2024-12-24");
  assert.equal(receiptDateFromEvidence("December 24, 2024 11:33"), "2024-12-24");
  assert.equal(receiptDateFromEvidence("15 Ramadan 1447"), receiptDateFromEvidence("15 رمضان 1447"));
});

test("receipt currency detection covers common international currencies without guessing ambiguous symbols", () => {
  assert.equal(receiptCurrencyFromEvidence("Total 100 ₹"), "INR");
  assert.equal(receiptCurrencyFromEvidence("Amount 100 ₺"), "TRY");
  assert.equal(receiptCurrencyFromEvidence("Total $100"), null);
  assert.equal(receiptCurrencyFromEvidence("Total US$100"), "USD");
  assert.equal(receiptCurrencyFromEvidence("Total C$100"), "CAD");
  assert.equal(receiptCurrencyFromEvidence("Total A$100"), "AUD");
  assert.equal(receiptCurrencyFromEvidence("Total 100 CHF"), "CHF");
  assert.equal(receiptCurrencyFromEvidence("Saudi riyal"), "SAR");
  assert.equal(receiptCurrencyFromEvidence("Omani rial"), "OMR");
  assert.equal(receiptCurrencyFromEvidence("rial"), null);
  assert.equal(receiptCurrencyFromEvidence("مبلغ ۷۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال"), "IRR");
  assert.equal(receiptCurrencyFromEvidence("المبلغ: ١٠٠ دولار أمريكي"), "USD");
  assert.equal(receiptCurrencyFromEvidence("المبلغ: ١٠٠ جنيه مصري"), "EGP");
  assert.equal(receiptCurrencyFromEvidence("المبلغ: ١٠٠ دينار كويتي"), "KWD");
});

test("unlisted ISO currencies are validated against localized printed currency names", () => {
  assert.equal(receiptCurrencyEvidenceSupportsCode("New Taiwan Dollar", "TWD"), true);
  assert.equal(receiptCurrencyEvidenceSupportsCode("Canadian Dollar", "CAD"), true);
  assert.equal(receiptCurrencyEvidenceSupportsCode("دلار آمریکا", "USD"), true);
  assert.equal(receiptCurrencyEvidenceSupportsCode("$", "USD"), false);
});

test("receipt bank and identifier evidence labels are accepted across supported scripts", () => {
  assert.equal(receiptEvidenceRules.transaction_number.test("Transaction No."), true);
  assert.equal(receiptEvidenceRules.transaction_number.test("Número de transacción"), true);
  assert.equal(receiptEvidenceRules.tracking_number.test("رقم التتبع"), true);
  assert.equal(receiptEvidenceRules.reference_number.test("Referenznummer"), true);
  assert.equal(receiptEvidenceRules.payment_id.test("رقم الدفع"), true);
  assert.equal(receiptEvidenceRules.from_bank.test("Banque émettrice"), true);
  assert.equal(receiptEvidenceRules.to_bank.test("收款银行"), true);
});

test("receipt amount evidence restores omitted zeros from the printed amount line", () => {
  assert.equal(receiptAmountFromEvidence("مبلغ انتقال: ۷۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال"), "70000000000");
  assert.equal(receiptAmountFromEvidence("مبلغ: 7,000,000,000"), "7000000000");
  assert.equal(receiptAmountFromEvidence("شماره پیگیری: ۲۳۰۷۹۷"), null);
});

test("receipt date evidence takes the printed Jalali date over a model Gregorian guess", () => {
  assert.equal(receiptDateFromEvidence("تاریخ تراکنش: ۱۴۰۰/۰۷/۱۴"), "2021-10-06");
  assert.equal(receiptDateFromEvidence("تاریخ: 1400-07-14"), "2021-10-06");
  assert.equal(receiptDateFromEvidence("شماره تراکنش: 1024"), null);
});

test("receipt Persian month names convert to the correct Jalali date", () => {
  assert.equal(receiptDateFromEvidence("تاریخ تراکنش: ۱۴ مهر ۱۴۰۰"), "2021-10-06");
  assert.equal(receiptDateFromEvidence("تاریخ: ۱۴ مرداد ۱۴۰۰"), "2021-08-05");
});

test("receipt currency is derived from printed currency evidence", () => {
  assert.equal(receiptCurrencyFromEvidence("مبلغ انتقال: ۷۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال"), "IRR");
  assert.equal(receiptCurrencyFromEvidence("مبلغ: ۷۰٬۰۰۰ تومان"), "IRR");
  assert.equal(receiptCurrencyFromEvidence("IR820540102680020817909002"), "IRR");
  assert.equal(receiptCurrencyFromEvidence("Total: € 50.00"), "EUR");
  assert.equal(receiptCurrencyFromEvidence("مبلغ: 700"), null);
});

test("receipt digit normalization supports Persian, Arabic, Devanagari and Latin scripts", () => {
  assert.equal(receiptDigits("۷۰٬۰۰۰"), "70٬000");
  assert.equal(receiptDigits("٧٠٬٠٠٠"), "70٬000");
  assert.equal(receiptDigits("७०,०००"), "70,000");
  assert.equal(receiptDigits("70,000"), "70,000");
  assert.equal(receiptAmountFromEvidence("Total: ७०,००० ₹"), "70000");
});

test("receipt digit normalization supports Persian, Arabic, Devanagari and Latin scripts", () => {
  assert.equal(receiptDigits("۷۰٬۰۰۰"), "70٬000");
  assert.equal(receiptDigits("٧٠٬٠٠٠"), "70٬000");
  assert.equal(receiptDigits("७०,०००"), "70,000");
  assert.equal(receiptDigits("70,000"), "70,000");
  assert.equal(receiptAmountFromEvidence("Total: ७०,००० ₹"), "70000");
});

test("Hijri receipt dates convert using the labelled source calendar", () => {
  assert.equal(receiptDateFromEvidence("Date: 1445/09/10", "hijri"), "2024-03-20");
  assert.equal(receiptDateFromEvidence("التاريخ: ١٤٤٥/٠٩/١٠", "hijri"), "2024-03-20");
});

test("foreign receipt fixture reads localized amount with currency and weekday month-name date", () => {
  const foreignReceipt = {
    amount: receiptAmountFromEvidence("Total amount: 7.000,50 EUR"),
    currency: receiptCurrencyFromEvidence("Total amount: 7.000,50 EUR"),
    date: receiptDateFromEvidence("Tuesday, 24 December 2024 11:33", "gregorian")
  };
  assert.deepEqual(foreignReceipt, {
    amount: "7000.50",
    currency: "EUR",
    date: "2024-12-24"
  });
});

test("Persian named-month receipt date with weekday and time is normalized on server", () => {
  assert.equal(receiptDateFromEvidence("سه‌شنبه، ۲۴ آذر ۱۴۰۵ ۱۱:۳۳", "jalali"), "2026-12-15");
  assert.equal(receiptAmountFromEvidence("مبلغ انتقال: ۵۰,۰۰۰ ریال"), "50000");
  assert.equal(receiptCurrencyFromEvidence("مبلغ انتقال: ۵۰,۰۰۰ ریال"), "IRR");
});


test("European and US receipt amount formats normalize with currencies and grouping marks", () => {
  assert.equal(receiptParseAmountToken("€ 1.234,56"), "1234.56");
  assert.equal(receiptParseAmountToken("USD 1,234.56"), "1234.56");
  assert.equal(receiptParseAmountToken("1'234.56 EUR"), "1234.56");
  assert.equal(receiptParseAmountToken("1 234,56 AED"), "1234.56");
  assert.equal(receiptParseAmountToken("۱٬۲۳۴٫۵۶ €"), "1234.56");
  assert.equal(receiptParseAmountToken("0"), null);
});

test("European sample receipt extracts a named Persian month date and transaction direction", () => {
  assert.equal(receiptAmountFromEvidence("Total amount: € 1.234,56"), "1234.56");
  assert.equal(receiptDateFromEvidence("24 آذر 1405", "gregorian"), "2026-12-15");
  assert.equal(normalizeReceiptDirection("Payment"), "expense");
  assert.equal(normalizeReceiptDirection("Transfer"), "transfer");
});

test("Gemini model config defaults to Carbon and discovers current vision fallbacks", () => {
  assert.equal(resolveReceiptGeminiModel({}), "gemini-4-carbon");
  assert.equal(resolveReceiptGeminiModel({GEMINI_MODEL:"gemini-custom-vision"}), "gemini-custom-vision");
  assert.equal(resolveReceiptGeminiModel({GEMINI_MODEL:"models/gemini-custom-vision"}), "gemini-custom-vision");
  assert.equal(isGeminiModelUnavailable({status:404}), true);
  assert.equal(isGeminiModelUnavailable({message:"This model is no longer available to new users"}), true);
  assert.equal(isGeminiModelUnavailable({status:429,message:"quota"}), false);
  assert.deepEqual(selectGeminiVisionFallbackModels({models:[
    {name:"models/gemini-2.0-flash",supportedGenerationMethods:["generateContent"]},
    {name:"models/gemini-3.1-flash",supportedGenerationMethods:["generateContent"]},
    {name:"models/gemini-3.1-pro",supportedGenerationMethods:["generateContent"]},
    {name:"models/gemini-embedding-001",supportedGenerationMethods:["embedContent"]}
  ]},"gemini-4-carbon"),["gemini-3.1-pro","gemini-3.1-flash"]);
});

test("receipt roles resolve the payer for income and payee for expense", () => {
  const text = "Receipt / Received from Windmill Fashion Imports B.V. / EUR 340.50 / 23-Nov-2026";
  assert.equal(receiptRoleDirectionFromEvidence(text), "income");
  assert.equal(receiptParseAmountToken("EUR 340.50"), "340.50");
  assert.equal(receiptDateFromEvidence("23-Nov-2026", "gregorian"), "2026-11-23");
  assert.equal(receiptCounterpartyFromEvidence(text, "income").value, "Windmill Fashion Imports B.V.");
  assert.equal(receiptCounterpartyFromEvidence(text, "income").confidence, "high");
  assert.equal(receiptRoleDirectionFromEvidence("Invoice / Paid to Northstar Supplies Ltd. / USD 50.00"), "expense");
  assert.equal(receiptCounterpartyFromEvidence("Invoice / Paid to Northstar Supplies Ltd. / USD 50.00", "expense").value, "Northstar Supplies Ltd.");
  assert.equal(receiptCounterpartyFromEvidence("Bill to: Northstar Supplies Ltd.", "expense").value, "Northstar Supplies Ltd.");
});

test("business payer maps to the business income category", () => {
  const categories = [{id:"business-income-id",category_key:"business",kind:"income"},{id:"other-income-id",category_key:"other_income",kind:"income"}];
  assert.equal(receiptInferCategoryId(categories,"income","Received from Windmill Fashion Imports B.V.")?.id,"business-income-id");
});
test("receipt OCR config uses bounded Gemini and Groq fallback deadlines", () => {
  assert.equal(RECEIPT_MODEL_ID, "gemini-4-carbon");
  assert.equal(RECEIPT_MODEL_TIMEOUT_MS, 15000);
  assert.equal(RECEIPT_GROQ_TIMEOUT_MS, 15000);
  assert.equal(RECEIPT_TOTAL_TIMEOUT_MS, 35000);
});

test("receipt amount with a printed rial suffix and named Jalali date are parsed", () => {
  assert.equal(receiptAmountFromEvidence("۵۰,۰۰۰ ریال"), "50000");
  assert.equal(receiptCurrencyFromEvidence("۵۰,۰۰۰ ریال"), "IRR");
  assert.equal(receiptDateFromEvidence("سه‌شنبه، ۲۴ آذر ۱۴۰۵"), "2026-12-15");
  assert.equal(receiptDateFromEvidence("24 آذر 1405"), "2026-12-15");
});

test("European, US and apostrophe-grouped receipt amounts normalize without accepting zero", () => {
  assert.equal(receiptParseAmountToken("1.234,56"), "1234.56");
  assert.equal(receiptParseAmountToken("1,234.56"), "1234.56");
  assert.equal(receiptParseAmountToken("1'234.56"), "1234.56");
  assert.equal(receiptParseAmountToken("1 234,56"), "1234.56");
  assert.equal(receiptParseAmountToken("€ 1.234,56"), "1234.56");
  assert.equal(receiptParseAmountToken("AED 1,234.56"), "1234.56");
  assert.equal(receiptParseAmountToken("0"), null);
  assert.equal(receiptAmountFromEvidence("Total amount: € 1.234,56"), "1234.56");
  assert.equal(receiptAmountFromEvidence("Amount: 1,234.56 USD"), "1234.56");
  assert.equal(receiptAmountFromEvidence("Total: 1'234,56 CHF"), "1234.56");
});

test("receipt month-name date and transaction direction are normalized for form routing", () => {
  assert.equal(receiptDateFromEvidence("Date: 24 آذر 1405", "jalali"), "2026-12-15");
  assert.equal(receiptDateFromEvidence("Date: 24 December 2026", "gregorian"), "2026-12-24");
  assert.equal(receiptInferDirection("Bank transfer receipt"), "transfer");
  assert.equal(receiptInferDirection("Purchase payment receipt"), "expense");
  assert.equal(receiptInferDirection("Refund received"), "income");
  assert.equal(receiptInferDirection("unclear bank document"), null);
});

test("dashboard percentage baseline is suppressed when zero or insignificant", () => {
  assert.equal(receiptPercentChange(100, 0), null);
  assert.equal(receiptPercentChange(100, 0.5), null);
  assert.equal(receiptPercentChange(-5790007000, 50000), null);
  assert.equal(receiptPercentChange(100, 2), 4900);
  assert.equal(receiptPercentChange(100, 50), 100);
});


test("Pasargad three-group OCR preserves every zero and rejects the one-zero-short amount", () => {
  assert.equal(receiptAmountFromGroups(["70","000","000","000"], 11, 10), "70000000000");
  assert.equal(receiptAmountFromGroups(["7","000","000","000"], 10, 9), "7000000000");
  assert.equal(receiptAmountFromGroups(["70","000","000","000"], 11, 9), null);
  assert.deepEqual(receiptBuildReviewOptions("70000000000","7000000000").map(x=>x.value),["70000000000","7000000000"]);
  assert.equal(receiptDateFromEvidence("۱۴۰۰/۰۷/۱۴","jalali"),"2021-10-06");
  assert.deepEqual(receiptBankNamesFromEvidence("بانک مبدأ پاسارگاد\nبانک مقصد ملی"),{from_bank:"پاسارگاد",to_bank:"ملی",bank:"پاسارگاد"});
  assert.equal(receiptCardLastFour("6037-9918-1234-9098"),"9098");
  assert.equal(receiptCardLastFour("9698"),"9698");
  assert.equal(receiptBankNamesFromEvidence("شماره کارت ...9098").bank,null);
});

test("BluBank receipt keeps IRR, exact 50,000 amount, time and signed-in user roles", () => {
  const evidence="رسید انتقال موفق\nسه‌شنبه، ۲۴ آذر ۱۴۰۵ ۱۱:۳۳\nمبلغ انتقال ۵۰,۰۰۰ ریال\nانتقال‌دهنده شیردل علی زاده\nگیرنده رسول علی زاده\nروش انتقال بلو به بلو\nسپرده مبدأ IR-40...\nblubank.com";
  assert.equal(receiptAmountFromGroups(["50","000"],5,4),"50000");
  assert.equal(receiptCurrencyFromEvidence(evidence),"IRR");
  assert.equal(receiptDateFromEvidence("سه‌شنبه، ۲۴ آذر ۱۴۰۵","jalali"),"2026-12-15");
  assert.equal(receiptTimeTo24h("۱۱:۳۳"),"11:33");
  assert.deepEqual(receiptWeekdayValidation("2026-12-15","سه‌شنبه، ۲۴ آذر ۱۴۰۵").valid,true);
  assert.deepEqual(receiptWeekdayValidation("2026-12-15","چهارشنبه، ۲۴ آذر ۱۴۰۵").valid,false);
  assert.equal(receiptClassifyDirectionForUser("شیردل علی زاده","رسول علی زاده","رسول علی زاده"),"income");
  assert.equal(receiptClassifyDirectionForUser("رسول علی زاده","شیردل علی زاده","رسول علی زاده"),"expense");
  assert.equal(receiptClassifyDirectionForUser("رسول علی زاده","رسول علی زاده","رسول علی زاده"),"transfer");
  assert.equal(receiptClassifyDirectionForUser("شیردل علی زاده","رسول علی زاده","رسول علی زاده",false,false),"income");
  assert.equal(receiptClassifyDirectionForUser("شخص الف","شخص ب","رسول علی زاده"),null);
  assert.deepEqual(receiptBuildReviewOptions("50000","50000").map(x=>x.value),["50000"]);
  assert.deepEqual(receiptBuildReviewOptions("50000","49000").map(x=>x.value),["50000","49000"]);
});

test("Windmill Fashion Imports European receipt fixture stays EUR income with the payer as counterparty", () => {
  const evidence="Receipt\nReceived from Windmill Fashion Imports B.V.\nEUR 340.50\n23-Nov-2026";
  assert.equal(receiptRoleDirectionFromEvidence(evidence),"income");
  assert.equal(receiptCounterpartyFromEvidence(evidence,"income").value,"Windmill Fashion Imports B.V.");
  assert.equal(receiptAmountFromEvidence(evidence),"340.50");
  assert.equal(receiptCurrencyFromEvidence(evidence),"EUR");
  assert.equal(receiptDateFromEvidence(evidence,"gregorian"),"2026-11-23");
});


test("Pasargad 70-billion-rial fixture preserves every three-digit group, card suffix, date and named banks",()=>{
 const groups=receiptAmountFromGroups(["70","000","000","000"],11,10);
 assert.equal(groups,"70000000000");
 assert.equal(receiptAmountFromGroups(["7","000","000","000"],10,9),"7000000000");
 assert.equal(receiptAmountFromGroups(["70","000","000","000"],10,9),null);
 assert.equal(receiptCardLastFour("6037-9912-3456-9098"),"9098");
 assert.equal(receiptDateFromEvidence("تاریخ: 1400/07/14","jalali"),"2021-10-06");
 assert.deepEqual(receiptBankNamesFromEvidence("بانک مبدأ: پاسارگاد\\nبانک مقصد: ملی"),{from_bank:"پاسارگاد",to_bank:"ملی",bank:"پاسارگاد"});
});

test("dark BluBank receipt fixture preserves 50,000 IRR, 24 Azar, time and counterparty role",()=>{
 const evidence="سه‌شنبه، ۲۴ آذر ۱۴۰۵ ساعت ۱۱:۳۳\nمبلغ انتقال ۵۰,۰۰۰ ریال\nانتقال‌دهنده: شیردل علی زاده\nگیرنده: رسول علی زاده\nblubank.com";
 assert.equal(receiptAmountFromEvidence(evidence),"50000");
 assert.equal(receiptCurrencyFromEvidence(evidence),"IRR");
 assert.equal(receiptDateFromEvidence(evidence),"2026-12-15");
 assert.equal(receiptTimeTo24h("۱۱:۳۳"),"11:33");
 const parties=receiptPartiesFromEvidence(evidence);
 assert.equal(parties.sender.value,"شیردل علی زاده");
 assert.equal(parties.recipient.value,"رسول علی زاده");
 assert.equal(receiptClassifyDirectionForUser(parties.sender.value,parties.recipient.value,"رسول علی زاده"),"income");
 assert.equal(receiptClassifyDirectionForUser(parties.sender.value,parties.recipient.value,"شیردل علی زاده"),"expense");
 assert.equal(receiptClassifyDirectionForUser("شیردل علی زاده","رسول علی زاده","رسول علی زاده"),"income");
 assert.equal(receiptClassifyDirectionForUser("رسول علی زاده","شیردل علی زاده","رسول علی زاده"),"expense");
 assert.equal(receiptClassifyDirectionForUser("رسول علی زاده","رسول علی زاده","رسول علی زاده"),"transfer");
 assert.equal(receiptClassifyDirectionForUser("فرستنده نامشخص","گیرنده نامشخص","رسول علی زاده"),null);
});

test("a printed Persian weekday is checked against the resolved calendar date",()=>{
 assert.deepEqual(receiptWeekdayValidation("2026-12-15","سه‌شنبه، ۲۴ آذر ۱۴۰۵"),{valid:true,printed:"سه‌شنبه",expected:"سه‌شنبه"});
 assert.equal(receiptWeekdayValidation("2026-12-15","چهارشنبه، ۲۴ آذر ۱۴۰۵").valid,false);
});

test("independent OCR disagreement always creates explicit choices rather than a silent amount",()=>{
 const options=receiptBuildReviewOptions("70,000,000,000","7,000,000,000",receiptParseAmountToken);
 assert.deepEqual(options.map(x=>x.value),["70000000000","7000000000"]);
 assert.deepEqual(options.map(x=>x.source),["Gemini","Groq"]);
 const agreement=receiptBuildReviewOptions("50,000","50,000",receiptParseAmountToken);
 assert.equal(agreement.length,1);
});


test("Gemini quota and tier errors are recognized for retry and user messaging",()=>{
 assert.equal(isGeminiQuotaError({status:429,message:"RESOURCE_EXHAUSTED"}),true);
 assert.equal(isGeminiQuotaError({status:403,message:"Quota exceeded for your tier; check billing"}),true);
 assert.equal(isGeminiQuotaError({status:500,message:"Internal server error"}),false);
});

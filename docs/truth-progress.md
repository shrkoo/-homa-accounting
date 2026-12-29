# Ground-truth inspection progress

## Current branch
- Repository: `shrkoo/-homa-accounting`
- Branch: `work/global-auth-redesign`
- Base HEAD before this progress commit: `d723afe9d144fc69d809496ff896a2c506b43d2d`

## Dictionary pass
Fetched the requested Persian UI dictionaries from this branch:
- `i18n-home.js`
- `i18n-transaction-form.js`
- `i18n-transactions.js`
- `i18n-accounts.js`
- `i18n-dialogs.js`
- `i18n-settings.js`
- `i18n-settings-dialogs.js`
- `i18n-statistics.js`
- `i18n-assistant.js`
- `i18n-cheques.js`
- `i18n-reminders.js`
- `i18n-budget.js`
- `i18n-forecast.js`
- `i18n-goals-reminder.js`
- `i18n-profile.js`

Confirmed exact visible labels include:
- Home: «موجودی کل»، «هزینه این ماه»، «درآمد این ماه»، «ثبت هزینه»، «انتقال وجه»، «ثبت درآمد»، «پیوست رسید»، «اهداف مالی»، «بودجه‌بندی»، «پیش‌بینی مالی»، «یادآوری مالی»، «ثبت چک»، «دستیار HomaAi».
- Transaction form: «نوع تراکنش»، «انتقال»، «عنوان»، «واحد مبلغ»، «نام فروشنده یا فرستنده/گیرنده»، «از حساب»، «به حساب»، «مبلغ»، «تاریخ»، «یادداشت»، «ذخیره تغییرات»، «ثبت انتقال».
- Activities: «جستجو در تراکنش‌ها...»، «فیلتر»، «نوع تراکنش»، «همه»، «هزینه»، «درآمد»، «انتخاب حساب»، «بازه زمانی»، «از تاریخ»، «تا تاریخ»، «پاک‌کردن فیلتر»، «بارگذاری بیشتر»، «فعالیت‌ها».
- Accounts: «مدیریت حساب‌ها»، «مجموع موجودی»، «افزودن حساب»، «ویرایش»، «حذف حساب».
- Account dialog: «نام حساب»، «نوع حساب»، «نقدی»، «بانکی»، «پول دیجیتال»، «ارز»، «موجودی اولیه»، «ذخیره تغییرات»، «افزودن حساب»، «لغو».
- Statistics: «آمار و تحلیل»، «انتخاب ماه و تاریخ»، «تاریخ مبنای آمار»، «بازه آمار»، «روزانه»، «هفتگی»، «ماهانه»، «سه‌ماهه»، «سالانه»، «مقایسه با ماه قبل»، «کل هزینه‌ها»، «جمع درآمد»، «جمع هزینه».
- Assistant: «هوش مصنوعی»، «سؤال خود را بنویسید…»، «تایپ صوتی»، «ارسال».
- Cheques: «نوع سند»، «چک»، «سفته»، «دریافتی»، «پرداختی»، «صادرشده»، «حساب»، «مبلغ»، «تاریخ صدور»، «تاریخ سررسید»، «شماره چک»، «شماره سفته»، «طرف حساب»، «یادداشت»، «ثبت چک»، «ثبت سفته».

The remaining dictionaries were fetched but use a different key/value layout; their exact Persian values still need a focused extraction pass before those screens are documented.

## finance-ui.js sequential read
- Source blob SHA: `a03f8e5dea54b32ad07df08931815334989c5d7c`
- Read range: lines 1–420 (the API line range returned 420 lines).
- Exact UTF-8 bytes returned: 126,505 (larger than the requested ~40 KB chunk; split into smaller line ranges next).
- Covered code areas: global finance state and helpers; API wrapper; push notification enable/disable/status; assistant-response notification preference; reminder polling and notification routing; beginning of transaction/home render and home action markup; beginning of goals local/server persistence and goal calculations.
- Confirmed home action identifiers in markup: `expense`, `transfer-open`, `income`, `scan-receipt`, `finance-goals`, `finance-budget`, `finance-forecast`, `finance-reminders`, `checks`, `homa-assistant`; visible labels are dictionary-backed as listed above.
- Confirmed the source is much denser than typical: 420 lines yielded 126,505 UTF-8 bytes. Next read must use smaller line ranges, inspect each range in order, and record exact byte totals/ranges before proceeding.

## Next
Continue PART 2 with smaller sequential `finance-ui.js` ranges after line 420. Record each additional range here before ending each inspection message. Only append verified screen facts to `docs/app-truth.md`; mark unsupported details `UNSURE`.

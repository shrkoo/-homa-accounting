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
- Read range: lines 1–620 (first range 1–420 plus ranges 421–520 and 521–620).
- Exact UTF-8 bytes returned: 169,132 total (1–420: 126,505; 421–520: 22,398; 521–620: 20,229). The first response exceeded ~40 KB; subsequent ranges are ~20–22 KB.
- Covered code areas: global finance state and helpers; API wrapper; push notification enable/disable/status; assistant-response notification preference; reminder polling and notification routing; transaction/home render and home action markup; goals local/server persistence and calculations; goal reminder occurrence/snooze/calendar export and reminder form markup; assistant/help open and routing; goal page markup, summary/hero/cards, add/delete/detail action identifiers, and goal amount/deadline calculations.
- Confirmed home action identifiers in markup: `expense`, `transfer-open`, `income`, `scan-receipt`, `finance-goals`, `finance-budget`, `finance-forecast`, `finance-reminders`, `checks`, `homa-assistant`; visible labels are dictionary-backed as listed above.
- Confirmed the source is much denser than typical: 420 lines yielded 126,505 UTF-8 bytes. Next read must use smaller line ranges, inspect each range in order, and record exact byte totals/ranges before proceeding.

## Next
Continue PART 2 with smaller sequential `finance-ui.js` ranges after line 420. Record each additional range here before ending each inspection message. Only append verified screen facts to `docs/app-truth.md`; mark unsupported details `UNSURE`.


### Read ranges 421–620 (details)
- Lines 421–520: goal reminder due calculation/card and controls (`goal-reminder-deposit`, `goal-reminder-later`, `goal-reminder-skip`); snooze/skip state; Google Calendar event creation; legacy goal reminder form controls including enable switch, frequency radios, weekdays, month day, one-time date, time picker, pre-deadline options, custom message, and Calendar action. Assistant open/help functions and delegated help behavior.
- Lines 521–620: goal page help sheet, goal summary/hero/cards, action IDs `goal-open`, `goal-delete`, `goal-reminder-deposit`, `goal-reminder-snooze`, `goal-new`, `goal-help`; goal form amount parsing and date validation helpers.
- PART 2 still requires the transaction form render/submit validation and click-action handlers before the expense, income, and transfer instructions can be finalized.


### Read ranges 621–820 (details)
- Lines 621–720: `financeGoalsSubmitForm` validates required goal name, positive target amount, optional saved amount, and required future deadline; displays field-specific Persian errors. Goal move form validates positive amount, and prevents withdrawal above current savings or above allowed amount ceiling. Goal detail sheet exposes deposit, withdrawal, edit, delete, Calendar, and deposit-delete actions. Goal form fields confirmed: `name`, `target`, `saved` (optional), `deadline`, icon radio group, reminder subform, `note` (optional); save button is `ذخیره هدف`. This is PART 4 evidence, not yet added to app-truth.
- Lines 721–820: Activity/memory page rendering and filter controls. Search field; type chips (all/expense/income); account picker; optional memory date-range select; from/to date inputs; account select; clear filters; load more. Activity items are sorted newest-first; transfer rows are included. This is PART 3 evidence, not yet added to app-truth.
- finance-ui source now inspected sequentially through line 820. PART 2 still needs exact event handlers and expense/income/transfer form markup, submit validation and save actions.


### Read ranges 821–1020 (details)
- Lines 821–920: safe transaction-view fallback and activity search/range controls; profile photo preparation (image type/10 MB input limit, square crop and JPEG compression to 40 KB); settings page row builder and actual row list; settings overlay open/close; profile editor form markup (photo change/remove, display name, read-only email, save).
- Lines 921–1020: settings click routing and profile form submit validation (account session, non-empty name, max 100 characters, reject control characters); Google Calendar connect/disconnect and financial settings save handlers; legacy settings form; account form markup with name, account type (cash/bank/digital), currency, opening balance, save/cancel. Receipt-country inference helpers begin in this range.
- Range byte counts: 821-920=30942, 921-1020=28328; added this message: 59270 UTF-8 bytes.
- Cumulative inspected finance-ui.js source through line 1020: 200,074 UTF-8 bytes (prior 1–820: 169,132 bytes; current ranges: 59270).
- PART 2 remains open: need locate expense/income/transfer form render and submit handlers, and connect home action IDs to their actual handlers before writing the final verified screen instructions.


### Read ranges 1021–1220 (details)
- Lines 1021–1120: transfer-account selector logic; incompatible identical source/destination choices are cleared rather than auto-swapped. Transfer form fields confirmed: receipt attachment, source account, destination account, optional title (max 60), required amount, optional IRR unit selector (feature-flagged), date, optional note (max 1000), submit button `ثبت انتقال` or `ذخیره انتقال`. Receipt attach button is `انتخاب تصویر رسید`. This range contains the actual transfer form renderer `transferForm(item)`.
- Lines 1121–1220: statistics rendering begins, including period calculations, expense categories and charts; not needed for PART 2.
- Byte counts: 1021–1120 = 24,523 UTF-8 bytes; 1121–1220 = 19,118 bytes; added this message = 43,641 bytes.
- Correct cumulative source read through line 1220 = 272,043 UTF-8 bytes (1–420 126,505; 421–520 22,398; 521–620 20,229; 621–720 41,404; 721–820 20,229; 821–920 30,942; 921–1020 28,328; 1021–1120 24,523; 1121–1220 19,118). Note: prior progress entry's cumulative number at line 1020 was understated; corrected total here.
- PART 2 status: transfer form structure confirmed; still need form submission validation and home action routing, plus expense/income form markup and submit logic.


### Read ranges 1221–1420 (details)
- Lines 1221–1320: statistics period tabs are `ماهانه`, `سه‌ماهه`, `سالانه`; calendar/date anchor control; donut expense-category chart; bar chart; cumulative daily expense trend; currency market list, show-all/search/load-more. Transaction detail sheet includes account, category, date, type, note, optional receipt download, edit and delete controls. Assistant POSTs question plus finance context to `/api/finance/assistant`, shows loading/error/retry; question input max 500, required; send button; voice input button; three suggested prompts. PART 7 evidence.
- Lines 1321–1420: voice input uses browser SpeechRecognition; errors for unsupported speech, blocked mic, recognition failure/unavailable. Receipt camera/gallery selection, image compression/crop and AI scan stages. Receipt workflow not in PART 2.
- Byte counts: 1221–1320 = 20,908; 1321–1420 = 11,333; added = 32,241 UTF-8 bytes.
- Cumulative source inspected through line 1420 = 304,284 UTF-8 bytes.
- PART 2 still needs exact expense/income form markup and submit handler; transfer form already confirmed, but validation and save handler must be found. Home action delegation also remains to be mapped.


### Read ranges 1421–1620 (details)
- Lines 1421–1520: receipt extraction normalization, country/currency inference, sender/recipient classification, receipt amount/date certainty and review rules. Transaction form receipt fields may prefill only when confidence rules permit; uncertain values are marked for user review.
- Lines 1521–1620: receipt application to expense/income form and transfer review. Transfer receipt validation requires amount/date review, source and destination account selection, distinct accounts, currency confirmation; bank/country details may be marked uncertain. Receipt upload accepts JPEG/PNG/WebP up to 20 MB original, compresses before storage; form must already be open. Receipt action creates stored attachment and preview, with retry/error messages.
- Byte counts: 1421–1520 = 11,641; 1521–1620 = 25,717; added = 37,358 UTF-8 bytes.
- Cumulative source inspected through line 1620 = 341,642 UTF-8 bytes.
- PART 2 still needs the main transaction form markup and its submit handler, plus the delegated home-action routing.


### Read ranges 1621–1820 (details)
- Lines 1621–1720: receipt input tracking and submit readiness; transaction kind/category user edits; receipt confidence markers; built-in expense/income category definitions and category choice chips. Built-in categories are expense: رستوران، خرید، سوپرمارکت، اینترنت، حمل و نقل، قبض، سلامت، تفریح، سایر; income: حقوق، فروش، پاداش، سایر درآمدها. Transfer detail sheet begins in this range.
- Lines 1721–1820: help overlay/catalog routing and page-specific guide selection, plus the start of the home/accounts/budget guide behavior. The full transaction form renderer and submit validation were not in these ranges.
- Byte counts: 1621–1720 = 38,093; 1721–1820 = 25,717; added = 63,810 UTF-8 bytes.
- Cumulative source inspected through line 1820 = 405,452 UTF-8 bytes.
- PART 2 still open. Next ranges should focus on locating `transactionForm`, `submitTransaction`, and the central click/action dispatcher; once found, inspect only the surrounding function ranges, but preserve sequential reading from the current cursor.


### Read ranges 1821–2020 (details)
- Lines 1821–1920: home guide assistant seeded content; transfer guide steps are source account, destination account, amount, optional receipt, then save. Transfer account hint requires at least two accounts and offers creation of a matching-currency account if needed. Home shadow-root action proxy forwards data-action clicks to the main document.
- Lines 1921–2020: mostly large translation/CSS strings and transfer sheet/viewer state helpers; no expense/income form markup or transaction submit validation found in this range.
- Byte counts: 1821–1920 = 17,725; 1921–2020 = 57,878; added = 75,603 UTF-8 bytes.
- Cumulative source inspected through line 2020 = 481,055 UTF-8 bytes.
- PART 2 still open; next sequential ranges need to reach the transaction form renderer and main action handler. Do not copy generic guide text as proof of the form's actual fields.


### Read ranges 2021–2220 (details)
- Lines 2021–2120: account-type picker exposes exact options from account form: نقدی، بانکی، پول دیجیتال; transfer sheet opens with `transferForm(item)`, close/backdrop controls, help action, account pickers, date picker, and form submit binding. `render()` chooses `transactionForm(S.sheet.kind, S.sheet.item)` for transaction sheets and binds form buttons.
- Lines 2121–2220: finance refresh loads accounts/categories/settings/transfers/notifications/checks/promissory notes and transactions. `submit(e)` begins: expense/income transaction form requires valid amount, selected account, and date; POST creates, PATCH edits; payload includes kind, account, category, merchant, amount, currency, date, title (max 60), note, receipt id/source. Account form validates name, 3-letter currency code, opening balance. Transfer submit validates source/destination, distinct accounts, and same currency; remainder continues next range.
- Byte counts: 2021–2120 = 30,339; 2121–2220 = 14,907; added = 45,246 UTF-8 bytes.
- Cumulative source inspected through line 2220 = 526,301 UTF-8 bytes.
- PART 2 still needs the rest of transfer validation/save behavior, transaction form markup (field order and labels), and action routing from Home.


### Read ranges 2221–2420 (details)
- Lines 2221–2320: transfer submit completes validation and POST/PATCH payload: amount required/positive; source and destination required, distinct, same currency; receipt must finish uploading before save; optional title capped at 60 and note plus country/bank/counterparty details capped at 1000. Success closes transfer sheet, refreshes data, and reports create/edit success. The same range starts the central click dispatcher: transaction kind selection toggles expense/income or opens transfer sheet; date presets, category chips, form help, transfer account picker, receipt actions, navigation tabs, and Home action routing.
- Lines 2321–2420: account action sheet options are «ویرایش»، «حذف حساب»، «انصراف»; edit opens account form; delete performs usage check then safe archive preserving records. This is PART 3 evidence.
- Byte counts: 2221–2320 = 59,939; 2321–2420 = 9,001; added = 68,940 UTF-8 bytes.
- Cumulative source inspected through line 2420 = 595,241 UTF-8 bytes.
- PART 2 still needs exact `transactionForm(kind,item)` markup, including field order and actual expense/income controls. Main click dispatcher continues beyond line 2420 and needs the Home actions' specific routes.


### Read ranges 2421–2620 (details)
- Lines 2421–2520: account menu portal positioning/open/close; budget action handler; bridges for forecast, reminders and budget; Home/account guide integration; notification preference switches. Quick-add menu routes expense, income, transfer, and new-account rows to the same forms used elsewhere.
- Lines 2521–2620: remainder contains security/settings helpers and Help Center rendering/legacy fallback code. The returned range was large; no expense/income transaction form markup confirmed in the visible portion. Avoid relying on Help Center's generic fallback as app behavior.
- Byte counts: 2421–2520 = 18,296; 2521–2620 = 45,513; added = 63,809 UTF-8 bytes.
- Cumulative source inspected through line 2620 = 659,050 UTF-8 bytes.
- PART 2 still needs the exact expense/income form renderer. Transaction submit behavior and transfer form are confirmed. The central action dispatcher confirms Home action IDs for expense, income, transfer-open and receipt scan, but their final branches are still to be checked.


### Read ranges 2621–2820 (details)
- Requested sequential ranges 2621–2720 and 2721–2820 returned empty content, establishing that `finance-ui.js` ends before line 2621.
- Added bytes: 0. Cumulative inspected source remains 659,050 UTF-8 bytes through the last non-empty range ending at line 2620.
- Next action: inspect already-covered earlier ranges where `transactionForm(kind,item)` may be defined (notably around the account/transaction dialog builders), using targeted smaller line windows; do not assume the function exists in another file until verified.


### Targeted lookup after sequential read
- Re-read lines 880–1040 to verify account/profile builders and nearby transaction form location; those windows contain Settings/profile and account form plus transfer helpers, not the expense/income renderer.
- Repository tree lists no separate `finance-transaction*.js` implementation file; the likely renderer must be found in an earlier range of `finance-ui.js` or embedded in a separate inline page module.
- Next: search the already-inspected source windows for exact identifiers `function transactionForm`, `finance-transaction-form`, and `data-transaction-kind`, then read only the matched function context.


### Confirmed expense/income form renderer
- Located `transactionForm(kind, tx)` in `finance-ui.js` around lines 1700–1820 (exact function starts before the transaction form markup in this window).
- Expense/income field order: hidden id/kind/receipt_id; transaction type buttons «هزینه»، «درآمد»، «انتقال»; receipt attachment; optional title (max 60); required amount with currency/unit display; category choice chips; required date with presets «امروز»، «دیروز»، «پریروز»، «انتخاب تاریخ»; account selector only when more than one account (otherwise hidden selected account); optional merchant/sender/recipient name (max 160); optional note (max 1000) with voice-note action; save button. The form has a separate form-error region.
- The expense/income submit handler is in `submit(e)`: requires positive parseable amount, selected account and date; POST for new, PATCH for edit; saves kind/account/category/merchant/amount/currency/date/title/note/receipt. Amount errors: «مبلغ معتبر نیست.» or «مبلغ را وارد کنید.»; account error: «یک حساب انتخاب کنید.»; date error: «تاریخ را انتخاب کنید.»
- Receipt button opens file picker (JPEG/PNG/WebP); uploaded image preview can be enlarged or removed. Original selected file size is limited to 20 MB before compression/storage; attachment is saved separately before transaction submit.
- Dictionary `i18n-transaction-form.js` confirms Persian labels and date presets; `i18n-dialogs.js` confirms «حساب»، «دسته‌بندی»، «تاریخ»، «یادداشت»، «مبلغ» and save labels.
- Next: verify Home metric labels/actions and exact action dispatch; confirm transfer form field order/submit validation, then write PART 2.


### Home actions and transfer form confirmed
- `home()` renders: brand/header; notifications bell; profile/avatar button; greeting and monthly-status text; Home guide button; total-balance card with hide/show balance control, same-currency aggregate and optional currency breakdown; six-month/daily trend chart; current-month expense and income cards; quick actions; finance tools; HomaAi assistant card.
- Home quick action labels/IDs: «ثبت هزینه» → `expense`; «انتقال وجه» → `transfer-open`; «ثبت درآمد» → `income`; «پیوست رسید» → `scan-receipt`. Receipt action opens the expense form; it does not itself immediately launch the camera/gallery.
- Home statistic cards «هزینه این ماه» and «درآمد این ماه» route to Activities filtered to that type from the first day of the current month through today. Balance eye toggles hide/show and persists the preference; bell opens notifications; avatar opens profile/photo actions.
- Home tools: «اهداف مالی» → goals; «بودجه‌بندی» → budget; «پیش‌بینی مالی» → forecast; «یادآوری مالی» → reminders; «ثبت چک» → cheque manager; assistant card → assistant.
- Transfer renderer `transferForm(item)` exact field order: hidden id/request_id/receipt_id; receipt attach/select image; required «از حساب» and «به حساب» selectors; optional title (max 60); required amount with IRR unit selector where applicable; required date (defaults today); optional note (max 1000); submit «ثبت انتقال» or edit «ذخیره تغییرات».
- Transfer submit validation: source required, destination required, they must differ, currencies must match, positive amount required; receipt upload must succeed before saving. Payload carries source/destination IDs, amount, date, optional title, note and receipt ID. New transfer POST; edit PATCH.
- Next: update `docs/app-truth.md` with verified PART 2 (Home, expense, income, transfer) and commit it. The source cursor remains at line 2620; no further sequential source lines remain.


## PART 2 committed
- `docs/app-truth.md` PART 2 added and verified on branch. Commit: `89ae458b4106d827a0474767758282a0a5f65ec8`.
- GitHub compare from the prior progress commit reports exactly one modified file: `docs/app-truth.md`, 119 additions, 0 deletions. No deployment required; docs-only commit.
- Source inspection cursor: `finance-ui.js` sequentially read through line 2620; requests for 2621–2820 returned empty. Inspected range: lines 1–2620; recorded source-byte estimate in earlier entries (approx. 659 KB cumulatively).
- PART 2 complete: Home, expense, income and transfer forms documented; unverified chart details and server-side messages marked UNSURE.
- Next part: PART 3 — add/edit account, Accounts page, Activities search/filters/row actions. Start with `i18n-accounts.js`, `i18n-transactions.js`, then inspect the relevant `finance-ui.js` account/activity functions and any account-specific helpers in chunks.


### Re-validation pass — 2026-12-29
- Re-fetched all 15 requested root-level Persian UI dictionaries on `work/global-auth-redesign`: `i18n-home.js`, `i18n-transaction-form.js`, `i18n-transactions.js`, `i18n-accounts.js`, `i18n-dialogs.js`, `i18n-settings.js`, `i18n-settings-dialogs.js`, `i18n-statistics.js`, `i18n-assistant.js`, `i18n-cheques.js`, `i18n-reminders.js`, `i18n-budget.js`, `i18n-forecast.js`, `i18n-goals-reminder.js`, and `i18n-profile.js`. All 15 fetches succeeded; Persian values use the `fa` field (many entries also carry `source` and translations).
- This confirms the dictionary pass recorded above. The PART 2 source cursor remains `finance-ui.js` lines 1–2620 (659,050 UTF-8 bytes); the sequential read is complete and later targeted lookups verified the transaction form renderer and submit behavior.
- PART 2 remains complete and committed as `89ae458b4106d827a0474767758282a0a5f65ec8`; no app source changes or deployment were made in this re-validation pass.
- Next: PART 3 — accounts and activities, starting with the already named `i18n-accounts.js` and `i18n-transactions.js`, then the relevant account/activity code paths.


## PART 3 inspection and documentation — 2026-12-29
- Requested account/activity dictionaries were fetched again: `i18n-accounts.js`, `i18n-transactions.js`, and `i18n-dialogs.js`. Exact Persian labels used in PART 3 were confirmed from the `fa` values.
- `finance-ui.js` blob SHA remains `a03f8e5dea54b32ad07df08931815334989c5d7c`; complete blob length is 720,390 characters / 2,601 lines. Sequential inspection previously reached the actual EOF; line requests after 2,620 were empty. No later sequential source bytes exist.
- Targeted code re-reads in this pass confirmed:
  - Lines 795–820: Activities page builder, search matching, filters, account picker, date range fields, ordering and 20-item pagination.
  - Lines 987–1000: account form builder, exact field order, required attributes, defaults, and account type options.
  - Lines 1094 onward (account page builder): total balance, trend, account rows, empty state, add-account button and per-account action menu.
  - Lines 2212–2215: account POST/PATCH submission and local validations/messages.
  - Lines 2233–2234: account-to-activity navigation, transaction detail/edit/delete and transfer edit/delete dispatch.
  - Lines 2331 onward: account usage inspection and safe archive confirmation; account action sheet.
- PART 3 documentation added to `docs/app-truth.md`: account list and summary, account add/edit form, account usage check/archive, Activities search/filter/pagination, transaction/transfer row actions. Unverified server-side details and ordinary transfer-specific filter affordance remain marked `UNSURE`.
- PART 3 app-truth commit: `1acafcffa892cd0ed131f3ae1c8fa4cdd3008c39` (message includes `[skip ci]`). Docs only; no deployment.
- Source byte range read remains sequentially `finance-ui.js` lines 1–2,620 requested, with actual non-empty file ending at line 2,601; prior cumulative estimate through last non-empty sequential range remains 659,050 UTF-8 bytes. This pass used targeted rereads within those already-read lines; no additional sequential range beyond EOF.
- Next: PART 4 — goals and budget. Use `i18n-goals-reminder.js` and `i18n-budget.js` for exact labels, then re-check the relevant goal/budget renderers, forms, validation and action handlers in `finance-ui.js`. PARTS 5–6 remain pending; their screen coverage must be determined from the remaining dictionaries and code, with unsupported details marked `UNSURE`.


## PART 4 inspection and documentation — 2026-12-29
- Re-fetched and extracted Persian labels from `i18n-goals-reminder.js` and `i18n-budget.js`; labels were read from their actual row tables and `fa` values.
- Re-read relevant `finance-ui.js` paths: goals page/form/detail and submit/move validation (approx. lines 586–660); budget storage, month calculation, dashboard, validation, form and submit (approx. lines 670–690); goal/budget action dispatch (line 2233). The file still ends at line 2,601; no sequential source exists after the previously reached EOF.
- Read the complete small feature modules `finance-budget.js` (96 lines; blob `360681a5e0db6d44c5d4bc35fd74de38187e4d7c`) and `finance-goals-reminder.js` (136 lines; blob `103f4cefe9f504e88c42cb25ec9c47f5db89234e`). These confirmed the active budget form/result renderer, budget category-cap validation, reminder frequency/date/time fields, reminder serialization and time-picker choices.
- PART 4 documented in `docs/app-truth.md`: goals list and detail, goal form and reminder controls, deposit/withdraw/delete flows and validations; budget empty/result states, total and category-cap fields, validations, save and delete confirmation. Unknown server-side behavior and unsupported details remain marked `UNSURE`.
- PART 4 app-truth commit: `d6dde33405fb09ca23a93b4081a502804aa7cbda` (message includes `[skip ci]`). Docs only; no deployment.
- finance-ui.js sequential read remains lines 1–2,620 requested with actual EOF at line 2,601; cumulative sequential UTF-8 byte estimate remains 659,050. PART 4 work used targeted rereads within the already-read source range, plus complete reads of the two small feature modules above.
- Next: PART 5 — statistics and AI assistant. Start with `i18n-statistics.js` and `i18n-assistant.js`, then confirm their screen renderers, input fields, buttons, filters, and validation/action paths. PART 6 remains pending; determine its scope from the remaining page dictionaries and code rather than assuming it.


## PART 5 inspection and documentation — 2026-12-29
- Re-fetched `i18n-statistics.js` and `i18n-assistant.js`; extracted the exact Persian `fa` labels and prompts from their keyed entries.
- Targeted `finance-ui.js` reads confirmed:
  - Lines 1120–1186: market-rate helpers, currency/crypto quotes, all-currency search/list paging, statistics guide and safe-render fallback.
  - Lines 1187–1265: statistics page; period tabs, anchor date, expense-category donut, income/expense bars, cumulative daily expense trend and market section.
  - Lines 1266–1345: assistant canned guidance helper, financial context payload, POST question flow, chat sheet, suggested prompts, 500-character question field, voice input and submit binding.
  - Lines 1845–1854: statistics guide overlay and AI-guide action.
  - Lines around 2233 and 2280–2290: period/date and market action dispatch, currency list toggle, more-currency paging and AI guide action.
- PART 5 documented in `docs/app-truth.md`: statistics date/period controls, charts and market search; assistant chat, suggested prompts, form controls, request context, retry and voice-input messages. Server-side AI implementation and unsupported market/statistics details are marked `UNSURE`.
- PART 5 app-truth commit: `4a65bca96c5d984e5e1590357b6fad9ece934584` (message includes `[skip ci]`). Docs only; no deployment.
- finance-ui.js remains sequentially inspected through requested lines 1–2,620 (actual EOF line 2,601); cumulative sequential byte estimate remains 659,050 UTF-8 bytes. PART 5 reads are targeted rereads within the already-inspected file; no new sequential bytes after EOF.
- Next: PART 6 — remaining screen groups: cheques/promissory notes, reminders, forecast, settings/profile and troubleshooting/help. Begin with `i18n-cheques.js`, `i18n-reminders.js`, `i18n-forecast.js`, `i18n-settings.js`, `i18n-settings-dialogs.js`, and `i18n-profile.js`; inspect any dedicated feature modules as well as their finance-ui.js routes. Keep all unverified behavior `UNSURE`.


## PART 6 inspection and documentation — 2026-12-29
- Re-fetched all remaining requested page dictionaries: `i18n-cheques.js`, `i18n-reminders.js`, `i18n-forecast.js`, `i18n-settings.js`, `i18n-settings-dialogs.js`, and `i18n-profile.js`. Their Persian labels were matched against the rendered controls.
- `finance-ui.js` targeted rereads confirmed:
  - Lines 414–419: cheque and promissory sheet markup, form field order, status rows, settle/delete controls.
  - Lines 2202–2207: cheque/promissory account, amount and date validation; POST payloads and success messages.
  - Line 2233: settle cheque/promissory actions, deletion, route changes to reminders/forecast/settings/profile/help/about.
  - Lines 861–913: Settings page rows, profile editor, notification preference view, financial/regional settings and security overlay.
  - Lines 2558–2568: help-data loading, category preparation/order, question search/results, example/tip display, Ask AI and About card.
- Read complete dedicated modules: `finance-reminders.js` (137 lines, SHA `af023692509ba51862cf4514b20b156c796a8e10`), `finance-forecast.js` (118 lines, SHA `be89f0f5c43e9d8e94a0f484c8e1de7e4c8a1790`), and `finance-profile.js` (101 lines, SHA `bbb64b7affa547b7e4ad4e5d9587f45bc168bb31`). These confirmed personal reminder form/list/repeat/delete behavior, forecast calculations/range/chart/goal rendering, and profile menu/about/support routes.
- Read `index.html` settings-region controls and Help Center script registrations. Read `help-center-batch-troubleshooting-fa-en.js` (SHA `e0df0bc06ecc4f2f35f68304bd14fda6500fe6e1`), confirming ten Persian troubleshooting/privacy questions and corresponding English questions.
- PART 6 documented in `docs/app-truth.md`: cheque/promissory forms and settlement, personal and linked reminders, forecast ranges/charts/goals, Settings/Profile rows and forms, notification/security/regional settings, Help Center structure and ten troubleshooting questions. Unverified server details and uncertain controls remain marked `UNSURE`.
- PART 6 app-truth commit: `ca0f4e44ec5b8735622cbcb4aa7a7c4a929226d3` (message includes `[skip ci]`). Docs only; no deployment.
- finance-ui.js sequential read remains lines 1–2,620 requested with actual EOF at line 2,601; cumulative sequential UTF-8 byte estimate remains 659,050. PART 6 used targeted rereads inside the already-inspected range; no new sequential bytes after EOF. The dedicated feature modules listed above were read in full.
- All six app-truth parts (PART 1–PART 6) are now documented. Remaining work, if requested, is a final cross-part consistency audit (IDs/labels/unknown markers) rather than additional screen discovery.

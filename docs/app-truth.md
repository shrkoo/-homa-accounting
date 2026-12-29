# App truth — Part 1: authentication and first-start setup

> Scope: this part records only behavior directly confirmed in the current branch's `index.html` and targeted `app.js` sections. Dynamic regional defaults, server-side responses, and details not present in the inspected code are explicitly marked **UNSURE**. This document is not loaded by the app.

## 1. Sign-up — first screen

**How to reach:** On the login screen, press **«ثبت‌نام کنید»**. The app opens `#register-step1`. The top-level back control returns to the previous auth view.

**Fields (DOM order):**
| Exact Persian label | Control / name | Required | Default |
|---|---|---:|---|
| نام کامل | text, `name`, id `reg-name` | Yes | Empty |
| آدرس ایمیل | email, `email`, id `reg-email` | Yes | Empty |
| رمز عبور | password, `password`, id `regpass` | Yes | Empty; HTML minlength 10 |
| تکرار رمز عبور | password, `confirm`, id `regconfirm` | Yes | Empty |

Password must contain at least 10 characters, including at least one letter and one number. The confirmation must exactly match the password. Email is checked with a basic address pattern. The form also contains a hidden honeypot field named `website`; it is not a user-facing field.

**Buttons / actions:**
- **«ادامه و انتخاب کشور»** — validates the four fields, checks email availability with the auth API, then opens country setup. If the email is already used, the alert offers **«فراموشی رمز عبور»** and **«ورود»** actions.
- **«ادامه با Google»** — starts Google sign-in. If Google reports a new user, the country setup screen opens. Availability depends on server Google configuration.
- **«ورود»** in «قبلاً حساب ساخته‌اید؟» — returns to login.
- Password visibility control — toggles the password input between hidden and visible. Its accessible label changes between **«نمایش رمز»** and the hide-password translation.
- **«بازگشت»** — returns to the login view from this first sign-up step.

**Validation / messages confirmed in code:**
- Required empty field: localized `errors.required`.
- Invalid email: localized `errors.invalidEmail`.
- Password not meeting the 10-character, letter-and-number rule: localized `errors.passwordPolicy`.
- Password confirmation mismatch: localized `errors.passwordMismatch`.
- Existing email: localized `errors.emailTaken`, with the two recovery/login actions described above.
- Server/network errors are mapped to localized auth messages where known; exact server text is **UNSURE**.

## 2. Sign-up — country and regional setup

**How to reach:** Complete the first sign-up step, or use Google sign-in for a new account. The app opens `#register-step2`.

**Fields / controls:**
| Exact Persian label | Control / name | Required | Default |
|---|---|---:|---|
| کشور | country picker; hidden submitted value `country`, id `country` | Yes | No country selected |
| نام کشور یا کد آن را جستجو کنید | search input `country-filter` in the country sheet | No | Empty |
| زبان برنامه | language picker; hidden submitted value `language`, id `language` | No | Selected by onboarding reset; fallback is app default locale |
| واحد پول | select `currency` | No | Derived from selected country; exact value **UNSURE** |
| نحوه نمایش پول ایران | select `currency-unit` | Conditional (shown for Iran) | `IRT` (تومان); alternative `standard` (ریال / IRR) |
| تقویم | select `calendar` | No | HTML initial value `gregory` (میلادی); country defaults may replace it |
| منطقه زمانی | select `timezone` | No | Hidden until shown; country-derived default |
| قالب تاریخ | select `date_locale` | No | Country-derived |
| قالب اعداد | select `number_locale` | No | Country-derived |
| شروع هفته | select `week_start` | No | Country-derived |
| سیستم ارقام | select `numbering_system` | No | Country-derived |

**Country sheet controls:**
- **«کشور را انتخاب کنید»** opens the sheet headed **«انتخاب کشور»**.
- Search field placeholder: **«نام کشور یا کد آن را جستجو کنید»**.
- Sections: **«پیشنهاد برای دستگاه شما»** and **«همه کشورها»**.
- Close controls: **«بستن»** (backdrop and close button).
- Country suggestions and exact result labels are generated dynamically; the full list and sorting rules are **UNSURE**.
- Choosing a country stores its code, updates the selected country label/flag and regional preview, and applies country-derived regional defaults. Exact per-country default values are **UNSURE**.

**Language sheet controls:**
- Header: **«انتخاب زبان»**.
- Search placeholder: **«نام زبان را جستجو کنید»**.
- Close controls: **«بستن»**.
- Language choices are generated from the supported language catalog. Exact complete catalog ordering is **UNSURE**.
- During dictionary loading, the status text is **«در حال آماده‌سازی زبان…»**.

**Advanced controls / actions:**
- **«تغییر تنظیمات پیشرفته»** — expands/collapses the advanced regional fields; its chevron changes with state.
- **«ساخت حساب»** — submits the selected country, language, currency, calendar, timezone, date/number locale, numbering system, week start, and Iran currency display mode to the register endpoint. For Google onboarding it saves settings for the already-authenticated Google user instead of creating a password account.
- **«بازگشت»** — returns to the previous auth view.
- Country is mandatory. If missing, the country field displays localized `errors.countryRequired`.
- If regional data is not ready, submission shows localized `errors.generic`.
- Exact country-derived preview wording beyond the visible labels and exact regional defaults are **UNSURE**.

## 3. Login

**How to reach:** Initial unauthenticated screen; or press **«ورود»** from sign-up.

**Fields:**
| Exact Persian label | Control / name | Required | Default |
|---|---|---:|---|
| آدرس ایمیل | email, `email`, id `login-email` | Yes | Empty |
| رمز عبور | password, `password`, id `loginpass` | Yes | Empty |
| مرا به خاطر بسپار | checkbox, `remember` | No | Checked |

The form also contains hidden honeypot field `website`. Email is trimmed and lowercased before login. No other default for remember-me is set by the inspected code.

**Buttons / actions:**
- **«ورود»** — submits credentials to the login endpoint and opens the authenticated welcome/app flow on success.
- **«فراموشی رمز عبور؟»** — copies the login email into the recovery email field and opens recovery.
- **«ادامه با Google»** — starts Google Identity Services sign-in; shown/usable only when configured and loaded.
- **«ثبت‌نام کنید»** — opens the first sign-up step.
- Password visibility control toggles the password display.
- **«بستن»** closes the global alert.
- **«بازگشت»** is hidden on the login view.

**Validation / messages confirmed:**
- Invalid email: localized `errors.invalidEmail`.
- Empty password: localized `errors.required`.
- HTTP 429: localized rate-limit countdown `errors.rateLimit`; when it ends, the message becomes `errors.retryAvailable`.
- Network, Google, and server failures are translated through the auth error mapper where a matching code exists. Exact backend wording is **UNSURE**.

## 4. Forgot password and reset

**How to reach:** Press **«فراموشی رمز عبور؟»** on login. The login email is copied into the recovery field when this route is opened from login.

**Recovery request fields:**
| Exact Persian label | Control / name | Required | Default |
|---|---|---:|---|
| آدرس ایمیل | email, `email`, id `forgot-email` | Yes | Copied from login if opened there; otherwise empty |

Hidden honeypot `website` is also present.

**Buttons / actions:**
- **«ارسال پیوند بازیابی»** — requests a reset link. If the request succeeds, the app shows the email confirmation view and displays the submitted email.
- **«بازگشت به ورود»** — returns to login.
- On the success view, **«بازگشت به ورود»** returns to login.
- If a link is invalid or expired, **«درخواست لینک جدید»** returns to the recovery request view.
- Reset screen: **«ذخیره رمز جدید»** submits the new password and confirmation using the token from the email URL.
- Password visibility controls toggle the two reset password fields.

**Reset fields:**
| Exact Persian label | Control / name | Required | Default |
|---|---|---:|---|
| رمز عبور جدید | password, `password`, id `reset-password` | Yes | Empty; minlength 10 |
| تکرار رمز عبور جدید | password, `confirm`, id `reset-confirm` | Yes | Empty; minlength 10 |

The same password rule applies: at least 10 characters, including a letter and a number; confirmation must match exactly.

**Messages / timing:**
- Recovery screen states that if an account exists for the email, a secure link will be sent; link validity is **۳۰ دقیقه**.
- Success view heading: **«ایمیلت را بررسی کن»**; message is generated from localized `forgot.sent` and includes the email.
- Invalid/expired/used link view: **«لینک بازیابی معتبر نیست»** and explanatory text says the link expired or was already used.
- Missing/invalid token at reset submission opens the invalid-link view.
- Successful reset returns to login and displays localized `messages.passwordChanged`.
- HTTP 429 uses the same rate-limit countdown. Exact server response details are **UNSURE**.

## 5. First-start account security, PIN and fingerprint

**How to reach:** After successful sign-up or new Google onboarding, the authenticated welcome flow shows **«تنظیم سریع حساب»**. The wizard has four stages, tracked as part of the four-step onboarding progress.

**Stage 1 — account type:**
- **«شخصی»** — selects personal account type; initially selected.
- **«کسب‌وکار»** — selects business account type.
- Business selection exposes the next business-name stage.
- **«ادامه»** advances.
- **«بازگشت»** moves to the previous stage when available.

**Stage 2 — business name (business accounts only):**
| Exact Persian label | Control | Required | Default |
|---|---|---:|---|
| نام کسب‌وکار | text, id `onboarding-business-name`, maxlength 160 | Required only for business | Empty |

- **«ادامه»** checks that the business name is not empty. If empty, localized `security.businessNameRequired` is shown beside the field.
- **«بازگشت»** returns to account-type selection.

**Stage 3 — lock method:**
- **«رمز عددی»** is the visible method choice and is initially selected. Description: **«رمز چهاررقمی ورود به برنامه»**.
- **«بعداً»** chooses no lock method and proceeds to review.
- **«ادامه»** proceeds to PIN entry when PIN is selected, or review when no method is selected.
- **«بازگشت»** returns to the preceding stage.
- No other lock method choice is visible in the inspected markup; others are **UNSURE**.

**Stage 4 — PIN credential:**
- Four-digit numeric PIN is entered with the on-screen numeric keypad; there is no text input field.
- Keypad buttons are digits ۱–۹ and ۰; **«حذف»** removes the last digit.
- The user enters the PIN once, then repeats it. The second entry must match.
- Hint text begins **«رمز عددی چهاررقمی را وارد کنید.»** and changes to localized prompts to repeat/confirm the PIN.
- If the PIN does not match, localized `security.pinMismatchRestart` is shown and both entries are cleared.
- If no confirmed PIN exists when continuing, localized `security.stepCredential` is shown.
- **«ادامه»** moves to review after a matching PIN.
- **«بازگشت»** returns to lock-method selection.
- Optional checkbox **«ورود با اثر انگشت روی این حساب فعال است.»** appears only when the biometric option is available. Its explanatory text says it uses the device's own lock.

**Review stage:**
- Shows **«رمز شما ثبت شد»**, account type, business name (business only), lock method and biometric availability.
- **«ادامه»** submits the account security setup.
- **«بازگشت»** returns to credential entry.
- **«بعداً»** is available in navigation and selects no lock method before proceeding.
- On successful setup, the app enters the dashboard and displays a success toast localized as `messages.accountReady`.
- If biometric setup was requested but cannot be registered, the app shows the device-specific biometric hint/error; exact platform-dependent text is **UNSURE**.

**Fingerprint support:**
- Fingerprint is optional and depends on secure-context support, WebAuthn and the device authenticator.
- If unsupported, the code reports: **«این دستگاه حسگر اثر انگشت سازگار ندارد؛ از رمز عددی استفاده کنید.»**
- If the user cancels registration: **«ثبت اثر انگشت لغو شد.»**
- Fingerprint registration uses the device authenticator; the app does not receive or store a fingerprint image.
- Exact operating-system biometric prompt text is controlled by the device and is **UNSURE**.

**PIN lock / unlock after setup:**
- Lock screen title: **«قفل امنیتی هما»**; description: **«برای ادامه، قفل برنامه را باز کنید.»**
- Four- or six-digit keypad length is read from server security state; setup wizard creates a four-digit PIN.
- Digits are tapped on the keypad; **«حذف»** removes the last digit.
- **«ورود با اثر انگشت»** is available only when biometric authentication is enabled.
- **«رمز را فراموش کرده‌اید؟»** opens PIN reset.
- PIN verification success unlocks the app. Invalid PIN uses localized `security.currentPinInvalid`; other failures use `security.unlockFailed` or the mapped server error.

**Forgot PIN form:**
| Exact Persian label | Control | Required | Default |
|---|---|---:|---|
| رمز حساب | password, id `security-forgot-pin-password` | Yes | Empty |
| رمز عددی جدید | numeric text, id `security-forgot-pin-new`, exactly 4 digits | Yes | Empty |
| تکرار رمز عددی جدید | numeric text, id `security-forgot-pin-confirm`, exactly 4 digits | Yes | Empty |

- **«ثبت رمز عددی جدید»** — verifies account password and sets the new PIN.
- **«بازگشت»** — closes PIN reset and returns to keypad.
- Empty account password shows localized `errors.required`.
- Invalid or mismatched PINs show localized `security.pinMismatch`.
- Wrong account password shows localized `security.accountPasswordInvalid`.
- Success shows localized `security.pinReset`.

**Additional first-start paths:**
- Existing accounts that require a legacy PIN setup see **«ساخت رمز ورود»**, with required fields **«رمز عددی چهاررقمی»** and **«تکرار رمز عددی»**, plus **«ثبت رمز عددی و ورود به برنامه»**. PIN must be exactly four digits and match; messages are **«رمز عددی باید دقیقاً چهار رقم باشد.»** and **«دو رمز عددی یکسان نیستند.»**.
- Accounts using the retired pattern lock see **«قفل الگو دیگر پشتیبانی نمی‌شود»** and must log in with email/password, then create a four-digit PIN. Fields are **«ایمیل حساب»**, **«رمز عبور»**, then **«رمز عددی چهاررقمی جدید»**, **«تکرار رمز عددی»**. Buttons: **«ورود و ادامه»**, **«ثبت رمز عددی جدید»**. Validation messages include **«ایمیل و رمز عبور را کامل وارد کنید.»**, **«ایمیل واردشده با حساب قفل‌شده یکسان نیست.»**, **«رمز عددی باید دقیقاً چهار رقم باشد.»**, **«دو رمز عددی یکسان نیستند.»**.
- Security verification failure overlay has **«تلاش دوباره»** and **«خروج از حساب»**. The latter signs out; if sign-out fails, text is **«خروج امن انجام نشد؛ اتصال را بررسی و دوباره تلاش کنید.»**.

## Evidence and limits

- Markup: `index.html` auth forms, regional sheets, onboarding security wizard, lock overlay and legacy migration forms.
- Behavior: targeted `app.js` auth handlers, validation, country/language setup, security wizard, PIN verification and WebAuthn functions.
- `homa-confirm.js` supplies generic confirmation labels (**«تأیید»**, **«انصراف»**) but no extra sign-up fields.
- Regional country defaults and server-side validation/message catalog values are data-driven; where the exact values were not visible in the inspected sections they are marked **UNSURE**.


## PART 2 — خانه، ثبت هزینه، ثبت درآمد و انتقال وجه

### خانه

**ساختار و داده‌های نمایش‌داده‌شده:**
1. سربرگ HomaAi با دکمهٔ **اعلان‌ها** و دکمهٔ **پروفایل/عکس**.
2. خوشامدگویی با نام نمایشی کاربر، وضعیت ماه و دکمهٔ **راهنمای خانه**.
3. کارت **«موجودی کل»** با دکمهٔ نمایش/پنهان‌کردن موجودی. موجودی اصلی از حساب‌های دارای ارز حساب انتخاب‌شده جمع می‌شود؛ اگر چند ارز در حساب‌ها وجود داشته باشد، تفکیک موجودی بر اساس ارز هم نمایش داده می‌شود.
4. نمودار روند موجودی و تغییرات؛ جزئیات دقیق بازه/تعامل نمودار در این بررسی **UNSURE**.
5. دو کارت **«هزینه این ماه»** و **«درآمد این ماه»**؛ هر کدام مبلغ ثبت‌شدهٔ ماه جاری را نشان می‌دهد. لمس کارت هزینه، صفحهٔ فعالیت‌ها را با فیلتر هزینه و بازهٔ ابتدای ماه تا امروز باز می‌کند؛ کارت درآمد همین کار را با فیلتر درآمد انجام می‌دهد.
6. چهار اقدام سریع:
   - **«ثبت هزینه»** — فرم هزینه را باز می‌کند؛ اگر حسابی وجود نداشته باشد، فرم افزودن حساب باز می‌شود.
   - **«انتقال وجه»** — فرم مستقل انتقال را باز می‌کند.
   - **«ثبت درآمد»** — فرم درآمد را باز می‌کند؛ اگر حسابی وجود نداشته باشد، فرم افزودن حساب باز می‌شود.
   - **«پیوست رسید»** — فرم هزینه را باز می‌کند؛ انتخاب فایل در مرحلهٔ بعد و از دکمهٔ **«پیوست رسید»** داخل فرم انجام می‌شود.
7. ابزارهای خانه:
   - **«اهداف مالی»** — صفحهٔ اهداف.
   - **«بودجه‌بندی»** — صفحهٔ بودجه.
   - **«پیش‌بینی مالی»** — صفحهٔ پیش‌بینی.
   - **«یادآوری مالی»** — صفحهٔ یادآوری‌ها.
   - **«ثبت چک»** — مدیریت چک‌ها.
8. کارت **«دستیار HomaAi»** با متن **«پرسش درباره اطلاعات مالی»** — گفت‌وگوی دستیار را باز می‌کند.

**دکمه‌ها و رفتارهای دیگر:**
- دکمهٔ چشم روی کارت موجودی، نمایش موجودی را روشن/خاموش می‌کند و انتخاب در مرورگر ذخیره می‌شود.
- دکمهٔ زنگ، صفحهٔ اعلان‌ها را باز می‌کند.
- دکمهٔ تصویر پروفایل، گزینه‌های عکس پروفایل را باز می‌کند.
- **«راهنمای خانه»** راهنمای صفحه را باز می‌کند.
- دکمه‌های نمودار/نرخ بازار و جزئیات فرعی خانه: **UNSURE**؛ در این بخش فقط ساختار داده و بعضی نواحی نمودار بررسی شد.

### فرم ثبت هزینه و ثبت درآمد

هر دو از تابع مشترک `transactionForm(kind, tx)` ساخته می‌شوند. عنوان فرم با نوع انتخاب‌شده تغییر می‌کند: **«ثبت هزینه»** یا **«ثبت درآمد»**؛ در ویرایش عنوان **«ویرایش تراکنش»** است.

**ترتیب کنترل‌ها و فیلدها:**

| ترتیب | برچسب دقیق فارسی | نوع / نام فیلد | اجباری | مقدار اولیه |
|---:|---|---|---:|---|
| ۱ | شناسه‌ها | فیلدهای پنهان `id`, `kind`, `receipt_id` | سیستمی | شناسهٔ ویرایش یا خالی؛ نوع هزینه/درآمد؛ شناسهٔ رسید در صورت وجود |
| ۲ | **«نوع تراکنش»** | دکمه‌های انتخاب نوع: **«هزینه»**، **«درآمد»**، **«انتقال»** | انتخاب نوع | نوع فرم بازشده |
| ۳ | **«پیوست رسید»** | دکمهٔ بازکردن انتخاب فایل | خیر | بدون پیوست |
| ۴ | **«عنوان»** | متن، `title`، حداکثر ۶۰ نویسه | خیر | خالی؛ placeholder هزینه **«مثلاً رستوران، خرید اینترنت»** و درآمد **«مثلاً حقوق ماهانه»** |
| ۵ | **«مبلغ»** | ورودی عددی متنی، `amount` | بله | خالی در فرم جدید؛ مبلغ قبلی در ویرایش |
| ۶ | **«واحد مبلغ»** | انتخاب واحد ریال/تومان | فقط وقتی انتخاب‌گر فعال باشد و ارز حساب IRR باشد | بر اساس تنظیم/ارز حساب |
| ۷ | **«دسته‌بندی»** | دکمه‌های انتخاب دسته و ورودی پنهان `category_id` | خیر | دستهٔ قبلی در ویرایش؛ در فرم جدید خالی |
| ۸ | **«تاریخ»** | ورودی تاریخ `occurred_on` | بله | امروز |
| ۹ | **«حساب»** | فهرست انتخاب حساب `account_id` | بله | حساب قبلی، آخرین حساب استفاده‌شده، حساب انتخاب‌شده یا اولین حساب؛ اگر فقط یک حساب وجود دارد، ورودی پنهان همان حساب استفاده می‌شود |
| ۱۰ | **«نام فروشنده یا فرستنده/گیرنده»** | متن `merchant`، حداکثر ۱۶۰ نویسه | خیر | خالی یا مقدار قبلی؛ placeholder **«نام فروشگاه یا فروشنده»** |
| ۱۱ | **«یادداشت»** | متن چندخطی `note`، حداکثر ۱۰۰۰ نویسه | خیر | خالی یا یادداشت قبلی؛ بخش بازشونده با برچسب **«اختیاری»** |

**انتخاب تاریخ:**
- دکمه‌های سریع: **«امروز»**، **«دیروز»**، **«پریروز»** و **«انتخاب تاریخ»**.
- انتخاب **«انتخاب تاریخ»**، کنترل انتخاب‌گر تاریخ را باز می‌کند.
- مقدار اولیهٔ تاریخ در فرم جدید امروز است.

**دسته‌های پیش‌فرضی که کد برای نمایش انتخاب دسته تعریف کرده است:**
- هزینه: **رستوران، خرید، سوپرمارکت، اینترنت، حمل و نقل، قبض، سلامت، تفریح، سایر**.
- درآمد: **حقوق، فروش، پاداش، سایر درآمدها**.
- دسته‌های موجود در حساب کاربر از دادهٔ دسته‌ها خوانده می‌شوند؛ در صورت نبود دستهٔ پیش‌فرض، برنامه تلاش می‌کند آن را ایجاد کند. انتخاب دسته در فرم با دکمه‌های دسته انجام می‌شود.

**دکمه‌ها و عملکرد:**
- **«راهنمای ثبت هزینه»** یا **«راهنمای ثبت درآمد»** — راهنمای فرم مربوط را باز می‌کند.
- **«پیوست رسید»** — انتخاب تصویر را باز می‌کند. انواع پذیرفته‌شده در ورودی فایل: JPEG، PNG و WebP؛ اندازهٔ فایل اصلی حداکثر ۲۰ مگابایت است. پس از ذخیرهٔ پیوست، پیش‌نمایش تصویر نمایش داده می‌شود.
- **«بزرگ‌نمایی تصویر رسید»** — پیش‌نمایش بزرگ تصویر را باز می‌کند.
- **«حذف پیوست»** — پیوست فعلی را حذف می‌کند.
- **«تایپ صوتی»** — ورودی صوتی را برای یادداشت فعال می‌کند.
- **«ثبت هزینه»** یا **«ثبت درآمد»** — تراکنش جدید را ذخیره می‌کند؛ در ویرایش، **«ذخیره تغییرات»** نمایش داده می‌شود.
- پس از ثبت موفق تراکنش جدید، امکان **«بازگرداندن»** همان ثبت در اعلان کوتاه بازگشت نمایش داده می‌شود.

**اعتبارسنجی و ذخیره:**
- مبلغ باید وارد شده و مقدار عددی معتبر و بزرگ‌تر از صفر باشد؛ خطاها: **«مبلغ را وارد کنید.»** یا **«مبلغ معتبر نیست.»**.
- حساب باید انتخاب شده باشد؛ خطا: **«یک حساب انتخاب کنید.»**.
- تاریخ باید انتخاب شده باشد؛ خطا: **«تاریخ را انتخاب کنید.»**.
- در صورت خطا، پیام کنار فیلد مربوط قرار می‌گیرد و ذخیره انجام نمی‌شود.
- تراکنش جدید با درخواست POST و ویرایش با PATCH ذخیره می‌شود. داده‌های ارسالی شامل نوع، حساب، دسته، نام فروشنده/طرف حساب، مبلغ، ارز، تاریخ، عنوان، یادداشت و شناسهٔ رسید است.
- متن دقیق خطاهای سرور برای مواردی غیر از اعتبارسنجی محلی: **UNSURE**.

### فرم انتقال وجه

فرم انتقال مستقل است و با **«انتقال وجه»** از خانه یا انتخاب **«انتقال»** در فرم تراکنش باز می‌شود. عنوان فرم **«انتقال وجه»** و در ویرایش **«ویرایش انتقال»** است.

**ترتیب فیلدها:**

| ترتیب | برچسب دقیق فارسی | نوع / نام فیلد | اجباری | مقدار اولیه |
|---:|---|---|---:|---|
| ۱ | شناسه‌ها | پنهان: `id`, `request_id`, `receipt_id` | سیستمی | شناسهٔ ویرایش یا خالی؛ شناسهٔ درخواست تازه برای انتقال جدید |
| ۲ | **«پیوست رسید»** | دکمهٔ **«انتخاب تصویر رسید»** و ورودی فایل | خیر | بدون پیوست |
| ۳ | **«از حساب»** | انتخاب حساب مبدأ | بله | حساب قبلی در ویرایش؛ در فرم جدید بدون انتخاب خودکار اجباری |
| ۴ | **«به حساب»** | انتخاب حساب مقصد | بله | حساب قبلی در ویرایش؛ در فرم جدید بدون انتخاب خودکار اجباری |
| ۵ | **«عنوان»** | متن `title`، حداکثر ۶۰ نویسه | خیر | خالی؛ placeholder **«مثلاً انتقال به پس‌انداز»** |
| ۶ | **«مبلغ»** | ورودی عددی `amount` | بله | خالی یا مبلغ قبلی |
| ۷ | **«واحد مبلغ»** | انتخاب ریال/تومان | فقط برای حساب IRR | بر اساس ارز/تنظیم حساب |
| ۸ | **«تاریخ»** | ورودی تاریخ `occurred_on` | بله | امروز |
| ۹ | **«یادداشت»** | متن `note`، حداکثر ۱۰۰۰ نویسه | خیر | خالی یا یادداشت قبلی؛ placeholder **«اختیاری»** |

**دکمه‌ها و عملکرد:**
- دکمهٔ **«از حساب»** و **«به حساب»**، انتخاب‌گر حساب را باز می‌کند. حساب انتخاب‌شده در طرف مقابل از گزینه‌های قابل انتخاب حذف می‌شود.
- اگر کمتر از دو حساب فعال وجود داشته باشد یا حسابی با همان ارز برای انتقال پیدا نشود، راهنمای مربوطه امکان **«افزودن حساب»** یا ساخت حساب با ارز همسان را نشان می‌دهد.
- **«انتخاب تصویر رسید»** — انتخاب تصویر رسید را باز می‌کند.
- **«راهنمای انتقال»** — راهنمای انتقال را باز می‌کند.
- **«ثبت انتقال»** — انتقال جدید را ذخیره می‌کند؛ در ویرایش **«ذخیره تغییرات»**.
- دکمهٔ بستن/پس‌زمینه، فرم انتقال را می‌بندد.

**اعتبارسنجی و ذخیره:**
- حساب مبدأ و مقصد هر دو اجباری‌اند؛ پیام‌ها: **«حساب مبدأ را انتخاب کنید.»** و **«حساب مقصد را انتخاب کنید.»**.
- مبدأ و مقصد باید متفاوت باشند؛ پیام: **«حساب مبدأ و مقصد نمی‌توانند یکی باشند؛ یک حساب دیگر انتخاب کنید.»**.
- ارز دو حساب باید یکسان باشد؛ پیام: **«ارز حساب مبدأ و مقصد باید یکسان باشد.»**.
- مبلغ باید معتبر و بزرگ‌تر از صفر باشد؛ پیام: **«مبلغ را وارد کنید.»** یا **«مبلغ معتبر نیست.»**.
- اگر رسید انتخاب شده باشد، ذخیرهٔ رسید باید موفق شود؛ در غیر این صورت انتقال ثبت نمی‌شود و پیام **«تصویر رسید ذخیره نشد؛ انتقال ثبت نشد. لطفاً عکس را دوباره انتخاب کنید.»** نمایش داده می‌شود.
- انتقال جدید با POST و ویرایش با PATCH ذخیره می‌شود. پس از موفقیت، فرم بسته و داده‌ها تازه‌سازی می‌شوند؛ پیام‌ها **«انتقال با موفقیت ثبت شد.»** یا **«انتقال با موفقیت ویرایش شد.»**.
- تبدیل خودکار ارز بین حساب مبدأ و مقصد انجام نمی‌شود؛ دو حساب باید هم‌ارز باشند.

### شواهد PART 2 و موارد نامشخص

- UI خانه، فرم هزینه/درآمد، فرم انتقال و رویدادهای اصلی از `finance-ui.js` بررسی شدند.
- برچسب‌های فارسی از `i18n-home.js`، `i18n-transaction-form.js` و `i18n-dialogs.js` تطبیق داده شدند.
- جزئیات الگوریتم نمودار خانه، فهرست کامل تغییرات ماهانه و خطاهای احتمالی سمت سرور در این بخش **UNSURE** باقی می‌مانند.


## PART 3 — مدیریت حساب‌ها و فعالیت‌ها

### صفحهٔ مدیریت حساب‌ها

**ساختار و اطلاعات قابل مشاهده:**
1. سربرگ با بازگشت به خانه، عنوان **«مدیریت حساب‌ها»** و دکمهٔ **«راهنما»**.
2. کارت **«مجموع موجودی»** با نمایش/پنهان‌کردن مبلغ و حروف مبلغ؛ نمودار **«روند موجودی کل»**.
3. اگر نرخ تبدیل بعضی ارزها در دسترس نباشد، پیام **«نرخ بازار برخی ارزها در دسترس نیست.»** نمایش داده می‌شود.
4. فهرست حساب‌ها؛ هر ردیف نام حساب، آیکون نوع حساب، مبلغ معادل تومان و منوی سه‌نقطه دارد. اگر حسابی نباشد، **«هنوز حسابی ندارید»** نمایش داده می‌شود.
5. دکمهٔ **«افزودن حساب»** فرم حساب جدید را باز می‌کند.
6. لمس بخش اصلی ردیف حساب، صفحهٔ **«فعالیت‌ها»** را با فیلتر همان حساب باز می‌کند.

**منوی هر حساب:**
- دکمهٔ سه‌نقطه با عنوان دسترس‌پذیری **«عملیات حساب»** منو را باز می‌کند.
- **«ویرایش»** — فرم حساب را با اطلاعات همان حساب باز می‌کند.
- **«حذف حساب»** — ابتدا جزئیات استفاده از حساب را از سرور می‌خواند و تعداد تراکنش‌ها، انتقال‌ها، چک‌ها و سفته‌ها را بررسی می‌کند.
- **«انصراف»** یا لمس پس‌زمینه، منو را می‌بندد.

**بایگانی/حذف حساب:**
- اگر حساب سابقه داشته باشد، پیام توضیح می‌دهد که سوابق مالی پاک نمی‌شوند و حساب فقط پس از تأیید کاربر بایگانی امن می‌شود؛ دکمهٔ تأیید **«بایگانی امن»** است.
- اگر سابقه‌ای گزارش نشود، دکمهٔ تأیید **«حذف حساب»** است و متن تأیید می‌گوید دادهٔ مالی یا سابقه‌ای پاک نمی‌شود.
- **«انصراف»** پنجره را می‌بندد. در صورت تأیید، درخواست DELETE با گزینهٔ archive_with_transactions برابر true ارسال و اطلاعات تازه‌سازی می‌شود.
- پیام موفقیت: **«حساب با حفظ همه سوابق بایگانی شد.»** یا **«حساب حذف و سوابق آن حفظ شد.»**.
- خطای بررسی: **«بررسی حساب انجام نشد؛ هیچ تغییری اعمال نشد.»** یا متن خطای برگشتی سرور.

### فرم افزودن و ویرایش حساب

تابع سازندهٔ فرم accountForm(item) است. ترتیب کنترل‌ها:

| ترتیب | برچسب دقیق فارسی | نوع / نام فیلد | اجباری | مقدار اولیه |
|---:|---|---|---:|---|
| ۱ | شناسه | فیلد پنهان id | سیستمی | شناسهٔ حساب در ویرایش؛ خالی در حساب جدید |
| ۲ | **«نام حساب»** | متن name، حداکثر ۱۰۰ نویسه | بله | نام قبلی یا خالی؛ placeholder **«مثلاً کیف پول اصلی»** |
| ۳ | **«نوع حساب»** | انتخاب‌گر سفارشی متصل به account_type | بله | نوع قبلی یا cash |
| ۴ | **«ارز»** | کد ارز currency، دقیقاً ۳ حرف انگلیسی | بله | ارز قبلی یا ارز پیش‌فرض برنامه |
| ۵ | **«موجودی اولیه»** | ورودی عددی opening | بله | موجودی اولیهٔ قبلی در ویرایش؛ ۰ در حساب جدید |

**گزینه‌های نوع حسابی که این فرم واقعاً ارائه می‌دهد:** **«نقدی»** (cash)، **«بانکی»** (bank)، **«پول دیجیتال»** (other). اگر حساب قدیمی نوع دیگری داشته باشد، مقدار قبلی به‌صورت گزینهٔ legacy پنهان نگه داشته می‌شود؛ گزینه‌های بیشتر در رابط عادی **UNSURE**.

**دکمه‌ها و اعتبارسنجی:**
- **«افزودن حساب»** برای حساب جدید و **«ذخیره تغییرات»** برای ویرایش، فرم را ارسال می‌کنند.
- در حالت ویرایش، **«لغو»** فرم ویرایش را می‌بندد.
- نام خالی: **«نام حساب را وارد کنید.»**.
- کد ارز نامعتبر یا غیر سه‌حرفی انگلیسی: **«کد ارز باید سه حرف انگلیسی باشد.»**.
- موجودی اولیهٔ نامعتبر: **«موجودی اولیه معتبر نیست.»**.
- ایجاد حساب با POST و ویرایش با PATCH روی مسیر حساب انجام می‌شود؛ داده‌های ارسالی نام، نوع حساب، ارز و opening_balance_minor هستند.
- پیام موفقیت: **«حساب با موفقیت ذخیره شد.»**. خطاهای سمت سرور و محدودیت‌های عددی بیشتر از آنچه در اعتبارسنجی محلی دیده شد: **UNSURE**.

### صفحهٔ فعالیت‌ها

**سربرگ و جست‌وجو:**
- عنوان صفحه **«تراکنش‌ها»**؛ در حالت صفحهٔ حافظهٔ مالی، عنوان **«حافظه مالی»** و دکمهٔ **«راهنما»** دیده می‌شود.
- ورودی جست‌وجو با placeholder **«جستجو در تراکنش‌ها...»** و برچسب **«جست‌وجو»**.
- دکمهٔ پاک‌کردن عبارت با عنوان **«پاک کردن»** فقط وقتی عبارت وارد شده باشد نمایش داده می‌شود.
- دکمهٔ **«فیلتر»** پنل فیلترها را باز/بسته می‌کند.
- جست‌وجو هنگام تایپ اعمال می‌شود و فهرست بدون بارگذاری کامل صفحه به‌روزرسانی می‌شود. موارد جست‌وجو شامل نام/عنوان/شرح/یادداشت، ارز، تاریخ، نام حساب، دسته و برای انتقال نام حساب مبدأ/مقصد است.

**فیلترها:**
- دکمه‌های نوع تراکنش: **«همه»**، **«هزینه»**، **«درآمد»**. انتقال‌ها در حالت **«همه»** نیز در فهرست حضور دارند؛ دکمهٔ مستقل انتقال در این صفحهٔ عادی **UNSURE**.
- دکمهٔ حساب در سربرگ با عنوان **«انتخاب حساب»**، پنجرهٔ انتخاب حساب را باز می‌کند؛ گزینه‌ها **«همهٔ حساب‌ها»** و نام حساب‌های موجود هستند. انتخاب، فهرست را به تراکنش‌های همان حساب و انتقال‌های مرتبط با آن محدود می‌کند.
- در پنل فیلتر، فیلدهای **«از تاریخ»** و **«تا تاریخ»** و فهرست **«حساب»** وجود دارد؛ فهرست حساب گزینهٔ **«همهٔ حساب‌ها»** و حساب‌های موجود را نشان می‌دهد.
- دکمهٔ **«پاک‌کردن فیلتر»** نوع، حساب، دسته و تاریخ‌های فیلتر را به حالت پیش‌فرض برمی‌گرداند.
- نتایج بر اساس تاریخ وقوع و سپس زمان ایجاد، از جدید به قدیم مرتب می‌شوند. در هر بار نمایش حداکثر ۲۰ مورد اضافه می‌شود؛ دکمهٔ **«بارگذاری بیشتر»** صفحهٔ بعدی ۲۰تایی را اضافه می‌کند.
- در حالت حافظهٔ مالی، فهرست بازهٔ زمانی جداگانه نیز دارد: **«همه زمان‌ها»**، **«امروز»**، **«این هفته»**، **«این ماه»** و **«۳۰ روز اخیر»**؛ جزئیات این کنترل فقط در حالت حافظه مالی تأیید شده است.
- اگر نتیجه‌ای نباشد، پیام **«تراکنشی پیدا نشد»** نمایش داده می‌شود.

**ردیف تراکنش و عملیات:**
- ردیف هزینه/درآمد عنوان یا دسته، نام حساب و تاریخ، یادداشت (در صورت وجود)، مبلغ و نوع را نشان می‌دهد.
- دکمه‌های ردیف تراکنش: **«جزئیات»**، **«ویرایش»** و **«حذف»**.
  - **«جزئیات»** برگهٔ جزئیات تراکنش را باز می‌کند.
  - **«ویرایش»** فرم همان نوع تراکنش را با دادهٔ موجود باز می‌کند.
  - **«حذف»** پنجرهٔ تأیید با عنوان **«حذف تراکنش»** و متن **«این تراکنش حذف شود؟»** باز می‌کند؛ تأیید با **«حذف»** درخواست DELETE می‌فرستد، فهرست را تازه می‌کند و پیام **«تراکنش حذف شد»** را نشان می‌دهد. لغو/بستن پنجره از حذف جلوگیری می‌کند.
- ردیف انتقال، حساب مبدأ و مقصد، تاریخ، مبلغ، یادداشت و در صورت وجود پیوند **«نمایش عکس رسید»** را نشان می‌دهد. دکمه‌های آن **«ویرایش انتقال»** و **«حذف انتقال»** هستند.
  - ویرایش، فرم انتقال همان مورد را باز می‌کند.
  - حذف انتقال ابتدا تأیید **«این انتقال حذف شود؟»** می‌گیرد؛ پس از موفقیت پیام **«انتقال حذف شد.»** نمایش داده می‌شود.

### شواهد و موارد نامشخص PART 3

- برچسب‌های حساب از i18n-accounts.js و i18n-dialogs.js؛ برچسب‌های فعالیت از i18n-transactions.js تأیید شدند.
- فرم حساب، صفحهٔ حساب‌ها، مسیرهای انتخاب حساب، فرم فعالیت، جست‌وجو، فیلترها و عملیات ردیف‌ها در finance-ui.js بررسی شدند.
- جزئیات کامل محتوای برگهٔ جزئیات تراکنش، پاسخ‌های خطای سمت سرور، و رفتار مستقل فیلتر انتقال در رابط عادی: **UNSURE**.


## PART 4 — اهداف مالی و بودجه‌بندی

### صفحهٔ اهداف مالی / نقشهٔ زندگی مالی

- صفحه با عنوان **«نقشه زندگی مالی»**، دکمهٔ **«راهنما»** و دکمهٔ بازگشت به خانه باز می‌شود.
- اگر چند هدف وجود داشته باشد، خلاصهٔ **«پس‌انداز کل»**، **«هدف کل»** و درصد پیشرفت مجموع نمایش داده می‌شود.
- هدف اصلی در کارت بزرگ و هدف‌های دیگر در فهرست **«اهداف دیگر»** نمایش داده می‌شوند. کارت هر هدف نام، مبلغ هدف، درصد پیشرفت، مبلغ پس‌اندازشده/باقی‌مانده، وضعیت مهلت و در صورت وجود برچسب یادآوری را نشان می‌دهد.
- دکمهٔ **«مشاهده جزئیات»** یا لمس کارت، جزئیات همان هدف را باز می‌کند.
- دکمهٔ **«+ هدف جدید»** فرم ساخت هدف را باز می‌کند.
- هر کارت هدف دیگر دکمهٔ حذف دارد؛ جزئیات هدف نیز عملیات ویرایش و حذف را ارائه می‌کند.

### فرم هدف جدید و ویرایش هدف

ترتیب فیلدهای فرم:
| ترتیب | برچسب دقیق فارسی | نوع / نام فیلد | اجباری | مقدار اولیه |
|---:|---|---|---:|---|
| ۱ | **«نام هدف»** | متن name، حداکثر ۸۰ نویسه | بله | خالی؛ نمونهٔ راهنما **«مثلاً خرید خانه»** |
| ۲ | **«مبلغ هدف»** | ورودی عددی target | بله | خالی |
| ۳ | **«پس‌انداز فعلی»** | ورودی عددی saved | خیر | خالی در هدف جدید؛ مقدار قبلی در ویرایش |
| ۴ | **«مهلت»** | تاریخ deadline | بله | امروز در فرم جدید؛ تاریخ قبلی در ویرایش |
| ۵ | **«نماد هدف»** | انتخاب رادیویی icon | انتخاب پیش‌فرض دارد | نماد پیش‌فرض جام |
| ۶ | **«یادآوری این هدف»** | تنظیمات یادآوری | خیر | بر اساس تنظیم قبلی؛ در هدف جدید خاموش |
| ۷ | **«یادداشت»** | متن چندخطی note، حداکثر ۵۰۰ نویسه | خیر | خالی یا یادداشت قبلی؛ placeholder **«توضیحات بیشتر»** |

نمادهای تعریف‌شده برای انتخاب هدف: **جام، سفر، موبایل، خانه، خودرو، هدیه، ازدواج، تحصیل** و **پس‌انداز**.

**تنظیمات یادآوری هدف:**
- کلید روشن/خاموش **«یادآوری این هدف»**؛ با خاموش‌بودن آن گزینه‌های زمان‌بندی پنهان هستند.
- تناوب: **«هر روز»**، **«هر هفته»**، **«هر ماه»** یا **«یک‌بار»**.
- حالت هفتگی: انتخاب روزهای **شنبه، یکشنبه، دوشنبه، سه‌شنبه، چهارشنبه، پنجشنبه، جمعه**.
- حالت ماهانه: **«روز یادآوری در هر ماه»** با کنترل افزایش/کاهش روز و گزینهٔ **«آخرین روز ماه»**.
- حالت یک‌بار: **«تاریخ یادآوری»** با انتخاب‌گر تاریخ.
- **«ساعت یادآوری»** با انتخاب‌گر ساعت و دقیقه؛ انتخاب‌های سریع **«صبح»**، **«ظهر»**، **«عصر»** و **«شب»**؛ دکمه‌های **«لغو»** و **«تأیید»**.
- متن اختیاری **«پیام دلخواه (اختیاری)»** با حداکثر ۸۰ نویسه و placeholder **«متن یادآوری»**.
- خلاصهٔ زمان‌بندی در صورت وجود، زیر گزینه‌ها نمایش داده می‌شود.
- تنظیمات دقیق پیش‌فرض زمان در تمام شرایط: **UNSURE**؛ مقدار زمان از تنظیم موجود/زمان محلی و نرمال‌سازی یادآوری می‌آید.

**دکمه‌ها و اعتبارسنجی فرم هدف:**
- **«ذخیره هدف»** هدف را ذخیره می‌کند؛ در حالت ویرایش عنوان فرم **«ویرایش هدف»** است.
- **«راهنمای فرم هدف جدید»** راهنمای فرم را باز می‌کند؛ دکمهٔ × یا پس‌زمینه فرم را می‌بندد.
- نام خالی: **«نام هدف را وارد کنید»**.
- مبلغ هدف باید معتبر و بیشتر از صفر باشد: **«مبلغ باید بیشتر از صفر باشد»**.
- پس‌انداز فعلی اگر وارد شود باید معتبر باشد: **«مبلغ پس‌انداز معتبر نیست»**.
- مهلت باید وارد شده، تاریخ معتبر و در آینده باشد؛ پیام‌ها: **«مهلت را انتخاب کنید»**، **«تاریخ مهلت معتبر نیست.»** و **«مهلت باید در آینده باشد»**.
- پس از اعتبارسنجی، هدف در ذخیره‌سازی محلی ثبت و همگام‌سازی سرور در پس‌زمینه انجام می‌شود. خطای ذخیرهٔ محلی: **«ذخیره‌سازی محلی ممکن نشد.»**؛ خطای کلی: **«ذخیره نشد، دوباره تلاش کنید»**؛ موفقیت: **«هدف ذخیره شد.»**.
- محدودیت‌های اضافی سمت سرور یا رابطهٔ اجباری بین پس‌انداز فعلی و مبلغ هدف: **UNSURE**.

### جزئیات هدف، پس‌انداز و برداشت

- جزئیات هدف شامل مبلغ هدف، مبلغ به حروف، وضعیت پیشرفت، **«پس‌اندازشده»**، **«باقی‌مانده»**، درصد **«پیشرفت»** و **«مهلت»** است.
- اگر مهلت معتبر وجود داشته باشد، پیشنهاد پس‌انداز بر حسب زمان باقی‌مانده نمایش داده می‌شود: **«پس‌انداز ماهانه پیشنهادی»**، **«پس‌انداز هفتگی پیشنهادی»** یا **«پس‌انداز روزانه پیشنهادی»**.
- دکمه‌ها: **«افزودن به تقویم گوشی»**، **«افزودن پس‌انداز»**، **«برداشت»**، **«ویرایش»** و **«حذف»**.
- بخش **«آخرین تغییرات»** سوابق پس‌انداز/برداشت را نشان می‌دهد؛ برای واریزهای ثبت‌شده، دکمهٔ **«حذف»** امکان بازکردن تأیید حذف واریز را دارد.
- فرم افزودن پس‌انداز/برداشت فقط فیلد **«مبلغ»** و دکمهٔ **«ثبت»** دارد؛ عنوان فرم به‌ترتیب **«افزودن پس‌انداز»** یا **«برداشت از هدف»** است.
- مبلغ حرکت باید معتبر و بیشتر از صفر باشد؛ خطا: **«مبلغ معتبرِ بیشتر از صفر وارد کنید.»**.
- برداشت نمی‌تواند از پس‌انداز فعلی بیشتر باشد؛ خطا: **«برداشت نمی‌تواند از پس‌انداز فعلی بیشتر باشد.»**.
- مبلغ نباید از سقف مجاز عبور کند؛ خطا: **«مبلغ از سقف مجاز بیشتر است.»**.
- موفقیت: **«پس‌انداز ثبت شد.»** یا **«برداشت ثبت شد.»**؛ خطای ذخیرهٔ محلی: **«ذخیره‌سازی محلی ممکن نشد.»**.
- حذف هدف ابتدا تأیید **«این هدف حذف شود؟»** و متن شامل نام هدف را نشان می‌دهد؛ دکمه‌ها **«حذف»** و **«انصراف»** هستند. موفقیت **«هدف حذف شد.»**؛ شکست ذخیره‌سازی **«ذخیره‌سازی محلی ممکن نشد.»**.
- حذف واریز، پیام تأیید می‌دهد که مبلغ از موجودی هدف کم می‌شود و کار قابل بازگشت نیست؛ دکمه‌ها **«تأیید حذف واریز»** و **«انصراف»** هستند.
- یادآوری سررسید روی خانه ممکن است کارت هدف را نشان دهد؛ دکمه‌ها **«واریز به هدف»**، **«بعداً»** و **«رد کردن»** هستند. «بعداً» یادآوری را به تعویق می‌اندازد و «رد کردن» همان نوبت را رد می‌کند.
- همگام‌سازی تقویم و پیام خطای دقیق سرویس خارجی در همهٔ حالت‌ها: **UNSURE**؛ در صورت شکست ثبت تقویم، متن دیکشنری **«ثبت در Google Calendar انجام نشد»** موجود است.

### صفحهٔ بودجه‌بندی

**وقتی برای ماه جاری بودجه‌ای ثبت نشده است:**
- عنوان **«بودجه‌بندی»**، پیام **«هنوز برای این ماه بودجه‌ای ثبت نکرده‌اید»** و توضیح **«برای هر دسته یک سقف ماهانه تعیین کنید.»** نمایش داده می‌شود.
- دکمهٔ **«ثبت بودجه»** فرم بودجهٔ ماه جاری را باز می‌کند.

**وقتی بودجه وجود دارد:**
- حلقهٔ مصرف بودجه و درصد مصرف‌شده، مبلغ هزینه‌شده در برابر بودجهٔ کل، مبلغ باقی‌مانده یا مقدار بیش‌ازبودجه و دسته‌های هزینه نمایش داده می‌شوند.
- اگر سقف دسته تعریف شده باشد، بخش **«سقف دسته‌ها»** مصرف هر دسته را در برابر سقف همان دسته نشان می‌دهد؛ در غیر این صورت هزینه‌های ماه بر اساس دسته نمایش داده می‌شوند.
- دکمهٔ **«مدیریت بودجه»** فرم مدیریت بودجهٔ همین ماه را باز می‌کند.
- دکمهٔ **«راهنما»** راهنمای بودجه را باز می‌کند؛ دکمهٔ بازگشت به خانه نیز وجود دارد.

### فرم ثبت و مدیریت بودجه

ترتیب فیلدها:
| ترتیب | برچسب دقیق فارسی | نوع / نام فیلد | اجباری | مقدار اولیه |
|---:|---|---|---:|---|
| ۱ | **«بودجه کل این ماه»** | ورودی عددی total | بله | خالی در بودجهٔ جدید؛ مقدار قبلی در ویرایش |
| ۲ | **«خوراکی»** | ورودی عددی food | خیر | خالی یا سقف قبلی |
| ۳ | **«حمل و نقل»** | ورودی عددی transport | خیر | خالی یا سقف قبلی |
| ۴ | **«تفریح و سرگرمی»** | ورودی عددی entertainment | خیر | خالی یا سقف قبلی |
| ۵ | **«خرید»** | ورودی عددی shopping | خیر | خالی یا سقف قبلی |
| ۶ | **«سایر»** | ورودی عددی other | خیر | خالی یا سقف قبلی |

- فرم برای ماه جاری ساخته می‌شود و برچسب ماه و دکمهٔ **«راهنما»** را دارد.
- عنوان فرم جدید **«ثبت بودجه ماهانه»** و عنوان ویرایش **«مدیریت بودجه»** است.
- فیلدهای دسته زیر عنوان **«سقف دسته‌ها»** و برچسب **«(اختیاری)»** قرار دارند.
- با واردکردن سقف دسته‌ها، خلاصهٔ **«مجموع سقف دسته‌ها»** و **«باقی‌مانده از بودجهٔ کل»** می‌تواند نمایش داده شود.
- دکمهٔ **«ذخیره بودجه»** تا معتبرشدن بودجهٔ کل غیرفعال است؛ در ویرایش، دکمهٔ **«حذف بودجه»** نیز نمایش داده می‌شود.
- بودجهٔ کل باید معتبر و بزرگ‌تر از صفر باشد.
- مجموع سقف دسته‌ها نباید از بودجهٔ کل بیشتر شود؛ پیام **«مجموع سقف دسته‌ها از بودجهٔ کل بیشتر است»** (در دیکشنری با صورت **«مجموع سقف دسته‌ها از بودجهٔ کل بیشتر است»** و در برخی مسیرها با اضافه‌شدن «ـه») نمایش داده می‌شود.
- اگر سقف یک دسته به‌تنهایی از بودجهٔ کل بیشتر باشد، هشدار **«سقف این دسته از بودجهٔ کل بیشتر است»** نمایش داده می‌شود.
- ذخیره ابتدا در حافظهٔ محلی انجام و سپس از مسیر تنظیمات مالی با سرور همگام می‌شود. خطاها: **«ذخیره‌سازی محلی ممکن نشد.»** و **«ذخیره بودجه انجام نشد.»**؛ موفقیت **«بودجه ذخیره شد.»**.
- حذف بودجه، تأیید با عنوان **«حذف بودجه این ماه»** و متن **«بودجه این ماه حذف شود؟»** می‌گیرد؛ دکمه‌ها **«حذف»** و **«انصراف»** هستند. موفقیت **«بودجه حذف شد.»**؛ شکست حذف محلی **«حذف بودجه انجام نشد.»**.
- اینکه سرور برای هر سقف دسته محدودیت جداگانهٔ دیگری اعمال می‌کند: **UNSURE**.

### شواهد و موارد نامشخص PART 4

- برچسب‌های هدف و یادآوری از `i18n-goals-reminder.js`؛ برچسب‌های بودجه از `i18n-budget.js` تأیید شدند.
- رفتار و فرم هدف از `finance-ui.js` و `finance-goals-reminder.js`؛ فرم و صفحهٔ بودجه از `finance-ui.js` و `finance-budget.js` بررسی شدند.
- جزئیات سرور در مورد هدف/بودجه، محدودیت‌های سمت سرور و رفتار دقیق برخی خطاهای اتصال تقویم: **UNSURE**.


## PART 5 — آمار و تحلیل و دستیار هوشمند

### صفحهٔ آمار و تحلیل

**سربرگ و کنترل بازه:**
- عنوان **«آمار و تحلیل»** با دکمهٔ **«بازگشت به خانه»**.
- دکمهٔ **«راهنما»** راهنمای آمار را باز می‌کند؛ راهنما دکمهٔ **«راهنمای هوش مصنوعی»** نیز دارد.
- دکمهٔ **«انتخاب ماه و تاریخ»** انتخاب‌گر تاریخ را باز می‌کند؛ ورودی تاریخ **«تاریخ مبنای آمار»** در سربرگ قرار دارد.
- انتخاب بازه با سه دکمه انجام می‌شود: **«ماهانه»**، **«سه‌ماهه»** و **«سالانه»**. حالت اولیه ماهانه است.
- تاریخ مبنا در آینده به امروز محدود می‌شود. بازهٔ محاسبه و برچسب آن زیر کنترل‌ها نمایش داده می‌شود.

**نمودارها و خلاصه‌ها:**
- نمودار دونات، سهم دسته‌های هزینه از **«کل هزینه‌ها»** را نشان می‌دهد؛ راهنمای صفحه توضیح می‌دهد که درصد دسته‌ها مجموعاً ۱۰۰٪ است.
- دسته‌های ثابت نمایش‌داده‌شده در راهنمای داده: **«خوراکی»**، **«حمل و نقل»**، **«تفریح و سرگرمی»**، **«خرید»** و **«سایر»**.
- نمودار میله‌ای درآمد و هزینه را در بازهٔ انتخاب‌شده مقایسه می‌کند. برچسب دورهٔ میله‌ها با بازه عوض می‌شود: **«روزانه»** برای ماه، **«هفتگی»** برای سه‌ماهه و **«ماهانه»** برای سال.
- کارت **«روند مالی»** تغییر هزینه را نسبت به دورهٔ قبل نشان می‌دهد؛ عنوان مقایسه برای بازه‌ها **«مقایسه با ماه قبل»**، **«مقایسه با ۳ ماه قبل»** یا **«مقایسه با سال قبل»** است. نمودار زیر آن **«هزینه تجمعی روزانه»** را نمایش می‌دهد.
- جزئیات دقیق همهٔ اعداد خلاصه، tooltipها و رفتار لمس تک‌تک میله‌ها: **UNSURE**.

**بازار ارز و رمزارز:**
- بخش **«بازار»** قیمت‌های بازار و زمان آخرین به‌روزرسانی را نشان می‌دهد.
- ارزهای اصلی و رمزارزهای پشتیبانی‌شده در فهرست اولیه نمایش داده می‌شوند؛ در دادهٔ راهنما ۲۳ ارز اصلی ذکر شده است.
- **«نمایش همه ارزها»** پنل فهرست کامل را باز می‌کند؛ متن دکمه پس از بازشدن به **«بستن فهرست ارزها»** تغییر می‌کند.
- جست‌وجو با placeholder **«جستجو با نام فارسی یا کد ارز»** و برچسب **«جستجوی ارزها»** انجام می‌شود.
- دکمهٔ **«نمایش ۴۰ ارز بعدی»** موارد بیشتری را به فهرست اضافه می‌کند؛ فقط وقتی مورد بیشتری وجود داشته باشد نمایش داده می‌شود.
- نرخ‌های معتبر از داده‌های بازار برنامه گرفته می‌شوند؛ در صورت نبود قیمت معتبر، ردیف مربوط پنهان می‌شود. خطاها و جزئیات منبع هر نرخ در رابط این صفحه: **UNSURE**.

### صفحهٔ دستیار هوشمند HomaAi

**بازکردن و پیام خوشامد:**
- کارت خانه با عنوان **«دستیار HomaAi»** و متن **«پرسش درباره اطلاعات مالی»** گفت‌وگو را باز می‌کند.
- عنوان پنجره **«دستیار هوشمند HomaAi»** است.
- متن خوشامد: **«سؤال مالی‌ات را بپرس؛ بر اساس اطلاعات ثبت‌شده‌ات پاسخ می‌دهم.»**
- اگر گفت‌وگو خالی باشد، خوشامد نمایش داده می‌شود؛ بعد از ارسال، پیام‌های کاربر و دستیار در فهرست گفتگو قرار می‌گیرند.
- حداکثر ۲۴ پیام آخر در وضعیت جاری نگه داشته می‌شود.

**پیشنهادهای آماده:**
- **«این ماه چقدر خرج کردم؟»**
- **«چک‌های نزدیک سررسید»**
- **«بیشترین هزینه‌ام چیست؟»**
- لمس هر پیشنهاد، متن آن را برای دستیار ارسال می‌کند.

**ورودی و دکمه‌ها:**
- ورودی متن با نام question، حداکثر ۵۰۰ نویسه، اجباری و placeholder **«سؤال خود را بنویسید…»**.
- دکمهٔ **«تایپ صوتی»** تشخیص گفتار مرورگر را برای همین ورودی فعال می‌کند.
- دکمهٔ ارسال با برچسب دسترس‌پذیری **«ارسال»** پیام را می‌فرستد.
- دکمهٔ × یا پس‌زمینه، پنجرهٔ دستیار را می‌بندد.
- هنگام پردازش، متن **«در حال بررسی اطلاعات مالی…»** نمایش داده می‌شود و ورودی و دکمه‌های ارسال/صوتی غیرفعال می‌شوند.

**ارسال و دادهٔ زمینه:**
- سؤال خالی ارسال نمی‌شود؛ اگر درخواست دیگری در حال اجرا باشد، ارسال جدید انجام نمی‌شود.
- سؤال به مسیر /api/finance/assistant همراه با زمینهٔ مالی ارسال می‌شود.
- زمینهٔ درخواست شامل ارز حساب انتخاب‌شده، حساب‌های هم‌ارز و موجودی آن‌ها، تراکنش‌های اخیر، انتقال‌ها، چک‌ها، سفته‌ها و دسته‌ها است؛ داده‌های تراکنش به بازهٔ ماه جاری و ماه قبل محدود و تعداد اقلام هر مجموعه سقف‌گذاری شده است.
- پاسخ غیرخالی به گفتگو اضافه می‌شود. اگر برنامه در پس‌زمینه باشد و اعلان پاسخ دستیار فعال باشد، اعلان پاسخ نیز می‌تواند نمایش داده شود.
- متن توضیح زیر فرم: **«پاسخ‌ها بر اساس اطلاعات مالی ثبت‌شده در حساب شما تولید می‌شوند.»**

**خطاها و تلاش دوباره:**
- اگر پاسخ سرور دریافت نشود: **«پاسخ دستیار دریافت نشد.»**؛ پاسخ خالی: **«پاسخ خالی دریافت شد.»**.
- خطای قابل مشاهدهٔ گفت‌وگو: **«پاسخ هوش مصنوعی دریافت نشد؛ دوباره تلاش کنید.»**.
- دکمهٔ **«تلاش دوباره»** آخرین سؤال را دوباره می‌فرستد.
- مهلت درخواست در کد ۸ ثانیه است؛ پیام دقیق خطاهای شبکه/سرور فراتر از پیام‌های بالا: **UNSURE**.

**ورودی صوتی:**
- اگر SpeechRecognition در مرورگر موجود نباشد: **«تشخیص گفتار در این مرورگر فعال نیست؛ از دکمه میکروفون صفحه‌کلید گوشی استفاده کنید.»**.
- اگر مجوز میکروفون مسدود باشد: **«دسترسی میکروفون مسدود است؛ مجوز میکروفون سایت را در تنظیمات مرورگر فعال کنید.»**.
- خطای تشخیص: **«تشخیص صدا انجام نشد؛ دوباره تلاش کنید.»**.
- شروع تشخیص ناموفق/میکروفون در دسترس نباشد: **«میکروفون در دسترس نیست؛ مجوز و پشتیبانی مرورگر را بررسی کنید.»**.

### شواهد و موارد نامشخص PART 5

- برچسب‌های آمار از `i18n-statistics.js` و برچسب‌های دستیار از `i18n-assistant.js` تطبیق داده شدند.
- توابع آمار، بازه‌ها، نمودارها، جست‌وجوی ارز، گفت‌وگو، ارسال درخواست، زمینهٔ مالی و تشخیص گفتار در `finance-ui.js` بررسی شدند.
- جزئیات سمت سرور مدل هوش مصنوعی، فرمول دقیق همهٔ خلاصه‌های آماری، و اطلاعات منبع هر نرخ بازار: **UNSURE**.


## PART 6 — چک و سفته، یادآوری‌ها، پیش‌بینی، تنظیمات و رفع مشکل

### مدیریت چک‌ها

با اقدام **«ثبت چک»** در خانه یا ردیف **«مدیریت چک‌ها»** در تنظیمات/پروفایل، برگهٔ مدیریت چک باز می‌شود. عنوان آن **«مدیریت چک‌ها»** و دکمهٔ **«راهنما»** است.

**ترتیب فیلدهای فرم چک:**
| ترتیب | برچسب دقیق فارسی | نوع / نام فیلد | اجباری | مقدار اولیه |
|---:|---|---|---:|---|
| ۱ | نوع سند | فیلد پنهان doc_type | سیستمی | چک |
| ۲ | **«نوع سند»** | دکمه‌های **«چک»** و **«سفته»** | انتخاب نوع | چک |
| ۳ | **«نوع چک»** | انتخاب direction: **«دریافتی»** یا **«پرداختی»** | بله | دریافتی |
| ۴ | **«حساب»** | انتخاب account_id | بله | بدون انتخاب؛ گزینهٔ **«انتخاب حساب»** |
| ۵ | **«مبلغ»** | ورودی عددی amount | بله | خالی؛ placeholder **«مبلغ چک»** |
| ۶ | **«تاریخ صدور»** | تاریخ issue_date | بله | امروز |
| ۷ | **«تاریخ سررسید»** | تاریخ due_date | بله | امروز |
| ۸ | **«شماره چک»** | متن check_number، حداکثر ۱۰۰ نویسه | خیر | خالی |
| ۹ | **«طرف حساب»** | متن counterparty، حداکثر ۱۲۰ نویسه | خیر | خالی |
| ۱۰ | **«یادداشت»** | متن note، حداکثر ۱۰۰۰ نویسه | خیر | خالی |

- انتخاب **«سفته»** در کلید نوع سند، نوع سند و متن دکمهٔ ثبت را به سفته تغییر می‌دهد؛ مسیر مستقل **«مدیریت سفته‌ها»** نیز در برنامه وجود دارد و در ادامه توضیح داده شده است.
- دکمهٔ **«ثبت چک»** سند را ذخیره می‌کند؛ اگر نوع سند روی سفته باشد متن دکمه **«ثبت سفته»** می‌شود.
- حساب، مبلغ و هر دو تاریخ اجباری‌اند. شماره، طرف حساب و یادداشت اختیاری‌اند.
- اعتبارسنجی: حساب انتخاب نشده **«یک حساب انتخاب کنید.»**؛ مبلغ نامعتبر **«مبلغ چک معتبر نیست.»**؛ تاریخ خالی یا سررسید پیش از تاریخ صدور **«تاریخ صدور و سررسید را بررسی کنید.»**.
- ذخیره با POST به مسیر checks انجام می‌شود. موفقیت چک: **«چک ثبت شد؛ تا زمان وصول یا پرداخت، موجودی را تغییر نمی‌دهد.»**؛ در حالت سفته از این فرم: **«سفته ثبت شد؛ تا زمان وصول یا پرداخت، موجودی را تغییر نمی‌دهد.»**.
- فهرست چک‌ها وضعیت‌های **«در انتظار»**، **«وصول‌شده»**، **«پرداخت‌شده»**، **«برگشتی»** و **«لغوشده»** را نمایش می‌دهد.
- برای سند در انتظار، دکمهٔ **«ثبت وصول»** برای چک دریافتی یا **«ثبت پرداخت»** برای چک پرداختی وجود دارد. ثبت وصول/پرداخت، وضعیت را تغییر می‌دهد و موجودی حساب را به‌روزرسانی می‌کند؛ پیام **«وضعیت چک ثبت شد و موجودی به‌روزرسانی شد.»**.
- برای ردیف چک در این صفحه دکمهٔ ویرایش یا حذف در کد فعلی پیدا نشد؛ مسیرهای بیشتر: **UNSURE**.

### مدیریت سفته‌ها

برگهٔ مستقل با عنوان **«مدیریت سفته‌ها»** از مسیر **«مدیریت سفته‌ها»** باز می‌شود.

**ترتیب فیلدها:**
| ترتیب | برچسب دقیق فارسی | نوع / نام فیلد | اجباری | مقدار اولیه |
|---:|---|---|---:|---|
| ۱ | **«نوع سفته»** | انتخاب direction: **«سفته دریافتی»** یا **«سفته صادرشده»** | بله | دریافتی |
| ۲ | **«حساب مرتبط»** | انتخاب account_id | بله | بدون انتخاب |
| ۳ | **«مبلغ سفته»** | ورودی عددی amount | بله | خالی |
| ۴ | **«تاریخ صدور»** | تاریخ issue_date | بله | امروز |
| ۵ | **«تاریخ سررسید»** | تاریخ due_date | بله | امروز |
| ۶ | **«شماره سفته»** | متن note_number، حداکثر ۱۰۰ نویسه | خیر | خالی |
| ۷ | **«طرف حساب»** | متن counterparty، حداکثر ۱۲۰ نویسه | خیر | خالی |
| ۸ | **«یادآوری پیش از سررسید»** | انتخاب reminder_days_before | خیر | ۳ روز قبل |
| ۹ | **«یادداشت»** | متن note، حداکثر ۱۰۰۰ نویسه | خیر | خالی |

گزینه‌های یادآوری پیش از سررسید: **«روز سررسید»**، **۱، ۳، ۷، ۱۴** و **۳۰ روز قبل**. دکمهٔ **«ثبت سفته»** سند را با POST به مسیر promissory-notes ذخیره می‌کند.

- اعتبارسنجی حساب، مبلغ و تاریخ‌ها مانند چک است؛ پیام مبلغ نامعتبر **«مبلغ سفته معتبر نیست.»** و پیام تاریخ **«تاریخ صدور و سررسید را بررسی کنید.»**.
- بخش بالای فهرست، سفته‌های سررسیدگذشته یا نزدیک سررسید را با عنوان **«یادآوری سررسید»** نشان می‌دهد؛ اگر موردی نباشد **«یادآوری سررسید فعالی ندارید»**.
- ردیف سفته، طرف حساب/شماره، جهت، تاریخ سررسید، مبلغ و وضعیت را نشان می‌دهد. وضعیت‌ها شامل **«در انتظار»**، **«تسویه‌شده»**، **«برگشتی»** و **«لغوشده»** هستند.
- برای سفتهٔ در انتظار، **«ثبت دریافت»** برای سفتهٔ دریافتی یا **«ثبت پرداخت»** برای سفتهٔ صادرشده وجود دارد. تسویه، وضعیت را settled می‌کند و موجودی حساب را به‌روزرسانی می‌کند؛ پیام **«سفته تسویه شد و موجودی حساب به‌روزرسانی شد.»**.
- **«حذف»** سفته، ابتدا تأیید **«این سفته حذف شود؟»** می‌گیرد؛ پس از تأیید درخواست DELETE و پیام **«سفته حذف شد.»**. دکمهٔ ویرایش سفته در این ردیف‌ها دیده نشد؛ **UNSURE**.

### صفحهٔ یادآوری مالی

- صفحهٔ **«یادآوری مالی»** از خانه، تنظیمات یا پروفایل باز می‌شود.
- فهرست، یادآوری‌های شخصی و یادآوری‌های مشتق‌شده از هدف، چک، سفته و قسط را ترکیب می‌کند.
- فیلترهای صفحه شامل **«نزدیک»**، **«این هفته»** و **«همه»** هستند. در حالت نزدیک، گروه‌های گذشته، **«امروز»** و **«فردا»** جدا می‌شوند؛ در حالت همه/هفته، موارد بر اساس تاریخ گروه‌بندی می‌شوند.
- کارت یادآوری عنوان، نوع منبع، تاریخ، ساعت، مبلغ و مبلغ به حروف (اگر مبلغ داشته باشد) و وضعیت را نشان می‌دهد.
- یادآوری خودکار دکمهٔ **«باز کردن»** دارد که منبع هدف/چک/سفته/قسط را باز می‌کند؛ برای بعضی یادآوری‌های مهلت هدف، **«انجام شد»** نیز وجود دارد.
- یادآوری شخصی دکمهٔ ویرایش دارد. وقتی موعد آن رسیده یا گذشته باشد، دکمه‌های **«انجام شد»** و **«بعداً»** نمایش داده می‌شوند.
- **«انجام شد»** یادآوری یک‌باره را تکمیل می‌کند و یادآوری تکرارشونده را به نوبت بعد منتقل می‌کند. **«بعداً»** موعد را به فردا می‌برد.
- پنجرهٔ یادآوری‌های سررسیده، عنوان تعداد یادآوری‌های رسیده، برای هر مورد **«انجام شد»** و **«بعداً»** و دکمهٔ **«بستن همه»** دارد.

### فرم یادآوری شخصی جدید و ویرایش

ترتیب فیلدها:
| ترتیب | برچسب دقیق فارسی | نوع / نام فیلد | اجباری | مقدار اولیه |
|---:|---|---|---:|---|
| ۱ | **«عنوان»** | متن title، حداکثر ۱۲۰ نویسه | بله | خالی؛ placeholder **«عنوان یادآوری»** |
| ۲ | **«مبلغ»** | ورودی عددی amount | بله | خالی؛ ارز از ارز انتخاب‌شدهٔ برنامه |
| ۳ | **«ساعت»** | انتخاب‌گر ساعت با فیلد پنهان time | خیر | زمان محلی فعلی |
| ۴ | **«تاریخ»** | تاریخ date | بله | امروز؛ حداقل تاریخ امروز |
| ۵ | **«تکرار»** | دکمه‌های **«یک‌بار»**، **«روزانه»**، **«هفتگی»**، **«ماهانه»** | بله | یک‌بار |

- دکمهٔ **«راهنما»** راهنمای یادآوری را باز می‌کند؛ دکمهٔ × و **«انصراف»** فرم را می‌بندند.
- انتخاب ساعت، پنجرهٔ ساعت با چرخ ساعت و دقیقه و گزینه‌های سریع **«صبح»**، **«ظهر»**، **«عصر»**، **«شب»** و **«همین الان»** را باز می‌کند؛ دکمه‌ها **«لغو»** و **«تأیید»** هستند.
- **«ذخیره»** یادآوری جدید را ثبت می‌کند؛ در ویرایش، **«حذف یادآوری»** نیز نمایش داده می‌شود.
- عنوان و مبلغ باید وارد شوند؛ پیام **«لطفاً عنوان و مبلغ را کامل کنید»** و فهرست **«موارد ناقص»** نمایش داده می‌شود.
- تاریخ باید معتبر و برای یادآوری جدید امروز یا بعد از آن باشد؛ پیام **«ثبت نشد: تاریخ باید امروز یا بعد از آن باشد»** و توضیح **«تاریخ را امروز یا بعد از آن انتخاب کنید.»**.
- ثبت جدید با POST و ویرایش با PATCH به API یادآوری انجام می‌شود؛ سپس دادهٔ محلی و فهرست به‌روزرسانی می‌شود. موفقیت: **«یادآوری ثبت شد»** یا **«تغییرات ذخیره شد»**.
- حذف یادآوری، تأیید **«حذف یادآوری؟»** و متن **«این یادآوری حذف می‌شود.»** دارد؛ دکمه‌ها **«حذف»** و **«انصراف»** هستند. موفقیت **«یادآوری حذف شد»**.
- در کد راهنما، اعلان خودکار هنگام بسته‌بودن برنامه به‌عنوان قابلیت آینده توصیف شده؛ در عین حال تنظیمات اعلان‌ها و وضعیت اشتراک دستگاه در تنظیمات جداگانه وجود دارد. دامنهٔ دقیق تحویل همهٔ یادآوری‌ها در حالت بسته **UNSURE**.

### صفحهٔ پیش‌بینی مالی

- عنوان **«پیش‌بینی مالی»**، دکمهٔ **«بازگشت به خانه»** و **«راهنما»**.
- انتخاب بازه: **«۶ ماه آینده»** و **«۱ سال آینده»**؛ حالت اولیه شش‌ماهه است.
- نمودار **«نمودار پیش‌بینی موجودی»** مسیر پیش‌بینی موجودی را نمایش می‌دهد. لمس نقطهٔ نمودار، تاریخ و مبلغ همان نقطه را در راهنمای شناور نشان می‌دهد؛ لمس دوبارهٔ نقطهٔ انتخاب‌شده آن را از حالت انتخاب خارج می‌کند.
- کارت **«احتمال موفقیت»** درصد و توضیح مبنا را نشان می‌دهد: اگر هدف وجود داشته باشد بر پایهٔ زمان رسیدن هدف‌ها و در غیر این صورت بر پایهٔ روند پس‌انداز؛ متن **«با داده بیشتر دقیق‌تر می‌شود»**.
- بخش **«هدف‌های شما»** برای هر هدف نام، **«مهلت»**، درصد و مبلغ پس‌اندازشده از مبلغ کل، برآورد رسیدن و وضعیت **«طبق برنامه»** یا دیرکرد/نرسیدن در بازه را نمایش می‌دهد. لمس هدف، جزئیات همان هدف را باز می‌کند.
- اگر هدفی نباشد **«هنوز هدفی ثبت نکرده‌اید»** نمایش داده می‌شود.
- اگر تراکنشی برای محاسبه موجود نباشد، پیام **«برای پیش‌بینی، حداقل چند تراکنش لازم است»** و دکمهٔ **«ثبت تراکنش»** نمایش داده می‌شود؛ دکمه، منوی ثبت سریع را باز می‌کند.
- در خطای بارگذاری، پیام **«بارگذاری پیش‌بینی مالی انجام نشد.»** و دکمهٔ **«تلاش دوباره»** وجود دارد.
- پیش‌بینی از موجودی حساب‌های هم‌ارز ارز انتخاب‌شده و تراکنش‌های تاریخی همان ارز استفاده می‌کند؛ انتقال‌ها از محاسبهٔ تراکنش تاریخی کنار گذاشته می‌شوند. کد، الگوی هفتگی/روزهای هفته و تراکنش‌های تکرارشوندهٔ ماهانه را برای برآورد آینده بررسی می‌کند و تغییر ماهانه را به سقفی برابر ۳۰٪ قدرمطلق موجودی آغازین محدود می‌کند.
- فرمول کامل احتمال موفقیت و حداقل تعداد تراکنش لازم: **UNSURE**؛ متن «حداقل چند تراکنش» تعداد مشخصی اعلام نمی‌کند.

### تنظیمات و پروفایل

**صفحهٔ تنظیمات — ترتیب ردیف‌ها:**
1. **«ویرایش پروفایل»** — ویرایش نام و عکس.
2. **«مدیریت حساب‌ها»** — صفحهٔ حساب‌ها.
3. **«مدیریت چک‌ها»** — برگهٔ مدیریت چک‌ها.
4. **«تنظیمات اعلان‌ها»** — تنظیم نوع اعلان‌ها.
5. **«یادآوری‌ها»** — صفحهٔ یادآوری مالی.
6. **«زبان برنامه»** — انتخاب زبان.
7. **«تنظیمات مالی»** — ارز و تنظیمات منطقه‌ای.
8. **«Google Calendar»** — وضعیت و اتصال تقویم.
9. **«امنیت و قفل برنامه»** — PIN، اثر انگشت و قفل خودکار.
10. بخش **«امکانات مالی»**: **«حافظه مالی»** و **«نقشه زندگی مالی»**.
11. بخش **«ابزارها»**: **«ثبت سریع»**، **«خروجی گزارش»** و **«پشتیبانی»**.
12. **«راهنما و درباره برنامه»**.
13. **«خروج از حساب»**.

بالای صفحه، کارت پروفایل شامل عکس، نام نمایشی و ایمیل است. ردیف اعلان وضعیت پویا دارد؛ ردیف Google Calendar وضعیت **«متصل»**، **«متصل نیست»** یا **«وضعیت نامشخص»** نشان می‌دهد. لمس خروج از حساب، تأیید **«خروج از حساب؟»** با متن **«برای ورود دوباره به ایمیل و رمز عبور نیاز دارید.»** و دکمه‌های **«خروج»** و انصراف را باز می‌کند.

**صفحهٔ پروفایل:**
- عنوان **«پروفایل»**؛ بخش بالایی عکس، نام و ایمیل را نمایش می‌دهد.
- ردیف‌ها: **«ویرایش پروفایل»**، **«مدیریت حساب‌ها»**، **«تنظیمات اعلان‌ها»**، **«حافظه مالی»**، **«نقشه زندگی مالی»**، **«یادآوری‌ها»**، **«تنظیمات»**، **«پشتیبانی»**، **«راهنما»**، **«درباره ما»**.
- بخش **«ابزارها»**: **«ثبت سریع»**، **«افزودن حساب»**، **«مدیریت چک‌ها»** و **«خروجی گزارش»**.
- دکمهٔ **«خروج از حساب»** در پایین صفحه.

**ویرایش پروفایل:**
- عکس: **«تغییر عکس»**، و در صورت وجود عکس **«حذف عکس»**؛ ورودی فایل JPEG، PNG یا WebP. کد آماده‌سازی عکس، فایل اصلی حداکثر ۱۰ مگابایت را می‌پذیرد، برش مربعی و فشرده‌سازی JPEG انجام می‌دهد.
- فیلد **«نام نمایشی»** (display_name)، حداقل یک و حداکثر ۱۰۰ نویسه، اجباری.
- فیلد **«ایمیل حساب»** فقط‌خواندنی و غیرقابل ویرایش.
- دکمهٔ **«ذخیره تغییرات»**.
- اعتبارسنجی: نشست نامعتبر، **«نام را وارد کنید»**، **«نام بیش از حد طولانی است»** و **«نام شامل نویسه‌های نامعتبر است»**.
- نام با POST به /api/auth/profile ذخیره می‌شود؛ عکس با PUT یا DELETE ذخیره/حذف و سپس با خواندن مجدد از سرور بررسی می‌شود. پیام موفقیت **«پروفایل ذخیره شد»**؛ اگر نام ذخیره شود اما عکس/تأیید عکس شکست بخورد، پیام خطای جزئی نمایش داده می‌شود.

**تنظیمات اعلان‌ها:**
- کلیدهای جداگانه برای **«یادآوری هدف‌ها»**، **«یادآوری چک‌ها»**، **«یادآوری سفته‌ها»**، **«یادآوری‌های شخصی»** و **«پاسخ‌های هوش مصنوعی»**.
- وضعیت مجوز و اشتراک این دستگاه و توضیح اعلان‌ها در همان صفحه نمایش داده می‌شود.
- تنظیمات چهار نوع یادآوری از /api/finance/push/preferences خوانده می‌شود؛ مقدار پاسخ هوش مصنوعی از ترجیح جداگانه خوانده می‌شود. جزئیات دقیق ذخیرهٔ هر تغییر کلید در این بخش: **UNSURE**.

**تنظیمات مالی و منطقه‌ای:**
- فرم مالی شامل **«ارز پیش‌فرض»** (کد سه‌حرفی)، **«شروع هفته»** و **«تقویم»** است؛ گزینه‌های تقویم **«میلادی»**، **«هجری شمسی»** و **«هجری قمری (ام‌القری)»**.
- بخش تنظیمات منطقه‌ای شامل **«کشور»**، **«زبان»**، **«واحد پول»**، **«نحوه نمایش پول ایران»** (تومان یا ریال IRR)، **«تقویم»**، **«منطقه زمانی»**، **«قالب تاریخ»**، **«قالب اعداد»**، **«شروع هفته»** و **«سیستم ارقام»**.
- دکمهٔ **«ذخیره تنظیمات»**؛ تغییر کشور ممکن است تأیید **«تأیید کشور و اعمال تنظیمات پیش‌فرض»** بخواهد. تنظیمات منطقه‌ای با POST به /api/auth/settings ذخیره می‌شوند.
- تنظیمات مالی داخل پنجره، فیلدهای ارز پیش‌فرض، شروع هفته و تقویم دارد؛ دکمهٔ **«ذخیره تنظیمات مالی»**.

**امنیت:**
- صفحهٔ امنیت شامل **«قفل PIN»**، **«ورود با اثر انگشت»** و **«قفل خودکار برنامه»** است.
- زمان‌های قفل خودکار: **«بلافاصله»**، **«۳۰ ثانیه»**، **«۱ دقیقه»** و **«۵ دقیقه»**.
- ثبت اثر انگشت این دستگاه، وضعیت پشتیبانی دستگاه و راهنمای امنیت نمایش داده می‌شود. گزینهٔ اثر انگشت فقط در محیط امن و دستگاه/مرورگر پشتیبانی‌شده فعال می‌شود.
- بخش **«تغییر رمز عددی»** فیلدهای **«رمز عددی فعلی»**، **«رمز عددی جدید»** و **«تکرار رمز عددی جدید»** و دکمهٔ **«ذخیره رمز عددی جدید»** دارد؛ جزئیات اعتبارسنجی PIN در PART 1 آمده است.

**Google Calendar، خروجی و درباره:**
- ردیف Google Calendar وضعیت اتصال را می‌خواند؛ گزینه‌های اتصال و قطع اتصال در صفحهٔ تقویم وجود دارند. خطاهای اتصال فراتر از پیام‌های دیکشنری: **UNSURE**.
- **«خروجی گزارش»** اقدام export-csv را اجرا می‌کند؛ قالب، فیلدها و گزینه‌های فایل خروجی در این بررسی **UNSURE**.
- صفحهٔ **«درباره ما»** نشان HomaAi، نام HomaAi، متن **«دستیار مالی هوشمند شما»** و نسخهٔ برنامه (در حالت عادی ۱٫۰) را نشان می‌دهد.

### راهنما و رفع مشکل

- ردیف **«راهنما»** و **«پشتیبانی»** به صفحهٔ راهنما/مرکز راهنما می‌رسند؛ صفحهٔ راهنما عنوان **«راهنما»**، دکمهٔ **«بازگشت»**، وضعیت بارگذاری و در صورت خطا **«بارگذاری راهنما انجام نشد.»** و امکان بارگذاری دوباره دارد.
- مرکز راهنما برای ۸ زبان دادهٔ جداگانه دارد: فارسی، انگلیسی، فرانسوی، آلمانی، اسپانیایی، ترکی، عربی و کردی سورانی؛ زبان‌های فارسی، عربی و کردی راست‌به‌چپ نمایش داده می‌شوند.
- ترتیب دسته‌های راهنما: **«شروع و ورود»**، **«خانه»**، **«فرم‌ها و ثبت پول»**، **«حساب‌ها»**، **«فعالیت‌ها»**، **«آمار»**، **«دستیار هوشمند»**، **«امکانات مالی»**، **«تنظیمات»**، **«زبان و منطقه»**، **«اعلان‌ها»**، **«امنیت»** و **«رفع مشکل»**.
- ورودی جست‌وجو با برچسب **«جست‌وجو در راهنما»** و placeholder **«جست‌وجو در همهٔ راهنما…»**؛ پیام بدون نتیجه **«چیزی پیدا نشد. یک واژهٔ دیگر بنویس.»**.
- لمس پرسش، پاسخ مرحله‌ای را باز/بسته می‌کند. پاسخ می‌تواند بخش **«مثال»**، **«نکته»** و دکمهٔ **«پرسش از دستیار هوشمند»** داشته باشد.
- کارت پایین صفحه شعار **«هوشمندی‌ای که می‌توان به آن اعتماد کرد»**، نسخهٔ ۱٫۰ و دکمهٔ **«درباره ما»** را نمایش می‌دهد.
- محتوای راهنما از فایل‌های دادهٔ پایه و بسته‌های دسته‌بندی‌شده بارگذاری می‌شود؛ اگر دادهٔ زبان در دسترس نباشد، مسیر جایگزین زبان انگلیسی یا دادهٔ موجود استفاده می‌شود. پاسخ پیش‌فرض عمومی برای دادهٔ ناقص نیز در کد وجود دارد.

**دستهٔ رفع مشکل — پرسش‌های فارسی تأییدشده در بستهٔ راهنما:**
1. **«اگر نسخهٔ تازه باز نشد چه کنم؟»**
2. **«اگر صفحه خالی شد یا برنامه کند کار کرد چه کنم؟»**
3. **«اگر موجودی حسابم درست به نظر نمی‌رسد چه کنم؟»**
4. **«چرا مبلغ با چیزی که انتظار دارم فرق دارد؟»**
5. **«اگر PIN برنامه را فراموش کردم چطور آن را عوض کنم؟»**
6. **«اگر برنامه زود قفل می‌شود چه کنم؟»**
7. **«اگر می‌خواهم از حساب خارج شوم چه کار کنم؟»**
8. **«برای درخواست حذف حساب و داده‌ها چه کنم؟»**
9. **«اگر اعلان بیرون از برنامه نمی‌رسد چه کنم؟»**
10. **«برای حفظ حریم خصوصی چه اطلاعاتی را نفرستم؟»**

پاسخ‌های راهنما برای نسخهٔ تازه، صفحهٔ خالی/کندی، اختلاف موجودی/مبلغ، PIN، قفل خودکار، خروج، درخواست حذف حساب، اعلان و حریم خصوصی شامل مراحل و مثال و نکته هستند. این متن‌ها محتوای فایل راهنما هستند و به‌تنهایی تضمین نمی‌کنند همهٔ مسیرهای پشتیبانی یا رفع مشکل سمت سرور در رابط فعلی موجود باشد؛ موارد دیگر **UNSURE**.

### شواهد و موارد نامشخص PART 6

- برچسب‌های چک از `i18n-cheques.js`؛ یادآوری از `i18n-reminders.js`؛ پیش‌بینی از `i18n-forecast.js`؛ تنظیمات از `i18n-settings.js` و `i18n-settings-dialogs.js`؛ پروفایل از `i18n-profile.js` تطبیق داده شدند.
- فرم‌های چک/سفته، تنظیمات، پروفایل، راهنما و رویدادها از `finance-ui.js` و `index.html`؛ یادآوری از `finance-reminders.js`؛ پیش‌بینی از `finance-forecast.js`؛ پروفایل و صفحهٔ درباره از `finance-profile.js`؛ پرسش‌های رفع مشکل از `help-center-batch-troubleshooting-fa-en.js` بررسی شدند.
- اعتبارسنجی سمت سرور، جزئیات ذخیرهٔ کلیدهای اعلان، گزینه‌های خروجی گزارش، و مسیرهای پشتیبانی خارج از مرکز راهنما: **UNSURE**.

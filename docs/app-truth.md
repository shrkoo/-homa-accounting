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

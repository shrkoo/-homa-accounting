# Help Center rewrite progress

Updated: 2026-12-29
Repository: `shrkoo/-homa-accounting`
Branch: `work/global-auth-redesign`
Production: `https://homa-accounting-4as.pages.dev`

## Completed
- STEP 2: stopped loading unverified extra Help Center data files; existing data files remain in `sw.js` ASSETS.
- Group 1 — Sign-up, login, recovery, country/language, PIN and fingerprint: complete and registered in all eight languages.
- Group 2 — Home: rewritten in all eight languages, registered in the loader, and service-worker asset versions/cache updated.

## Group 1 validation
- 8 questions per language; all answers have 6–12 numbered steps.
- 0 duplicate IDs and 0 duplicate answers per language.
- Persian has none of the banned letters: `ۆ ێ ڕ ڵ ە ك ي`.
- English, French, German, Spanish and Turkish contain no Arabic-script characters.
- All four JS files passed V8 JavaScript syntax parsing. Exact `node --check` was not run because the runtime could not reach GitHub to obtain local files.
- Tests/CI: NOT RUN.

## Group 2 validation
- 12 questions per language; same 12 IDs in all eight languages.
- All answers have 6–9 numbered steps.
- 0 duplicate IDs and 0 duplicate answers per language.
- Persian has none of the banned letters: `ۆ ێ ڕ ڵ ە ك ي`.
- English, French, German, Spanish and Turkish contain no Arabic-script characters.
- All four JS files passed V8 JavaScript syntax parsing; each is below 60 KB.
- Exact `node --check` was not run because the runtime could not reach GitHub to obtain local files.
- Tests/CI: NOT RUN.

## Visible question-count parity
Before Group 2 (after Group 1): fa 40, en 54, fr 55, de 54, es 55, tr 55, ar 56, ckb 56.
After Group 2 registration: fa 52, en 66, fr 67, de 66, es 67, tr 67, ar 68, ckb 68.
The Home group adds 12 questions to each language. The remaining count differences originate in the earlier base dictionaries and duplicate overlap in Group 1. This parity issue is not yet resolved; do not claim parity complete.

## In progress
- Group 3 — Expense, Income and Transfer.

## Remaining
- Group 3 — Expense, Income and Transfer
- Group 4 — Accounts
- Group 5 — Activities
- Group 6 — Statistics
- Group 7 — AI assistant
- Group 8 — Goals and Budget
- Group 9 — Cheques, Reminders and Forecast
- Group 10 — Settings rows
- Group 11 — Troubleshooting

## Tuple format
Keep the existing loader order: `[question, answer, tip, example, id]`. Do not change the loader's tuple interpretation.

## Base parity cleanup — in progress (2026-12-29)
- Removed Group 1 duplicate sign-up/login and forgotten-PIN questions from base tuples while preserving the original three-field tuple format and retaining the fuller Group 1 answers.
- Removed: fa 3; en 2; fr 2; de 2; es 2; tr 2; ar 2; ckb 2.
- Removed Persian questions: «چطور ثبت‌نام کنم؟»، «چطور وارد حسابم شوم؟»، «اگر PIN را فراموش کردم چه کنم؟».
- Removed English/French/German/Spanish/Turkish/Arabic/Sorani equivalents for combined sign-up/login and forgotten PIN where present.
- Current base question counts after duplicate removal: fa 33; en 47; fr 47; de 47; es 47; tr 47; ar 47; ckb 47.
- Parity is NOT complete: Persian missing-question mapping and app-truth-supported additions still need completion. No parity deployment has been made; sw.js cache intentionally unchanged.
- Group 3 remains unregistered and unrevised; its current 4-step answers are not compliant with the 6–12-step requirement.
- Tests/CI: not run. node --check: not run.

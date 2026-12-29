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

## Completed
- Group 3 — Expense, Income and Transfer: all 12 questions per language rewritten to at least 6 numbered steps and registered in the loader.

## Completed
- Group 4 — Accounts: all 12 questions per language expanded to six steps and registered in the loader.

## Completed
- Group 5 — Activities: all 12 questions per language expanded to at least six steps and registered in the loader.

## Completed
- Group 6 — Statistics: all 12 questions per language expanded to at least six steps and registered in the loader.

## Completed
- Group 7 — AI assistant: all 12 questions per language expanded to at least six steps and registered in the loader.

## Completed
- Group 8 — Financial features (goals, budgets, cheques, promissory notes and personal reminders): all 10 questions per language expanded to at least six steps and registered in the loader.

## In progress
- Group 9 — Settings rows (profile, language/region, notifications, security, calendar, export and support): all 11 questions per language expanded to at least six steps and registered in the loader.

## Remaining
- No further batch groups remain in the current repository ASSETS list. Cheques, promissory notes and personal reminders are covered in Group 8; settings are Group 9; troubleshooting is Group 10.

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


## Parity correction — 2026-12-29
- Base tuple shape remains `[question, answer, tip]`; no IDs were added to base data.
- Before correction, base counts: fa 33; en/fr/de/es/tr/ar/ckb 47 each.
- Added 15 Persian questions supported by `docs/app-truth.md` in the matching topic categories. Added one common account-activity question to all seven other languages so the Persian-only count difference is balanced without deleting additional base content.
- After correction, base counts: fa 48; en 48; fr 48; de 48; es 48; tr 48; ar 48; ckb 48.
- The previously approved Group 1 duplicates remain removed from the base dictionaries; Group 1 retains the fuller answers. No other base questions were deleted.
- Final exact overlap check found one remaining approved Group 1 duplicate in Persian base: «چطور حساب تازه بسازم؟». It was removed, and the shared account-activity question was added to Persian as well. The two distinct logout phrasings remain because both are present in the other language base dictionaries.
- Visible counts after Groups 1–3: fa 80; en 80; fr 80; de 80; es 80; tr 80; ar 80; ckb 80.
- Group 3 answers retain the tuple order `[question, answer, tip, example, id]`; 12 stable IDs per language; all four files remain below 60 KB.
- Persian prohibited-letter and non-Persian Arabic-script checks must be verified before deployment. Tests/CI: not run. node --check: not run.

- Final approved exact-overlap cleanup: removed Persian base question «چطور حساب تازه بسازم؟» (Group 1 retains the fuller 6–12-step answer). Added Persian equivalent of the common account-activity filter question. Final base count remains 48 in every language.
- Final cache name: `homa-shell-v503-help-group3-final-parity-20261229`.


## Group 4 validation
- 12 questions per language; the existing 12 stable IDs were preserved across all eight languages.
- All answers now contain six numbered steps. Files remain below 60 KB.
- Loader registration and service-worker asset versions use `accounts-group4-20261229`.
- Visible question counts after Group 4: fa 92; en 92; fr 92; de 92; es 92; tr 92; ar 92; ckb 92.
- Tests/CI: not run. node --check: not run.


## Group 5 validation
- 12 questions per language; the existing 12 stable IDs were preserved across all eight languages.
- All answers contain 6–7 numbered steps. Files remain below 60 KB.
- Loader registration and service-worker asset versions use `activities-group5-20261229`.
- Visible question counts after Group 5: fa 104; en 104; fr 104; de 104; es 104; tr 104; ar 104; ckb 104.
- Tests/CI: not run. node --check: not run.


## Group 6 validation
- 12 questions per language; the existing 12 stable IDs were preserved across all eight languages.
- All answers contain 6–7 numbered steps. Files remain below 60 KB.
- Loader registration and service-worker asset versions use `stats-group6-20261229`.
- Visible question counts after Group 6: fa 116; en 116; fr 116; de 116; es 116; tr 116; ar 116; ckb 116.
- Tests/CI: not run. node --check: not run.


## Group 7 validation
- 12 questions per language; the existing 12 stable IDs were preserved across all eight languages.
- All answers contain 6–7 numbered steps. Files remain below 60 KB.
- Loader registration and service-worker asset versions use `ai-group7-20261229`.
- Visible question counts after Group 7: fa 128; en 128; fr 128; de 128; es 128; tr 128; ar 128; ckb 128.
- Tests/CI: not run. node --check: not run.


## Group 8 validation
- 10 questions per language; the existing 10 stable IDs were preserved across all eight languages.
- All answers contain 7–8 numbered steps. Files remain below 60 KB.
- Loader registration and service-worker asset versions use `features-group8-20261229`.
- Visible question counts after Group 8: fa 138; en 138; fr 138; de 138; es 138; tr 138; ar 138; ckb 138.
- Tests/CI: not run. node --check: not run.


## Group 9 validation
- 11 questions per language; the existing 11 stable IDs were preserved across all eight languages.
- All answers contain 6–7 numbered steps. Files remain below 60 KB.
- The existing `settings-batch9` source assets are registered as `settings-group9-20261229`; the previous plan's group label was corrected to match the actual batch contents.
- Visible question counts after Group 9: fa 149; en 149; fr 149; de 149; es 149; tr 149; ar 149; ckb 149.
- Tests/CI: not run. node --check: not run.


## Group 10 validation
- 10 questions per language; the existing 10 stable IDs were preserved across all eight languages.
- All answers contain 6–7 numbered steps. Files remain below 60 KB.
- Loader registration and service-worker asset versions use `troubleshooting-group10-20261229`.
- Visible question counts after Group 10: fa 159; en 159; fr 159; de 159; es 159; tr 159; ar 159; ckb 159.
- Tests/CI: not run. node --check: not run.

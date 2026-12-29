# Help Center rewrite progress

Updated: 2026-12-29
Repository: `shrkoo/-homa-accounting`
Branch: `work/global-auth-redesign`
Production: `https://homa-accounting-4as.pages.dev`

## Current status

- Base question counts are equal: 48 in each of fa, en, fr, de, es, tr, ar and ckb.
- Base tuples remain `[question, answer, tip]`; no IDs were added to base data.
- Batch tuples retain the loader order `[question, answer, tip, example, id]`.
- Groups 1–11 are registered in `index.html` and their files are in `sw.js` ASSETS.
- Visible question count after Group 10: 159 per language.
- Group 11 adds 8 forecast questions per language; expected visible count after registration: 167 per language.
- No existing finance data, schema, transaction logic or product features were changed by this Help Center work.

## Base parity correction

- Before parity correction, base counts were: fa 33; en 47; fr 47; de 47; es 47; tr 47; ar 47; ckb 47.
- Added 15 Persian base questions supported by `docs/app-truth.md` in matching topic categories.
- Added the common account-activity question across all eight languages to keep the supported question set aligned.
- Removed approved duplicate sign-up/login/PIN entries from base dictionaries while retaining the fuller Group 1 answers.
- Removed duplicate entries: fa 4 (including the later-found «چطور حساب تازه بسازم؟»); en 2; fr 2; de 2; es 2; tr 2; ar 2; ckb 2.
- Final base counts: fa 48; en 48; fr 48; de 48; es 48; tr 48; ar 48; ckb 48.
- The two distinct logout phrasings were retained because both appear in the other language base dictionaries.
- Base parity is confirmed by count. The English semantic comparison was used for matching; no IDs were introduced into base tuples.

## Completed batch groups

| Group | Topic | Questions per language | Answer steps | Cache version |
|---|---|---:|---:|---|
| 1 | Sign-up, login, recovery, country/language, PIN and fingerprint | 8 | 6–12 | group1-auth |
| 2 | Home | 12 | 6–9 | home-group2 |
| 3 | Expense, income and transfer | 12 | 6–12 | forms-group3 |
| 4 | Accounts | 12 | 6 | accounts-group4 |
| 5 | Activities | 12 | 6–7 | activities-group5 |
| 6 | Statistics | 12 | 6–7 | stats-group6 |
| 7 | AI assistant | 12 | 6–7 | ai-group7 |
| 8 | Financial goals, budgets, cheques, promissory notes and personal reminders | 10 | 7–8 | features-group8 |
| 9 | Settings and profile | 11 | 6–7 | settings-group9 |
| 10 | Troubleshooting | 10 | 6–7 | troubleshooting-group10 |
| 11 | Financial forecast | 8 | 6 | forecast-group11 |

## Group 11 — Financial forecast

- Added 8 forecast questions in each of the eight languages, based only on the documented forecast page in `docs/app-truth.md`.
- Topics: forecast period, chart point tooltip, success probability, per-goal forecast/status, no-goal state, insufficient transactions, loading retry, and data used by the forecast.
- Stable IDs use `more-<language>-forecast-1` through `more-<language>-forecast-8`.
- The four files are registered after Group 10 in `index.html` and included in `sw.js` ASSETS.
- Forecast cache name: `homa-shell-v511-help-group11-forecast-20261229`.
- The documented forecast algorithm is described only at the user-facing level; unknown formula details and minimum transaction counts were not invented.

## Validation

- Batch files preserve the existing five-field tuple order.
- Every group uses the same question count and corresponding ID suffixes across all eight languages.
- Persian prohibited-letter check and non-Persian Arabic-script check were run during earlier group validations; repeat final aggregate checks before claiming a fresh all-files pass.
- Each batch file was checked separately for question counts and numbered answer-step ranges during its group completion.
- Exact `node --check`: not run.
- Tests/CI: not run.

## Deployment

- Latest change: Group 11 financial forecast help.
- Production deployment must use the exact final HEAD of `work/global-auth-redesign`.
- Do not use main, Preview, or a new Pages project.

# HomaAi Accounting

A Persian-first, multilingual authentication and regional-preferences app for Cloudflare Pages Functions and D1.

## Authentication
- Email/password registration, email verification, login, remember-me, logout and email-code password reset.
- Cloudflare Turnstile is fail-closed for registration, login and password recovery. Each form has a distinct action; the server validates the token, action and Homa Accounting Pages hostname with Siteverify.
- Site key is exposed only to the browser; the secret is read only by the Pages Function.
- Email verification and recovery messages are localized for Persian, English, Arabic, Sorani Kurdish and Kurmanji Kurdish.
- Passwords support Unicode letters and digits.

## Countries, languages and regional settings
- Full 249-entry ISO 3166-1 country/territory list.
- Country selection uses a searchable bottom sheet and self-hosted SVG flag sprites from flag-icons (MIT); license is in `LICENSES/flag-icons-MIT.txt`.
- Country display names use `Intl.DisplayNames`; search normalizes Arabic/Persian variants, half-spaces, Kurdish characters and Latin diacritics.
- Country language, currency, calendar, first weekday and time-zone defaults are derived from CLDR 49 supplemental data and IANA time-zone data. Device language and device time zone are preferred when applicable.
- Iran and Afghanistan default to the Persian calendar; Saudi Arabia defaults to Umm al-Qura. Iran uses IRR with Toman as the default display unit.
- Numbering system is stored separately and used by `Intl.NumberFormat`; date and number locale selectors are independent from the interface language.
- User can later change language, currency, calendar, time zone, first weekday, date-format locale, number-format locale and numbering system independently. The time-zone selector includes the full IANA list, with the country's zones prioritized.
- Dates are formatted for display through `Intl.DateTimeFormat`; date-only values are represented as Gregorian ISO `YYYY-MM-DD` through the regional helper.

## i18n
- The interface selector exposes exactly 30 translated locales: `fa`, `prs`, `en`, `ckb`, `kmr`, `ar`, `tr`, `az`, `ur`, `ps`, `he`, `ru`, `de`, `fr`, `es`, `pt`, `it`, `zh`, `ja`, `ko`, `hi`, `bn`, `id`, `ms`, `nl`, `pl`, `uk`, `sv`, `th` and `vi`.
- Persian (`fa`), English (`en`) and Arabic (`ar`) are marked final. The other 27 files are marked `needsReview: true` and require native-speaker review before production.
- Legacy locale files remain in the repository but are not exposed in the language selector.
- To add a language, create `i18n/<locale>.json` with the same keys as `i18n/en.json`, set `_meta.locale` and `_meta.direction`, then add its code to `supported` in `i18n.js`, `supportedLocales` in `i18n/manifest.json`, and `SUPPORTED_LOCALES` in `functions/api/auth/[[path]].js` so server-side regional validation accepts it.
- Language names use `Intl.DisplayNames`; direction follows the locale script, with explicit overrides for Kurdish Sorani and Kurmanji.

## Environment
Pages Functions bindings:
- `DB`: D1 database.
- `EMAIL_BRIDGE_URL`: email bridge endpoint accepting POST JSON `{secret,to,subject,html}`.
- `EMAIL_BRIDGE_SECRET`: encrypted secret shared with the email bridge.
- `TURNSTILE_SITE_KEY`: plain-text Turnstile site key.
- `TURNSTILE_SECRET_KEY`: encrypted Turnstile secret. Both Turnstile variables are required; missing configuration blocks protected actions.

## Database
For a new database, apply `schema.sql`.
For an existing database, apply migrations in order:
1. `migrations/0002_global_regional_settings.sql`
2. `migrations/0003_numbering_system.sql`

Migrations are additive and preserve user records.

## Scope
This repository currently contains authentication and account preferences only. Accounting dashboard, transactions, reports, budgets and assistant screens are intentionally not fabricated.

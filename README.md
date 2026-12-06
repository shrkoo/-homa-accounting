# HomaAi Accounting

A Persian-first account and regional-preferences application built on Cloudflare Pages Functions and D1.

## Authentication

- Email/password registration, verification, login, remember-me, logout and email-code password recovery.
- No Google or Facebook OAuth flow is included in the application runtime.
- No Turnstile widget, Siteverify request, or Turnstile environment variable is required.
- Server-side protections include hashed IP/email rate-limit keys, temporary login lockout, honeypot and minimum-form-age checks, email verification, and cleanup of unverified accounts older than 24 hours.
- Email is delivered through `EMAIL_BRIDGE_URL` and `EMAIL_BRIDGE_SECRET`. The secret must be configured for both Preview and Production.

## Countries and regional settings

- Country selector is based on the 249 ISO 3166-1 country/territory codes.
- SVG flag sprites are self-hosted under `/flags`; no emoji flags are used.
- Country display names use `Intl.DisplayNames`; search normalizes Persian/Arabic character variants, half-spaces, Kurdish characters and Latin diacritics.
- Currency, calendar, first weekday and time-zone defaults are derived from CLDR supplemental data and IANA time-zone data.
- Iran and Afghanistan default to the Persian calendar; Saudi Arabia defaults to Umm al-Qura. Iran uses IRR with Toman as the default display unit.
- Language, currency, calendar, time zone, first weekday, date locale, number locale and numbering system can be changed independently.

## Languages

Only Persian (`fa`), English (`en`) and Arabic (`ar`) are exposed in the language picker because these are the locales currently marked final. The other 27 locale files remain marked `needsReview` and are intentionally not presented as complete or selectable.

Run `node scripts/check-locales.mjs` to validate final locale key coverage and untranslated strings.

## Environment

Pages Functions bindings:

- `DB`: D1 database.
- `EMAIL_BRIDGE_URL`: email bridge endpoint accepting POST JSON `{secret,to,subject,html}`.
- `EMAIL_BRIDGE_SECRET`: encrypted secret shared with the email bridge.

## Database

For a new database, apply `schema.sql`.

For an existing database, apply migrations in order:

1. `migrations/0002_global_regional_settings.sql`
2. `migrations/0003_numbering_system.sql`
3. `migrations/0004_auth_protection.sql`
4. `migrations/0005_rate_limits.sql`

Migrations are additive and preserve existing user records.

## Tests

- `node scripts/check-locales.mjs`: final locale completeness.
- `node scripts/check-regions.mjs`: 249 country codes and matching SVG flags.
- `.github/workflows/auth-tests.yml`: JavaScript syntax, locale and region checks, isolated local D1 plus test-only email-code capture, responsive Playwright checks, and the complete registration/verification/login/password-recovery lifecycle. Tests do not call the live email bridge or a live Preview site.

The app currently contains authentication and account preferences only. Accounting dashboard, transactions, reports, budgets and assistant screens are intentionally not fabricated.

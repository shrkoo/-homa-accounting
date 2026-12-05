# HomaAi Accounting

A Persian-first authentication starter for Cloudflare Pages Functions and D1.

## Included
- Email/password registration, email verification, login, remember-me, logout and email-code password reset.
- Optional Cloudflare Turnstile. It is enforced server-side only when both `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are configured; without them, the forms remain usable without the widget.
- CLDR supplemental data for territory language preference, ISO 4217 currencies, calendar preference, first day of week and primary time zone.
- Browser `Intl` APIs for localized currency symbols/placement, dates, numbers, grouping and decimal separators.
- Iran support: ISO currency `IRR` with a selectable display unit (Toman or Rial); Toman is the default.
- User-level regional settings can be changed independently after registration.
- Additive migration at `migrations/0002_global_regional_settings.sql`.

## Environment
Pages Functions bindings:
- `DB`: D1 database.
- `EMAIL_BRIDGE_URL`: email bridge endpoint accepting POST JSON `{secret,to,subject,html}`.
- `EMAIL_BRIDGE_SECRET`: encrypted secret shared with the email bridge.
- Optional `TURNSTILE_SITE_KEY` (plain text) and `TURNSTILE_SECRET_KEY` (encrypted secret).

No Google or Facebook authentication is included. Do not configure social sign-in credentials.

## Database
For a new database, apply `schema.sql`.
For an existing database, apply `migrations/0002_global_regional_settings.sql` once. The migration only adds columns and an index; it does not delete or rewrite existing user records.

## Locale data
The country selector includes ISO 3166-1 alpha-2 territories. Names and flags are rendered using `Intl.DisplayNames` and Unicode regional indicators. Supplemental defaults are loaded from CLDR; if CLDR is unavailable, the interface falls back to English, USD and Gregorian calendar. Currency display uses `Intl.NumberFormat`.

## Scope
This repository currently contains authentication and a small account-preferences area only. Accounting dashboard, transactions, reports, budgets and assistant screens are intentionally not fabricated.

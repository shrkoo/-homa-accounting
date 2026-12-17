# HomaAi Accounting

A Persian-first account and regional-preferences application built on Cloudflare Pages Functions and D1.

## Authentication

- Email/password registration, verification, login, remember-me, logout and email-code password recovery with a short-lived one-time reset ticket; legacy single-use links remain supported for previously issued emails.
- Google sign-in uses Google Identity Services ID tokens. The Pages Function verifies the token with Google's tokeninfo endpoint, checks the configured audience and verified email, and creates or links the account by verified email. No Google client secret is exposed to the browser.
- No Turnstile widget, Siteverify request, or Turnstile environment variable is required.
- Server-side protections include hashed IP/email rate-limit keys, temporary login lockout, honeypot and minimum-form-age checks, email verification, and cleanup of unverified accounts older than 24 hours.
- Email is delivered through `EMAIL_BRIDGE_URL` and `EMAIL_BRIDGE_SECRET`. The Apps Script bridge may redirect its JSON response, so the server follows redirects and validates the final JSON response. The secret must exist in the relevant Cloudflare Pages environment. If a binding is absent, the API reports only the missing variable names; secret values are never displayed.
- `GOOGLE_CLIENT_ID`: public OAuth client ID used by Google Identity Services; read only from the Cloudflare Pages environment. The ID is public by design; no Google client secret is used by this flow.
- `EMAIL_BRIDGE_URL` and `EMAIL_BRIDGE_SECRET`: email bridge configuration; the secret is read only from the encrypted Cloudflare Pages environment and is never returned to the browser or written to logs.
- Worker secrets do **not** automatically become Pages secrets. The Pages Preview environment must have its own `EMAIL_BRIDGE_SECRET` binding; the app reports `emailEnabled: false` if it is absent. Do not paste the value into source code, README, or chat.
- Required Google Cloud Console **Authorized JavaScript origins**:
  - `https://work-global-auth-redesign.homa-accounting.pages.dev` (stable branch alias for Preview)
  - `https://homa-accounting.pages.dev` (project's production origin)
- Do not use the changing hash-based deployment URL as the permanent origin. The canonical Production branch is `work/global-auth-redesign`; do not use `main` or preview branches.

## Countries and regional settings

- Country selector is based on the 249 ISO 3166-1 country/territory codes.
- SVG flag sprites are self-hosted under `/flags`; no emoji flags are used.
- Country display names use `Intl.DisplayNames`; search normalizes Persian/Arabic character variants, half-spaces, Kurdish characters and Latin diacritics.
- Currency, calendar, first weekday and time-zone defaults are derived from CLDR supplemental data and IANA time-zone data.
- Iran and Afghanistan default to the Persian calendar; Saudi Arabia defaults to Umm al-Qura. Iran uses IRR with Toman as the default display unit.
- Language, currency, calendar, time zone, first weekday, date locale, number locale and numbering system can be changed independently.

## Languages

The language picker and auth API share `i18n/manifest.json` as the single source of truth for 30 locales. Persian (`fa`), English (`en`) and Arabic (`ar`) are final; 27 complete translations are selectable and explicitly marked `needsReview` until human review. Language names are displayed in their native form; English names and locale codes remain searchable.

Run `node scripts/check-locales.mjs` to validate all 30 locale files, key parity, review metadata and untranslated English strings.

## Environment

Pages Functions bindings:

- `DB`: D1 database.
- `EMAIL_BRIDGE_URL`: email bridge endpoint accepting POST JSON `{secret,to,subject,html}`.
- `EMAIL_BRIDGE_SECRET`: encrypted secret shared with the email bridge.
- `GOOGLE_CLIENT_ID`: public Google OAuth client ID.

## Database

For a new database, apply `schema.sql`.

For an existing database, apply migrations in order:

1. `migrations/0002_global_regional_settings.sql`
2. `migrations/0003_numbering_system.sql`
3. `migrations/0004_auth_protection.sql`
4. `migrations/0005_rate_limits.sql`
5. `migrations/0006_password_reset_links.sql`
6. `migrations/0012_financial_core.sql` (additive financial schema)
7. `migrations/0013_password_reset_codes.sql` (additive six-digit email-code recovery; preserves legacy reset links)

Migrations are additive and preserve existing user records.

## Tests

- `node scripts/check-locales.mjs`: final locale completeness.
- `node scripts/check-regions.mjs`: 249 country codes and matching SVG flags.
- `.github/workflows/auth-tests.yml`: JavaScript syntax, locale and region checks, isolated local D1 plus test-only email-code capture, responsive Playwright checks, and the complete registration/verification/login/password-recovery lifecycle. Tests do not call the live email bridge or a live Preview site.

The app includes authentication, account preferences, an additive financial data/API foundation, and a live personal-finance interface. The dashboard provides home, statistics, accounts, activity, settings, transaction entry/editing, and empty/loading/error states. Financial tables remain empty for users until they add data; no demo accounts, balances, or transactions are inserted.

## Shared design system and financial interface

- `design-system.css` centralizes the sky-gradient glass surfaces, typography, RTL/LTR behavior, contrast, controls, PIN/lock and regional/auth surfaces.
- `finance-ui.js` and `finance-ui.css` provide the five-tab personal finance interface, real D1-backed balances and activity, transaction sheets, statistics, and account management.
- The email-code password recovery flow verifies a six-digit code before showing the new-password form; the legacy single-use reset-link flow remains supported.

## Financial API foundation (v0012)

- Authenticated same-origin routes: `/api/finance/accounts`, `/api/finance/categories`, `/api/finance/transactions`, `/api/finance/transfers`, and `/api/finance/settings`.
- Every read/write is scoped by the signed-in session user; foreign account/category references are ownership-checked and composite foreign keys enforce ownership in D1.
- Amounts are stored as integer minor units with currency exponent metadata; no floating-point arithmetic is used.
- List endpoints accept `limit` (1–100) and `offset`; transaction lists also accept `kind`, `account_id`, `category_id`, `from`, and `to`.
- Default localized categories (Persian, English, Sorani Kurdish) are created lazily when the signed-in user first requests categories. No sample transactions or accounts are created.
- Before v0012, a full D1 SQL export was completed. See `docs/financial-db-backup-0012.md` and `migrations/rollback/0012_financial_core.sql` for the backup bookmark and selective rollback.


## Runtime diagnostics and environment inventory

- Pages Functions are deployed from `functions/api/**`; the auth catch-all is `functions/api/auth/[[path]].js` and serves `/api/auth/*`. The diagnostic route is `functions/api/health.js` and serves `/api/health`. Cloudflare reports `uses_functions: true` for the stable Preview deployment; no custom `_routes.json` is required for this route layout.
- `GET /api/health` is available only when the Pages branch is not `main`. It returns presence-only binding/configuration flags, D1 connectivity and required schema checks, schema version, and Pages commit SHA. It never returns secret values.
- Complete runtime environment inventory read by Pages Functions: `DB` (D1 binding), `EMAIL_BRIDGE_URL`, `EMAIL_BRIDGE_SECRET`, `GOOGLE_CLIENT_ID`, and `TEST_EMAIL_CAPTURE` (local automated tests only). Cloudflare Pages supplies `CF_PAGES_BRANCH` and `CF_PAGES_COMMIT_SHA` as platform metadata. No Turnstile, CORS secret, or Google client secret is read by this code.
- Required production and preview configuration is intentionally separate. The Preview environment needs its own `EMAIL_BRIDGE_SECRET`; a Production secret does not populate Preview.
- API failures are surfaced with short diagnostic codes such as `E-MAIL-01`, `E-MAIL-02`, `E-GOOGLE-03`, `E-DB-01` and `E-SRV-01`, alongside the Persian error text.


## Password recovery v0013

- New recovery path: request a six-digit email code, verify it with a five-attempt limit, then use a short-lived single-use reset ticket to set a new password.
- Codes are stored only as salted SHA-256 hashes, expire after 10 minutes, and resend is throttled to one per 60 seconds.
- Existing single-use reset links and their auth_codes records remain supported during rollout; successful reset invalidates sessions and removes old recovery artifacts.
- Apply `migrations/0013_password_reset_codes.sql`; rollback with `migrations/rollback/0013_password_reset_codes.sql` (drops only the new OTP table).

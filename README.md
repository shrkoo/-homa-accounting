# Homa Accounting

A minimal multilingual account and authentication starter for Cloudflare Pages Functions + D1.

## Scope
Registration, email verification, login, remember-me, logout, password reset, and localized account shell. No bookkeeping modules are included yet.

## Cloudflare setup
1. Apply `schema.sql` to the dedicated D1 database `homa-accounting-db`.
2. Bind that database to Pages Functions as `DB`.
3. Add encrypted Pages environment variables `EMAIL_BRIDGE_URL` and `EMAIL_BRIDGE_SECRET`. The email bridge must accept POST JSON `{secret,to,subject,html}` and respond `{success:true}`.
4. Configure Google OAuth separately with an authorized redirect URI before enabling Google sign-in.

Never put secrets in source control.
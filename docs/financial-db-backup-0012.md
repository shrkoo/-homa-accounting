# HomaAi Accounting D1 backup and rollback record — v0012_financial_core

- Cloudflare Pages project: `homa-accounting`
- Bound Production D1 database: `homa-accounting-db`
- D1 database UUID: `577d06eb-f0f9-43f0-9e0b-f7a44505b047`
- Pre-migration SQL export: completed, Cloudflare D1 `compatibility=d1`
- Export filename: `577d06eb-f0f9-43f0-9e0b-f7a44505b047-000000c4-00000000-0000513c-ca9878c8e15533fcc2683fff53d05e83.sql`
- Export bookmark: `000000c4-00000000-0000513c-ca9878c8e15533fcc2683fff53d05e83`
- Export status: `complete`

## Recovery

1. Preferred point-in-time recovery: use Cloudflare D1 Time Travel restore with the bookmark above, after confirming the intended recovery target. This restores the whole database to the pre-migration point and therefore also discards any writes made after that bookmark.
2. If the migration was applied but no new financial production data needs preserving, run `migrations/rollback/0012_financial_core.sql`. It drops only the five new financial tables and leaves all pre-existing tables untouched.
3. For a selective restore with post-backup writes to preserve, import the exported SQL into a separate recovery database first; validate it there before any production restore.

Never run a full-database restore casually: it rewinds authentication sessions and all user data to the backup bookmark.

## Safety note

The Pages project's actual D1 binding was read directly from the `homa-accounting` Production configuration and verified against its existing `users` and `sessions` tables before applying the migration. A separate D1 database with a similar name was briefly selected during discovery; five empty tables matching this migration were created there, verified to contain zero rows, and immediately dropped. No user or financial records were written to that unrelated database.


## Post-v0012 safety snapshot (after the financial schema rollout)

- Production D1 binding re-checked from the Pages project's `production.deployment_configs.d1_databases.DB.id`.
- Production D1 UUID: `577d06eb-f0f9-43f0-9e0b-f7a44505b047`.
- Post-migration export: completed, Cloudflare D1 `compatibility=d1`.
- Export filename: `577d06eb-f0f9-43f0-9e0b-f7a44505b047-000000cd-00000000-0000513c-9cda99a09a47aa8aebd692e59c3bd04c.sql`.
- Export bookmark: `000000cd-00000000-0000513c-9cda99a09a47aa8aebd692e59c3bd04c`.
- Export status: `complete`.
- Verified live counts at this snapshot: 8 users; 0 financial accounts, 0 financial categories, 0 transactions, 0 transfers, 0 financial settings. Existing users and their auth data were not modified by the financial API rollout.

This post-migration snapshot supplements, and does not replace, the pre-v0012 recovery bookmark above. Keep the two bookmarks distinct.


## Additional pre-release backup (after v0012/v0013)

- Captured: `2026-12-09T22:56:49Z`
- Export status: `complete`
- Export filename: `577d06eb-f0f9-43f0-9e0b-f7a44505b047-000000d9-00000000-0000513c-3cf47e03b8c2c8b0c0b8c757388bb86d.sql`
- Export bookmark: `000000d9-00000000-0000513c-3cf47e03b8c2c8b0c0b8c757388bb86d`
- This is a post-migration, pre-release safety snapshot. It supplements but does not replace the documented pre-v0012 bookmark.

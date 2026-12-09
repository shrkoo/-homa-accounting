# HomaAi D1 backup and rollback record — v0012_financial_core

- Database: `homa-ai-db`
- D1 database UUID: `8b44a446-8a82-4a42-a43b-737c54358228`
- Pre-migration export completed: 2026-12-09
- Export format: Cloudflare D1 SQL export (`compatibility=d1`)
- Export filename: `8b44a446-8a82-4a42-a43b-737c54358228-00000a8a-00000000-0000513c-150a3536a1aa220f7a31c21c435ed40a.sql`
- Export bookmark: `00000a8a-00000000-0000513c-150a3536a1aa220f7a31c21c435ed40a`
- Export status: `complete`

## Recovery

1. Preferred point-in-time recovery: use Cloudflare D1 Time Travel restore with the bookmark above, after confirming the intended recovery target. This restores the whole database to the pre-migration point and therefore also discards any writes made after that bookmark.
2. If the migration was applied but no new financial production data needs preserving, run `migrations/rollback/0012_financial_core.sql`. It drops only the five new financial tables and leaves all pre-existing tables untouched.
3. For a selective restore with post-backup writes to preserve, import the exported SQL into a separate recovery database first; validate it there before any production restore.

Never run a full-database restore casually: it rewinds authentication sessions and all user data to the backup bookmark.

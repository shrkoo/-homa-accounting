# Financial data migration and rollback

The financial core migration is additive. Before applying a remote migration or any rollback, export the D1 database and retain the export outside the repository.

```sh
npx wrangler d1 export homa-accounting-db --remote --output=backup-before-financial-migration.sql
npx wrangler d1 migrations apply homa-accounting-db --remote
```

Migration `0014_financial_category_locales.sql` only adds five localized category-name columns and fills them for existing default categories. It does not rewrite account balances, transaction amounts, transfers, category IDs, or user ownership.

To roll back only the locale columns, first make another D1 export, then run `migrations/rollback/0014_financial_category_locales.sql` manually. The rollback copies every locale value into `financial_category_locale_rollback_backup` before dropping the five added columns. The backup table is intentionally retained.

The original financial-core rollback at `migrations/rollback/0012_financial_core.sql` removes the financial tables and therefore must only be used after a verified export and explicit recovery decision. It does not touch authentication, sessions, security, or regional tables.

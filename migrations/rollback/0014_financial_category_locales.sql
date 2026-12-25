-- Manual rollback for v0014. Preserve translations before removing the five additive columns.
CREATE TABLE IF NOT EXISTS financial_category_locale_rollback_backup (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name_ar TEXT NOT NULL, name_tr TEXT NOT NULL,
 name_es TEXT NOT NULL, name_fr TEXT NOT NULL, name_de TEXT NOT NULL
);
INSERT OR REPLACE INTO financial_category_locale_rollback_backup(id,user_id,name_ar,name_tr,name_es,name_fr,name_de)
 SELECT id,user_id,name_ar,name_tr,name_es,name_fr,name_de FROM financial_categories;
ALTER TABLE financial_categories DROP COLUMN name_de;
ALTER TABLE financial_categories DROP COLUMN name_fr;
ALTER TABLE financial_categories DROP COLUMN name_es;
ALTER TABLE financial_categories DROP COLUMN name_tr;
ALTER TABLE financial_categories DROP COLUMN name_ar;

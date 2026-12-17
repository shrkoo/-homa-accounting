-- HomaAi Financial Core v0014: localized category names for all supported locales.
-- Additive only. Existing category IDs, transactions, balances and user data are preserved.
ALTER TABLE financial_categories ADD COLUMN name_ar TEXT NOT NULL DEFAULT '';
ALTER TABLE financial_categories ADD COLUMN name_tr TEXT NOT NULL DEFAULT '';
ALTER TABLE financial_categories ADD COLUMN name_es TEXT NOT NULL DEFAULT '';
ALTER TABLE financial_categories ADD COLUMN name_fr TEXT NOT NULL DEFAULT '';
ALTER TABLE financial_categories ADD COLUMN name_de TEXT NOT NULL DEFAULT '';

UPDATE financial_categories SET
 name_ar=CASE category_key
  WHEN 'salary' THEN 'الراتب' WHEN 'business' THEN 'دخل الأعمال' WHEN 'gift' THEN 'هدية' WHEN 'other_income' THEN 'دخل آخر'
  WHEN 'food' THEN 'الطعام والبقالة' WHEN 'housing' THEN 'السكن' WHEN 'transport' THEN 'النقل' WHEN 'health' THEN 'الصحة'
  WHEN 'shopping' THEN 'التسوق' WHEN 'bills' THEN 'الفواتير والخدمات' WHEN 'education' THEN 'التعليم' WHEN 'other_expense' THEN 'مصروفات أخرى' ELSE name_en END,
 name_tr=CASE category_key
  WHEN 'salary' THEN 'Maaş' WHEN 'business' THEN 'İşletme geliri' WHEN 'gift' THEN 'Hediye' WHEN 'other_income' THEN 'Diğer gelir'
  WHEN 'food' THEN 'Yiyecek ve market' WHEN 'housing' THEN 'Konut' WHEN 'transport' THEN 'Ulaşım' WHEN 'health' THEN 'Sağlık'
  WHEN 'shopping' THEN 'Alışveriş' WHEN 'bills' THEN 'Faturalar ve hizmetler' WHEN 'education' THEN 'Eğitim' WHEN 'other_expense' THEN 'Diğer giderler' ELSE name_en END,
 name_es=CASE category_key
  WHEN 'salary' THEN 'Salario' WHEN 'business' THEN 'Ingresos del negocio' WHEN 'gift' THEN 'Regalo' WHEN 'other_income' THEN 'Otros ingresos'
  WHEN 'food' THEN 'Alimentación y supermercado' WHEN 'housing' THEN 'Vivienda' WHEN 'transport' THEN 'Transporte' WHEN 'health' THEN 'Salud'
  WHEN 'shopping' THEN 'Compras' WHEN 'bills' THEN 'Facturas y servicios' WHEN 'education' THEN 'Educación' WHEN 'other_expense' THEN 'Otros gastos' ELSE name_en END,
 name_fr=CASE category_key
  WHEN 'salary' THEN 'Salaire' WHEN 'business' THEN 'Revenus d’entreprise' WHEN 'gift' THEN 'Cadeau' WHEN 'other_income' THEN 'Autres revenus'
  WHEN 'food' THEN 'Alimentation et courses' WHEN 'housing' THEN 'Logement' WHEN 'transport' THEN 'Transport' WHEN 'health' THEN 'Santé'
  WHEN 'shopping' THEN 'Achats' WHEN 'bills' THEN 'Factures et services' WHEN 'education' THEN 'Éducation' WHEN 'other_expense' THEN 'Autres dépenses' ELSE name_en END,
 name_de=CASE category_key
  WHEN 'salary' THEN 'Gehalt' WHEN 'business' THEN 'Geschäftseinnahmen' WHEN 'gift' THEN 'Geschenk' WHEN 'other_income' THEN 'Sonstige Einnahmen'
  WHEN 'food' THEN 'Lebensmittel' WHEN 'housing' THEN 'Wohnen' WHEN 'transport' THEN 'Verkehr' WHEN 'health' THEN 'Gesundheit'
  WHEN 'shopping' THEN 'Einkaufen' WHEN 'bills' THEN 'Rechnungen und Versorger' WHEN 'education' THEN 'Bildung' WHEN 'other_expense' THEN 'Sonstige Ausgaben' ELSE name_en END
WHERE is_default=1;
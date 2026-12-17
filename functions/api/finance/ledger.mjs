// Keep foreign-currency receipt transactions out of the account's own-currency balance.
export const ACCOUNT_BALANCE_SQL = `
 a.opening_balance_minor
 + COALESCE((SELECT SUM(CASE WHEN t.kind='income' THEN t.amount_minor ELSE -t.amount_minor END)
   FROM financial_transactions t
   WHERE t.user_id=a.user_id AND t.account_id=a.id AND t.currency=a.currency AND t.deleted_at IS NULL),0)
 + COALESCE((SELECT SUM(x.amount_minor) FROM financial_transfers x
   WHERE x.user_id=a.user_id AND x.to_account_id=a.id AND x.deleted_at IS NULL),0)
 - COALESCE((SELECT SUM(x.amount_minor) FROM financial_transfers x
   WHERE x.user_id=a.user_id AND x.from_account_id=a.id AND x.deleted_at IS NULL),0)
 + COALESCE((SELECT SUM(CASE WHEN c.direction='incoming' THEN c.amount_minor ELSE -c.amount_minor END)
   FROM financial_checks c WHERE c.user_id=a.user_id AND c.account_id=a.id AND c.deleted_at IS NULL
   AND ((c.direction='incoming' AND c.status='collected') OR (c.direction='outgoing' AND c.status='paid'))),0)
 + COALESCE((SELECT SUM(CASE WHEN p.direction='incoming' THEN p.amount_minor ELSE -p.amount_minor END)
   FROM financial_promissory_notes p WHERE p.user_id=a.user_id AND p.account_id=a.id AND p.currency=a.currency
   AND p.deleted_at IS NULL AND p.status='settled'),0)
`;

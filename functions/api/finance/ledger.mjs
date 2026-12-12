export const ACCOUNT_BALANCE_SQL = `
 a.opening_balance_minor
 + COALESCE((SELECT SUM(CASE WHEN t.kind='income' THEN t.amount_minor ELSE -t.amount_minor END)
   FROM financial_transactions t
   WHERE t.user_id=a.user_id AND t.account_id=a.id AND t.deleted_at IS NULL),0)
 + COALESCE((SELECT SUM(x.amount_minor) FROM financial_transfers x
   WHERE x.user_id=a.user_id AND x.to_account_id=a.id AND x.deleted_at IS NULL),0)
 - COALESCE((SELECT SUM(x.amount_minor) FROM financial_transfers x
   WHERE x.user_id=a.user_id AND x.from_account_id=a.id AND x.deleted_at IS NULL),0)
`;

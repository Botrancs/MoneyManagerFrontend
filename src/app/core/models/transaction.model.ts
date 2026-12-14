export type TransactionType = 'income' | 'expense';

export interface Transaction {
  ID: number;
  wallet_ID: number;
  category_ID: number;
  type: TransactionType;
  amount: number | string;
  note?: string | null;
  transaction_date: string;
  created_at: string;
  recurring_transaction_ID?: number | null;
}

export interface Wallet {
  ID?: number;
  user_ID?: number;
  name: string;
  description?: string | null;
  currency: string;
  opening_balance: number;
  created_at?: string;
}

export interface WalletBalance {
  balance: number;
}

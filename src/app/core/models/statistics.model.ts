export interface StatisticsSummary {
  expenses: number;
  income: number;
  difference: number;
}

export interface MonthlyStatistics {
  month: string;
  expenses: number;
  income: number;
  difference: number;
}

export interface DimensionStatistics {
  id: number;
  expense: number;
  income: number;
  difference: number;
}

export interface TopExpense {
  ID: number;
  wallet_ID: number;
  category_ID: number;
  amount: number | string;
  transaction_date: string;
  note?: string | null;
}

export interface BalanceHistoryPoint {
  date: string;
  balance: number | string;
}

export type MonthlyStatisticsResponse = Array<Record<string, Omit<MonthlyStatistics, 'month'>>>;
export type DimensionStatisticsResponse = Array<Record<string, Omit<DimensionStatistics, 'id'>>>;
export type BalanceHistoryResponse = Array<Record<string, BalanceHistoryPoint[]>>;

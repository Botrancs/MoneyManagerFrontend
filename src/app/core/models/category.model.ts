export interface Category {
  ID?: number;
  user_ID?: number;
  name: string;
  type: 'income' | 'expense';
  color: string;
  icon: string;
}

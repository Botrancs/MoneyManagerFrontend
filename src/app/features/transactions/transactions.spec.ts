import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CategoryService } from '../../core/services/category';
import { TransactionService } from '../../core/services/transaction';
import { WalletService } from '../../core/services/wallet';
import { Transaction } from '../../core/models/transaction.model';
import { Transactions } from './transactions';

describe('Transactions', () => {
  let component: Transactions;
  let fixture: ComponentFixture<Transactions>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Transactions],
      providers: [
        { provide: TransactionService, useValue: { getAll: () => of([]) } },
        {
          provide: WalletService,
          useValue: {
            getAll: () => of([{ ID: 1, name: 'Main wallet', currency: 'USD', opening_balance: 0 }])
          }
        },
        {
          provide: CategoryService,
          useValue: {
            getAll: () => of([
              { ID: 1, name: 'Groceries', type: 'expense', color: '#dc3545', icon: 'bi-cart' },
              { ID: 2, name: 'Salary', type: 'income', color: '#198754', icon: 'bi-cash' }
            ])
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Transactions);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('applies search, date, wallet, category, and type filters together', () => {
    const expense: Transaction = {
      ID: 1,
      wallet_ID: 1,
      category_ID: 1,
      type: 'expense',
      amount: 25,
      note: 'Weekly groceries',
      transaction_date: '2026-12-01',
      created_at: '2026-12-01T10:00:00Z'
    };
    const income: Transaction = {
      ID: 2,
      wallet_ID: 1,
      category_ID: 2,
      type: 'income',
      amount: 100,
      note: 'Monthly pay',
      transaction_date: '2026-12-01',
      created_at: '2026-12-01T10:00:00Z'
    };

    component.transactions.set([expense, income]);
    component.filters.set({
      search: 'groceries',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      walletId: '1',
      categoryId: '1',
      type: 'expense'
    });

    expect(component.filteredTransactions().map((transaction) => transaction.ID)).toEqual([1]);
  });

  it('shows no more than ten transactions per page', () => {
    const transactions = Array.from({ length: 11 }, (_, index): Transaction => ({
      ID: index + 1,
      wallet_ID: 1,
      category_ID: 1,
      type: 'expense',
      amount: 25,
      transaction_date: '2026-12-01',
      created_at: '2026-12-01T10:00:00Z'
    }));

    component.transactions.set(transactions);
    expect(component.paginatedTransactions()).toHaveLength(10);
    expect(component.totalPages()).toBe(2);

    component.setPage(2);
    expect(component.paginatedTransactions()).toHaveLength(1);
  });
});

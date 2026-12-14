import { Component, DOCUMENT, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { Category } from '../../core/models/category.model';
import { Transaction, TransactionType } from '../../core/models/transaction.model';
import { Wallet } from '../../core/models/wallet.model';
import { CategoryService } from '../../core/services/category';
import { MessageService } from '../../core/services/message';
import { TransactionService } from '../../core/services/transaction';
import { WalletService } from '../../core/services/wallet';

interface BootstrapJs {
  Modal?: {
    getOrCreateInstance(element: Element | null): { hide(): void };
  };
}

interface TransactionFilters {
  search: string;
  startDate: string;
  endDate: string;
  walletId: string;
  categoryId: string;
  type: string;
}

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './transactions.html',
  styleUrl: './transactions.scss'
})
export class Transactions implements OnInit {
  private fb = inject(FormBuilder);
  private transactionService = inject(TransactionService);
  private walletService = inject(WalletService);
  private categoryService = inject(CategoryService);
  private document = inject(DOCUMENT);
  private messageService = inject(MessageService);

  readonly pageSize = 10;
  readonly today = new Date().toISOString().slice(0, 10);

  transactions = signal<Transaction[]>([]);
  wallets = signal<Wallet[]>([]);
  categories = signal<Category[]>([]);
  filters = signal<TransactionFilters>({
    search: '',
    startDate: '',
    endDate: '',
    walletId: '',
    categoryId: '',
    type: ''
  });
  currentPage = signal(1);
  selectedType = signal<TransactionType>('expense');
  isLoading = signal(true);
  isSaving = signal(false);
  isDeleting = signal(false);
  isEditMode = signal(false);
  selectedTransaction = signal<Transaction | null>(null);
  transactionToDelete = signal<Transaction | null>(null);

  transactionForm = this.fb.group({
    wallet_ID: [null as number | null, Validators.required],
    category_ID: [null as number | null, Validators.required],
    type: ['expense' as TransactionType, Validators.required],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    transaction_date: [this.today, Validators.required],
    note: ['', Validators.maxLength(500)]
  });

  filteredCategories = computed(() =>
    this.categories().filter((category) => category.type === this.selectedType())
  );

  filteredTransactions = computed(() => {
    const filters = this.filters();
    const search = filters.search.trim().toLocaleLowerCase();

    return this.transactions().filter((transaction) => {
      const date = transaction.transaction_date.split(/[T ]/)[0];
      const wallet = this.getWalletName(transaction.wallet_ID);
      const category = this.getCategoryName(transaction.category_ID);
      const amount = String(transaction.amount);
      const searchableText = `${wallet} ${category} ${transaction.note ?? ''} ${amount}`.toLocaleLowerCase();

      return (!search || searchableText.includes(search))
        && (!filters.startDate || date >= filters.startDate)
        && (!filters.endDate || date <= filters.endDate)
        && (!filters.walletId || String(transaction.wallet_ID) === filters.walletId)
        && (!filters.categoryId || String(transaction.category_ID) === filters.categoryId)
        && (!filters.type || transaction.type === filters.type);
    });
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filteredTransactions().length / this.pageSize)));

  paginatedTransactions = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredTransactions().slice(start, start + this.pageSize);
  });

  visibleRangeEnd = computed(() => Math.min(this.currentPage() * this.pageSize, this.filteredTransactions().length));

  ngOnInit(): void {
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.isLoading.set(true);
    forkJoin({
      transactions: this.transactionService.getAll(),
      wallets: this.walletService.getAll(),
      categories: this.categoryService.getAll()
    }).subscribe({
      next: ({ transactions, wallets, categories }) => {
        this.transactions.set(transactions);
        this.wallets.set(wallets);
        this.categories.set(categories);
        this.clampCurrentPage();
        this.isLoading.set(false);
      },
      error: (err) => {
        this.showError(err.error?.error || 'An error occurred while loading transactions.');
        this.isLoading.set(false);
      }
    });
  }

  loadTransactions(): void {
    this.isLoading.set(true);
    this.transactionService.getAll().subscribe({
      next: (transactions) => {
        this.transactions.set(transactions);
        this.clampCurrentPage();
        this.isLoading.set(false);
      },
      error: (err) => {
        this.showError(err.error?.error || 'An error occurred while loading transactions.');
        this.isLoading.set(false);
      }
    });
  }

  updateFilter(field: keyof TransactionFilters, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.filters.update((filters) => ({ ...filters, [field]: value }));
    this.currentPage.set(1);
  }

  clearFilters(): void {
    this.filters.set({
      search: '',
      startDate: '',
      endDate: '',
      walletId: '',
      categoryId: '',
      type: ''
    });
    this.currentPage.set(1);
  }

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  onTypeChange(): void {
    const type = this.transactionForm.controls.type.value;
    if (type === 'income' || type === 'expense') {
      this.selectedType.set(type);
      this.transactionForm.controls.category_ID.reset(null);
    }
  }

  openCreateModal(): void {
    this.clearMessages();
    this.isEditMode.set(false);
    this.selectedTransaction.set(null);
    this.selectedType.set('expense');
    this.transactionForm.reset({
      wallet_ID: null,
      category_ID: null,
      type: 'expense',
      amount: null,
      transaction_date: this.today,
      note: ''
    });
  }

  openEditModal(transaction: Transaction): void {
    this.clearMessages();
    this.isEditMode.set(true);
    this.selectedTransaction.set(transaction);
    this.selectedType.set(transaction.type);
    this.transactionForm.patchValue({
      wallet_ID: Number(transaction.wallet_ID),
      category_ID: Number(transaction.category_ID),
      type: transaction.type,
      amount: Math.abs(Number(transaction.amount)),
      transaction_date: this.getDateOnly(transaction.transaction_date),
      note: this.getDisplayNote(transaction.note)
    }, { emitEvent: false });
  }

  onSubmit(): void {
    if (this.transactionForm.invalid || this.isSaving()) {
      this.transactionForm.markAllAsTouched();
      return;
    }

    const form = this.transactionForm.getRawValue();
    const payload = {
      wallet_ID: Number(form.wallet_ID),
      category_ID: Number(form.category_ID),
      type: form.type!,
      amount: Number(form.amount),
      transaction_date: form.transaction_date!,
      note: this.getDisplayNote(form.note) || null
    };
    const existing = this.selectedTransaction();

    if (this.isEditMode() && existing?.ID == null) {
      this.showError('This transaction cannot be edited because it has no ID.');
      return;
    }

    this.isSaving.set(true);
    this.clearMessages();
    const request = this.isEditMode()
      ? this.transactionService.update(existing!.ID, payload)
      : this.transactionService.create(payload);

    request.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.closeModal('transactionModal');
        this.showSuccess(this.isEditMode() ? 'Transaction updated successfully.' : 'Transaction created successfully.');
        this.loadTransactions();
      },
      error: (err) => {
        this.isSaving.set(false);
        this.showError(err.error?.error || 'An error occurred while saving the transaction.');
      }
    });
  }

  confirmDelete(transaction: Transaction): void {
    this.transactionToDelete.set(transaction);
  }

  deleteTransaction(): void {
    const target = this.transactionToDelete();
    if (target?.ID == null || this.isDeleting()) return;

    this.isDeleting.set(true);
    this.clearMessages();
    this.transactionService.delete(target.ID).subscribe({
      next: () => {
        this.isDeleting.set(false);
        this.transactionToDelete.set(null);
        this.closeModal('deleteTransactionModal');
        this.showSuccess('Transaction deleted successfully.');
        this.loadTransactions();
      },
      error: (err) => {
        this.isDeleting.set(false);
        this.showError(err.error?.error || 'An error occurred while deleting the transaction.');
      }
    });
  }

  getWalletName(walletId: number): string {
    return this.wallets().find((wallet) => Number(wallet.ID) === Number(walletId))?.name ?? `Wallet #${walletId}`;
  }

  getCategory(categoryId: number): Category | undefined {
    return this.categories().find((category) => Number(category.ID) === Number(categoryId));
  }

  getCategoryName(categoryId: number): string {
    return this.getCategory(categoryId)?.name ?? `Category #${categoryId}`;
  }

  getDisplayAmount(amount: number | string): number {
    return Math.abs(Number(amount));
  }

  getDateOnly(date: string): string {
    return date.split(/[T ]/)[0];
  }

  getDisplayNote(note?: string | null): string {
    const value = note?.trim() ?? '';
    return value.toUpperCase() === 'NULL' ? '' : value;
  }

  private clampCurrentPage(): void {
    this.currentPage.set(Math.min(this.currentPage(), this.totalPages()));
  }

  private clearMessages(): void {
    this.messageService.hide();
  }

  private closeModal(id: string): void {
    const bootstrap = (globalThis as { bootstrap?: BootstrapJs }).bootstrap;
    bootstrap?.Modal?.getOrCreateInstance(this.document.getElementById(id)).hide();
  }

  private showSuccess(message: string): void {
    this.messageService.show('success', 'Success', message, 'bi-check-circle-fill');
  }

  private showError(message: string): void {
    this.messageService.show('danger', 'Error', message, 'bi-exclamation-triangle-fill');
  }
}

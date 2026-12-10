import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { RecurringService, RecurringTransaction } from '../../core/services/recurring';
import { CategoryService } from '../../core/services/category';
import { Category } from '../../core/models/category.model';

export interface WalletItem {
  ID: number;
  name: string;
  currency: string;
  balance: number;
}

@Component({
  selector: 'app-recurring',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './recurring.html'
})
export class Recurring implements OnInit {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private recurringService = inject(RecurringService);
  private categoryService = inject(CategoryService);

  recurringList = signal<RecurringTransaction[]>([]);
  wallets = signal<WalletItem[]>([]);
  categories = signal<Category[]>([]);

  selectedType = signal<'income' | 'expense'>('expense');
  filteredCategories = computed(() =>
    this.categories().filter((c) => c.type === this.selectedType())
  );

  recurringForm!: FormGroup;
  isEditMode = signal(false);
  itemToDelete = signal<RecurringTransaction | null>(null);

  isLoading = signal(false);
  successMessage = signal('');
  errorMessage = signal('');

  ngOnInit(): void {
    this.initForm();
    this.loadInitialData();
  }

  private initForm(): void {
    const todayStr = new Date().toISOString().split('T')[0];

    this.recurringForm = this.fb.group({
      ID: [null],
      wallet_ID: [null, Validators.required],
      category_ID: [null, Validators.required],
      type: ['expense', Validators.required],
      amount: [null, [Validators.required, Validators.min(1)]],
      note: [''],
      frequency: ['monthly', Validators.required],
      start_date: [todayStr, Validators.required],
      next_due_date: [todayStr],
      end_date: ['']
    });

    this.recurringForm.get('type')?.valueChanges.subscribe((val: 'income' | 'expense') => {
      if (val) {
        this.selectedType.set(val);
        this.recurringForm.patchValue({ category_ID: null });
      }
    });
  }

  loadInitialData(): void {
    this.isLoading.set(true);

    this.http.get<WalletItem[]>(`${environment.apiUrl}/wallets`).subscribe({
      next: (data) => this.wallets.set(data),
      error: () => {}
    });

    this.categoryService.getAll().subscribe({
      next: (data) => this.categories.set(data),
      error: () => {}
    });

    this.loadRecurring();
  }

  loadRecurring(): void {
    this.isLoading.set(true);
    this.recurringService.getAll().subscribe({
      next: (data) => {
        this.recurringList.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.showError(err.error?.error || 'Error loading recurring transactions.');
        this.isLoading.set(false);
      }
    });
  }

  openCreateModal(): void {
    const todayStr = new Date().toISOString().split('T')[0];
    this.isEditMode.set(false);
    this.selectedType.set('expense');

    this.recurringForm.reset({
      ID: null,
      wallet_ID: this.wallets()[0]?.ID || null,
      category_ID: null,
      type: 'expense',
      amount: null,
      note: '',
      frequency: 'monthly',
      start_date: todayStr,
      next_due_date: todayStr,
      end_date: ''
    });
  }

  openEditModal(item: RecurringTransaction): void {
    this.isEditMode.set(true);
    this.selectedType.set(item.type);

    const formattedNextDue = item.next_due_date ? String(item.next_due_date).split('T')[0] : '';
    const formattedEnd = item.end_date ? String(item.end_date).split('T')[0] : '';
    const formattedStart = item.start_date ? String(item.start_date).split('T')[0] : formattedNextDue;

    this.recurringForm.patchValue(
      {
        ID: item.ID,
        wallet_ID: Number(item.wallet_ID),
        category_ID: Number(item.category_ID),
        type: item.type,
        amount: item.amount,
        note: item.note || '',
        frequency: item.frequency,
        start_date: formattedStart,
        next_due_date: formattedNextDue,
        end_date: formattedEnd
      },
      { emitEvent: false }
    );
  }

  onSubmit(): void {
    if (this.recurringForm.invalid) {
      this.recurringForm.markAllAsTouched();
      return;
    }

    const raw = this.recurringForm.value;
    const payload: RecurringTransaction = {
      ...raw,
      wallet_ID: Number(raw.wallet_ID),
      category_ID: Number(raw.category_ID),
      amount: Number(raw.amount),
      note: raw.note?.trim() || null,
      end_date: raw.end_date || null
    };

    if (this.isEditMode()) {
      this.recurringService.update(payload).subscribe({
        next: () => {
          this.showSuccess('Recurring transaction updated successfully!');
          this.loadRecurring();
        },
        error: (err) => {
          this.showError(err.error?.error || 'Error updating recurring transaction.');
        }
      });
    } else {
      this.recurringService.create(payload).subscribe({
        next: () => {
          this.showSuccess('Recurring transaction created successfully!');
          this.loadRecurring();
        },
        error: (err) => {
          this.showError(err.error?.error || 'Error creating recurring transaction.');
        }
      });
    }
  }

  onToggleStatus(item: RecurringTransaction): void {
    if (!item.ID) return;
    const newStatus = !Boolean(item.is_active);

    this.recurringService.toggleStatus(item.ID, newStatus).subscribe({
      next: () => {
        this.showSuccess(newStatus ? 'Recurring transaction resumed!' : 'Recurring transaction paused!');
        this.loadRecurring();
      },
      error: (err) => {
        this.showError(err.error?.error || 'Error changing status.');
      }
    });
  }

  confirmDelete(item: RecurringTransaction): void {
    this.itemToDelete.set(item);
  }

  deleteRecurring(): void {
    const target = this.itemToDelete();
    if (!target?.ID) return;

    this.recurringService.delete(target.ID).subscribe({
      next: () => {
        this.showSuccess('Recurring transaction deleted!');
        this.itemToDelete.set(null);
        this.loadRecurring();
      },
      error: (err) => {
        this.showError(err.error?.error || 'Error deleting recurring transaction.');
        this.itemToDelete.set(null);
      }
    });
  }

  getWalletName(walletId: number): string {
    const w = this.wallets().find((x) => x.ID === walletId);
    return w ? w.name : `#${walletId}`;
  }

  getWalletCurrency(walletId: number): string {
    const w = this.wallets().find((x) => x.ID === walletId);
    return w ? w.currency : 'HUF';
  }

  getCategory(categoryId: number): Category | undefined {
    return this.categories().find((x) => x.ID === categoryId);
  }

  getFrequencyLabel(freq: string): string {
    const map: Record<string, string> = {
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
      yearly: 'Yearly'
    };
    return map[freq] || freq;
  }

  private showSuccess(msg: string): void {
    this.successMessage.set(msg);
    this.errorMessage.set('');
    setTimeout(() => this.successMessage.set(''), 4000);
  }

  private showError(msg: string): void {
    this.errorMessage.set(msg);
    this.successMessage.set('');
    setTimeout(() => this.errorMessage.set(''), 5000);
  }
}

import { Component, DOCUMENT, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { WalletService } from '../../core/services/wallet';
import { Wallet, WalletBalance } from '../../core/models/wallet.model';
import { MessageService } from '../../core/services/message';

type WalletBalanceState =
  | { status: 'loading' }
  | { status: 'loaded'; balance: number }
  | { status: 'error' };

interface BootstrapJs {
  Modal?: {
    getOrCreateInstance(element: Element | null): { hide(): void };
  };
}

@Component({
  selector: 'app-wallets',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './wallets.html',
  styleUrl: './wallets.scss'
})
export class Wallets implements OnInit {
  private fb = inject(FormBuilder);
  private walletService = inject(WalletService);
  private document = inject(DOCUMENT);
  private messageService = inject(MessageService);

  wallets = signal<Wallet[]>([]);
  walletBalanceStates = signal<Record<number, WalletBalanceState>>({});
  walletForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', Validators.maxLength(500)],
    currency: ['HUF', [Validators.required, Validators.pattern(/^[A-Za-z]{3}$/)]],
    opening_balance: [0, [Validators.required, Validators.pattern(/^-?\d+(\.\d{1,2})?$/)]]
  });

  isEditMode = signal(false);
  selectedWalletId = signal<number | null>(null);
  walletToDelete = signal<Wallet | null>(null);
  isLoading = signal(true);
  isSaving = signal(false);
  isDeleting = signal(false);

  ngOnInit(): void {
    this.loadWallets();
  }

  loadWallets(): void {
    this.isLoading.set(true);
    this.walletService.getAll().subscribe({
      next: (data) => {
        this.wallets.set(data);
        this.loadWalletBalances(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.showError(err.error?.error || 'An error occurred while loading wallets.');
        this.isLoading.set(false);
      }
    });
  }

  private loadWalletBalances(wallets: Wallet[]): void {
    const balanceStates: Record<number, WalletBalanceState> = {};
    for (const wallet of wallets) {
      if (wallet.ID != null) {
        balanceStates[wallet.ID] = { status: 'loading' };
      }
    }
    this.walletBalanceStates.set(balanceStates);

    for (const wallet of wallets) {
      const id = wallet.ID;
      if (id == null) continue;

      this.walletService.getWalletBalance(id).subscribe({
        next: (result: WalletBalance) => {
          this.setWalletBalanceState(id, { status: 'loaded', balance: result.balance });
        },
        error: () => {
          this.setWalletBalanceState(id, { status: 'error' });
        }
      });
    }
  }

  private setWalletBalanceState(id: number, state: WalletBalanceState): void {
    this.walletBalanceStates.update((states) => ({ ...states, [id]: state }));
  }

  openCreateModal(): void {
    this.clearMessages();
    this.isEditMode.set(false);
    this.selectedWalletId.set(null);
    this.walletForm.reset({
      name: '',
      description: '',
      currency: 'HUF',
      opening_balance: 0
    });
  }

  openEditModal(wallet: Wallet): void {
    this.clearMessages();
    this.isEditMode.set(true);
    this.selectedWalletId.set(wallet.ID ?? null);
    this.walletForm.patchValue({
      name: wallet.name,
      description: wallet.description?.trim().toUpperCase() === 'NULL' ? '' : wallet.description ?? '',
      currency: wallet.currency,
      opening_balance: wallet.opening_balance
    });
  }

  onSubmit(): void {
    if (this.walletForm.invalid || this.isSaving()) {
      this.walletForm.markAllAsTouched();
      return;
    }

    const description = this.walletForm.controls.description.value?.trim();
    const formData: Wallet = {
      name: this.walletForm.controls.name.value!.trim(),
      ...(this.isEditMode() || description ? { description: description ?? '' } : {}),
      currency: this.walletForm.controls.currency.value!.toUpperCase(),
      opening_balance: Number(this.walletForm.controls.opening_balance.value)
    };
    const editId = this.selectedWalletId();
    if (this.isEditMode() && editId === null) {
      this.showError('This wallet cannot be edited because it has no ID.');
      return;
    }

    this.isSaving.set(true);
    this.clearMessages();
    const request = this.isEditMode() && editId !== null
      ? this.walletService.update(editId, formData)
      : this.walletService.create(formData);

    request.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.closeModal('walletModal');
        this.showSuccess(this.isEditMode() ? 'Wallet successfully updated.' : 'Wallet successfully created.');
        this.loadWallets();
      },
      error: (err) => {
        this.isSaving.set(false);
        this.showError(err.error?.error || 'An error occurred while saving the wallet.');
      }
    });
  }

  confirmDelete(wallet: Wallet): void {
    this.walletToDelete.set(wallet);
  }

  deleteWallet(): void {
    const target = this.walletToDelete();
    if (target?.ID == null || this.isDeleting()) return;

    this.isDeleting.set(true);
    this.clearMessages();
    this.walletService.delete(target.ID).subscribe({
      next: () => {
        this.isDeleting.set(false);
        this.walletToDelete.set(null);
        this.closeModal('deleteWalletModal');
        this.showSuccess('Wallet successfully deleted.');
        this.loadWallets();
      },
      error: (err) => {
        this.isDeleting.set(false);
        this.showError(err.error?.error || 'An error occurred while deleting the wallet.');
      }
    });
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

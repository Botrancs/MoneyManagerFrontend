import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoryService } from '../../core/services/category';
import { Category } from '../../core/models/category.model';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './categories.html',
  styleUrl: './categories.css'
})
export class Categories implements OnInit {
  private fb = inject(FormBuilder);
  private categoryService = inject(CategoryService);

  categories = signal<Category[]>([]);
  incomeCategories = computed(() => this.categories().filter(c => c.type === 'income'));
  expenseCategories = computed(() => this.categories().filter(c => c.type === 'expense'));

  categoryForm!: FormGroup;
  isEditMode = signal(false);
  selectedCategoryId = signal<number | null>(null);
  categoryToDelete = signal<Category | null>(null);

  isLoading = signal(false);
  successMessage = signal('');
  errorMessage = signal('');

  availableIcons: string[] = [
    'bi-cart', 'bi-bag', 'bi-house', 'bi-car-front', 'bi-bus-front',
    'bi-cup-hot', 'bi-utensils', 'bi-heart-pulse', 'bi-controller',
    'bi-film', 'bi-book', 'bi-phone', 'bi-lightning', 'bi-gift',
    'bi-cash-stack', 'bi-wallet2', 'bi-bank', 'bi-graph-up-arrow',
    'bi-briefcase', 'bi-piggy-bank', 'bi-tag', 'bi-star'
  ];

  ngOnInit(): void {
    this.initForm();
    this.loadCategories();
  }

  private initForm(): void {
    this.categoryForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      type: ['expense', Validators.required],
      color: ['#0d6efd', Validators.required],
      icon: ['bi-tag', Validators.required]
    });
  }

  loadCategories(): void {
    this.isLoading.set(true);
    this.categoryService.getAll().subscribe({
      next: (data) => {
        this.categories.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.showError(err.error?.error || 'An error occurred while loading the categories.');
        this.isLoading.set(false);
      }
    });
  }

  openCreateModal(defaultType: 'income' | 'expense' = 'expense'): void {
    this.isEditMode.set(false);
    this.selectedCategoryId.set(null);
    this.categoryForm.reset({
      name: '',
      type: defaultType,
      color: defaultType === 'income' ? '#198754' : '#dc3545',
      icon: 'bi-tag'
    });
  }

  openEditModal(category: Category): void {
    this.isEditMode.set(true);
    this.selectedCategoryId.set(category.ID || null);
    this.categoryForm.patchValue({
      name: category.name,
      type: category.type,
      color: category.color || '#0d6efd',
      icon: category.icon || 'bi-tag'
    });
  }

  selectIcon(icon: string): void {
    this.categoryForm.patchValue({ icon });
  }

  onSubmit(): void {
    if (this.categoryForm.invalid) {
      this.categoryForm.markAllAsTouched();
      return;
    }

    const formData: Category = this.categoryForm.value;
    const editId = this.selectedCategoryId();

    if (this.isEditMode() && editId) {
      this.categoryService.update(editId, formData).subscribe({
        next: () => {
          this.showSuccess('Category successfully modified!');
          this.loadCategories();
        },
        error: (err) => {
          this.showError(err.error?.error || 'An error occurred during the modification.');
        }
      });
    } else {
      this.categoryService.create(formData).subscribe({
        next: () => {
          this.showSuccess('New category successfully created!');
          this.loadCategories();
        },
        error: (err) => {
          this.showError(err.error?.error || 'An error occurred during creation.');
        }
      });
    }
  }

  confirmDelete(category: Category): void {
    this.categoryToDelete.set(category);
  }

  deleteCategory(): void {
    const target = this.categoryToDelete();
    if (!target?.ID) return;

    this.categoryService.delete(target.ID).subscribe({
      next: () => {
        this.showSuccess('Category successfully deleted!');
        this.categoryToDelete.set(null);
        this.loadCategories();
      },
      error: (err) => {
        this.showError(err.error?.error || 'This category cannot be deleted (it is likely already in use).');
        this.categoryToDelete.set(null);
      }
    });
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

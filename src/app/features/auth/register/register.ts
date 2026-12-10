import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth';
import { MessageService } from '../../../core/services/message';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './register.html'
})
export class Register {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private messageService = inject(MessageService);

  isLoading = signal(false);

  registerForm = this.fb.group({
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    confirmPassword: ['', [Validators.required]]
  });

  onSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.messageService.hide();

    const { name, email, password, confirmPassword } = this.registerForm.value;

    this.authService.register({
      name: name!,
      email: email!,
      password: password!,
      confirm: confirmPassword!
    }).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.messageService.show('success', 'Success', 'Successful registration!', 'bi-check-circle-fill');

        setTimeout(() => {
          this.router.navigate(['/login'], { queryParams: { registered: 'true' } });
        }, 1200);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.messageService.show('danger', 'Error', err.error?.error || err.error?.message || 'Error during registration!', 'bi-exclamation-triangle-fill');
      }
    });
  }
}

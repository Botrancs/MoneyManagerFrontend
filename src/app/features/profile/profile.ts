import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProfileService, UserProfile } from '../../core/services/profile';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './profile.html'
})
export class Profile implements OnInit {
  private fb = inject(FormBuilder);
  private profileService = inject(ProfileService);

  userProfile = signal<UserProfile | null>(null);
  isLoading = signal(false);


  profileLoading = signal(false);
  profileSuccess = signal('');
  profileError = signal('');


  passwordLoading = signal(false);
  passwordSuccess = signal('');
  passwordError = signal('');

  profileForm = this.fb.group({
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]]
  });

  passwordForm = this.fb.group({
   oldPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required]],
    confirmNewPassword: ['', [Validators.required]]
  });

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.isLoading.set(true);
    this.profileService.getProfile().subscribe({
      next: (data) => {
        this.userProfile.set(data);
        this.profileForm.patchValue({
          name: data.name,
          email: data.email
        });
        this.isLoading.set(false);
      },
      error: (err) => {
        this.profileError.set(err.error?.error || 'An error occurred while loading the profile information.');
        this.isLoading.set(false);
      }
    });
  }

  onUpdateProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.profileLoading.set(true);
    this.profileSuccess.set('');
    this.profileError.set('');

    const { name, email } = this.profileForm.value;

    this.profileService.updateProfile({ name: name!, email: email! }).subscribe({
      next: (res) => {
        this.profileLoading.set(false);
        this.profileSuccess.set(res.message || 'Profile information has been successfully updated!');
        if (res.user) {
          this.userProfile.update((prev) => (prev ? { ...prev, ...res.user } : res.user));
          localStorage.setItem('mm_user', JSON.stringify(this.userProfile()));
        }
        setTimeout(() => this.profileSuccess.set(''), 4000);
      },
      error: (err) => {
        this.profileLoading.set(false);
        this.profileError.set(err.error?.error || 'An error occurred while editing the profile.');
      }
    });
  }

  onChangePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.passwordLoading.set(true);
    this.passwordSuccess.set('');
    this.passwordError.set('');

    const { oldPassword, newPassword, confirmNewPassword } = this.passwordForm.value;

    this.profileService
      .changePassword({
        oldPassword: oldPassword!,
        newPassword: newPassword!,
        confirmNewPassword: confirmNewPassword!
      })
      .subscribe({
        next: (res) => {
          this.passwordLoading.set(false);
          this.passwordSuccess.set(res.message || 'Password successfully changed!');
          this.passwordForm.reset();
          setTimeout(() => this.passwordSuccess.set(''), 4000);
        },
        error: (err) => {
          this.passwordLoading.set(false);
          this.passwordError.set(err.error?.error || 'An error occurred while changing the password.');
        }
      });
  }
}

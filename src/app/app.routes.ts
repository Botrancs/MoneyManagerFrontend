import { Routes } from '@angular/router';
import { Login } from './features/auth/login/login';
import { Register } from './features/auth/register/register';
import { Categories } from './features/categories/categories';
import { Wallets } from './features/wallets/wallets';
import { authGuard } from './core/guards/auth-guard';
import { Profile } from './features/profile/profile';
import { Calendar } from './features/calendar/calendar';
import { Recurring } from './features/recurring/recurring';
import { Transactions } from './features/transactions/transactions';
import { Dashboard } from './features/dashboard/dashboard';
import { Statistics } from './features/statistics/statistics';

export const routes: Routes = [
  { path: 'login', component: Login },
  { path: 'register', component: Register },
  { path: 'categories', component: Categories, canActivate: [authGuard] },
  { path: 'wallets', component: Wallets, canActivate: [authGuard] },
  { path: 'transactions', component: Transactions, canActivate: [authGuard] },
  { path: 'dashboard', component: Dashboard, canActivate: [authGuard]},
  { path: 'statistics', component: Statistics, canActivate: [authGuard]},
  { path: 'profile', component: Profile, canActivate: [authGuard] },
  { path: 'calendar', component: Calendar, canActivate: [authGuard] },
  { path: 'recurring', component: Recurring, canActivate: [authGuard] },
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' }

];
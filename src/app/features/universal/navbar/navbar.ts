import { Component, ChangeDetectionStrategy, DOCUMENT, inject, Input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface NavItem {
  label: string;
  icon: string;
  path: string;
}

/** Minimal typing for the Bootstrap JS bundle cuz it breaks */
interface BootstrapJs {
  Offcanvas?: {
    getInstance(element: Element | null): { hide(): void } | null;
  };
}

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})

export class Navbar{

  @Input() appTitle:string = '';

  constructor(){}

  protected readonly items: NavItem[] = [
    { label: 'Dashboard Overview',     icon: 'bi-speedometer2',   path: '/dashboard' },
    { label: 'Recurring Transactions', icon: 'bi-clock-history',  path: '/recurring-transactions' },
    { label: 'Transaction History',    icon: 'bi-receipt',        path: '/transactions' },
    { label: 'Account Balances',       icon: 'bi-wallet2',        path: '/wallets' },
    { label: 'Budget Planning',        icon: 'bi-piggy-bank',     path: '/budgets' },
    { label: 'Category Management',    icon: 'bi-tags',           path: '/categories' },
    { label: 'Financial Reports',      icon: 'bi-graph-up-arrow', path: '/reports' },
    { label: 'Settings & Preferences', icon: 'bi-gear-fill',      path: '/settings' },
    { label: 'Calendar', icon: 'bi-calendar-week',      path: '/calendar' },
  ];

  private readonly document = inject(DOCUMENT);

  protected closeDrawer(): void {
    const bootstrap = (globalThis as { bootstrap?: BootstrapJs }).bootstrap;

    bootstrap?.Offcanvas?.getInstance(this.document.getElementById('appSidebar'))?.hide();
  }

}

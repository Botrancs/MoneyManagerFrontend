import { CommonModule } from '@angular/common';
import { Component, signal, ChangeDetectionStrategy, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Header } from './features/universal/header/header';
import { Footer } from './features/universal/footer/footer';
import { Message } from './features/universal/message/message';
import { Navbar } from './features/universal/navbar/navbar';
import { AuthService } from './core/services/auth';
import { Theme } from './core/services/theme';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  imports: [CommonModule, RouterOutlet, Header, Footer, Message, Navbar],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  protected readonly theme = inject(Theme);
  protected readonly title = 'Money Manager';
  protected readonly cmpny = 'Bajai SZC Türr István Technikum';
  protected readonly athr = 'BBL, MZ';
  protected readonly isLoggedIn$ = this.authService.isLoggedIn$;
  protected readonly isAuthPage = signal(this.isAuthUrl(this.router.url));

  constructor() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed()
    ).subscribe(event => this.isAuthPage.set(this.isAuthUrl(event.urlAfterRedirects)));
  }

  private isAuthUrl(url: string): boolean {
    const segments = this.router.parseUrl(url).root.children['primary']?.segments ?? [];
    const path = segments.map(segment => segment.path).join('/');
    return path === 'login' || path === 'register';
  }
}

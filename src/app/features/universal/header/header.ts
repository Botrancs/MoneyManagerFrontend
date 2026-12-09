import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit} from '@angular/core';
import { RouterLink  } from '@angular/router';
import { Theme } from '../../../core/services/theme';
import { AuthService } from '../../../core/services/auth';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  templateUrl: './header.html',
  styleUrl: './header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Header implements OnInit, OnDestroy {
  constructor(
    private auth: AuthService
  ){}

  protected readonly theme = inject(Theme);

  protected onLogout(): void {
    this.auth.logout();
  }
  
  isLoggedIn: boolean = false;
  loggedUser: string = '';

  private userSubscription?: Subscription;

  ngOnInit(): void {
    this.userSubscription = this.auth.currentUser$.subscribe(user => {
      this.isLoggedIn = !!user && this.auth.isLoggedIn();
      this.loggedUser = user?.name ?? '';
    });
  }

  logout(): void {
    this.auth.logout();
  }

  ngOnDestroy(): void {
    this.userSubscription?.unsubscribe();
  }
}

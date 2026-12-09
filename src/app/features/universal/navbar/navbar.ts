import { Component, OnDestroy, OnInit } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class Navbar implements OnInit, OnDestroy {

  constructor(
    private auth: AuthService
  ){}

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

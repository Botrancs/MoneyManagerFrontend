import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Wallet, WalletBalance } from '../models/wallet.model';

@Injectable({
  providedIn: 'root'
})
export class WalletService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/wallets`;

  getAll(): Observable<Wallet[]> {
    return this.http.get<Wallet[]>(this.apiUrl);
  }

  create(wallet: Wallet): Observable<unknown> {
    return this.http.post(this.apiUrl, wallet);
  }

  update(id: number, wallet: Wallet): Observable<unknown> {
    return this.http.put(`${this.apiUrl}/${id}`, wallet);
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  getWalletBalance(id: number): Observable<WalletBalance> {
    return this.http.get<WalletBalance>(`${this.apiUrl}/${id}/balance`);
  }
}

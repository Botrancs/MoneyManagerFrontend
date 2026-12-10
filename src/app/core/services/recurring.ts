import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface RecurringTransaction {
  ID?: number;
  user_ID?: number;
  wallet_ID: number;
  category_ID: number;
  type: 'income' | 'expense';
  amount: number;
  note?: string | null;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  start_date?: string;
  end_date?: string | null;
  next_due_date?: string;
  is_active?: number | boolean;
}

@Injectable({
  providedIn: 'root'
})
export class RecurringService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/recurring`;

  getAll(): Observable<RecurringTransaction[]> {
    return this.http.get<RecurringTransaction[]>(this.apiUrl);
  }

  create(data: RecurringTransaction): Observable<any> {
    return this.http.post(this.apiUrl, data);
  }

  update(data: RecurringTransaction): Observable<any> {
    return this.http.put(this.apiUrl, data);
  }

  toggleStatus(id: number, isActive: boolean): Observable<any> {
    return this.http.patch(`${this.apiUrl}/status`, {
      ID: id,
      is_active: isActive ? 1 : 0
    });
  }

  delete(id: number): Observable<any> {
    return this.http.delete(this.apiUrl, {
      body: { ID: id }
    });
  }
}

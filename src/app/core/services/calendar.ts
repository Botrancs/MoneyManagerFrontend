import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface CalendarTransaction {
  ID: number;
  wallet_ID: number;
  category_ID: number;
  type: 'income' | 'expense';
  amount: number | string;
  note?: string;
  transaction_date: string;
  recurring_transaction_ID?: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class CalendarService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/calendar`;

  getEvents(start: string, end: string): Observable<CalendarTransaction[]> {
    const params = new HttpParams()
      .set('start', start)
      .set('end', end);

    return this.http.get<CalendarTransaction[]>(this.apiUrl, { params });
  }
}

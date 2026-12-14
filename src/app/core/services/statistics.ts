import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BalanceHistoryResponse,
  DimensionStatisticsResponse,
  MonthlyStatisticsResponse,
  StatisticsSummary,
  TopExpense
} from '../models/statistics.model';

@Injectable({
  providedIn: 'root'
})
export class StatisticsService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/statistics`;

  getSummary(): Observable<StatisticsSummary> {
    return this.http.get<StatisticsSummary>(`${this.apiUrl}/summary`);
  }

  getMonthly(): Observable<MonthlyStatisticsResponse> {
    return this.http.get<MonthlyStatisticsResponse>(`${this.apiUrl}/monthly`);
  }

  getCategories(): Observable<DimensionStatisticsResponse> {
    return this.http.get<DimensionStatisticsResponse>(`${this.apiUrl}/categories`);
  }

  getTopExpenses(): Observable<TopExpense[]> {
    return this.http.get<TopExpense[]>(`${this.apiUrl}/top-expenses`);
  }

  getBalanceHistory(): Observable<BalanceHistoryResponse> {
    return this.http.get<BalanceHistoryResponse>(`${this.apiUrl}/balance-history`);
  }
}

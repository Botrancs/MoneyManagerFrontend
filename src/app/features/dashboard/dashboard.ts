import { AfterViewInit, Component, DOCUMENT, ElementRef, OnDestroy, OnInit, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { Observable, catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { Category } from '../../core/models/category.model';
import { MonthlyStatistics, MonthlyStatisticsResponse } from '../../core/models/statistics.model';
import { Transaction } from '../../core/models/transaction.model';
import { Wallet, WalletBalance } from '../../core/models/wallet.model';
import { CategoryService } from '../../core/services/category';
import { StatisticsService } from '../../core/services/statistics';
import { Theme } from '../../core/services/theme';
import { TransactionService } from '../../core/services/transaction';
import { WalletService } from '../../core/services/wallet';

interface DashboardWallet {
  wallet: Wallet & { ID: number };
  balance: number;
}

interface CurrencyBalance {
  currency: string;
  balance: number;
}

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('monthlyChart') private monthlyCanvas?: ElementRef<HTMLCanvasElement>;

  private readonly walletService = inject(WalletService);
  private readonly transactionService = inject(TransactionService);
  private readonly categoryService = inject(CategoryService);
  private readonly statisticsService = inject(StatisticsService);
  private readonly theme = inject(Theme);
  private readonly document = inject(DOCUMENT);

  private chart?: Chart;
  private viewReady = false;
  private dataReady = false;

  readonly isLoading = signal(true);
  readonly loadError = signal('');
  readonly wallets = signal<DashboardWallet[]>([]);
  readonly transactions = signal<Transaction[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly monthlyStatistics = signal<MonthlyStatistics[]>([]);
  readonly selectedWallet = signal<DashboardWallet | null>(null);

  readonly recentTransactions = computed(() =>
    this.transactions()
      .slice()
      .sort((left, right) =>
        this.getDateOnly(right.transaction_date).localeCompare(this.getDateOnly(left.transaction_date))
        || right.ID - left.ID
      )
      .slice(0, 10)
  );

  readonly chartMonths = computed(() => {
    const valuesByMonth = new Map(this.monthlyStatistics().map((item) => [item.month, item]));
    const current = new Date();
    current.setDate(1);
    current.setMonth(current.getMonth() - 5);

    return Array.from({ length: 6 }, () => {
      const month = this.toMonthKey(current.getFullYear(), current.getMonth());
      const values = valuesByMonth.get(month);
      current.setMonth(current.getMonth() + 1);
      return {
        month,
        label: this.formatMonth(month),
        income: Number(values?.income ?? 0),
        expenses: Number(values?.expenses ?? 0)
      };
    });
  });

  readonly currentMonthStatistics = computed(() => {
    const currentMonth = this.toMonthKey(new Date().getFullYear(), new Date().getMonth());
    return this.monthlyStatistics().find((item) => item.month === currentMonth)
      ?? { month: currentMonth, income: 0, expenses: 0, difference: 0 };
  });

  readonly totalBalanceByCurrency = computed(() => {
    const balances = new Map<string, number>();
    for (const item of this.wallets()) {
      const currency = item.wallet.currency.toUpperCase();
      balances.set(currency, (balances.get(currency) ?? 0) + item.balance);
    }
    return [...balances.entries()].map(([currency, balance]) => ({ currency, balance }));
  });

  constructor() {
    effect(() => {
      this.theme.mode();
      this.chartMonths();
      if (this.viewReady && this.dataReady) this.renderMonthlyChart();
    });
  }

  ngOnInit(): void {
    this.loadDashboard();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    if (this.dataReady) this.renderMonthlyChart();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  loadDashboard(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    forkJoin({
      wallets: this.walletService.getAll(),
      transactions: this.transactionService.getAll(),
      categories: this.categoryService.getAll(),
      monthly: this.emptyWhenNoTransactions(this.statisticsService.getMonthly())
    }).pipe(
      switchMap((data) => {
        const walletsWithIds = data.wallets.filter(
          (wallet): wallet is Wallet & { ID: number } => wallet.ID != null
        );
        const balanceRequests = walletsWithIds.map((wallet) => this.walletService.getWalletBalance(wallet.ID));
        const balances$ = balanceRequests.length > 0
          ? forkJoin(balanceRequests)
          : of([] as WalletBalance[]);

        return balances$.pipe(
          map((balances) => ({
            ...data,
            wallets: walletsWithIds.map((wallet, index) => ({
              wallet,
              balance: Number(balances[index].balance)
            }))
          }))
        );
      })
    ).subscribe({
      next: (data) => {
        this.wallets.set(data.wallets);
        this.transactions.set(data.transactions);
        this.categories.set(data.categories);
        this.monthlyStatistics.set(this.normalizeMonthly(data.monthly));
        this.dataReady = true;
        this.isLoading.set(false);
        if (this.viewReady) this.renderMonthlyChart();
      },
      error: (error: HttpErrorResponse) => {
        this.loadError.set(error.error?.error || 'An error occurred while loading the dashboard.');
        this.isLoading.set(false);
      }
    });
  }

  openWalletDetails(wallet: DashboardWallet): void {
    this.selectedWallet.set(wallet);
  }

  getWalletName(walletId: number): string {
    return this.wallets().find((item) => item.wallet.ID === Number(walletId))?.wallet.name
      ?? `Wallet #${walletId}`;
  }

  getWalletCurrency(walletId: number): string {
    return this.wallets().find((item) => item.wallet.ID === Number(walletId))?.wallet.currency ?? '';
  }

  getCategory(categoryId: number): Category | undefined {
    return this.categories().find((category) => Number(category.ID) === Number(categoryId));
  }

  getCategoryName(categoryId: number): string {
    return this.getCategory(categoryId)?.name ?? `Category #${categoryId}`;
  }

  getDateOnly(date: string): string {
    return date.split(/[T ]/)[0];
  }

  getDisplayAmount(amount: number | string): number {
    return Math.abs(Number(amount));
  }

  getDisplayNote(note?: string | null): string {
    const value = note?.trim() ?? '';
    return value.toUpperCase() === 'NULL' ? '' : value;
  }

  getWalletDescription(wallet: Wallet): string {
    const description = wallet.description?.trim() ?? '';
    return description.toUpperCase() === 'NULL' ? '' : description;
  }

  private emptyWhenNoTransactions(
    request: Observable<MonthlyStatisticsResponse>
  ): Observable<MonthlyStatisticsResponse> {
    return request.pipe(catchError((error: HttpErrorResponse) => {
      const message = error.error?.error;
      if (
        error.status === 404
        && (message === 'Transactions not found!' || message === 'No wallets found tied to user!')
      ) {
        return of([]);
      }
      return throwError(() => error);
    }));
  }

  private normalizeMonthly(response: MonthlyStatisticsResponse): MonthlyStatistics[] {
    return response
      .flatMap((record) => Object.entries(record).map(([month, values]) => ({ month, ...values })))
      .sort((left, right) => left.month.localeCompare(right.month));
  }

  private toMonthKey(year: number, month: number): string {
    return `${year}/${String(month + 1).padStart(2, '0')}`;
  }

  private formatMonth(month: string): string {
    const [year, monthNumber] = month.split('/').map(Number);
    return new Intl.DateTimeFormat(undefined, { month: 'short', year: '2-digit' })
      .format(new Date(year, monthNumber - 1, 1));
  }

  private renderMonthlyChart(): void {
    if (!this.monthlyCanvas) return;
    this.chart?.destroy();

    const view = this.document.defaultView;
    const cssColor = (name: string, fallback: string): string =>
      view?.getComputedStyle(this.document.documentElement).getPropertyValue(name).trim() || fallback;
    const text = cssColor('--bs-body-color', '#212529');
    const grid = cssColor('--bs-border-color', 'rgba(0, 0, 0, 0.1)');
    const months = this.chartMonths();

    const config: ChartConfiguration<'bar'> = {
      type: 'bar',
      data: {
        labels: months.map((month) => month.label),
        datasets: [
          {
            label: 'Income',
            data: months.map((month) => month.income),
            backgroundColor: cssColor('--bs-success', '#198754'),
            borderRadius: 4,
            maxBarThickness: 28
          },
          {
            label: 'Expenses',
            data: months.map((month) => month.expenses),
            backgroundColor: cssColor('--bs-danger', '#dc3545'),
            borderRadius: 4,
            maxBarThickness: 28
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: text, usePointStyle: true, padding: 16 }
          },
          tooltip: {
            backgroundColor: cssColor('--bs-body-bg', '#ffffff'),
            titleColor: text,
            bodyColor: text,
            borderColor: grid,
            borderWidth: 1
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: text, maxRotation: 45, minRotation: 0 }
          },
          y: {
            beginAtZero: true,
            grid: { color: grid },
            ticks: { color: text }
          }
        }
      }
    };

    this.chart = new Chart(this.monthlyCanvas.nativeElement, config);
  }
}

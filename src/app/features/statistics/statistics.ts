import { AfterViewInit, Component, DOCUMENT, ElementRef, OnDestroy, OnInit, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Chart, ChartConfiguration, ChartDataset, ChartOptions, registerables } from 'chart.js';
import { Observable, catchError, forkJoin, of, throwError } from 'rxjs';
import { Category } from '../../core/models/category.model';
import {
  BalanceHistoryPoint,
  BalanceHistoryResponse,
  DimensionStatistics,
  DimensionStatisticsResponse,
  MonthlyStatistics,
  MonthlyStatisticsResponse,
  StatisticsSummary,
  TopExpense
} from '../../core/models/statistics.model';
import { Wallet } from '../../core/models/wallet.model';
import { CategoryService } from '../../core/services/category';
import { MessageService } from '../../core/services/message';
import { StatisticsService } from '../../core/services/statistics';
import { Theme } from '../../core/services/theme';
import { WalletService } from '../../core/services/wallet';

type TimeRange = 'all' | '3' | '6' | '12';

interface BalanceSeries {
  name: string;
  points: BalanceHistoryPoint[];
}

interface ChartColors {
  text: string;
  grid: string;
  surface: string;
  primary: string;
  success: string;
  danger: string;
  palette: string[];
}

const EMPTY_SUMMARY: StatisticsSummary = { expenses: 0, income: 0, difference: 0 };

Chart.register(...registerables);

@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './statistics.html',
  styleUrl: './statistics.scss'
})
export class Statistics implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('monthlyChart') private monthlyCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('expenseCategoryChart') private expenseCategoryCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('incomeCategoryChart') private incomeCategoryCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('balanceHistoryChart') private balanceHistoryCanvas?: ElementRef<HTMLCanvasElement>;

  private statisticsService = inject(StatisticsService);
  private walletService = inject(WalletService);
  private categoryService = inject(CategoryService);
  private messageService = inject(MessageService);
  private theme = inject(Theme);
  private document = inject(DOCUMENT);
  private charts = new Map<string, Chart>();
  private viewReady = false;
  private dataReady = false;

  readonly timeRangeOptions: Array<{ value: TimeRange; label: string }> = [
    { value: 'all', label: 'All time' },
    { value: '3', label: 'Last 3 months' },
    { value: '6', label: 'Last 6 months' },
    { value: '12', label: 'Last 12 months' }
  ];

  isLoading = signal(true);
  loadError = signal('');
  timeRange = signal<TimeRange>('all');
  selectedWalletId = signal('');
  selectedCategoryId = signal('');
  summary = signal<StatisticsSummary>(EMPTY_SUMMARY);
  monthlyStatistics = signal<MonthlyStatistics[]>([]);
  categoryStatistics = signal<DimensionStatistics[]>([]);
  topExpenses = signal<TopExpense[]>([]);
  balanceHistory = signal<BalanceSeries[]>([]);
  wallets = signal<Wallet[]>([]);
  categories = signal<Category[]>([]);

  availableWallets = computed(() => this.wallets().filter((wallet) => wallet.ID != null));

  visibleMonths = computed(() => {
    const monthlyByKey = new Map(this.monthlyStatistics().map((item) => [item.month, item]));
    const keys = this.monthKeysForRange();
    return keys.map((month) => monthlyByKey.get(month) ?? { month, expenses: 0, income: 0, difference: 0 });
  });

  displayedSummary = computed(() => {
    if (this.timeRange() === 'all') return this.summary();
    const values = this.visibleMonths();
    const income = values.reduce((total, item) => total + Number(item.income), 0);
    const expenses = values.reduce((total, item) => total + Number(item.expenses), 0);
    return { income, expenses, difference: income - expenses };
  });

  filteredCategoryStatistics = computed(() => {
    const selectedId = this.selectedCategoryId();
    return this.categoryStatistics().filter((item) => !selectedId || String(item.id) === selectedId);
  });

  expenseCategoryData = computed(() =>
    this.filteredCategoryStatistics().filter((item) => Number(item.expense) > 0)
  );

  incomeCategoryData = computed(() =>
    this.filteredCategoryStatistics().filter((item) => Number(item.income) > 0)
  );

  expenseCategoryTotal = computed(() =>
    this.expenseCategoryData().reduce((total, item) => total + Number(item.expense), 0)
  );

  incomeCategoryTotal = computed(() =>
    this.incomeCategoryData().reduce((total, item) => total + Number(item.income), 0)
  );

  selectedWalletHasHistory = computed(() => {
    const walletId = this.selectedWalletId();
    const walletName = this.availableWallets().find((wallet) => String(wallet.ID) === walletId)?.name;
    return !!walletName && this.balanceHistory().some((series) => series.name === walletName);
  });

  constructor() {
    effect(() => {
      this.theme.mode();
      this.timeRange();
      this.selectedWalletId();
      this.selectedCategoryId();
      this.monthlyStatistics();
      this.categoryStatistics();
      this.balanceHistory();
      this.availableWallets();
      if (this.viewReady && this.dataReady) this.renderCharts();
    });
  }

  ngOnInit(): void {
    this.loadStatistics();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    if (this.dataReady) this.renderCharts();
  }

  ngOnDestroy(): void {
    this.destroyCharts();
  }

  loadStatistics(): void {
    this.isLoading.set(true);
    this.loadError.set('');
    forkJoin({
      summary: this.emptyWhenNoData(this.statisticsService.getSummary(), EMPTY_SUMMARY),
      monthly: this.emptyWhenNoData(this.statisticsService.getMonthly(), []),
      categories: this.emptyWhenNoData(this.statisticsService.getCategories(), []),
      topExpenses: this.emptyWhenNoData(this.statisticsService.getTopExpenses(), []),
      balanceHistory: this.emptyWhenNoData(this.statisticsService.getBalanceHistory(), []),
      walletNames: this.walletService.getAll(),
      categoryNames: this.categoryService.getAll()
    }).subscribe({
      next: (result) => {
        this.summary.set(result.summary);
        this.monthlyStatistics.set(this.normalizeMonthly(result.monthly));
        this.categoryStatistics.set(this.normalizeDimensions(result.categories));
        this.topExpenses.set(result.topExpenses);
        this.balanceHistory.set(this.normalizeBalanceHistory(result.balanceHistory));
        this.wallets.set(result.walletNames);
        this.categories.set(result.categoryNames);
        const firstWallet = result.walletNames.find((wallet) => wallet.ID != null);
        this.selectedWalletId.set(firstWallet ? String(firstWallet.ID) : '');
        this.dataReady = true;
        this.isLoading.set(false);
        if (this.viewReady) this.renderCharts();
      },
      error: (error: HttpErrorResponse) => {
        const message = error.error?.error || 'An error occurred while loading statistics.';
        this.loadError.set(message);
        this.messageService.show(
          'danger',
          'Statistics unavailable',
          message,
          'bi-exclamation-triangle-fill'
        );
        this.isLoading.set(false);
      }
    });
  }

  onTimeRangeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as TimeRange;
    if (this.timeRangeOptions.some((option) => option.value === value)) this.timeRange.set(value);
  }

  onWalletChange(event: Event): void {
    this.selectedWalletId.set((event.target as HTMLSelectElement).value);
  }

  onCategoryChange(event: Event): void {
    this.selectedCategoryId.set((event.target as HTMLSelectElement).value);
  }

  getWalletName(walletId: number): string {
    return this.wallets().find((wallet) => Number(wallet.ID) === Number(walletId))?.name ?? `Wallet #${walletId}`;
  }

  getCategoryName(categoryId: number): string {
    return this.categories().find((category) => Number(category.ID) === Number(categoryId))?.name ?? `Category #${categoryId}`;
  }

  private getCategoryColor(categoryId: number, palette: string[]): string {
    return this.categories().find((category) => Number(category.ID) === Number(categoryId))?.color
      || palette[categoryId % palette.length];
  }

  getTopExpense(): TopExpense | null {
    return this.topExpenses()[0] ?? null;
  }

  getDateLabel(date: string): string {
    const [year, month, day] = date.split(/[T -]/).map(Number);
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(year, month - 1, day));
  }

  getMonthlyChartMinWidth(): number {
    return Math.max(24, this.visibleMonths().length * 4);
  }

  getMonthStart(range: TimeRange): string | null {
    if (range === 'all') return null;
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - Number(range) + 1);
    return this.toMonthKey(date.getFullYear(), date.getMonth());
  }

  private emptyWhenNoData<T>(request: Observable<T>, emptyValue: T): Observable<T> {
    return request.pipe(catchError((error: HttpErrorResponse) => {
      const message = error.error?.error;
      if (
        error.status === 404
        && (message === 'Transactions not found!' || message === 'No wallets found tied to user!')
      ) {
        return of(emptyValue);
      }
      return throwError(() => error);
    }));
  }

  private normalizeMonthly(response: MonthlyStatisticsResponse): MonthlyStatistics[] {
    return response
      .flatMap((record) => Object.entries(record).map(([month, values]) => ({ month, ...values })))
      .sort((left, right) => left.month.localeCompare(right.month));
  }

  private normalizeDimensions(response: DimensionStatisticsResponse): DimensionStatistics[] {
    return response
      .flatMap((record) => Object.entries(record).map(([id, values]) => ({ id: Number(id), ...values })))
      .sort((left, right) => left.id - right.id);
  }

  private normalizeBalanceHistory(response: BalanceHistoryResponse): BalanceSeries[] {
    return response.flatMap((record) =>
      Object.entries(record).map(([name, points]) => ({
        name,
        points: [...points].sort((left, right) => left.date.localeCompare(right.date))
      }))
    );
  }

  private monthKeysForRange(): string[] {
    const range = this.timeRange();
    const now = new Date();
    const currentMonth = this.toMonthKey(now.getFullYear(), now.getMonth());
    const startMonth = this.getMonthStart(range);

    if (startMonth) {
      const keys: string[] = [];
      const start = new Date(Number(startMonth.slice(0, 4)), Number(startMonth.slice(5, 7)) - 1, 1);
      for (let date = start; this.toMonthKey(date.getFullYear(), date.getMonth()) <= currentMonth; date.setMonth(date.getMonth() + 1)) {
        keys.push(this.toMonthKey(date.getFullYear(), date.getMonth()));
      }
      return keys;
    }

    const months = this.monthlyStatistics().map((item) => item.month);
    if (months.length === 0) return [];
    const endMonth = months.reduce((latest, month) => month > latest ? month : latest, currentMonth);
    const start = new Date(Number(months[0].slice(0, 4)), Number(months[0].slice(5, 7)) - 1, 1);
    const keys: string[] = [];
    for (let date = start; this.toMonthKey(date.getFullYear(), date.getMonth()) <= endMonth; date.setMonth(date.getMonth() + 1)) {
      keys.push(this.toMonthKey(date.getFullYear(), date.getMonth()));
    }
    return keys;
  }

  private toMonthKey(year: number, month: number): string {
    return `${year}/${String(month + 1).padStart(2, '0')}`;
  }

  private renderCharts(): void {
    if (!this.monthlyCanvas || !this.expenseCategoryCanvas || !this.incomeCategoryCanvas || !this.balanceHistoryCanvas) return;

    this.destroyCharts();
    this.renderMonthlyChart();
    this.renderCategoryCharts();
    this.renderBalanceHistoryChart();
  }

  private renderMonthlyChart(): void {
    const rows = this.visibleMonths();
    const colors = this.chartColors();
    this.charts.set('monthly', new Chart(this.monthlyCanvas!.nativeElement, this.monthlyBarConfig(
      rows.map((item) => this.formatMonth(item.month)),
      [
        {
          label: 'Income',
          data: rows.map((item) => Number(item.income)),
          backgroundColor: colors.success,
          borderRadius: 4,
          maxBarThickness: 32
        },
        {
          label: 'Expenses',
          data: rows.map((item) => Number(item.expenses)),
          backgroundColor: colors.danger,
          borderRadius: 4,
          maxBarThickness: 32
        }
      ]
    )));
  }

  private renderCategoryCharts(): void {
    const items = this.filteredCategoryStatistics();
    const colors = this.chartColors();
    const expenses = items.filter((item) => Number(item.expense) > 0);
    const income = items.filter((item) => Number(item.income) > 0);

    this.charts.set('expenseCategories', new Chart(this.expenseCategoryCanvas!.nativeElement, this.pieConfig(
      'doughnut',
      expenses.map((item) => this.getCategoryName(item.id)),
      expenses.map((item) => Number(item.expense)),
      expenses.map((item) => this.getCategoryColor(item.id, colors.palette)),
      colors
    )));
    this.charts.set('incomeCategories', new Chart(this.incomeCategoryCanvas!.nativeElement, this.pieConfig(
      'pie',
      income.map((item) => this.getCategoryName(item.id)),
      income.map((item) => Number(item.income)),
      income.map((item) => this.getCategoryColor(item.id, colors.palette)),
      colors
    )));
  }

  private pieConfig(
    type: 'doughnut' | 'pie',
    labels: string[],
    values: number[],
    categoryColors: string[],
    colors: ChartColors
  ): ChartConfiguration<'doughnut' | 'pie'> {
    return {
      type,
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: categoryColors,
          borderColor: colors.surface,
          borderWidth: 2,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: type === 'doughnut' ? '62%' : 0,
        plugins: {
          ...this.chartPlugins(colors),
          tooltip: {
            backgroundColor: colors.surface,
            titleColor: colors.text,
            bodyColor: colors.text,
            borderColor: colors.grid,
            borderWidth: 1,
            callbacks: {
              label: (context) => `${context.label}: ${this.formatAmount(Number(context.parsed))}`
            }
          }
        }
      }
    };
  }

  private renderBalanceHistoryChart(): void {
    const colors = this.chartColors();
    const keys = this.balanceMonthKeys();
    const selectedId = this.selectedWalletId();
    const selectedWalletName = this.wallets().find((wallet) => String(wallet.ID) === selectedId)?.name;
    const series = this.balanceHistory().find((item) => item.name === selectedWalletName);
    const datasets: ChartDataset<'line'>[] = series ? [{
      label: '',
      data: this.balanceValuesForMonths(series.points, keys),
      borderColor: colors.primary,
      backgroundColor: colors.primary,
      tension: 0.25,
      pointRadius: 2,
      pointHoverRadius: 5,
      fill: false
    }] : [];

    this.charts.set('balanceHistory', new Chart(this.balanceHistoryCanvas!.nativeElement, {
      type: 'line',
      data: { labels: keys.map((month) => this.formatMonth(month)), datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          ...this.chartPlugins(colors),
          legend: { display: false },
          tooltip: {
            backgroundColor: colors.surface,
            titleColor: colors.text,
            bodyColor: colors.text,
            borderColor: colors.grid,
            borderWidth: 1,
            callbacks: { label: (context) => this.formatAmount(Number(context.parsed.y)) }
          }
        },
        scales: {
          x: {
            display: keys.length > 0,
            grid: { color: colors.grid },
            ticks: { color: colors.text, maxTicksLimit: 12 }
          },
          y: {
            display: keys.length > 0,
            grid: { color: colors.grid },
            ticks: { color: colors.text }
          }
        }
      }
    }));
  }

  private balanceMonthKeys(): string[] {
    const range = this.timeRange();
    const current = new Date();
    const currentMonth = this.toMonthKey(current.getFullYear(), current.getMonth());
    const allDates = this.balanceHistory().flatMap((series) => series.points.map((point) => point.date));
    const latestPointMonth = allDates.length > 0 ? allDates.sort().at(-1)!.slice(0, 7).replace('-', '/') : currentMonth;
    const endMonth = range === 'all' && latestPointMonth > currentMonth ? latestPointMonth : currentMonth;
    let startMonth = this.getMonthStart(range);

    if (!startMonth) {
      if (allDates.length === 0) return [];
      const firstDate = allDates.sort()[0];
      startMonth = firstDate.slice(0, 7).replace('-', '/');
    }

    const start = new Date(Number(startMonth.slice(0, 4)), Number(startMonth.slice(5, 7)) - 1, 1);
    const keys: string[] = [];
    for (let date = start; this.toMonthKey(date.getFullYear(), date.getMonth()) <= endMonth; date.setMonth(date.getMonth() + 1)) {
      keys.push(this.toMonthKey(date.getFullYear(), date.getMonth()));
    }
    return keys;
  }

  private balanceValuesForMonths(points: BalanceHistoryPoint[], months: string[]): Array<number | null> {
    let pointIndex = 0;
    let currentBalance: number | null = null;
    return months.map((month) => {
      const monthEnd = `${month.replace('/', '-')}-31`;
      while (pointIndex < points.length && points[pointIndex].date <= monthEnd) {
        currentBalance = Number(points[pointIndex].balance);
        pointIndex++;
      }
      return currentBalance;
    });
  }

  private monthlyBarConfig(
    labels: string[],
    datasets: ChartDataset<'bar'>[]
  ): ChartConfiguration<'bar'> {
    const colors = this.chartColors();
    return {
      type: 'bar',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'x',
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          ...this.chartPlugins(colors),
          tooltip: {
            backgroundColor: colors.surface,
            titleColor: colors.text,
            bodyColor: colors.text,
            borderColor: colors.grid,
            borderWidth: 1,
            callbacks: {
              label: (context) => `${context.dataset.label}: ${this.formatAmount(Number(context.parsed.y))}`
            }
          }
        },
        scales: {
          x: {
            display: labels.length > 0,
            grid: { display: false },
            ticks: { color: colors.text, maxRotation: 45, minRotation: 0 }
          },
          y: {
            display: labels.length > 0,
            beginAtZero: true,
            grid: { color: colors.grid },
            ticks: { color: colors.text }
          }
        }
      }
    };
  }

  private chartPlugins(colors: ChartColors): ChartOptions['plugins'] {
    return {
      legend: { position: 'bottom', labels: { color: colors.text, usePointStyle: true, padding: 16 } },
      tooltip: {
        backgroundColor: colors.surface,
        titleColor: colors.text,
        bodyColor: colors.text,
        borderColor: colors.grid,
        borderWidth: 1
      }
    };
  }

  private chartColors(): ChartColors {
    return {
      text: this.cssVariable('--bs-body-color', '#212529'),
      grid: this.cssVariable('--bs-border-color', 'rgba(0, 0, 0, 0.1)'),
      surface: this.cssVariable('--bs-body-bg', '#ffffff'),
      primary: this.cssVariable('--bs-primary', '#0d6efd'),
      success: this.cssVariable('--bs-success', '#198754'),
      danger: this.cssVariable('--bs-danger', '#dc3545'),
      palette: [
        this.cssVariable('--bs-primary', '#0d6efd'),
        this.cssVariable('--bs-success', '#198754'),
        this.cssVariable('--bs-info', '#0dcaf0'),
        this.cssVariable('--bs-warning', '#ffc107'),
        this.cssVariable('--bs-danger', '#dc3545'),
        this.cssVariable('--bs-secondary', '#6c757d')
      ]
    };
  }

  private cssVariable(name: string, fallback: string): string {
    const view = this.document.defaultView;
    return view?.getComputedStyle(this.document.documentElement).getPropertyValue(name).trim() || fallback;
  }

  private formatMonth(month: string): string {
    const [year, monthNumber] = month.split(/[/-]/).map(Number);
    return new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(new Date(year, monthNumber - 1, 1));
  }

  private formatAmount(amount: number): string {
    return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
  }

  private destroyCharts(): void {
    this.charts.forEach((chart) => chart.destroy());
    this.charts.clear();
  }
}

import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FullCalendarModule } from '@fullcalendar/angular';
import { CalendarOptions, DatesSetArg, EventClickArg, EventInput } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { CalendarService, CalendarTransaction } from '../../core/services/calendar';
import { MessageService } from '../../core/services/message';

declare var bootstrap: any;

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [CommonModule, FullCalendarModule],
  templateUrl: './calendar.html',
  styleUrl: './calendar.css'
})
export class Calendar {
  private calendarService = inject(CalendarService);
  private messageService = inject(MessageService);

  @ViewChild('eventDetailModal') eventDetailModal!: ElementRef;

  isLoading = signal(false);
  selectedTransaction = signal<CalendarTransaction | null>(null);

  calendarOptions = signal<CalendarOptions>({
    plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
    initialView: 'dayGridMonth',
    firstDay: 1, 
    height: 'auto',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek'
    },
    buttonText: {
      today: 'Ma',
      month: 'Hónap',
      week: 'Hét'
    },
    events: [],
    datesSet: (dateInfo: DatesSetArg) => this.onDatesSet(dateInfo),
    eventClick: (clickInfo: EventClickArg) => this.onEventClick(clickInfo)
  });

  onDatesSet(dateInfo: DatesSetArg): void {
    const start = dateInfo.startStr.split('T')[0];
    const end = dateInfo.endStr.split('T')[0];

    this.loadEvents(start, end);
  }

  loadEvents(start: string, end: string): void {
    this.isLoading.set(true);
    this.messageService.hide();

    this.calendarService.getEvents(start, end).subscribe({
      next: (transactions) => {
        const mappedEvents: EventInput[] = transactions.map((tx) => {
          const isIncome = tx.type === 'income';
          const formattedAmount = Number(tx.amount).toLocaleString('hu-HU');
          const sign = isIncome ? '+' : '-';
          const label = tx.note ? ` (${tx.note})` : '';

          return {
            id: String(tx.ID),
            title: `${sign}${formattedAmount} Ft${label}`,
            start: tx.transaction_date.split('T')[0],
            allDay: true,
            backgroundColor: isIncome ? '#198754' : '#dc3545',
            borderColor: isIncome ? '#198754' : '#dc3545',
            textColor: '#ffffff',
            extendedProps: {
              transaction: tx
            }
          };
        });

        this.calendarOptions.update((opts) => ({
          ...opts,
          events: mappedEvents
        }));

        this.isLoading.set(false);
      },
      error: (err) => {
        this.messageService.show(
          'danger',
          'Error',
          err.error?.error || 'An error occurred while loading the calendar events.',
          'bi-exclamation-triangle-fill'
        );
        this.isLoading.set(false);
      }
    });
  }

  onEventClick(clickInfo: EventClickArg): void {
    const tx: CalendarTransaction | undefined = clickInfo.event.extendedProps['transaction'];
    if (tx) {
      this.selectedTransaction.set(tx);
      const modalInstance = new bootstrap.Modal(this.eventDetailModal.nativeElement);
      modalInstance.show();
    }
  }
}

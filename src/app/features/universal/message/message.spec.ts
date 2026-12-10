import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from '../../../core/services/message';
import { afterEach, vi } from 'vitest';

import { Message } from './message';

describe('Message', () => {
  let component: Message;
  let fixture: ComponentFixture<Message>;

  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Message],
    }).compileComponents();

    fixture = TestBed.createComponent(Message);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display and dismiss messages from the shared service', () => {
    const messageService = TestBed.inject(MessageService);
    messageService.show('success', 'Success', 'Wallet saved.', 'bi-check-circle-fill');
    messageService.show('danger', 'Error', 'Wallet failed.');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Wallet saved.');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.toast')).toHaveLength(2);

    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.toast')).toHaveLength(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Wallet failed.');
  });

  it('should automatically dismiss messages after three seconds', () => {
    vi.useFakeTimers();
    const messageService = TestBed.inject(MessageService);
    messageService.show('success', 'Success', 'Wallet saved.');
    fixture.detectChanges();

    vi.advanceTimersByTime(2999);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.toast')).toHaveLength(1);

    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.toast')).toHaveLength(0);
  });
});

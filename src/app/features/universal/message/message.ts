import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { Msg } from '../../../core/models/message.model';
import { MessageService } from '../../../core/services/message';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-message',
  imports: [],
  templateUrl: './message.html',
  styleUrl: './message.scss',
})

export class Message implements OnInit, OnDestroy{
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  private sub?: Subscription;

  message: Msg | null = null;

  ngOnInit(): void{
    this.sub = this.messageService.message$.subscribe(msg => {
      this.message = msg;
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}

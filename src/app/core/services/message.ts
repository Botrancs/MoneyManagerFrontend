import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Msg } from '../models/message.model';

@Injectable({
  providedIn: 'root',
})

export class MessageService {

  private messageSubject = new BehaviorSubject<Msg[]>([]);
  private nextId = 0;
  private timeoutIds = new Map<number, ReturnType<typeof setTimeout>>();

  message$ = this.messageSubject.asObservable();

  show(type: Msg['type'], title: string, message: string, icon?: string): void {
    const id = this.nextId++;
    this.messageSubject.next([...this.messageSubject.value, {id, type, title, message, icon}]);
    this.timeoutIds.set(id, setTimeout(() => this.hide(id), 3000));
  }

  hide(id?: number): void {
    if (id === undefined) {
      this.timeoutIds.forEach(timeoutId => clearTimeout(timeoutId));
      this.timeoutIds.clear();
      this.messageSubject.next([]);
      return;
    }

    const timeoutId = this.timeoutIds.get(id);
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
      this.timeoutIds.delete(id);
    }
    this.messageSubject.next(this.messageSubject.value.filter(message => message.id !== id));
  }
}

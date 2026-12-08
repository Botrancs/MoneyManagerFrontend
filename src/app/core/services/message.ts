import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Msg } from '../models/message.model';

@Injectable({
  providedIn: 'root',
})

export class MessageService {

  private messageSubject = new BehaviorSubject<Msg | null>(null);

  message$ = this.messageSubject.asObservable();

  show(type: Msg['type'], title: string, message: string, icon?: string){
    this.messageSubject.next({type, title, message, icon});
    setTimeout(()=> this.hide(), 3000);
  }

  private hide(){
    this.messageSubject.next(null);
  }
}

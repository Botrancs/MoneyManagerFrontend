import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from './features/universal/header/header';
import { Footer } from './features/universal/footer/footer';
import { Message } from './features/universal/message/message';
import { Navbar } from './features/universal/navbar/navbar';

@Component({
  imports: [RouterOutlet, Header, Footer, Message, Navbar],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly title = 'Money Manager';
  protected readonly cmpny = 'Bajai SZC Türr István Technikum';
  protected readonly athr = 'BBL, MZ';
}

import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from './features/header/header';
import { Footer } from './features/footer/footer';
import { Message } from './features/message/message';
import { Navbar } from './features/navbar/navbar';

@Component({
  imports: [RouterOutlet, Header, Footer, Message, Navbar],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('Money Manager');
  protected readonly cmpny = 'Bajai SZC Türr István Technikum';
  protected readonly athr = 'BBL, MZ';
}

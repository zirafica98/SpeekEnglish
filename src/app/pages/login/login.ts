import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { IconComponent, LogoComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, IconComponent, LogoComponent],
  template: `
    <div class="auth-page">
      <div class="auth-card">
        <div class="auth-hero">
          <app-logo [size]="72" [text]="false" />
          <span class="logo-text">Speek<b>English</b></span>
          <p>Vežbaj engleski pričajući,<br>10 minuta dnevno.</p>
        </div>
        @if (sentTo()) {
          <div class="card stack auth-sent">
            <div class="big-emoji">📬</div>
            <h2>Proveri email</h2>
            <p>Poslali smo link za prijavu na <b>{{ sentTo() }}</b>. Otvori ga na <b>ovom uređaju</b>.</p>
            <p class="muted small">Ne vidiš ga? Pogledaj i folder „Spam“ ili „Promocije“.</p>
            <button class="btn btn-ghost btn-block" (click)="sentTo.set('')">Drugi email</button>
          </div>
        } @else {
          <button class="btn btn-google btn-lg btn-block" [disabled]="busy()" (click)="google()">
            <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Nastavi sa Google nalogom
          </button>
          <div class="or">ili</div>
          <form class="stack" (ngSubmit)="email()">
            <input type="email" name="email" required autocomplete="email" inputmode="email" placeholder="Tvoj email" aria-label="Email adresa" [ngModel]="emailAddr()" (ngModelChange)="emailAddr.set($event)" />
            <button class="btn btn-primary btn-lg btn-block" type="submit" [disabled]="busy()">{{ busy() ? 'Šaljem…' : 'Pošalji mi link za prijavu' }}</button>
          </form>
          <p class="muted small center">Bez lozinke – stiže ti link na email.</p>
          @if (error()) { <p class="err center">{{ error() }}</p> }
          <div class="trust" style="margin-top:8px"><app-icon name="shield" [size]="18" /> Besplatno · Bez reklama</div>
          <p class="muted tiny center">Nastavkom prihvataš <a routerLink="/privacy">pravila privatnosti</a>.</p>
        }
      </div>
    </div>
  `,
})
export class LoginPage {
  private auth = inject(AuthService);
  protected emailAddr = signal('');
  protected sentTo = signal('');
  protected busy = signal(false);
  protected error = signal('');

  async google(): Promise<void> {
    this.busy.set(true); this.error.set('');
    try { await this.auth.signInWithGoogle(); } catch (e) { this.fail(e); }
  }

  async email(): Promise<void> {
    const addr = this.emailAddr().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) { this.error.set('Upiši ispravnu email adresu.'); return; }
    this.busy.set(true); this.error.set('');
    try { await this.auth.signInWithEmail(addr); this.sentTo.set(addr); } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }

  private fail(e: unknown): void {
    this.busy.set(false);
    const msg = String((e as Error)?.message ?? e);
    this.error.set(/rate limit|too many|security purposes/i.test(msg)
      ? 'Previše pokušaja. Sačekaj par minuta pa probaj ponovo (ili se prijavi Google nalogom).'
      : /provider is not enabled/i.test(msg) ? 'Google prijava još nije uključena. Prijavi se emailom.'
      : `Prijava nije uspela: ${msg}`);
  }
}

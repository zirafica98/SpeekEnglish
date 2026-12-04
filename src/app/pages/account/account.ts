import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { InstallService } from '../../core/install.service';
import { LEVEL_NAMES } from '../../core/models';
import { StorageService } from '../../core/storage.service';
import { ToastService } from '../../core/toast.service';
import { KeySetupComponent } from '../../shared/key-setup.component';

@Component({
  selector: 'app-account',
  imports: [FormsModule, RouterLink, KeySetupComponent],
  template: `
    <div class="page narrow">
      <a routerLink="/" class="back">← Početna</a>
      <h1>👤 Nalog</h1>

      <div class="card">
        <div class="acc-row"><span class="muted">Email</span><b>{{ auth.user()?.email }}</b></div>
        <div class="acc-row"><span class="muted">Prijava</span><span>{{ provider() }}</span></div>
        <div class="acc-row"><span class="muted">Nivo</span><span>{{ levelNames[store.settings().level] }} <a routerLink="/level-test" class="small-note">ponovi test</a></span></div>
        <div class="acc-row"><span class="muted">Sesija ukupno</span><span>{{ store.history().length }}</span></div>
        <div class="row-btns">
          <a class="btn ghost small" routerLink="/progress">📈 Moj napredak</a>
          @if (install.canInstall()) { <button class="btn ghost small" (click)="install.prompt()">📲 Instaliraj aplikaciju</button> }
          <button class="btn ghost small" (click)="logout()">Odjavi se</button>
        </div>
      </div>

      <h3>🔑 Groq ključ</h3>
      @if (store.groqKey()) {
        <div class="card">
          <div class="acc-row"><span class="muted">Ključ</span><code>{{ auth.profile()?.groq_key_hint ?? (store.groqKey().slice(0, 7) + '…' + store.groqKey().slice(-4)) }}</code></div>
          <p class="muted small-note">Čuva se šifrovan (Supabase Vault). Koristi se samo za tvoje zahteve ka Groq-u.</p>
          <button class="btn ghost small" (click)="removeKey()">Ukloni ključ</button>
        </div>
      } @else {
        <app-key-setup />
      }

      @if (install.iosHint()) {
        <div class="card"><h3>📲 Instaliraj na iPhone</h3><p>U Safariju dodirni <b>Share</b> (kvadrat sa strelicom) → <b>Add to Home Screen</b>.</p></div>
      }

      <h3 class="danger-title">Opasna zona</h3>
      <div class="card danger">
        <p>Brisanje naloga trajno briše profil, sve sastanke, izveštaje, rezultate testa i Groq ključ. <b>Ne može da se vrati.</b></p>
        <label>Za potvrdu upiši <b>OBRIŠI</b>
          <input type="text" [ngModel]="confirmText()" (ngModelChange)="confirmText.set($event)" autocomplete="off" />
        </label>
        <button class="btn danger-btn" [disabled]="confirmText() !== 'OBRIŠI' || busy()" (click)="deleteAccount()">Trajno obriši nalog</button>
      </div>
      <p class="muted small-note"><a routerLink="/privacy">Privatnost i uslovi korišćenja</a></p>
    </div>
  `,
})
export class AccountPage {
  protected auth = inject(AuthService);
  protected store = inject(StorageService);
  protected install = inject(InstallService);
  private router = inject(Router);
  private toast = inject(ToastService);
  protected readonly levelNames = LEVEL_NAMES;
  protected confirmText = signal('');
  protected busy = signal(false);

  protected provider = computed(() => {
    const p = this.auth.user()?.app_metadata?.['provider'];
    return p === 'google' ? 'Google nalog' : p === 'email' ? 'Email link' : (p ?? '–');
  });

  async removeKey(): Promise<void> {
    try { await this.store.removeGroqKey(); this.toast.info('Ključ je uklonjen.'); } catch (e) { this.toast.error(e); }
  }

  async logout(): Promise<void> {
    await this.auth.signOut();
    this.router.navigate(['/login']);
  }

  async deleteAccount(): Promise<void> {
    this.busy.set(true);
    try {
      await this.auth.deleteAccount();
      this.toast.info('Nalog i svi podaci su obrisani.', 5000);
      this.router.navigate(['/login']);
    } catch (e) {
      this.toast.show(`Brisanje nije uspelo: ${(e as Error).message ?? e}`);
    } finally {
      this.busy.set(false);
    }
  }
}

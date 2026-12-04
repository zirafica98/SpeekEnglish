import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AiService } from '../core/ai.service';
import { StorageService } from '../core/storage.service';
import { ToastService } from '../core/toast.service';

/** Step-by-step setup of the user's own free Groq key. */
@Component({
  selector: 'app-key-setup',
  imports: [FormsModule],
  template: `
    <div class="banner key-setup">
      <h3>🔑 Tvoj besplatan Groq ključ</h3>
      <p>SpeekEnglish koristi besplatan AI servis <b>Groq</b>. Svako koristi svoj ključ, pa imaš svoj dnevni limit (dovoljan za nekoliko sastanaka dnevno). Traje oko minut:</p>
      <ol>
        <li>Otvori <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a> i prijavi se (Google nalog je najbrži).</li>
        <li>Klikni <b>Create API Key</b>, upiši bilo koje ime (npr. SpeekEnglish) i kopiraj ključ (počinje sa <code>gsk_</code>).</li>
        <li>Nalepi ga ovde:</li>
      </ol>
      <div class="key-row">
        <input type="password" placeholder="gsk_…" autocomplete="off" [ngModel]="keyInput()" (ngModelChange)="keyInput.set($event)" (keydown.enter)="save()" />
        <button class="btn primary" [disabled]="checking()" (click)="save()">{{ checking() ? 'Proveravam…' : 'Sačuvaj ključ' }}</button>
      </div>
      <p class="muted small-note">Ključ se čuva šifrovan uz tvoj nalog (Supabase Vault) i koristi se samo za tvoje zahteve ka Groq-u. Možeš ga ukloniti kad god hoćeš.</p>
    </div>
  `,
})
export class KeySetupComponent {
  private ai = inject(AiService);
  private store = inject(StorageService);
  private toast = inject(ToastService);
  readonly saved = output<void>();
  protected keyInput = signal('');
  protected checking = signal(false);

  async save(): Promise<void> {
    const key = this.keyInput().trim();
    if (!/^gsk_[A-Za-z0-9]{20,}$/.test(key)) { this.toast.show('Groq ključ počinje sa „gsk_”. Kopiraj ceo ključ sa console.groq.com/keys.'); return; }
    this.checking.set(true);
    try {
      await this.ai.status(key); // validates the key with Groq
      await this.store.saveGroqKey(key);
      this.keyInput.set('');
      this.toast.info('✅ Ključ radi i sačuvan je uz tvoj nalog.', 3500);
      this.saved.emit();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.checking.set(false);
    }
  }
}

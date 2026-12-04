import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AiService } from '../core/ai.service';
import { StorageService } from '../core/storage.service';
import { ToastService } from '../core/toast.service';
import { IconComponent } from './icon.component';

/** Step-by-step setup of the user's own free Groq key, written for non-technical people. */
@Component({
  selector: 'app-key-setup',
  imports: [FormsModule, IconComponent],
  template: `
    <div [class.card]="framed()" class="stack-lg">
      @if (framed()) {
        <div class="row">
          <span class="ico-tile orange"><app-icon name="key" /></span>
          <div class="grow"><h3>Poveži besplatan AI ključ</h3><p class="muted small">Jednom, traje oko minut.</p></div>
        </div>
      }
      <ol class="steps-list">
        <li><span class="step-num">1</span><div><b>Otvori Groq stranicu</b>
          <a class="btn btn-secondary btn-sm" style="margin-top:8px" href="https://console.groq.com/keys" target="_blank" rel="noopener">Otvori console.groq.com <app-icon name="arrow" [size]="18" /></a></div></li>
        <li><span class="step-num">2</span><div><b>Prijavi se Google nalogom</b><span class="muted small">Isto kao za bilo koji sajt.</span></div></li>
        <li><span class="step-num">3</span><div><b>Klikni „Create API Key“</b><span class="muted small">Upiši bilo koje ime, npr. SpeekEnglish.</span></div></li>
        <li><span class="step-num">4</span><div><b>Kopiraj ključ i nalepi ga ovde</b><span class="muted small">Počinje sa gsk_</span></div></li>
      </ol>
      <div class="stack">
        <input type="password" placeholder="Nalepi ključ (gsk_…)" autocomplete="off" aria-label="Groq ključ"
               [ngModel]="keyInput()" (ngModelChange)="keyInput.set($event)" (keydown.enter)="save()" />
        <button class="btn btn-primary btn-lg btn-block" [disabled]="checking() || !keyInput().trim()" (click)="save()">
          {{ checking() ? 'Proveravam…' : 'Proveri i sačuvaj' }}
        </button>
        <div class="trust"><app-icon name="shield" [size]="18" /> Besplatno i bezbedno – ključ čuvamo šifrovan.</div>
      </div>
    </div>
  `,
})
export class KeySetupComponent {
  private ai = inject(AiService);
  private store = inject(StorageService);
  private toast = inject(ToastService);
  /** Show inside its own card with a title (false when the page already explains it). */
  readonly framed = input(true);
  readonly saved = output<void>();
  protected keyInput = signal('');
  protected checking = signal(false);

  async save(): Promise<void> {
    const key = this.keyInput().trim();
    if (!/^gsk_[A-Za-z0-9]{20,}$/.test(key)) { this.toast.show('Ključ počinje sa „gsk_“. Kopiraj ceo ključ sa Groq stranice.'); return; }
    this.checking.set(true);
    try {
      await this.ai.status(key); // validates the key with Groq
      await this.store.saveGroqKey(key);
      this.keyInput.set('');
      this.toast.info('✅ Ključ radi i sačuvan je.', 3500);
      this.saved.emit();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.checking.set(false);
    }
  }
}

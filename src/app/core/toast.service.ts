import { Injectable, signal } from '@angular/core';

export interface ToastMsg { text: string; type: 'error' | 'info'; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly current = signal<ToastMsg | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  show(text: string, type: ToastMsg['type'] = 'error', ms = 5000): void {
    this.current.set({ text, type });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.current.set(null), ms);
  }

  info(text: string, ms = 3500): void { this.show(text, 'info', ms); }

  /** Friendly Serbian message for API/network errors. */
  error(e: unknown): void {
    const err = e as { status?: number; message?: string };
    if (err.status === 429) return this.show('Dostignut je besplatni Groq limit (po minutu ili po danu). Sačekaj malo pa pokušaj ponovo.');
    if (err.status === 401) return this.show(err.message && !/^HTTP/.test(err.message) ? err.message : 'Groq ključ nedostaje ili nije ispravan. Proveri ga u podešavanjima (🔑 Groq ključ).');
    if (e instanceof TypeError) return this.show('Server nije dostupan. Da li je pokrenut (npm start)?');
    this.show(`Greška: ${err.message ?? e}`);
  }
}

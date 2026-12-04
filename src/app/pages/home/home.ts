import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DURATIONS, PERSONAS, TOPICS } from '../../data/topics';
import { AiService } from '../../core/ai.service';
import { StorageService, dayKey } from '../../core/storage.service';
import { ToastService } from '../../core/toast.service';
import { VoiceService } from '../../core/voice.service';
import { Settings, Topic } from '../../core/models';

@Component({
  selector: 'app-home',
  imports: [FormsModule, DatePipe],
  templateUrl: './home.html',
})
export class HomePage {
  protected router = inject(Router);
  private ai = inject(AiService);
  private voice = inject(VoiceService);
  private toast = inject(ToastService);
  protected store = inject(StorageService);

  protected readonly topics = TOPICS;
  protected readonly personas = Object.values(PERSONAS);
  protected readonly durations = DURATIONS;
  protected readonly s = this.store.settings;

  protected freeTopic = signal('');
  protected freePersona = signal('emma');
  protected coachTopic = signal('free');
  protected coachFree = signal('');
  protected readonly coachDurations = [15, 30, 45, 60, 0];
  protected banner = signal<{ kind: 'warn' | 'info' | 'down'; } | null>(null);
  protected keyInput = signal('');
  protected keyChecking = signal(false);
  protected keySource = signal<string>('');
  protected maskedKey = computed(() => { const k = this.store.groqKey(); return k ? `${k.slice(0, 7)}…${k.slice(-4)}` : ''; });

  protected readonly today = TOPICS[Math.floor(Date.now() / 864e5) % TOPICS.length];
  protected readonly doneToday = computed(() => this.store.history().some(h => h.day === dayKey()));
  protected readonly doneIds = computed(() => new Set(this.store.history().map(h => h.topicId)));
  protected readonly recent = computed(() => this.store.history().slice().reverse());

  protected srVoices = signal<SpeechSynthesisVoice[]>([]);

  constructor() {
    this.checkServer();
    this.voice.ready.then(() => this.srVoices.set(this.voice.serbianVoices()));
  }

  persona(id: string) { return PERSONAS[id]; }

  protected hasRealSerbian = computed(() => this.srVoices().some(v => /^sr/i.test(v.lang)));

  set<K extends keyof Settings>(key: K, value: Settings[K]): void { this.store.update(key, value); }

  startTopic(t: Topic): void {
    this.router.navigate(['/meeting'], { queryParams: { topic: t.id } });
  }

  startFree(): void {
    this.router.navigate(['/meeting'], { queryParams: { free: this.freeTopic().trim(), persona: this.freePersona() } });
  }

  startCoach(): void {
    const id = this.coachTopic();
    const queryParams = id === 'free'
      ? { mode: 'coach', free: this.coachFree().trim(), persona: this.freePersona() }
      : { mode: 'coach', topic: id };
    this.router.navigate(['/meeting'], { queryParams });
  }

  scoreClass(s: number): string { return s >= 8 ? 's-good' : s >= 5 ? 's-mid' : 's-low'; }

  async testSerbianVoice(): Promise<void> {
    await this.voice.ready;
    const v = this.voice.pickSerbian(this.s().srVoice);
    if (!v) { this.toast.info('Srpski glas je isključen ili nije dostupan – objašnjenja će biti samo u tekstu.'); return; }
    this.voice.speak('Zdravo! Ovako zvuče objašnjenja grešaka na treningu.', { voice: v, rate: 1 });
    this.toast.info(`Glas: ${v.name}`, 2500);
  }

  async testVoice(): Promise<void> {
    await this.voice.ready;
    const v = this.voice.pick('female');
    this.voice.speak("Hi! I'm ready for our meeting. How are you today?", { voice: v, rate: this.s().rate });
    if (!v) this.toast.show('Nije pronađen nijedan engleski glas u pregledaču. Koristi Google Chrome.');
    else this.toast.info(`Glas: ${v.name}`, 2500);
  }

  async saveKey(): Promise<void> {
    const key = this.keyInput().trim();
    if (!/^gsk_/.test(key)) { this.toast.show('Groq ključ počinje sa „gsk_”. Kopiraj ceo ključ sa console.groq.com/keys.'); return; }
    this.keyChecking.set(true);
    try {
      await this.ai.status(key); // validates the key with Groq
      this.store.groqKey.set(key);
      this.keyInput.set('');
      this.toast.info('✅ Ključ radi i sačuvan je u ovom pregledaču.', 3500);
      await this.checkServer();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.keyChecking.set(false);
    }
  }

  removeKey(): void {
    this.store.groqKey.set('');
    this.checkServer();
  }

  private async checkServer(): Promise<void> {
    try {
      const st = await this.ai.status();
      this.keySource.set(st.keySource);
      this.banner.set(!st.ready ? { kind: 'warn' } : st.mock ? { kind: 'info' } : null);
    } catch (e) {
      if ((e as { status?: number }).status === 401) { this.keySource.set('invalid'); this.banner.set({ kind: 'warn' }); this.toast.error(e); }
      else this.banner.set({ kind: 'down' });
    }
    if (!/Chrome|Edg/.test(navigator.userAgent)) this.toast.info('Savet: za najbolje glasove i mikrofon koristi Google Chrome.', 6000);
  }
}

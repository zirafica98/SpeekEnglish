import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DURATIONS, PERSONAS, TOPICS } from '../../data/topics';
import { AiService } from '../../core/ai.service';
import { StorageService, dayKey } from '../../core/storage.service';
import { ToastService } from '../../core/toast.service';
import { Level, Settings } from '../../core/models';
import { AuthService } from '../../core/auth.service';
import { InstallService } from '../../core/install.service';
import { suggestLevel } from '../../core/level-suggest';
import { KeySetupComponent } from '../../shared/key-setup.component';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-home',
  imports: [FormsModule, DatePipe, RouterLink, KeySetupComponent, IconComponent],
  templateUrl: './home.html',
})
export class HomePage {
  protected router = inject(Router);
  private ai = inject(AiService);
  private toast = inject(ToastService);
  protected store = inject(StorageService);
  protected auth = inject(AuthService);
  protected install = inject(InstallService);
  protected readonly s = this.store.settings;

  protected readonly topics = TOPICS;
  protected readonly personas = Object.values(PERSONAS);
  protected readonly durations = DURATIONS;
  protected readonly coachDurations = [15, 30, 45, 60, 0];

  protected suggestion = computed(() => {
    if (!this.store.synced()) return null;
    return suggestLevel(this.store.history(), this.s().level, this.auth.profile()?.level_suggestion_dismissed_at);
  });

  protected readonly today = TOPICS[Math.floor(Date.now() / 864e5) % TOPICS.length];
  protected readonly doneToday = computed(() => this.store.history().some(h => h.day === dayKey()));
  protected readonly recent = computed(() => this.store.history().slice(-5).reverse());
  protected readonly last = computed(() => this.store.history().filter(h => h.report?.score).at(-1) ?? null);
  /** Last 7 scores for the small bar chart. */
  protected readonly bars = computed(() => this.store.history().filter(h => h.report?.score).slice(-7).map(h => h.report!.score));
  protected readonly firstName = computed(() => (this.s().name || '').split(' ')[0]);

  /** Which start sheet is open. */
  protected sheet = signal<'coach' | 'free' | null>(null);
  protected freeTopic = signal('');
  protected freePersona = signal('emma');
  protected coachTopic = signal('free');
  protected coachFree = signal('');

  protected banner = signal<'warn' | 'mock' | 'down' | null>(null);

  constructor() {
    // Re-check whenever the key changes (e.g. it arrives from the cloud after login).
    effect(() => { this.store.groqKey(); untracked(() => this.checkServer()); });
    if (!/Chrome|Edg|CriOS|EdgiOS/.test(navigator.userAgent)) this.toast.info('Savet: za najbolje glasove i mikrofon koristi Google Chrome ili Edge.', 6000);
  }

  persona(id: string) { return PERSONAS[id]; }
  set<K extends keyof Settings>(key: K, value: Settings[K]): void { this.store.update(key, value); }

  startToday(): void { this.router.navigate(['/meeting'], { queryParams: { topic: this.today.id } }); }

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

  async acceptSuggestion(level: Level): Promise<void> {
    await this.store.setLevel(level, 'auto').catch(e => this.toast.error(e));
    this.toast.info(`Nivo je sada ${level}. Razgovori će biti prilagođeni.`);
  }

  dismissSuggestion(): void {
    this.auth.updateProfile({ level_suggestion_dismissed_at: new Date().toISOString() }).catch(e => this.toast.error(e));
  }

  protected async checkServer(): Promise<void> {
    try {
      const st = await this.ai.status();
      this.banner.set(!st.ready ? 'warn' : st.mock ? 'mock' : null);
    } catch (e) {
      if ((e as { status?: number }).status === 401) { this.banner.set('warn'); this.toast.error(e); }
      else this.banner.set('down');
    }
  }
}

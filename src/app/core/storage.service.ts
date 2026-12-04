import { Injectable, computed, effect, signal } from '@angular/core';
import { HistoryEntry, Settings } from './models';

const DEFAULTS: Settings = {
  name: '', level: 'B1', duration: 10, rate: 0.9, lang: 'sr',
  handsFree: true, silence: 2, captions: true, showTranscript: true, liveCorr: true,
  avatarMode: '3d', voiceMode: 'browser', coachDuration: 30, srVoice: '',
};

function read<T>(key: string, def: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? def; } catch { return def; }
}

export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Settings and meeting history, persisted in localStorage. */
@Injectable({ providedIn: 'root' })
export class StorageService {
  readonly settings = signal<Settings>({ ...DEFAULTS, ...read<Partial<Settings>>('se.settings', {}) });
  readonly history = signal<HistoryEntry[]>(read<HistoryEntry[]>('se.history', []));
  /** The user's own free Groq API key (stays in this browser; sent only to our /api proxy). */
  readonly groqKey = signal<string>(localStorage.getItem('se.groqKey') ?? '');

  readonly streak = computed(() => {
    const days = new Set(this.history().map(h => h.day));
    let n = 0; const d = new Date();
    if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1); // today not done yet → count from yesterday
    while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  });

  constructor() {
    effect(() => localStorage.setItem('se.settings', JSON.stringify(this.settings())));
    effect(() => localStorage.setItem('se.history', JSON.stringify(this.history().slice(-80))));
    effect(() => { const k = this.groqKey(); if (k) localStorage.setItem('se.groqKey', k); else localStorage.removeItem('se.groqKey'); });
  }

  update<K extends keyof Settings>(key: K, value: Settings[K]): void {
    this.settings.update(s => ({ ...s, [key]: value }));
  }

  saveEntry(entry: HistoryEntry): void {
    this.history.update(h => {
      const i = h.findIndex(x => x.date === entry.date);
      return i >= 0 ? h.map((x, j) => (j === i ? entry : x)) : [...h, entry];
    });
  }

  entry(date: number): HistoryEntry | undefined {
    return this.history().find(h => h.date === date);
  }
}

import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from './auth.service';
import { HistoryEntry, LEVELS, Level, Settings } from './models';
import { supabase } from './supabase';

const DEFAULTS: Settings = {
  name: '', level: 'B1', duration: 10, rate: 0.9, lang: 'sr',
  handsFree: true, silence: 2, captions: true, showTranscript: true, liveCorr: true,
  avatarStyle: 'toon', voiceMode: 'browser', coachDuration: 30, srVoice: '', theme: 'auto',
};

function read<T>(key: string, def: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? def; } catch { return def; }
}

export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface SessionRow {
  client_id: string; mode: 'meeting' | 'coach'; title: string | null; started_at: string; duration_sec: number | null;
  transcript: HistoryEntry['transcript']; report: HistoryEntry['report']; coach_stats: HistoryEntry['coachStats'] | null;
  config: (HistoryEntry['config'] & { topicId?: string; userTurns?: number; level?: Level; minutes?: number }) | null;
  level: string | null; score: number | null;
}

function toRow(e: HistoryEntry): SessionRow {
  return {
    client_id: String(e.date), mode: e.mode ?? 'meeting', title: e.title, started_at: new Date(e.date).toISOString(),
    duration_sec: Math.round(e.minutes * 60), transcript: e.transcript, report: e.report, coach_stats: e.coachStats ?? null,
    config: { ...e.config, topicId: e.topicId, userTurns: e.userTurns, level: e.level, minutes: e.minutes },
    level: e.report?.level ?? null, score: e.report?.score ?? null,
  };
}

function fromRow(r: SessionRow): HistoryEntry {
  const date = Number(r.client_id) || Date.parse(r.started_at);
  const { topicId = '', userTurns = 0, level = 'B1', minutes = Math.round((r.duration_sec ?? 0) / 60), ...config } = r.config ?? {};
  return {
    date, day: dayKey(new Date(date)), title: r.title ?? '', topicId, minutes, userTurns, level,
    transcript: r.transcript ?? [], report: r.report, config, mode: r.mode, coachStats: r.coach_stats ?? undefined,
  };
}

/** Settings, history and the Groq key: cached in localStorage, synced with Supabase when logged in. */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private auth = inject(AuthService);

  readonly settings = signal<Settings>({ ...DEFAULTS, ...read<Partial<Settings>>('se.settings', {}) });
  readonly history = signal<HistoryEntry[]>(read<HistoryEntry[]>('se.history', []));
  /** The user's own free Groq API key (kept encrypted in Supabase Vault; cached here and sent only to our /api). */
  readonly groqKey = signal<string>(localStorage.getItem('se.groqKey') ?? '');
  /** True once the cloud copy has been loaded for the logged-in user. */
  readonly synced = signal(false);

  readonly streak = computed(() => {
    const days = new Set(this.history().map(h => h.day));
    let n = 0; const d = new Date();
    if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1); // today not done yet → count from yesterday
    while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  });

  private syncedUser: string | null = localStorage.getItem('se.user');
  private pushTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => localStorage.setItem('se.settings', JSON.stringify(this.settings())));
    effect(() => localStorage.setItem('se.history', JSON.stringify(this.history().slice(-80))));
    effect(() => { const k = this.groqKey(); if (k) localStorage.setItem('se.groqKey', k); else localStorage.removeItem('se.groqKey'); });

    // Log in → load the cloud copy. Log out / another user → forget this device's copy.
    effect(() => {
      const uid = this.auth.user()?.id ?? null;
      untracked(() => {
        if (uid && this.syncedUser && this.syncedUser !== uid) this.clearLocal();
        if (uid) this.pull(uid).catch(e => console.warn('Sync failed', e));
        else if (this.syncedUser) { this.clearLocal(); }
      });
    });

    // Settings changed → save them to the profile (debounced).
    effect(() => {
      const s = this.settings();
      if (!untracked(this.synced)) return;
      clearTimeout(this.pushTimer);
      this.pushTimer = setTimeout(() => this.pushSettings(s), 1200);
    });
  }

  private clearLocal(): void {
    this.synced.set(false);
    this.syncedUser = null;
    localStorage.removeItem('se.user');
    this.history.set([]);
    this.groqKey.set('');
    this.settings.set({ ...DEFAULTS });
  }

  private async pull(uid: string): Promise<void> {
    this.synced.set(false);
    const profile = await this.auth.loadProfile();

    // Settings: the cloud copy wins; local ones are kept for anything not stored yet.
    const cloud = (profile?.settings ?? {}) as Partial<Settings>;
    const merged: Settings = { ...DEFAULTS, ...this.settings(), ...cloud };
    if (!merged.name && profile?.display_name) merged.name = profile.display_name;
    if (profile?.level && (LEVELS as string[]).includes(profile.level)) merged.level = profile.level as Level;
    this.settings.set(merged);

    // Groq key: from Vault; an older key that lives only in this browser is moved there.
    const { data: key } = await supabase.rpc('get_my_groq_key');
    if (typeof key === 'string' && key) this.groqKey.set(key);
    else if (this.groqKey()) await supabase.rpc('set_my_groq_key', { p_key: this.groqKey() }).then(() => this.auth.loadProfile(true));

    // History: union of cloud and local; local-only entries are uploaded (first login imports old history).
    const { data: rows, error } = await supabase.from('sessions').select('*').order('started_at', { ascending: false }).limit(300);
    if (error) throw error;
    const remote = (rows as SessionRow[]).map(fromRow);
    const remoteIds = new Set(remote.map(e => e.date));
    const localOnly = this.history().filter(e => !remoteIds.has(e.date)); // another user's local data was cleared above
    if (localOnly.length) await supabase.from('sessions').upsert(localOnly.map(toRow), { onConflict: 'user_id,client_id' });
    this.history.set([...remote, ...localOnly].sort((a, b) => a.date - b.date));

    this.syncedUser = uid;
    localStorage.setItem('se.user', uid);
    this.synced.set(true);
    if (!cloud.duration) this.pushSettings(this.settings()); // first login: store the settings
  }

  private async pushSettings(s: Settings): Promise<void> {
    const p = this.auth.profile();
    if (!p) return;
    const patch: Parameters<AuthService['updateProfile']>[0] = { settings: s as unknown as Record<string, unknown> };
    if (s.name && s.name !== p.display_name) patch.display_name = s.name;
    if (s.level !== p.level) { patch.level = s.level; patch.level_source = 'manual'; }
    await this.auth.updateProfile(patch).catch(e => console.warn('Settings not saved', e));
  }

  update<K extends keyof Settings>(key: K, value: Settings[K]): void {
    this.settings.update(s => ({ ...s, [key]: value }));
  }

  /** Sets the level without marking it as a manual choice (test result / accepted suggestion). */
  async setLevel(level: Level, source: 'test' | 'auto', confidence?: number): Promise<void> {
    this.settings.update(s => ({ ...s, level }));
    await this.auth.updateProfile({ level, level_source: source, ...(confidence !== undefined ? { level_confidence: confidence } : {}) });
  }

  saveEntry(entry: HistoryEntry): void {
    this.history.update(h => {
      const i = h.findIndex(x => x.date === entry.date);
      return i >= 0 ? h.map((x, j) => (j === i ? entry : x)) : [...h, entry];
    });
    if (this.auth.loggedIn()) {
      supabase.from('sessions').upsert(toRow(entry), { onConflict: 'user_id,client_id' })
        .then(({ error }) => { if (error) console.warn('Session not saved to the cloud', error); });
    }
  }

  entry(date: number): HistoryEntry | undefined {
    return this.history().find(h => h.date === date);
  }

  async saveGroqKey(key: string): Promise<void> {
    if (this.auth.loggedIn()) {
      const { error } = await supabase.rpc('set_my_groq_key', { p_key: key });
      if (error) throw error;
      await this.auth.loadProfile(true);
    }
    this.groqKey.set(key);
  }

  async removeGroqKey(): Promise<void> {
    if (this.auth.loggedIn()) {
      const { error } = await supabase.rpc('delete_my_groq_key');
      if (error) throw error;
      await this.auth.loadProfile(true);
    }
    this.groqKey.set('');
  }
}

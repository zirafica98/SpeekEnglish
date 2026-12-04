import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { coachAccuracy, mistakeCategory } from '../../core/level-suggest';
import { LEVELS, LEVEL_NAMES, Level } from '../../core/models';
import { StorageService } from '../../core/storage.service';
import { supabase } from '../../core/supabase';

interface Point { x: number; y: number; label: string; value: string; date: number; }

@Component({
  selector: 'app-progress',
  imports: [RouterLink],
  template: `
    <div class="page">
      <a routerLink="/" class="back">← Početna</a>
      <h1>📈 Moj napredak</h1>

      <div class="stat-tiles">
        <div class="stat-tile"><span>Nivo</span><b>{{ level() }}</b><small>{{ levelNames[level()] }}{{ levelSource() }}</small></div>
        <div class="stat-tile"><span>Sesija</span><b>{{ store.history().length }}</b><small>{{ meetings() }} sastanaka · {{ trainings() }} treninga</small></div>
        <div class="stat-tile"><span>Minuta vežbe</span><b>{{ minutes() }}</b><small>ukupno</small></div>
        <div class="stat-tile"><span>Dana zaredom</span><b>{{ store.streak() }} 🔥</b><small>niz vežbanja</small></div>
      </div>

      <div class="card">
        <h3>Ocena sastanaka (1–10)</h3>
        @if (scorePoints().length > 1) {
          <svg class="chart" viewBox="0 0 600 200" preserveAspectRatio="none" role="img" aria-label="Ocena sastanaka kroz vreme">
            @for (g of [2, 4, 6, 8, 10]; track g) {
              <line x1="0" x2="600" [attr.y1]="200 - g * 18" [attr.y2]="200 - g * 18" class="grid" />
            }
            <polyline [attr.points]="poly(scorePoints())" class="line" />
            @for (p of scorePoints(); track p.date) {
              <circle [attr.cx]="p.x" [attr.cy]="p.y" r="4" class="dot"><title>{{ p.label }}: {{ p.value }}</title></circle>
            }
          </svg>
          <div class="chart-legend muted">{{ scorePoints()[0].label }} → {{ scorePoints().at(-1)!.label }}</div>
        } @else { <p class="muted">Ovde će se pojaviti grafikon posle bar 2 sastanka sa izveštajem.</p> }
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>Procenjeni nivo po sesiji</h3>
          @if (levelPoints().length) {
            <div class="level-strip">
              @for (p of levelPoints(); track p.date) { <span class="lvl-chip" [attr.data-l]="p.value" [title]="p.label">{{ p.value }}</span> }
            </div>
            <p class="muted small-note">Ako 3 izveštaja zaredom pokažu viši ili niži nivo od tvog, aplikacija predloži promenu.</p>
          } @else { <p class="muted">Još nema procena.</p> }
        </div>
        <div class="card">
          <h3>🎯 Trening: tačno iz prve</h3>
          @if (coachPoints().length) {
            @for (p of coachPoints(); track p.date) {
              <div class="bar-row"><span>{{ p.label }}</span><div class="bar"><div [style.width.%]="+p.value"></div></div><b>{{ p.value }}%</b></div>
            }
            <p class="muted small-note">Preko 85 % na 3 treninga zaredom znači da je nivo prelak.</p>
          } @else { <p class="muted">Uradi trening sa ispravljanjem da vidiš ovu statistiku.</p> }
        </div>
      </div>

      <div class="card">
        <h3>Tvoje tipične greške</h3>
        @if (categories().length) {
          @for (c of categories(); track c.name) {
            <div class="bar-row"><span>{{ c.name }}</span><div class="bar"><div [style.width.%]="(c.count / categories()[0].count) * 100"></div></div><b>{{ c.count }}</b></div>
          }
          <h4>Poslednje greške</h4>
          <ul class="mistakes">
            @for (m of lastMistakes(); track $index) { <li><s>{{ m.original }}</s> → <b>{{ m.corrected }}</b><div class="muted small-note">{{ m.explanation }}</div></li> }
          </ul>
        } @else { <p class="muted">Greške iz izveštaja će se skupljati ovde.</p> }
      </div>

      <div class="card">
        <h3>Danas</h3>
        <p>AI zahteva: <b>{{ usage()?.requests ?? 0 }}</b> · tokena: <b>{{ (usage()?.tokens ?? 0).toLocaleString('sr') }}</b>
          <span class="muted small-note">(besplatan Groq limit je oko 1.000 zahteva i 200.000 tokena dnevno)</span></p>
        <button class="btn ghost small" (click)="router.navigate(['/level-test'])">Ponovi test nivoa</button>
      </div>
    </div>
  `,
})
export class ProgressPage {
  protected store = inject(StorageService);
  protected router = inject(Router);
  private auth = inject(AuthService);
  protected readonly levelNames = LEVEL_NAMES;
  protected usage = signal<{ requests: number; tokens: number } | null>(null);

  protected level = computed(() => this.store.settings().level);
  protected levelSource = computed(() => {
    const s = this.auth.profile()?.level_source;
    return s === 'test' ? ' · iz testa' : s === 'auto' ? ' · automatski' : s === 'manual' ? ' · ručno' : '';
  });
  protected meetings = computed(() => this.store.history().filter(h => h.mode !== 'coach').length);
  protected trainings = computed(() => this.store.history().filter(h => h.mode === 'coach').length);
  protected minutes = computed(() => Math.round(this.store.history().reduce((s, h) => s + (h.minutes || 0), 0)));

  private fmt = (d: number) => new Date(d).toLocaleDateString('sr-Latn', { day: 'numeric', month: 'numeric' });

  protected scorePoints = computed<Point[]>(() => {
    const rated = this.store.history().filter(h => typeof h.report?.score === 'number').slice(-30);
    const n = rated.length;
    return rated.map((h, i) => ({ x: n > 1 ? 10 + (i / (n - 1)) * 580 : 300, y: 200 - h.report!.score * 18, label: this.fmt(h.date), value: `${h.report!.score}/10`, date: h.date }));
  });

  protected levelPoints = computed<Point[]>(() => this.store.history()
    .filter(h => LEVELS.includes((h.report?.level ?? '').slice(0, 2) as Level)).slice(-20)
    .map(h => ({ x: 0, y: 0, label: `${this.fmt(h.date)} · ${h.title}`, value: h.report!.level!.slice(0, 2), date: h.date })));

  protected coachPoints = computed<Point[]>(() => this.store.history()
    .filter(h => coachAccuracy(h) !== null).slice(-8)
    .map(h => ({ x: 0, y: 0, label: this.fmt(h.date), value: String(Math.round(coachAccuracy(h)! * 100)), date: h.date })));

  private allMistakes = computed(() => this.store.history().slice(-25).flatMap(h => h.report?.mistakes ?? []));
  protected categories = computed(() => {
    const counts = new Map<string, number>();
    for (const m of this.allMistakes()) { const c = mistakeCategory(m); counts.set(c, (counts.get(c) ?? 0) + 1); }
    return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  });
  protected lastMistakes = computed(() => this.allMistakes().slice(-8).reverse());

  constructor() {
    const uid = this.auth.user()?.id;
    if (uid) {
      const day = new Date().toISOString().slice(0, 10);
      supabase.from('daily_usage').select('requests,tokens').eq('user_id', uid).eq('day', day).maybeSingle()
        .then(({ data }) => this.usage.set(data as { requests: number; tokens: number } | null));
    }
  }

  poly(p: Point[]): string { return p.map(x => `${x.x},${x.y}`).join(' '); }
}

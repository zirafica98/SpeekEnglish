import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { coachAccuracy, mistakeCategory } from '../../core/level-suggest';
import { LEVELS, LEVEL_NAMES, Level } from '../../core/models';
import { StorageService } from '../../core/storage.service';

interface Point { x: number; y: number; label: string; value: string; date: number; }

@Component({
  selector: 'app-progress',
  imports: [],
  template: `
    <div class="page-head"><h1>Moj napredak</h1></div>

    <div class="grid-2">
      <div class="card level-hero stack">
        <span class="muted small">Tvoj nivo</span>
        <div class="lvl">{{ level() }}</div>
        <div class="small">{{ levelLabel() }}<span class="muted">{{ levelSource() }}</span></div>
        <button class="btn-link" style="align-self:center" (click)="router.navigate(['/level-test'])">Ponovi test nivoa</button>
      </div>
      <div class="stat-grid">
        <div class="card card-tight stat"><b>{{ store.history().length }}</b><span>razgovora</span></div>
        <div class="card card-tight stat"><b>{{ minutes() }}</b><span>minuta</span></div>
        <div class="card card-tight stat"><b>{{ store.streak() }} 🔥</b><span>dana zaredom</span></div>
      </div>
    </div>

    <div class="card" style="margin-top:14px">
      <h3>Ocene kroz vreme</h3>
      @if (scorePoints().length > 1) {
        <svg class="chart" viewBox="0 0 600 200" preserveAspectRatio="none" role="img" aria-label="Ocena razgovora kroz vreme" style="margin-top:12px">
          @for (g of [2, 4, 6, 8, 10]; track g) { <line x1="0" x2="600" [attr.y1]="200 - g * 18" [attr.y2]="200 - g * 18" class="grid" /> }
          <polygon [attr.points]="area(scorePoints())" class="area" />
          <polyline [attr.points]="poly(scorePoints())" class="line" />
        </svg>
        <div class="row muted tiny"><span class="grow">{{ scorePoints()[0].label }}</span><span>poslednja: <b>{{ scorePoints().at(-1)!.value }}</b></span></div>
      } @else { <p class="muted" style="margin-top:8px">Grafikon se pojavljuje posle 2 razgovora sa izveštajem.</p> }
    </div>

    <div class="grid-2" style="margin-top:14px">
      <div class="card">
        <h3>Tvoje tipične greške</h3>
        @if (categories().length) {
          <div style="margin-top:14px">
            @for (c of categories(); track c.name) {
              <div class="bar-row"><span>{{ c.name }}</span><b>{{ c.count }}</b><div class="bar"><div [style.width.%]="(c.count / categories()[0].count) * 100"></div></div></div>
            }
          </div>
        } @else { <p class="muted" style="margin-top:8px">Greške iz izveštaja skupljaće se ovde.</p> }
      </div>
      <div class="card">
        <h3>🎯 Trening: tačno iz prve</h3>
        @if (coachPoints().length) {
          <div style="margin-top:14px">
            @for (p of coachPoints(); track p.date) {
              <div class="bar-row"><span>{{ p.label }}</span><b>{{ p.value }}%</b><div class="bar"><div [style.width.%]="+p.value" style="background:var(--success)"></div></div></div>
            }
          </div>
        } @else { <p class="muted" style="margin-top:8px">Uradi trening sa ispravljanjem da vidiš ovo.</p> }
      </div>
      @if (levelPoints().length) {
        <div class="card full">
          <h3>Procenjen nivo po razgovoru</h3>
          <div class="chips" style="margin-top:12px">
            @for (p of levelPoints(); track p.date) { <span class="lvl-chip" [attr.data-l]="p.value" [title]="p.label">{{ p.value }}</span> }
          </div>
          <p class="muted small" style="margin-top:10px">Ako 3 izveštaja zaredom pokažu viši ili niži nivo, aplikacija predloži promenu.</p>
        </div>
      }
      @if (lastMistakes().length) {
        <div class="card full">
          <h3>Poslednje greške</h3>
          @for (m of lastMistakes(); track $index) {
            <div class="r-row"><div class="o">{{ m.original }}</div><div class="c">✓ {{ m.corrected }}</div><div class="e">{{ m.explanation }}</div></div>
          }
        </div>
      }
    </div>
  `,
})
export class ProgressPage {
  protected store = inject(StorageService);
  protected router = inject(Router);
  private auth = inject(AuthService);
  protected readonly levelNames = LEVEL_NAMES;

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

  poly(p: Point[]): string { return p.map(x => `${x.x},${x.y}`).join(' '); }
  area(p: Point[]): string { return `${p[0].x},200 ${this.poly(p)} ${p.at(-1)!.x},200`; }
  levelLabel(): string { const n = LEVEL_NAMES[this.level()].split('– ')[1] ?? ''; return n[0]?.toUpperCase() + n.slice(1); }
}

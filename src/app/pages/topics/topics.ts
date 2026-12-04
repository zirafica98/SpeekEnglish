import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PERSONAS, TOPICS } from '../../data/topics';
import { Topic } from '../../core/models';
import { StorageService } from '../../core/storage.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-topics',
  imports: [IconComponent],
  template: `
    <div class="page-head"><h1>Teme</h1></div>
    <p class="muted" style="margin:-8px 0 16px">Izaberi situaciju koju želiš da vežbaš – na poslu ili u svakodnevnom životu.</p>
    <div class="chips" style="margin-bottom:10px" role="group" aria-label="Vrsta">
      @for (c of cats; track c.id) {
        <button class="chip" [class.active]="cat() === c.id" (click)="cat.set(c.id)">{{ c.label }}</button>
      }
    </div>
    <div class="chips chips-sm" style="margin-bottom:18px" role="group" aria-label="Nivo">
      @for (f of filters; track f) {
        <button class="chip" [class.active]="filter() === f" (click)="filter.set(f)">{{ f === 'all' ? 'Svi nivoi' : f }}</button>
      }
    </div>
    <div class="topic-grid">
      @for (t of shown(); track t.id) {
        <button class="topic-card" [class.done]="done().has(t.id)" (click)="picked.set(t)">
          @if (done().has(t.id)) { <span class="done-mark" title="Rađeno"><app-icon name="check" [size]="15" [stroke]="3" /></span> }
          <span class="t-ico">{{ t.icon }}</span>
          <b>{{ t.title }}</b>
          <span class="with"><img class="face-xs" [src]="'/toon/' + t.persona + '/photo.webp'" alt="" />sa {{ persona(t).name.split(' ')[0] }}</span>
          <span class="badge">{{ t.level }}</span>
        </button>
      } @empty { <p class="muted">Nema tema za ovaj nivo.</p> }
    </div>

    @if (picked(); as t) {
      <div class="sheet-backdrop" (click)="picked.set(null)">
        <div class="sheet" role="dialog" (click)="$event.stopPropagation()">
          <div class="row"><img class="face-lg" [src]="'/toon/' + t.persona + '/photo.webp'" alt="" />
            <div class="grow"><h2>{{ t.title }}</h2><p class="muted small">sa {{ persona(t).name }} · {{ t.role || persona(t).role }}</p></div></div>
          <p>{{ t.scenario }}</p>
          <button class="option" (click)="start(t, false)">
            <span class="ico-tile">💬</span><span class="grow">Razgovor<span class="opt-sub">Prirodan razgovor, ispravke vidiš sa strane.</span></span><app-icon name="next" />
          </button>
          <button class="option" (click)="start(t, true)">
            <span class="ico-tile purple">🎯</span><span class="grow">Trening<span class="opt-sub">Zaustavi te na svakoj grešci i objasni na srpskom.</span></span><app-icon name="next" />
          </button>
        </div>
      </div>
    }
  `,
})
export class TopicsPage {
  private router = inject(Router);
  private store = inject(StorageService);
  protected readonly filters = ['all', 'A2', 'B1'];
  protected filter = signal<string>('all');
  protected picked = signal<Topic | null>(null);
  protected readonly cats = [{ id: 'all', label: 'Sve' }, { id: 'work', label: '💼 Posao' }, { id: 'life', label: '🌍 Svakodnevno' }];
  protected cat = signal<string>('all');
  protected shown = computed(() => TOPICS.filter(t =>
    (this.filter() === 'all' || t.level.includes(this.filter())) &&
    (this.cat() === 'all' || (t.category ?? 'work') === this.cat())));
  protected done = computed(() => new Set(this.store.history().map(h => h.topicId)));

  persona(t: Topic) { return PERSONAS[t.persona]; }

  start(t: Topic, coach: boolean): void {
    this.router.navigate(['/meeting'], { queryParams: coach ? { topic: t.id, mode: 'coach' } : { topic: t.id } });
  }
}

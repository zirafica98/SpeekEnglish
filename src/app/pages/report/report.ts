import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { AiService } from '../../core/ai.service';
import { StorageService } from '../../core/storage.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-report',
  imports: [DatePipe, IconComponent],
  templateUrl: './report.html',
})
export class ReportPage implements OnInit {
  readonly date = input.required<string>();

  private ai = inject(AiService);
  private store = inject(StorageService);
  private toast = inject(ToastService);
  protected router = inject(Router);

  protected entry = computed(() => this.store.entry(Number(this.date())));
  protected loading = signal(false);

  ngOnInit(): void {
    const e = this.entry();
    if (!e) { this.router.navigate(['/']); return; }
    if (!e.report) this.generate();
  }

  protected async generate(): Promise<void> {
    const e = this.entry();
    if (!e || this.loading()) return;
    this.loading.set(true);
    try {
      const report = await this.ai.report({ transcript: e.transcript, level: e.level, lang: this.store.settings().lang, title: e.title, minutes: e.minutes });
      if (report) this.store.saveEntry({ ...e, report });
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.loading.set(false);
    }
  }

  protected again(): void {
    const c = this.entry()?.config;
    if (!c) return;
    const base = c.topicId ? { topic: c.topicId } : { free: c.freestyle ?? '', persona: c.personaId };
    this.router.navigate(['/meeting'], { queryParams: c.mode === 'coach' ? { ...base, mode: 'coach' } : base });
  }

  protected scoreClass(s: number): string { return s >= 8 ? 's-good' : s >= 5 ? 's-mid' : 's-low'; }
}

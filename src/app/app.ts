import { Component, effect, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { InstallService } from './core/install.service';
import { StorageService } from './core/storage.service';
import { ToastService } from './core/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    @if (toast.current(); as t) {
      <div class="toast" [class.info]="t.type === 'info'" role="status" (click)="toast.current.set(null)">{{ t.text }}</div>
    }
  `,
})
export class App {
  protected readonly toast = inject(ToastService);
  private readonly install = inject(InstallService); // listens for the PWA install prompt from the start
  private readonly store = inject(StorageService);

  constructor() {
    // Light / dark: the user's choice, or follow the phone.
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const systemDark = signal(mq.matches);
    mq.addEventListener('change', e => systemDark.set(e.matches));
    effect(() => {
      const t = this.store.settings().theme;
      const theme = t === 'auto' ? (systemDark() ? 'dark' : 'light') : t;
      document.documentElement.dataset['theme'] = theme;
      document.querySelectorAll('meta[name=theme-color]').forEach(m => m.setAttribute('content', theme === 'dark' ? '#0B0D18' : '#F5F6FB'));
    });
  }
}

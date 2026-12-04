import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { InstallService } from './core/install.service';
import { ToastService } from './core/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    @if (toast.current(); as t) {
      <div class="toast" [class.info]="t.type === 'info'" (click)="toast.current.set(null)">{{ t.text }}</div>
    }
  `,
})
export class App {
  protected readonly toast = inject(ToastService);
  private readonly install = inject(InstallService); // listens for the PWA install prompt from the start
}

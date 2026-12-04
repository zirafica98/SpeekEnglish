import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { StorageService } from '../../core/storage.service';
import { IconComponent } from '../../shared/icon.component';
import { KeySetupComponent } from '../../shared/key-setup.component';

/** First steps for a new user: name → free AI key → level test. */
@Component({
  selector: 'app-welcome',
  imports: [FormsModule, IconComponent, KeySetupComponent],
  template: `
    <div class="wizard">
      <div class="wizard-top">
        <div class="slot">@if (step() > 1) { <button class="icon-btn" aria-label="Nazad" (click)="step.set(step() - 1)"><app-icon name="back" /></button> }</div>
        <div class="stepper" aria-label="Korak {{ step() }} od 3">
          @for (n of [1, 2, 3]; track n) {
            @if (n > 1) { <i></i> }
            <span [class.on]="n === step()" [class.done]="n < step()">@if (n < step()) { <app-icon name="check" [size]="16" [stroke]="3" /> } @else { {{ n }} }</span>
          }
        </div>
        <div class="slot"></div>
      </div>

      @switch (step()) {
        @case (1) {
          <div class="wizard-body">
            <div class="wizard-hero">👋</div>
            <h1 class="center">Kako da te zovemo?</h1>
            <p class="muted center">Sagovornik će te oslovljavati imenom.</p>
            <input type="text" maxlength="40" placeholder="Tvoje ime" aria-label="Tvoje ime" autocomplete="given-name"
                   [ngModel]="name()" (ngModelChange)="name.set($event)" (keydown.enter)="saveName()" />
          </div>
          <div class="wizard-foot">
            <button class="btn btn-primary btn-lg btn-block" [disabled]="!name().trim()" (click)="saveName()">Dalje <app-icon name="arrow" /></button>
          </div>
        }
        @case (2) {
          <div class="wizard-body">
            <h1>Poveži besplatan AI ključ</h1>
            <p class="muted">SpeekEnglish koristi besplatan AI servis <b>Groq</b> da te razume i odgovori ti. Potrebno je samo jednom.</p>
            @if (store.groqKey()) {
              <div class="notice success"><app-icon name="check" /><div><b>Ključ je već povezan.</b><br><span class="small">Sve je spremno, idemo dalje.</span></div></div>
            } @else {
              <app-key-setup [framed]="false" (saved)="step.set(3)" />
            }
          </div>
          <div class="wizard-foot">
            @if (store.groqKey()) { <button class="btn btn-primary btn-lg btn-block" (click)="step.set(3)">Dalje <app-icon name="arrow" /></button> }
            @else { <button class="btn-link" (click)="step.set(3)">Uradiću ovo kasnije</button> }
          </div>
        }
        @case (3) {
          <div class="wizard-body">
            <div class="wizard-hero">🎯</div>
            <h1 class="center">Hajde da vidimo koliko znaš</h1>
            <p class="muted center">Kratak test (6–8 minuta) da razgovori budu baš za tvoj nivo – ni preteški, ni prelaki.</p>
            <ul class="check-list card">
              <li><app-icon name="check" class="ok" /> 15 kratkih pitanja sa ponuđenim odgovorima</li>
              <li><app-icon name="check" class="ok" /> 4 pitanja na koja odgovoriš naglas</li>
              <li><app-icon name="check" class="ok" /> Odmah vidiš svoj nivo (A1–C1)</li>
            </ul>
          </div>
          <div class="wizard-foot">
            <button class="btn btn-primary btn-lg btn-block" (click)="go(false)"><app-icon name="play" [size]="18" /> Počni test</button>
            <button class="btn-link" (click)="go(true)">Preskoči – sam ću izabrati nivo</button>
          </div>
        }
      }
    </div>
  `,
})
export class WelcomePage {
  private router = inject(Router);
  private auth = inject(AuthService);
  protected store = inject(StorageService);
  protected step = signal(1);
  protected name = signal('');

  constructor() {
    const known = this.store.settings().name || String(this.auth.user()?.user_metadata?.['full_name'] ?? '').split(' ')[0];
    this.name.set(known);
  }

  saveName(): void {
    const n = this.name().trim();
    if (!n) return;
    this.store.update('name', n);
    this.auth.updateProfile({ display_name: n }).catch(() => null);
    this.step.set(2);
  }

  go(manual: boolean): void {
    this.router.navigate(['/level-test'], { queryParams: manual ? { manual: 1 } : { start: 1 } });
  }
}

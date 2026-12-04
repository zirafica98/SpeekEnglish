import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { InstallService } from '../../core/install.service';
import { LEVELS, LEVEL_NAMES, Settings } from '../../core/models';
import { StorageService } from '../../core/storage.service';
import { supabase } from '../../core/supabase';
import { ToastService } from '../../core/toast.service';
import { VoiceService } from '../../core/voice.service';
import { DURATIONS } from '../../data/topics';
import { IconComponent } from '../../shared/icon.component';
import { KeySetupComponent } from '../../shared/key-setup.component';

@Component({
  selector: 'app-profile',
  imports: [FormsModule, RouterLink, IconComponent, KeySetupComponent],
  template: `
    <div style="max-width:640px">
      <div class="page-head"><h1>Profil</h1></div>
      <div class="card profile-head">
        <span class="avatar-circle">{{ initial() }}</span>
        <div class="grow" style="min-width:0">
          <h3>{{ s().name || 'Bez imena' }}</h3>
          <div class="muted small" style="overflow:hidden;text-overflow:ellipsis">{{ auth.user()?.email }}</div>
        </div>
        <span class="badge">{{ s().level }}</span>
      </div>

      <div class="group-title">Moj nivo i ime</div>
      <div class="card list-card">
        <div class="set-row" style="flex-direction:column;align-items:stretch">
          <div class="row"><span class="grow">Nivo engleskog: <b>{{ levelNames[s().level] }}</b></span><a class="btn-link" routerLink="/level-test">Ponovi test</a></div>
          <div class="seg">@for (l of levels; track l) { <button [class.active]="s().level === l" (click)="set('level', l)">{{ l }}</button> }</div>
        </div>
        <div class="set-row">
          <label class="field">Moje ime
            <input type="text" maxlength="40" placeholder="Tvoje ime" [ngModel]="s().name" (ngModelChange)="set('name', $event.trim())" />
          </label>
        </div>
      </div>

      <div class="group-title">Razgovor</div>
      <div class="card list-card">
        <div class="set-row" style="flex-direction:column;align-items:stretch;gap:8px">
          <span>Dužina razgovora</span>
          <div class="seg">@for (d of durations; track d) { <button [class.active]="s().duration === d" (click)="set('duration', d)">{{ d }} min</button> }</div>
        </div>
        <div class="set-row" style="flex-direction:column;align-items:stretch;gap:4px">
          <span>Brzina govora sagovornika</span>
          <input type="range" min="0.6" max="1.2" step="0.05" aria-label="Brzina govora" [ngModel]="s().rate" (ngModelChange)="set('rate', +$event)" />
          <div class="row muted tiny"><span class="grow">Sporije</span><span>Brže</span></div>
        </div>
        <label class="switch-row"><span class="grow">Titlovi<span class="muted small">Prikaži šta sagovornik govori</span></span>
          <input type="checkbox" class="switch" [ngModel]="s().captions" (ngModelChange)="set('captions', $event)" /></label>
        <label class="switch-row"><span class="grow">Ispravke tokom razgovora<span class="muted small">Odmah vidiš greške u svojim rečenicama</span></span>
          <input type="checkbox" class="switch" [ngModel]="s().liveCorr" (ngModelChange)="set('liveCorr', $event)" /></label>
        <label class="switch-row"><span class="grow">Bez ruku<span class="muted small">Mikrofon se sam uključi kad sagovornik završi</span></span>
          <input type="checkbox" class="switch" [ngModel]="s().handsFree" (ngModelChange)="set('handsFree', $event)" /></label>
      </div>

      <div class="group-title">Glas</div>
      <div class="card list-card">
        <div class="set-row"><span class="grow">Glas sagovornika</span><button class="btn btn-ghost btn-sm" (click)="testVoice()"><app-icon name="volume" [size]="18" /> Poslušaj</button></div>
        <div class="set-row"><span class="grow">Srpski glas (trener)</span><button class="btn btn-ghost btn-sm" (click)="testSerbianVoice()"><app-icon name="volume" [size]="18" /> Poslušaj</button></div>
        @if (!hasRealSerbian()) {
          <p class="muted small" style="padding-bottom:14px">Ovaj pregledač nema pravi srpski glas. Najbolji besplatni srpski glasovi su u pregledaču
            <a href="https://www.microsoft.com/edge" target="_blank" rel="noopener">Microsoft Edge</a>.</p>
        }
      </div>

      <div class="group-title">AI ključ</div>
      @if (store.groqKey()) {
        <div class="card list-card">
          <div class="set-row">
            <span class="ico-tile green"><app-icon name="check" /></span>
            <span class="grow"><b>Povezan</b><span class="muted small" style="display:block">{{ keyHint() }}</span></span>
            <button class="btn btn-ghost btn-sm" (click)="removeKey()">Ukloni</button>
          </div>
        </div>
      } @else {
        <app-key-setup />
      }

      <div class="group-title">Izgled</div>
      <div class="card list-card">
        <div class="set-row">
          <div class="seg" style="width:100%">
            <button [class.active]="s().theme === 'auto'" (click)="set('theme', 'auto')">Kao telefon</button>
            <button [class.active]="s().theme === 'light'" (click)="set('theme', 'light')"><app-icon name="sun" [size]="18" /> Svetla</button>
            <button [class.active]="s().theme === 'dark'" (click)="set('theme', 'dark')"><app-icon name="moon" [size]="18" /> Tamna</button>
          </div>
        </div>
      </div>

      <div class="card list-card" style="margin-top:14px">
        <details class="advanced">
          <summary><app-icon name="gear" [size]="20" /><span class="grow">Napredno</span><app-icon class="chev" name="down" [size]="20" /></summary>
          <div class="set-row"><label class="field">Izgled sagovornika
            <select [ngModel]="s().avatarStyle" (ngModelChange)="set('avatarStyle', $event)">
              <option value="toon">Crtani lik (preporučeno)</option>
              <option value="3d">3D – realističan (sporije učitavanje)</option>
              <option value="2d">Jednostavan crtež (najbrži)</option>
            </select></label></div>
          <div class="set-row"><label class="field">Glas sagovornika
            <select [ngModel]="s().voiceMode" (ngModelChange)="set('voiceMode', $event)">
              <option value="browser">Glas pregledača (bez limita)</option>
              <option value="groq">AI glas (prirodniji, dnevni limit)</option>
            </select>
            @if (s().voiceMode === 'groq') {
              <span class="help">Jednom prihvati uslove modela na <a href="https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english" target="_blank" rel="noopener">Groq stranici</a> (klikni „Accept“).</span>
            }</label></div>
          <div class="set-row"><label class="field">Srpski glas za trenera
            <select [ngModel]="s().srVoice" (ngModelChange)="set('srVoice', $event)">
              <option value="">Automatski</option>
              @for (v of srVoices(); track v.name) { <option [value]="v.name">{{ v.name }}</option> }
              <option value="off">Bez glasa – samo tekst</option>
            </select></label></div>
          <div class="set-row"><label class="field">Objašnjenja grešaka
            <select [ngModel]="s().lang" (ngModelChange)="set('lang', $event)">
              <option value="sr">Na srpskom</option><option value="en">Na engleskom</option>
            </select></label></div>
          <div class="set-row" style="flex-direction:column;align-items:stretch;gap:4px">
            <span>Pauza pre slanja: <b>{{ s().silence.toFixed(1) }} s</b><span class="muted small" style="display:block">Koliko da ćutiš da bi se odgovor poslao</span></span>
            <input type="range" min="1" max="4" step="0.25" aria-label="Pauza pre slanja" [ngModel]="s().silence" (ngModelChange)="set('silence', +$event)" />
          </div>
          <div class="set-row"><span class="grow muted small">Danas: {{ usage()?.requests ?? 0 }} AI zahteva · {{ (usage()?.tokens ?? 0).toLocaleString('sr') }} tokena (besplatan limit ~1.000 zahteva dnevno)</span></div>
          @if (install.canInstall()) { <div class="set-row"><span class="grow">Aplikacija na telefonu</span><button class="btn btn-ghost btn-sm" (click)="install.prompt()"><app-icon name="install" [size]="18" /> Instaliraj</button></div> }
          @if (install.iosHint()) { <div class="set-row"><span class="grow small">iPhone: u Safariju dodirni <b>Share</b> → <b>Add to Home Screen</b>.</span></div> }
          <div class="set-row"><a routerLink="/privacy" class="small">Privatnost i uslovi korišćenja</a></div>
        </details>
      </div>

      <button class="btn btn-ghost btn-block btn-lg" style="margin-top:24px" (click)="logout()"><app-icon name="logout" /> Odjavi se</button>

      <div class="card danger-zone stack" style="margin-top:24px">
        <h3 style="color:var(--danger-ink)">Obriši nalog</h3>
        <p class="small">Trajno briše profil, sve razgovore, izveštaje, rezultate testa i AI ključ. <b>Ne može da se vrati.</b></p>
        <label class="field">Za potvrdu upiši <b>OBRIŠI</b>
          <input type="text" [ngModel]="confirmText()" (ngModelChange)="confirmText.set($event)" autocomplete="off" />
        </label>
        <button class="btn btn-danger btn-block" [disabled]="confirmText() !== 'OBRIŠI' || busy()" (click)="deleteAccount()"><app-icon name="trash" [size]="20" /> Trajno obriši nalog</button>
      </div>
    </div>
  `,
})
export class ProfilePage {
  protected auth = inject(AuthService);
  protected store = inject(StorageService);
  protected install = inject(InstallService);
  private voice = inject(VoiceService);
  private router = inject(Router);
  private toast = inject(ToastService);
  protected readonly s = this.store.settings;
  protected readonly levels = LEVELS;
  protected readonly levelNames = LEVEL_NAMES;
  protected readonly durations = DURATIONS;
  protected confirmText = signal('');
  protected busy = signal(false);
  protected usage = signal<{ requests: number; tokens: number } | null>(null);
  protected srVoices = signal<SpeechSynthesisVoice[]>([]);
  protected hasRealSerbian = computed(() => this.srVoices().some(v => /^sr/i.test(v.lang)));
  protected initial = computed(() => (this.s().name || this.auth.user()?.email || '?').trim()[0]?.toUpperCase());
  protected keyHint = computed(() => this.auth.profile()?.groq_key_hint ?? `${this.store.groqKey().slice(0, 7)}…${this.store.groqKey().slice(-4)}`);

  constructor() {
    this.voice.ready.then(() => this.srVoices.set(this.voice.serbianVoices()));
    const uid = this.auth.user()?.id;
    if (uid) {
      const day = new Date().toISOString().slice(0, 10);
      supabase.from('daily_usage').select('requests,tokens').eq('user_id', uid).eq('day', day).maybeSingle()
        .then(({ data }) => this.usage.set(data as { requests: number; tokens: number } | null));
    }
  }

  set<K extends keyof Settings>(key: K, value: Settings[K]): void { this.store.update(key, value); }

  async testVoice(): Promise<void> {
    await this.voice.ready;
    const v = this.voice.pick('female');
    this.voice.speak("Hi! I'm ready for our meeting. How are you today?", { voice: v, rate: this.s().rate });
    if (!v) this.toast.show('Pregledač nema engleski glas. Koristi Google Chrome ili Edge.');
  }

  async testSerbianVoice(): Promise<void> {
    await this.voice.ready;
    const v = this.voice.pickSerbian(this.s().srVoice);
    if (!v) { this.toast.info('Srpski glas nije dostupan – objašnjenja će biti samo u tekstu.'); return; }
    this.voice.speak('Zdravo! Ovako zvuče objašnjenja grešaka na treningu.', { voice: v, rate: 1 });
  }

  async removeKey(): Promise<void> {
    if (!confirm('Ukloniti AI ključ? Bez njega razgovori neće raditi dok ga ponovo ne dodaš.')) return;
    try { await this.store.removeGroqKey(); this.toast.info('Ključ je uklonjen.'); } catch (e) { this.toast.error(e); }
  }

  async logout(): Promise<void> {
    await this.auth.signOut();
    this.router.navigate(['/login']);
  }

  async deleteAccount(): Promise<void> {
    this.busy.set(true);
    try {
      await this.auth.deleteAccount();
      this.toast.info('Nalog i svi podaci su obrisani.', 5000);
      this.router.navigate(['/login']);
    } catch (e) {
      this.toast.show(`Brisanje nije uspelo: ${(e as Error).message ?? e}`);
    } finally {
      this.busy.set(false);
    }
  }
}

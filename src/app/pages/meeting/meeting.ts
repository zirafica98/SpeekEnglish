import { Component, ElementRef, OnDestroy, OnInit, WritableSignal, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { AvatarComponent } from '../../avatar/avatar.component';
import { Avatar3dComponent, estimateSpeechMs } from '../../avatar/avatar3d.component';
import { AvatarToonComponent, TOON_PERSONAS } from '../../avatar/avatar-toon.component';
import { AvatarState } from '../../avatar/avatar-renderer';
import { AiService } from '../../core/ai.service';
import { ChatTurn, CoachStats, Correction, Hint, HistoryEntry, Persona, Topic } from '../../core/models';
import { RecorderService } from '../../core/recorder.service';
import { StorageService, dayKey } from '../../core/storage.service';
import { ToastService } from '../../core/toast.service';
import { VoiceService } from '../../core/voice.service';
import { PERSONAS, TOPICS } from '../../data/topics';
import { IconComponent } from '../../shared/icon.component';

type Status = 'idle' | 'listening' | 'thinking' | 'speaking' | 'transcribing';
type CorrState = { kind: 'pending' } | { kind: 'error'; text: string } | { kind: 'done'; c: Correction };

/** A piece of avatar speech: English (meeting partner) or Serbian (coach). */
interface SpeechPart { text: string; lang: 'en' | 'sr'; }

interface UiMessage {
  id: number;
  kind: 'ai' | 'user' | 'coach';
  text: string;
  /** Training mode: was this attempt right or wrong? */
  mark: WritableSignal<'ok' | 'wrong' | null>;
  /** Training mode: English sentence to repeat, shown under the coach's Serbian explanation */
  model?: string;
  correction: WritableSignal<CorrState | null>;
  translation: WritableSignal<string | 'loading' | null>;
}

const STATUS_LABEL: Record<Status, string> = {
  idle: 'Tvoj red – pričaj', listening: 'Slušam te…', thinking: 'Razmišljam…',
  speaking: 'Govori…', transcribing: 'Slušam šta si rekao…',
};

const fmt = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

@Component({
  selector: 'app-meeting',
  imports: [AvatarComponent, Avatar3dComponent, AvatarToonComponent, IconComponent],
  templateUrl: './meeting.html',
  host: { '(document:keydown)': 'onKey($event)', '(window:beforeunload)': 'onUnload($event)' },
})
export class MeetingPage implements OnInit, OnDestroy {
  // Query params (?topic=… or ?free=…&persona=…)
  readonly topic = input<string>();
  readonly free = input<string>();
  readonly persona = input<string>();
  /** 'coach' = training: the avatar stops you on every mistake and explains it in Serbian */
  readonly mode = input<string>();

  private ai = inject(AiService);
  private voice = inject(VoiceService);
  private recorder = inject(RecorderService);
  private store = inject(StorageService);
  private toast = inject(ToastService);
  private router = inject(Router);

  private avatar = viewChild(AvatarComponent);
  private avatar3d = viewChild(Avatar3dComponent);
  private toon = viewChild(AvatarToonComponent);
  /** Which avatar is shown: the user's choice; cartoon falls back to 3D for characters without pictures, 3D to 2D if WebGL fails. */
  protected kind = computed<'toon' | '3d' | '2d'>(() => {
    if (this.fallback2d()) return TOON_PERSONAS.has(this.p?.id ?? '') ? 'toon' : '2d';
    const st = this.s().avatarStyle ?? 'toon';
    return st === 'toon' && !TOON_PERSONAS.has(this.p?.id ?? '') ? '3d' : st;
  });
  protected use3d = computed(() => this.kind() === '3d');
  private fallback2d = signal(false);
  private micBtn = viewChild<ElementRef<HTMLElement>>('micBtn');
  private chatPanel = viewChild<ElementRef<HTMLElement>>('chatPanel');
  private typeInput = viewChild<ElementRef<HTMLInputElement>>('typeInput');

  protected readonly s = this.store.settings;
  protected t?: Topic;
  protected p!: Persona;
  protected title = '';
  protected freestyle = '';
  protected minutes = 10;
  protected coach = false;
  protected stats = signal<CoachStats>({ clean: 0, fixed: 0, skipped: 0 });

  protected status = signal<Status>('thinking');
  protected statusLabel = computed(() => this.status() === 'speaking' ? `${this.p?.name.split(' ')[0] ?? ''} govori…` : STATUS_LABEL[this.status()]);
  protected avatarState = computed<AvatarState>(() => {
    const st = this.status();
    return st === 'speaking' ? 'speaking' : st === 'thinking' ? 'thinking' : 'listening';
  });
  protected micLabel = computed(() => {
    switch (this.status()) {
      case 'listening': return this.s().handsFree ? 'Slušam… (klik = pošalji)' : 'Klikni da pošalješ';
      case 'speaking': return 'Prekini i govori';
      case 'thinking': case 'transcribing': return 'Sačekaj…';
      default: return 'Klikni i govori';
    }
  });
  protected messages = signal<UiMessage[]>([]);
  protected captions = signal('');
  protected elapsed = signal(0);
  protected elapsedLabel = computed(() => fmt(this.elapsed()));
  protected over = computed(() => this.minutes > 0 && this.elapsed() > this.minutes * 60);
  protected hints = signal<Hint[] | 'loading' | null>(null);
  /** Phone: the "Razgovor i ispravke" panel is folded by default (always open on desktop). */
  protected sheetOpen = signal(false);
  /** Training: the coach's explanation, shown as a card over the avatar. */
  protected coachCard = signal<{ text: string; model?: string } | null>(null);
  protected lastMsg = computed(() => this.messages().at(-1)?.text ?? '');
  protected fmt = fmt;
  protected readonly freePhrases = ['Could you say that again, please?', 'What do you mean by …?', 'In my opinion, …', "That's a good point, but …", 'Let me think for a second.', 'How about you?'];

  private history: ChatTurn[] = [];
  private transcript: ChatTurn[] = [];
  private system = '';
  private voiceObj: SpeechSynthesisVoice | null = null;
  private speaking = false;
  private speakToken = 0;
  private groqVoiceOff = false;
  private audioEl?: HTMLAudioElement;
  private audioDone?: () => void;
  private startedAt = Date.now();
  private ended = false;
  private busy = false;
  private micStarting = false;
  private micDenied = false;
  private lastAi = '';
  private srVoice: SpeechSynthesisVoice | null = null;
  // training state for the current question
  private attempt = 0;
  private firstAttempt = '';
  private expected = '';
  private msgId = 0;
  private timer?: ReturnType<typeof setInterval>;
  private raf = 0;

  async ngOnInit(): Promise<void> {
    const t = TOPICS.find(x => x.id === this.topic());
    const isFree = !t;
    if (isFree && this.free() === undefined && !this.persona()) { this.router.navigate(['/']); return; }
    this.t = t;
    this.p = PERSONAS[t ? t.persona : (this.persona() ?? 'emma')] ?? PERSONAS['emma'];
    this.freestyle = isFree ? (this.free() ?? '') : '';
    this.coach = this.mode() === 'coach';
    const base = t ? t.title : this.freestyle ? `Freestyle: ${this.freestyle}` : 'Freestyle chat';
    this.title = this.coach ? `🎯 Trening: ${base}` : base;
    this.minutes = this.coach ? this.s().coachDuration : this.s().duration;
    this.system = this.ai.buildSystemPrompt({ persona: this.p, topic: t, freestyle: this.freestyle, level: this.s().level, minutes: this.minutes, userName: this.s().name, coach: this.coach });

    this.timer = setInterval(() => this.elapsed.set((Date.now() - this.startedAt) / 1000), 500);
    this.raf = requestAnimationFrame(this.meterLoop);

    await this.voice.ready;
    this.voiceObj = this.voice.pick(this.p.gender);
    this.srVoice = this.voice.pickSerbian(this.s().srVoice);
    if (this.coach && !this.srVoice && this.s().srVoice !== 'off') this.toast.info('Nema srpskog glasa u ovom pregledaču, pa objašnjenja na srpskom samo prikazujem u titlu. Najbolji besplatni srpski glasovi su u pregledaču Microsoft Edge.', 9000);
    this.recorder.init().catch(() => {
      this.micDenied = true;
      this.toast.show('Mikrofon nije dozvoljen – možeš da kucaš odgovore, ili dozvoli mikrofon u pregledaču (ikonica katanca u adresnoj traci).', 'error', 8000);
    });
    this.history.push({ role: 'user', content: this.ai.openingInstruction(t) });
    this.aiTurn();
  }

  ngOnDestroy(): void {
    this.ended = true;
    this.stopSpeech();
    if (this.recorder.recording) this.recorder.stop();
    clearInterval(this.timer);
    cancelAnimationFrame(this.raf);
  }

  // ---------- conversation ----------
  private timeNote(): string {
    if (!this.minutes) return ''; // training without a time limit
    const min = (Date.now() - this.startedAt) / 60000;
    const left = this.minutes - min;
    if (left <= -2) return `Time check: the meeting is ${Math.round(-left)} minutes over time. Close the meeting now: thank the user and say goodbye.`;
    if (left <= 1.5) return `Time check: about ${Math.round(min)} of ${this.minutes} minutes have passed. Start wrapping up: briefly summarise and move towards saying goodbye.`;
    return `Time check: about ${Math.max(0, Math.round(min))} of ${this.minutes} minutes have passed.`;
  }

  private async aiTurn(): Promise<void> {
    if (this.ended) return;
    this.busy = true; this.status.set('thinking');
    let text: string;
    try {
      text = await this.ai.reply(this.system, this.history, this.timeNote());
    } catch (e) {
      if (this.ended) return;
      this.busy = false; this.status.set('idle'); this.toast.error(e);
      return;
    }
    if (this.ended) return;
    if (!text) text = 'Sorry, could you say that again?';
    this.history.push({ role: 'assistant', content: text });
    this.transcript.push({ role: 'assistant', content: text });
    this.lastAi = text;
    this.addMessage('ai', text);
    this.busy = false;
    await this.say(text);
  }

  /**
   * Speak English text and/or Serbian coach parts in order.
   * Resolves true if it finished (false if interrupted). Starts listening afterwards unless `listen` is false.
   */
  private async say(input: string | SpeechPart[], listen = true): Promise<boolean> {
    const parts: SpeechPart[] = typeof input === 'string' ? [{ text: input, lang: 'en' }] : input;
    this.stopSpeech();
    const token = ++this.speakToken;
    this.captions.set(parts.map(p => p.text).join(' '));
    this.status.set('speaking');
    this.speaking = true;
    for (const part of parts) {
      if (token !== this.speakToken) return false;
      if (part.lang === 'sr') {
        if (!this.srVoice) continue; // no Serbian voice → caption only
        for (const piece of splitQuotedEnglish(part.text)) {
          if (token !== this.speakToken) return false;
          await this.sayWithBrowserVoice(piece.text, piece.lang === 'en' ? this.voiceObj : this.srVoice, piece.lang === 'en' ? Math.min(this.s().rate, 0.85) : 1);
        }
        continue;
      }
      let rest = part.text;
      if (this.s().voiceMode === 'groq' && !this.groqVoiceOff) rest = await this.sayWithAiVoice(part.text, token);
      if (rest && token === this.speakToken) await this.sayWithBrowserVoice(rest);
    }
    if (token !== this.speakToken) return false; // interrupted
    this.speaking = false;
    if (this.ended || this.recorder.recording || this.micStarting) return true;
    this.status.set('idle');
    if (listen && this.s().handsFree && !this.micDenied && document.activeElement !== this.typeInput()?.nativeElement) this.startListening(true);
    return true;
  }

  private sayWithBrowserVoice(text: string, voice = this.voiceObj, rateFactor?: number): Promise<void> {
    const rate = rateFactor ?? this.s().rate;
    return this.voice.speak(text, {
      voice, rate,
      onStart: () => { if (this.kind() === '2d') this.avatar()?.startTalking(); },
      onWord: () => this.avatar()?.wordPulse(),
      onSentence: sentence => {
        if (voice === this.voiceObj) this.captions.set(sentence); // English: caption = the sentence being spoken
        if (this.kind() === '3d') this.avatar3d()?.speakEstimated(sentence, estimateSpeechMs(sentence, rate));
        else if (this.kind() === 'toon') this.toon()?.speakText(sentence, estimateSpeechMs(sentence, rate));
      },
      onEnd: () => { this.avatar()?.stopTalking(); this.avatar3d()?.stop(); this.toon()?.stop(); },
    });
  }

  /**
   * Speak with Groq's natural voice, sentence by sentence (max 200 chars per request).
   * Returns the part that still has to be spoken (by the browser voice) if something failed.
   */
  private async sayWithAiVoice(text: string, token: number): Promise<string> {
    const chunks = splitForTts(text);
    const requests = chunks.map(c => this.ai.tts(c, this.p.aiVoice));
    requests.forEach(r => r.catch(() => undefined)); // handled below, avoid unhandled rejections
    for (let i = 0; i < chunks.length; i++) {
      let wav: ArrayBuffer;
      try { wav = await requests[i]; }
      catch (e) {
        this.groqVoiceOff = true; // use the browser voice for the rest of this meeting
        const err = e as { status?: number; code?: string };
        if (err.code === 'model_terms_required') this.toast.show('Groq AI glas još nije aktiviran: prihvati uslove modela u Groq konzoli (link je u podešavanjima). Do tada koristim glas pregledača.', 'error', 9000);
        else if (err.status === 429) this.toast.show('Potrošen je besplatni limit za Groq AI glas. Do kraja sastanka koristim glas pregledača.', 'error', 7000);
        else this.toast.show('Groq AI glas trenutno ne radi. Koristim glas pregledača.', 'error', 5000);
        return chunks.slice(i).join(' ');
      }
      if (token !== this.speakToken) return '';
      this.captions.set(chunks[i]);
      if (this.use3d() && this.avatar3d()?.ready) await this.avatar3d()!.speakWav(wav, chunks[i]);
      else if (this.kind() === 'toon' && this.toon()) await this.toon()!.speakWav(wav, chunks[i]);
      else await this.playWav(wav);
      if (token !== this.speakToken) return '';
    }
    return '';
  }

  /** 2D mode: play WAV and animate the cartoon mouth. */
  private playWav(wav: ArrayBuffer): Promise<void> {
    return new Promise(resolve => {
      const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
      const el = new Audio(url);
      this.audioEl = el;
      const done = () => { URL.revokeObjectURL(url); this.avatar()?.stopTalking(); if (this.audioDone === done) this.audioDone = undefined; resolve(); };
      this.audioDone = done;
      el.onended = done; el.onerror = done;
      el.onplay = () => this.avatar()?.startTalking();
      el.play().catch(done);
    });
  }

  /** Stop any avatar speech (browser voice, AI voice, lip-sync). */
  private stopSpeech(): void {
    this.speakToken++;
    this.speaking = false;
    this.voice.cancel();
    this.audioEl?.pause();
    this.audioDone?.();
    this.avatar()?.stopTalking();
    this.avatar3d()?.stop();
    this.toon()?.stop();
  }

  protected on3dFailed(reason: string): void {
    this.fallback2d.set(true);
    this.toast.show(`3D lik nije mogao da se učita (${reason}). Prikazujem jednostavniji.`, 'error', 7000);
  }

  private async startListening(auto: boolean): Promise<void> {
    if (this.ended || this.busy || this.micStarting || this.recorder.recording) return;
    this.micStarting = true;
    this.interruptVoice();
    try {
      await this.recorder.start({
        autoStop: auto || this.s().handsFree,
        silenceMs: this.s().silence * 1000,
        maxWaitMs: 45000,
        onSilence: () => this.stopListening(),
        onNoSpeech: async () => { await this.recorder.stop(); if (!this.ended) this.status.set('idle'); },
      });
      this.status.set('listening');
    } catch (e) {
      console.error(e);
      this.micDenied = true; // don't keep retrying in hands-free mode; a manual click retries
      this.toast.show('Ne mogu da pristupim mikrofonu. Dozvoli ga u pregledaču ili otkucaj odgovor.', 'error', 7000);
      this.status.set('idle');
    } finally {
      this.micStarting = false;
    }
  }

  private async stopListening(): Promise<void> {
    if (!this.recorder.recording) return;
    const res = await this.recorder.stop();
    if (this.ended) return;
    if (!res || !res.hadVoice || res.seconds < 0.6) {
      this.status.set('idle'); this.toast.info('Nisam te čuo. Probaj ponovo malo glasnije. 🎤', 3000);
      return;
    }
    this.busy = true; this.status.set('transcribing');
    let text = '';
    try { text = await this.ai.transcribe(res.blob); } catch (e) { this.toast.error(e); }
    if (this.ended) return;
    this.busy = false;
    if (!text) { this.status.set('idle'); this.toast.info('Nisam razumeo. Pokušaj ponovo ili otkucaj odgovor.'); return; }
    this.userTurn(text);
  }

  private userTurn(text: string): void {
    text = text.trim();
    if (this.ended || this.busy || !text) return;
    this.hints.set(null);
    this.coachCard.set(null);
    if (this.coach) { this.coachTurn(text); return; }
    const prevAi = this.lastAi;
    this.history.push({ role: 'user', content: text });
    this.transcript.push({ role: 'user', content: text });
    const msg = this.addMessage('user', text);
    if (this.s().liveCorr) this.checkGrammar(msg, text, prevAi);
    this.aiTurn();
  }

  // ---------- training (coach) mode ----------
  private async coachTurn(text: string): Promise<void> {
    this.busy = true; this.status.set('thinking');
    this.transcript.push({ role: 'user', content: text });
    const msg = this.addMessage('user', text);
    let r;
    try {
      r = await this.ai.coachCheck({ text, question: this.lastAi, level: this.s().level, attempt: this.attempt, firstAttempt: this.firstAttempt, expected: this.expected });
    } catch (e) {
      this.busy = false; this.status.set('idle'); this.toast.error(e);
      return;
    }
    if (this.ended) return;
    this.busy = false;

    if (r.ok) {
      msg.mark.set('ok');
      this.stats.update(s => this.attempt === 0 ? { ...s, clean: s.clean + 1 } : { ...s, fixed: s.fixed + 1 });
      let praise = this.attempt > 0 ? (r.praiseSr?.trim() || 'Bravo, sad je tačno!') : '';
      if (praise && !/[.!?]$/.test(praise)) praise += '!';
      const tip = r.tipSr?.trim() ?? '';
      this.resetAttempt();
      this.history.push({ role: 'user', content: text });
      if (praise || tip) this.addMessage('coach', [praise, tip].filter(Boolean).join(' '));
      if (praise && !(await this.say([{ text: praise, lang: 'sr' }], false))) return;
      this.aiTurn();
      return;
    }

    msg.mark.set('wrong');
    this.attempt++;
    if (this.attempt === 1) { this.firstAttempt = text; this.expected = r.corrected; }
    const expl = r.explanationSr.trim();

    if (this.attempt >= 3) {
      // Third miss: show the right sentence and move on
      const lead = 'Ništa strašno, idemo dalje. Tačno se kaže:';
      const right = this.expected;
      this.addMessage('coach', lead, right);
      this.stats.update(s => ({ ...s, skipped: s.skipped + 1 }));
      this.history.push({ role: 'user', content: right });
      this.resetAttempt();
      if (!(await this.say([{ text: lead, lang: 'sr' }, { text: right, lang: 'en' }], false))) return;
      this.aiTurn();
      return;
    }
    if (this.attempt === 2) {
      // Second miss: give the correct sentence to repeat
      const lead = `${expl ? expl + ' ' : ''}Ponovi za mnom:`;
      this.addMessage('coach', lead, this.expected);
      await this.say([{ text: lead, lang: 'sr' }, { text: this.expected, lang: 'en' }]);
      return;
    }
    // First miss: explain and ask to try again
    const ask = `${expl || 'Tu postoji mala greška.'} Pokušaj ponovo da kažeš celu rečenicu.`;
    this.addMessage('coach', ask);
    await this.say([{ text: ask, lang: 'sr' }]);
  }

  private resetAttempt(): void { this.attempt = 0; this.firstAttempt = ''; this.expected = ''; }

  private async checkGrammar(msg: UiMessage, text: string, prevAi: string): Promise<void> {
    msg.correction.set({ kind: 'pending' });
    try {
      const c = await this.ai.correct(text, prevAi, this.s().level, this.s().lang);
      msg.correction.set(c ? { kind: 'done', c } : null);
    } catch (e) {
      msg.correction.set({ kind: 'error', text: (e as { status?: number }).status === 429 ? 'Provera preskočena (limit).' : 'Provera nije uspela.' });
    }
    this.scrollChat();
  }

  private addMessage(kind: UiMessage['kind'], text: string, model?: string): UiMessage {
    const m: UiMessage = { id: ++this.msgId, kind, text, model, mark: signal(null), correction: signal(null), translation: signal(null) };
    this.messages.update(list => [...list, m]);
    if (kind === 'coach') this.coachCard.set({ text, model });
    this.scrollChat();
    return m;
  }

  private scrollChat(): void {
    setTimeout(() => { const el = this.chatPanel()?.nativeElement; if (el) el.scrollTop = el.scrollHeight; }, 50);
  }

  private interruptVoice(): void {
    if (this.speaking) this.stopSpeech();
  }

  // ---------- UI actions ----------
  protected micClick(): void {
    this.coachCard.set(null);
    if (this.recorder.recording) this.stopListening();
    else { this.micDenied = false; this.startListening(false); }
  }

  protected async sendTyped(): Promise<void> {
    const input = this.typeInput()?.nativeElement;
    const text = input?.value.trim() ?? '';
    if (!input || !text || this.busy) return;
    input.value = '';
    if (this.recorder.recording) await this.recorder.stop();
    this.interruptVoice();
    this.userTurn(text);
  }

  protected toggleCaptions(): void { this.store.update('captions', !this.s().captions); }

  protected toggleTranscript(): void {
    this.store.update('showTranscript', !this.s().showTranscript);
    if (this.s().showTranscript) this.scrollChat();
  }

  protected toggleSheet(): void {
    this.sheetOpen.update(v => !v);
    if (this.sheetOpen()) this.scrollChat();
  }

  protected async translate(m: UiMessage): Promise<void> {
    m.translation.set('loading');
    try { m.translation.set(await this.ai.translate(m.text)); this.scrollChat(); }
    catch (e) { m.translation.set(null); this.toast.error(e); }
  }

  protected async replay(text = this.lastAi): Promise<void> {
    if (!text || this.busy) return;
    if (this.recorder.recording) await this.recorder.stop();
    this.say(text);
  }

  protected async showHints(): Promise<void> {
    this.hints.set('loading');
    try { this.hints.set(await this.ai.hint(this.history.slice(1), this.s().level)); }
    catch (e) { this.hints.set(null); this.toast.error(e); }
  }

  protected sayHint(h: Hint): void {
    this.voice.speak(h.en, { voice: this.voice.pick('female'), rate: Math.min(this.s().rate, 0.85) });
  }

  protected async end(): Promise<void> {
    if (this.ended) return;
    this.ngOnDestroy();
    const userTurns = this.transcript.filter(m => m.role === 'user').length;
    if (!userTurns) { this.router.navigate(['/']); return; }
    const mode = this.coach ? 'coach' as const : 'meeting' as const;
    const entry: HistoryEntry = {
      date: Date.now(), day: dayKey(), title: this.title, topicId: this.t?.id ?? 'freestyle',
      minutes: Math.max(1, Math.round((Date.now() - this.startedAt) / 60000)), userTurns,
      level: this.s().level, transcript: this.transcript, report: null,
      config: { mode, ...(this.t ? { topicId: this.t.id } : { freestyle: this.freestyle, personaId: this.p.id }) },
      mode, coachStats: this.coach ? this.stats() : undefined,
    };
    this.store.saveEntry(entry);
    this.router.navigate(['/report', entry.date]); // the report page generates the report
  }

  private meterLoop = (): void => {
    const l = this.recorder.recording ? this.recorder.level() : 0;
    this.micBtn()?.nativeElement.style.setProperty('--ring', `${10 + Math.round(l * 26)}px`);
    this.raf = requestAnimationFrame(this.meterLoop);
  };

  protected onKey(e: KeyboardEvent): void {
    const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes((document.activeElement as HTMLElement | null)?.tagName ?? '');
    if (e.code === 'Space' && !typing && !e.repeat) { e.preventDefault(); this.micClick(); }
    if (!typing && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.key === 'c' || e.key === 'C') this.toggleCaptions();
      if (e.key === 't' || e.key === 'T') this.toggleTranscript();
    }
    if (e.key === 'Escape') {
      if (this.speaking) { this.interruptVoice(); this.status.set('idle'); }
      else (document.activeElement as HTMLElement | null)?.blur();
    }
  }

  protected onUnload(e: BeforeUnloadEvent): void {
    if (!this.ended && this.transcript.some(m => m.role === 'user')) e.preventDefault();
  }
}

/** Split text into sentence chunks of at most ~190 characters (Groq TTS limit is 200). */
function splitForTts(text: string): string[] {
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*["')\]]*\s*/g) ?? [text];
  const out: string[] = [];
  for (const raw of sentences) {
    let s = raw.trim();
    while (s.length > 190) {
      const cut = Math.max(s.lastIndexOf(',', 190), s.lastIndexOf(' ', 190));
      const at = cut > 40 ? cut + 1 : 190;
      out.push(s.slice(0, at).trim()); s = s.slice(at).trim();
    }
    if (s) {
      const last = out[out.length - 1];
      if (last && last.length + s.length < 120) out[out.length - 1] = `${last} ${s}`; // fewer requests
      else out.push(s);
    }
  }
  return out;
}

/**
 * Serbian explanations quote English words ("went"). Split them out so the English voice
 * pronounces them and the Serbian voice reads only Serbian.
 */
function splitQuotedEnglish(text: string): SpeechPart[] {
  const parts: SpeechPart[] = [];
  const re = /["“”„]([^"“”„]+)["“”„]/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const before = text.slice(last, m.index).replace(/[\s→:–-]+$/, ' ').trim();
    if (before) parts.push({ text: before, lang: 'sr' });
    parts.push({ text: m[1].trim(), lang: 'en' });
    last = m.index + m[0].length;
  }
  const rest = text.slice(last).replace(/^[\s→,.:;–-]+/, '').trim();
  if (rest) parts.push({ text: rest, lang: 'sr' });
  return parts.length ? parts : [{ text, lang: 'sr' }];
}

import { Component, OnDestroy, computed, effect, input, signal } from '@angular/core';
import { Persona } from '../core/models';
/** What the avatar is doing (drives small head movements). */
export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking';

/** Mouth shapes we have a picture for (+ 'blink' for the eyes). */
type Frame = 'base' | 'small' | 'wide' | 'round' | 'teeth' | 'blink';
const FRAMES: Frame[] = ['base', 'small', 'wide', 'round', 'teeth', 'blink'];


/** Mouth shape for a syllable, from its vowels. Kept calm: mostly half-open, wide/round only for clear vowels. */
function syllableShape(syl: string): Frame {
  if (/ee|ea|ie/.test(syl)) return 'teeth';
  if (/oo|ou|ow|o|u|w/.test(syl) && !/a/.test(syl)) return 'round';
  if (/a/.test(syl) && syl.length > 1) return 'wide';
  return 'small';
}

/**
 * Text → mouth timeline: one mouth shape per syllable, closed mouth at commas / full stops. Weights are relative durations.
 */
function timeline(text: string): { f: Frame; w: number }[] {
  const out: { f: Frame; w: number }[] = [];
  for (const token of text.toLowerCase().match(/[a-z']+|[,.;:!?]/g) ?? []) {
    if (/[,.;:!?]/.test(token)) { out.push({ f: 'base', w: token === ',' ? 1.2 : 2 }); continue; }
    const syllables = token.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$)?/g) ?? [token];
    for (const syl of syllables) {
      const f = syllableShape(syl);
      const last = out[out.length - 1];
      // same shape twice in a row → alternate with half-open, so the mouth still visibly moves
      out.push({ f: last?.f === f ? (f === 'small' ? 'base' : 'small') : f, w: 1 });
    }
  }
  return out;
}

/** Rough speaking time for a text (browser voices don't report their real length). */
export function estimateSpeechMs(text: string, rate: number): number {
  return (text.length / (14.5 * rate)) * 1000 + 150;
}

/** Never change the mouth faster than this (ms) – faster looks like flickering. */
const MIN_FRAME_MS = 140;

/**
 * Cartoon avatar (pictures made with ChatGPT): swaps mouth pictures in sync with speech,
 * blinks, breathes and tilts its head a little.
 */
@Component({
  selector: 'app-avatar-toon',
  template: `
    <div class="toon" [class.talking]="talking()" [attr.data-state]="state()">
      @for (f of frames; track f) {
        <img [src]="src(f)" alt="" [class.on]="frame() === f" draggable="false" (load)="loaded.set(loaded() + 1)" />
      }
    </div>
    @if (loaded() === 0) { <div class="th-loading"><div class="spinner"></div></div> }
  `,
  host: { class: 'toon-wrap', '[attr.aria-label]': 'persona().name', role: 'img' },
})
export class AvatarToonComponent implements OnDestroy {
  readonly persona = input.required<Persona>();
  readonly state = input<AvatarState>('idle');

  protected readonly frames = FRAMES;
  protected frame = signal<Frame>('base');
  protected talking = signal(false);
  protected loaded = signal(0);
  private folder = computed(() => `/toon/${this.persona().id}`);

  private raf = 0;
  private blinkTimer?: ReturnType<typeof setTimeout>;
  private mouth: Frame = 'base';
  private blinking = false;
  private audio?: { ctx: AudioContext; src: AudioBufferSourceNode };
  private destroyed = false;

  constructor() {
    this.scheduleBlink();
    effect(() => { this.persona(); this.loaded.set(0); });
  }

  protected src(f: Frame): string { return `${this.folder()}/${f}.webp`; }

  /** Lip-sync from text only (browser voice): mouth shapes spread over the estimated duration. */
  speakText(text: string, ms: number): void {
    this.stop();
    const tl = timeline(text);
    const total = tl.reduce((s, x) => s + x.w, 0) || 1;
    const start = performance.now();
    this.talking.set(true);
    const tick = () => {
      let t = ((performance.now() - start) / ms) * total;
      if (t >= total) t = total * 0.85 + (t % (total * 0.15)); // voice slower than estimated: keep talking softly until stop()
      let acc = 0, f: Frame = 'base';
      for (const x of tl) { acc += x.w; if (acc >= t) { f = x.f; break; } }
      this.setMouth(f);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }


  /** Play a WAV (AI voice) and move the mouth with its loudness + the text's mouth shapes. */
  async speakWav(wav: ArrayBuffer, text: string): Promise<void> {
    this.stop();
    const ctx = new AudioContext();
    let buffer: AudioBuffer;
    try { buffer = await ctx.decodeAudioData(wav.slice(0)); } catch { ctx.close(); return; }
    if (this.destroyed) { ctx.close(); return; }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser).connect(ctx.destination);
    this.audio = { ctx, src };
    const tl = timeline(text);
    const total = tl.reduce((s, x) => s + x.w, 0) || 1;
    const data = new Float32Array(analyser.fftSize);
    this.talking.set(true);
    return new Promise(resolve => {
      const done = () => { cancelAnimationFrame(this.raf); this.setMouth('base', true); this.talking.set(false); ctx.close().catch(() => undefined); if (this.audio?.src === src) this.audio = undefined; resolve(); };
      src.onended = done;
      const start = ctx.currentTime;
      const tick = () => {
        analyser.getFloatTimeDomainData(data);
        let sum = 0; for (const v of data) sum += v * v;
        const rms = Math.sqrt(sum / data.length);
        let f: Frame = 'base';
        if (rms > 0.02) {
          const t = ((ctx.currentTime - start) / buffer.duration) * total;
          let acc = 0; f = 'small';
          for (const x of tl) { acc += x.w; if (acc >= t) { f = x.f; break; } }
          if (f === 'base') f = 'small';
          if (rms < 0.06 && (f === 'wide' || f === 'teeth')) f = 'small';
        }
        this.setMouth(f);
        this.raf = requestAnimationFrame(tick);
      };
      src.start();
      tick();
    });
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    if (this.audio) { try { this.audio.src.stop(); } catch { /* already stopped */ } }
    this.setMouth('base', true);
    this.talking.set(false);
  }


  private lastChange = 0;

  private setMouth(f: Frame, force = false): void {
    if (f === this.mouth) return;
    const now = performance.now();
    if (!force && now - this.lastChange < MIN_FRAME_MS) return;
    this.lastChange = now;
    this.mouth = f;
    if (!this.blinking) this.frame.set(f);
  }

  private scheduleBlink(): void {
    this.blinkTimer = setTimeout(() => {
      if (this.destroyed) return;
      if (this.mouth === 'base') { // the blink picture has a closed mouth
        this.blinking = true; this.frame.set('blink');
        setTimeout(() => { this.blinking = false; this.frame.set(this.mouth); }, 140);
      }
      this.scheduleBlink();
    }, 2200 + Math.random() * 3800);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    clearTimeout(this.blinkTimer);
    this.stop();
  }
}

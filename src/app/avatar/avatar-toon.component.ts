import { Component, OnDestroy, computed, effect, input, signal } from '@angular/core';
import { Persona } from '../core/models';
import { AvatarState } from './avatar-renderer';

/** Mouth shapes we have a picture for (+ 'blink' for the eyes). */
type Frame = 'base' | 'small' | 'wide' | 'round' | 'teeth' | 'blink';
const FRAMES: Frame[] = ['base', 'small', 'wide', 'round', 'teeth', 'blink'];

/** Characters that have cartoon pictures in /public/toon/<id>/. */
export const TOON_PERSONAS = new Set(['emma', 'james', 'sofia', 'michael']);

/** Letter → mouth shape (rough English visemes). */
function viseme(ch: string): Frame {
  if ('a'.includes(ch)) return 'wide';
  if ('eiy'.includes(ch)) return 'teeth';
  if ('ouwq'.includes(ch)) return 'round';
  if ('mbp'.includes(ch)) return 'base';
  if (/[a-z]/.test(ch)) return 'small';
  return 'base'; // space / punctuation → lips close briefly
}

/** Mouth shapes for a text, one per letter group, with relative weights (vowels last longer). */
function timeline(text: string): { f: Frame; w: number }[] {
  const out: { f: Frame; w: number }[] = [];
  for (const raw of text.toLowerCase()) {
    const f = viseme(raw);
    const w = /[aeiouy]/.test(raw) ? 1.4 : /[a-z]/.test(raw) ? 0.8 : /[,.;:!?]/.test(raw) ? 2.2 : 0.6;
    const last = out[out.length - 1];
    if (last && last.f === f) last.w += w * 0.6; else out.push({ f, w });
  }
  return out;
}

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
      const t = ((performance.now() - start) / ms) * total;
      if (t >= total) { this.setMouth('base'); this.talking.set(false); return; }
      let acc = 0, f: Frame = 'base';
      for (const x of tl) { acc += x.w; if (acc >= t) { f = x.f; break; } }
      this.setMouth(f);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Browser voice without timing info: keep the mouth moving until stop(). */
  startTalking(): void {
    if (this.talking()) return;
    this.speakText('hello there how are you doing today '.repeat(40), 60000);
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
      const done = () => { cancelAnimationFrame(this.raf); this.setMouth('base'); this.talking.set(false); ctx.close().catch(() => undefined); if (this.audio?.src === src) this.audio = undefined; resolve(); };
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
          if (rms < 0.05 && f === 'wide') f = 'small';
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
    this.setMouth('base');
    this.talking.set(false);
  }

  stopTalking(): void { this.stop(); }
  wordPulse(): void { /* timing comes from speakText */ }

  private setMouth(f: Frame): void {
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

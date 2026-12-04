import { AfterViewInit, Component, ElementRef, OnDestroy, effect, input, output, signal, viewChild } from '@angular/core';
import type { TalkingHead } from '@met4citizen/talkinghead';
import { Persona } from '../core/models';
import { AvatarState } from './avatar-renderer';

/**
 * Realistic 3D avatar (TalkingHead + three.js) with lip-sync.
 * The library is loaded lazily, so the 2D mode never downloads three.js.
 */
@Component({
  selector: 'app-avatar3d',
  template: `
    <div class="th-node" #node></div>
    @if (progress() < 100) {
      <div class="th-loading"><div class="spinner"></div>Učitavam 3D avatar… {{ progress() }}%</div>
    }
  `,
  host: { class: 'avatar3d-wrap' },
})
export class Avatar3dComponent implements AfterViewInit, OnDestroy {
  readonly persona = input.required<Persona>();
  readonly state = input<AvatarState>('idle');
  /** Emitted when WebGL or the model can't be loaded → caller switches to the 2D avatar. */
  readonly failed = output<string>();

  protected progress = signal(0);
  private node = viewChild.required<ElementRef<HTMLElement>>('node');
  private head?: TalkingHead;
  private pending?: () => void;
  private destroyed = false;

  constructor() {
    effect(() => {
      const s = this.state();
      if (!this.head || this.progress() < 100) return;
      if (s === 'listening') this.head.makeEyeContact(3000);
    });
  }

  async ngAfterViewInit(): Promise<void> {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) throw new Error('WebGL2 is not available');
      const [{ TalkingHead }, { LipsyncEn }] = await Promise.all([
        import('@met4citizen/talkinghead'),
        import('@met4citizen/talkinghead/modules/lipsync-en.mjs'),
      ]);
      if (this.destroyed) return;
      const head = new TalkingHead(this.node().nativeElement, {
        lipsyncModules: [], // loaded manually below (the library's dynamic import doesn't survive bundling)
        lipsyncLang: 'en',
        cameraView: 'upper',
        cameraY: -0.25, // frame the head a bit lower, like a webcam shot
        cameraDistance: 0.3,
        cameraRotateEnable: false,
        modelFPS: 30,
        avatarMood: 'neutral',
        avatarSpeakingEyeContact: 0.7,
        avatarListeningEyeContact: 0.8,
        lightAmbientIntensity: 2.2,
        lightDirectIntensity: 25,
      });
      head.lipsync['en'] = new LipsyncEn();
      this.head = head;
      const m = this.persona().model3d;
      await head.showAvatar(
        { url: m.url, body: m.body, avatarMood: m.mood ?? 'neutral', lipsyncLang: 'en', baseline: m.baseline, retarget: m.retarget },
        ev => { if (ev.lengthComputable) this.progress.set(Math.min(99, Math.round((ev.loaded / ev.total) * 100))); },
      );
      if (this.destroyed) { head.dispose(); return; }
      // Phones (tall stage): raise the head so the caption below doesn't cover the face.
      const el = this.node().nativeElement;
      const lift = el.clientHeight > el.clientWidth * 1.1 ? 0.22 : 0;
      const cam = { cameraY: -0.25, cameraDistance: 0.3, ...m.camera };
      head.setView('upper', { ...cam, cameraY: cam.cameraY + lift });
      this.progress.set(100);
    } catch (e) {
      console.error('3D avatar failed:', e);
      if (!this.destroyed) this.failed.emit(e instanceof Error ? e.message : String(e));
    }
  }

  get ready(): boolean { return !!this.head && this.progress() >= 100; }

  /** Lip-sync without real audio (browser voice): silent buffer + estimated word timings. */
  speakEstimated(text: string, durationMs: number): void {
    if (!this.ready) return;
    const head = this.head!;
    head.stopSpeaking();
    const ctx = head.audioCtx;
    if (ctx.state === 'suspended') ctx.resume();
    const sec = Math.max(0.3, durationMs / 1000);
    const audio = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * sec), ctx.sampleRate);
    head.speakAudio({ audio, ...wordTimings(text, sec * 1000) }, { isRaw: false });
  }

  /** Play real speech audio (WAV) with lip-sync. Resolves when it finishes or is stopped. */
  async speakWav(wav: ArrayBuffer, text: string): Promise<void> {
    if (!this.ready) return;
    const head = this.head!;
    const ctx = head.audioCtx;
    if (ctx.state === 'suspended') await ctx.resume();
    const audio = await ctx.decodeAudioData(wav);
    return new Promise<void>(resolve => {
      this.pending = resolve;
      head.speakAudio({ audio, ...wordTimings(text, audio.duration * 1000) });
      head.speakMarker(() => { if (this.pending === resolve) this.pending = undefined; resolve(); });
    });
  }

  stop(): void {
    this.head?.stopSpeaking();
    const p = this.pending; this.pending = undefined; p?.();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stop();
    try { this.head?.dispose(); } catch { /* ignore */ }
  }
}

/** Spread words over the duration, weighted by length (+ pauses after punctuation). */
function wordTimings(text: string, totalMs: number): { words: string[]; wtimes: number[]; wdurations: number[] } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const weights = words.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 2 + (/[,.!?;:]$/.test(w) ? 3 : 0));
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const usable = totalMs * 0.94;
  const wtimes: number[] = []; const wdurations: number[] = [];
  let t = totalMs * 0.03;
  words.forEach((_, i) => {
    const d = (weights[i] / sum) * usable;
    wtimes.push(Math.round(t));
    wdurations.push(Math.round(d * (/[,.!?;:]$/.test(words[i]) ? 0.75 : 0.95)));
    t += d;
  });
  return { words, wtimes, wdurations };
}

/** Rough duration of browser TTS for a sentence (≈14.5 characters/second at rate 1). */
export function estimateSpeechMs(text: string, rate: number): number {
  return (text.length / (14.5 * rate)) * 1000 + 150;
}

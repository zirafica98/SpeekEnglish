import { Component, OnDestroy, effect, input, signal } from '@angular/core';
import { Persona } from '../core/models';

/** What the avatar is doing (drives small head movements). */
export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking';

/** Rough speaking time for a text (browser voices don't report their real length). */
export function estimateSpeechMs(text: string, rate: number): number {
  return (text.length / (14.5 * rate)) * 1000 + 150;
}

/**
 * Cartoon avatar (picture made with ChatGPT). Kept calm on purpose: no mouth swapping.
 * It blinks and breathes; while speaking it nods gently and a soft ring pulses around it.
 */
@Component({
  selector: 'app-avatar-toon',
  template: `
    <div class="toon" [class.talking]="talking()" [attr.data-state]="state()">
      <div class="toon-glow" aria-hidden="true"></div>
      <img [src]="'/toon/' + persona().id + '/base.webp'" alt="" draggable="false" (load)="loaded.set(true)" />
      <img class="toon-blink" [class.on]="blink()" [src]="'/toon/' + persona().id + '/blink.webp'" alt="" draggable="false" />
    </div>
    @if (!loaded()) { <div class="th-loading"><div class="spinner"></div></div> }
  `,
  host: { class: 'toon-wrap', '[attr.aria-label]': 'persona().name', role: 'img' },
})
export class AvatarToonComponent implements OnDestroy {
  readonly persona = input.required<Persona>();
  readonly state = input<AvatarState>('idle');

  protected talking = signal(false);
  protected blink = signal(false);
  protected loaded = signal(false);

  private blinkTimer?: ReturnType<typeof setTimeout>;
  private talkTimer?: ReturnType<typeof setTimeout>;
  private audio?: HTMLAudioElement;
  private audioDone?: () => void;
  private destroyed = false;

  constructor() {
    this.scheduleBlink();
    effect(() => { this.persona(); this.loaded.set(false); });
  }

  /** Browser voice: show "speaking" for about this long (stop() ends it earlier). */
  speakText(_text: string, ms: number): void {
    clearTimeout(this.talkTimer);
    this.talking.set(true);
    this.talkTimer = setTimeout(() => this.talking.set(false), ms + 400);
  }

  /**
   * AI voice: play the WAV with a normal <audio> element (works on phones without extra permission).
   * Resolves true when it played to the end, false if the browser refused to play it.
   */
  speakWav(wav: ArrayBuffer): Promise<boolean> {
    this.stop();
    return new Promise(resolve => {
      const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
      const el = new Audio(url);
      this.audio = el;
      let ok = true;
      const done = () => {
        URL.revokeObjectURL(url);
        this.talking.set(false);
        if (this.audioDone === done) { this.audioDone = undefined; this.audio = undefined; }
        resolve(ok);
      };
      this.audioDone = done;
      el.onended = done;
      el.onerror = () => { ok = false; done(); };
      el.onplay = () => this.talking.set(true);
      el.play().catch(() => { ok = false; done(); });
    });
  }

  stop(): void {
    clearTimeout(this.talkTimer);
    this.audio?.pause();
    this.audioDone?.();
    this.talking.set(false);
  }

  private scheduleBlink(): void {
    this.blinkTimer = setTimeout(() => {
      if (this.destroyed) return;
      this.blink.set(true);
      setTimeout(() => this.blink.set(false), 150);
      this.scheduleBlink();
    }, 2500 + Math.random() * 3500);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    clearTimeout(this.blinkTimer);
    this.stop();
  }
}

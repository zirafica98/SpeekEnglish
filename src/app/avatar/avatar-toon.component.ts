import { Component, OnDestroy, input, signal } from '@angular/core';
import { Persona } from '../core/models';

/** What the conversation partner is doing (kept for the meeting page; the picture itself never moves). */
export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking';

/** Rough speaking time for a text (browser voices don't report their real length). */
export function estimateSpeechMs(text: string, rate: number): number {
  return (text.length / (14.5 * rate)) * 1000 + 150;
}

/**
 * Conversation partner shown like a call app (Teams, Meet): a still round profile picture.
 * Nothing moves; while they speak, a coloured ring is shown around the picture.
 */
@Component({
  selector: 'app-avatar-toon',
  template: `
    <div class="call-tile">
      <div class="call-photo" [class.talking]="talking()">
        <img [src]="'/toon/' + persona().id + '/photo.webp'" alt="" draggable="false" />
      </div>
      <div class="call-name">{{ persona().name }}</div>
    </div>
  `,
  host: { class: 'toon-wrap', '[attr.aria-label]': 'persona().name', role: 'img' },
})
export class AvatarToonComponent implements OnDestroy {
  readonly persona = input.required<Persona>();
  readonly state = input<AvatarState>('idle');

  protected talking = signal(false);

  private talkTimer?: ReturnType<typeof setTimeout>;
  private audio?: HTMLAudioElement;
  private audioDone?: () => void;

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

  ngOnDestroy(): void {
    this.stop();
  }
}

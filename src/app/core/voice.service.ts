import { Injectable } from '@angular/core';
import { Gender } from './models';

const PREFERRED: Record<Gender, string[]> = {
  female: ['Google US English', 'Samantha', 'Microsoft Aria', 'Microsoft Jenny', 'Karen', 'Moira', 'Tessa', 'Google UK English Female', 'Serena', 'Ava', 'Allison', 'Susan', 'Zoe'],
  male: ['Google UK English Male', 'Daniel', 'Microsoft Guy', 'Microsoft Ryan', 'Alex', 'Tom', 'Aaron', 'Fred', 'Oliver', 'Arthur', 'Rishi'],
};
const NOVELTY = /Novelty|Bad News|Bells|Bubbles|Whisper|Zarvox|Trinoids|Cellos|Organ|Jester|Superstar|Wobble|Boing/i;

export interface SpeakOptions {
  voice?: SpeechSynthesisVoice | null;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onWord?: () => void;
  /** Called when each sentence starts being spoken (used for 3D lip-sync). */
  onSentence?: (sentence: string) => void;
}

/** Free text-to-speech using the browser's built-in voices. */
@Injectable({ providedIn: 'root' })
export class VoiceService {
  private synth = window.speechSynthesis;
  private voices: SpeechSynthesisVoice[] = [];
  private allVoices: SpeechSynthesisVoice[] = [];
  private token = Symbol();
  private keep: SpeechSynthesisUtterance[] = [];
  speaking = false;

  readonly ready: Promise<void> = new Promise(resolve => {
    const load = () => {
      this.allVoices = this.synth.getVoices();
      this.voices = this.allVoices.filter(v => /^en[-_]/i.test(v.lang));
      if (this.voices.length) resolve();
    };
    load();
    this.synth.addEventListener?.('voiceschanged', load);
    setTimeout(resolve, 1500);
  });

  pick(gender: Gender): SpeechSynthesisVoice | null {
    // Natural (neural) voices first – e.g. Microsoft Edge's "Aria Online (Natural)"
    for (const name of PREFERRED[gender]) {
      const v = this.voices.find(v => v.name.includes(name.replace('Microsoft ', '')) && /natural/i.test(v.name));
      if (v) return v;
    }
    for (const name of PREFERRED[gender]) {
      const v = this.voices.find(v => v.name.startsWith(name) && !NOVELTY.test(v.name));
      if (v) return v;
    }
    return this.voices.find(v => /en[-_]US/i.test(v.lang)) ?? this.voices[0] ?? null;
  }

  /** Voice for Serbian text: Serbian, else Croatian/Bosnian (very close, reads Serbian Latin well). */
  pickSerbian(preferredName = ''): SpeechSynthesisVoice | null {
    if (preferredName === 'off') return null;
    const list = this.serbianVoices();
    return list.find(v => v.name === preferredName) ?? list[0] ?? null;
  }

  /**
   * Voices that can read Serbian Latin, best first: Serbian (natural/neural first, Latin script first),
   * then Croatian and Bosnian. Microsoft Edge offers natural Serbian voices for free.
   */
  serbianVoices(): SpeechSynthesisVoice[] {
    const score = (v: SpeechSynthesisVoice) => {
      const lang = v.lang.toLowerCase().replace('_', '-');
      const base = lang.startsWith('sr') ? 0 : lang.startsWith('hr') ? 10 : lang.startsWith('bs') ? 20 : 99;
      const natural = /natural|neural|online|premium|enhanced/i.test(v.name) ? 0 : 5;
      const latin = lang.includes('latn') ? 0 : 1;
      return base + natural + latin;
    };
    return this.allVoices.filter(v => score(v) < 99).sort((a, b) => score(a) - score(b));
  }

  /** Speak sentence-by-sentence (avoids Chrome's ~15 s cut-off). Resolves when finished or cancelled. */
  speak(text: string, o: SpeakOptions = {}): Promise<void> {
    this.cancel();
    const parts = text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*["')\]]*\s*/g) ?? [text];
    const token = (this.token = Symbol());
    this.speaking = true;
    return new Promise(resolve => {
      let i = 0; let started = false;
      const finish = () => { if (this.token === token) this.speaking = false; o.onEnd?.(); resolve(); };
      const next = () => {
        if (this.token !== token || i >= parts.length) return finish();
        const sentence = parts[i++].trim();
        const u = new SpeechSynthesisUtterance(sentence);
        if (o.voice) { u.voice = o.voice; u.lang = o.voice.lang; } else u.lang = 'en-US';
        u.rate = o.rate ?? 0.9;
        u.onstart = () => { if (!started) { started = true; o.onStart?.(); } o.onSentence?.(sentence); };
        u.onboundary = e => { if (e.name === 'word' || e.name === undefined) o.onWord?.(); };
        u.onend = next;
        u.onerror = next;
        this.keep = [u]; // keep a reference (Chrome garbage-collects utterances otherwise)
        this.synth.speak(u);
      };
      next();
    });
  }

  cancel(): void {
    this.token = Symbol();
    this.synth.cancel();
    this.speaking = false;
  }
}

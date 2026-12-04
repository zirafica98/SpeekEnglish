// Minimal typings for @met4citizen/talkinghead (the package ships plain JS).
declare module '@met4citizen/talkinghead' {
  export interface TalkingHeadAvatar {
    url: string;
    body?: 'M' | 'F';
    avatarMood?: string;
    lipsyncLang?: string;
    baseline?: Record<string, number>;
    retarget?: Record<string, unknown>;
  }
  export interface SpeakAudio {
    audio: AudioBuffer | ArrayBuffer[];
    words: string[];
    wtimes: number[];
    wdurations: number[];
  }
  export class TalkingHead {
    constructor(node: HTMLElement, opt?: Record<string, unknown>);
    audioCtx: AudioContext;
    isSpeaking: boolean;
    lipsync: Record<string, unknown>;
    showAvatar(avatar: TalkingHeadAvatar, onprogress?: ((ev: ProgressEvent) => void) | null): Promise<void>;
    setView(view: 'full' | 'mid' | 'upper' | 'head', opt?: Record<string, number>): void;
    setMood(mood: string): void;
    speakAudio(audio: SpeakAudio, opt?: Record<string, unknown>, onsubtitles?: ((s: string) => void) | null): void;
    speakMarker(onmarker: () => void): void;
    stopSpeaking(): void;
    lookAtCamera(t: number): void;
    makeEyeContact(t: number): void;
    playGesture(name: string, dur?: number, mirror?: boolean, ms?: number): void;
    start(): void;
    stop(): void;
    dispose(): void;
  }
}

declare module '@met4citizen/talkinghead/modules/lipsync-en.mjs' {
  export class LipsyncEn {}
}

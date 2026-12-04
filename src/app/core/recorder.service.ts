import { Injectable } from '@angular/core';

export interface RecordingResult { blob: Blob; seconds: number; hadVoice: boolean; }

export interface RecordOptions {
  /** Stop automatically after the user spoke and then stayed quiet for `silenceMs`. */
  autoStop?: boolean;
  silenceMs?: number;
  maxWaitMs?: number;
  onSilence?: () => void;
  onNoSpeech?: () => void;
}

/** Microphone recording with a simple level meter and silence detection. */
@Injectable({ providedIn: 'root' })
export class RecorderService {
  private stream?: MediaStream;
  private ctx?: AudioContext;
  private analyser?: AnalyserNode;
  private buf?: Uint8Array<ArrayBuffer>;
  private rec?: MediaRecorder;
  private chunks: Blob[] = [];
  private peak = 0;
  private voicedFrames = 0;
  private startedAt = 0;
  private watchRaf = 0;

  async init(): Promise<void> {
    if (this.stream) return;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.ctx = new AudioContext();
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    src.connect(this.analyser);
    this.buf = new Uint8Array(this.analyser.fftSize);
  }

  get recording(): boolean { return this.rec?.state === 'recording'; }

  /** Current input level 0..1 */
  level(): number {
    if (!this.analyser || !this.buf) return 0;
    this.analyser.getByteTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) { const x = (v - 128) / 128; sum += x * x; }
    return Math.min(1, Math.sqrt(sum / this.buf.length) * 4);
  }

  async start(o: RecordOptions = {}): Promise<void> {
    await this.init();
    if (this.ctx!.state === 'suspended') await this.ctx!.resume();
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(this.stream!, mime ? { mimeType: mime } : undefined);
    this.rec = rec;
    this.chunks = []; this.peak = 0; this.voicedFrames = 0; this.startedAt = performance.now();
    const silenceMs = o.silenceMs ?? 1800, maxWaitMs = o.maxWaitMs ?? 30000;
    let lastVoice = 0; let fired = false;
    rec.ondataavailable = e => { if (e.data.size) this.chunks.push(e.data); };
    rec.start(250);
    const watch = () => {
      if (rec.state !== 'recording') return;
      const now = performance.now();
      const l = this.level(); this.peak = Math.max(this.peak, l);
      if (l > 0.08) { this.voicedFrames++; lastVoice = now; }
      if (o.autoStop && !fired) {
        if (this.voicedFrames > 8 && now - lastVoice > silenceMs) { fired = true; o.onSilence?.(); }
        else if (this.voicedFrames <= 8 && now - this.startedAt > maxWaitMs) { fired = true; o.onNoSpeech?.(); }
      }
      this.watchRaf = requestAnimationFrame(watch);
    };
    watch();
  }

  stop(): Promise<RecordingResult | null> {
    return new Promise(resolve => {
      const rec = this.rec;
      if (!rec || rec.state === 'inactive') return resolve(null);
      rec.onstop = () => {
        cancelAnimationFrame(this.watchRaf);
        const blob = new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' });
        resolve({ blob, seconds: (performance.now() - this.startedAt) / 1000, hadVoice: this.peak > 0.06 && this.voicedFrames > 8 });
      };
      rec.stop();
    });
  }
}

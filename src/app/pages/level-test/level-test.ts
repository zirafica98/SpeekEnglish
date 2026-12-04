import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AiService, SpeakingAssessment } from '../../core/ai.service';
import { AuthService } from '../../core/auth.service';
import { LEVELS, LEVEL_NAMES, Level } from '../../core/models';
import { RecorderService } from '../../core/recorder.service';
import { StorageService } from '../../core/storage.service';
import { supabase } from '../../core/supabase';
import { ToastService } from '../../core/toast.service';
import { VoiceService } from '../../core/voice.service';
import { QUESTION_BANK, QuizQuestion } from '../../data/level-questions';
import { KeySetupComponent } from '../../shared/key-setup.component';
import { IconComponent } from '../../shared/icon.component';

type Step = 'intro' | 'self' | 'quiz' | 'key' | 'speak' | 'eval' | 'result' | 'manual';

const QUIZ_LENGTH = 15;

export const SELF_LEVELS: { level: Level; text: string }[] = [
  { level: 'A1', text: 'Znam pojedinačne reči i par osnovnih rečenica (ime, odakle sam).' },
  { level: 'A2', text: 'Snalazim se u jednostavnim situacijama, ali govorim sporo i sa greškama.' },
  { level: 'B1', text: 'Mogu da pričam o poslu i svakodnevici, ali mi ponekad fale reči.' },
  { level: 'B2', text: 'Pričam prilično tečno, razumem većinu razgovora i sastanaka.' },
  { level: 'C1', text: 'Govorim tečno i precizno, i o složenim temama.' },
];

export const SPEAK_TASKS: { en: string; sr: string }[] = [
  { en: 'Please introduce yourself. What is your name, where do you live and what do you do?', sr: 'Predstavi se: ime, gde živiš, čime se baviš.' },
  { en: 'Tell me about your last weekend. What did you do?', sr: 'Ispričaj šta si radio/la prošlog vikenda.' },
  { en: 'How is your life different now compared to five years ago? And what are your plans for next year?', sr: 'Uporedi život sada i pre pet godina, pa reci planove za sledeću godinu.' },
  { en: 'Some people say working from home is better than working in an office. What do you think, and why?', sr: 'Rad od kuće ili u kancelariji – šta misliš i zašto? Navedi argumente.' },
];

interface Answer { q: QuizQuestion; chosen: number; correct: boolean; }
interface Spoken { text: string; seconds: number; }

@Component({
  selector: 'app-level-test',
  imports: [FormsModule, KeySetupComponent, IconComponent],
  templateUrl: './level-test.html',
})
export class LevelTestPage implements OnDestroy {
  private router = inject(Router);
  private ai = inject(AiService);
  private auth = inject(AuthService);
  protected store = inject(StorageService);
  private recorder = inject(RecorderService);
  private voice = inject(VoiceService);
  private toast = inject(ToastService);

  protected readonly levels = LEVELS;
  protected readonly levelNames = LEVEL_NAMES;
  protected readonly selfLevels = SELF_LEVELS;
  protected readonly tasks = SPEAK_TASKS;
  protected readonly quizLength = QUIZ_LENGTH;
  protected readonly retake = computed(() => !!this.auth.profile()?.onboarding_done);

  protected step = signal<Step>('intro');
  protected selfLevel = signal<Level>('B1');
  protected manualLevel = signal<Level>('B1');

  // quiz
  private idx = 2;
  private used = new Set<string>();
  protected answers = signal<Answer[]>([]);
  protected question = signal<QuizQuestion | null>(null);
  protected picked = signal<number | null>(null);

  // speaking
  protected task = signal(0);
  protected spoken = signal<Spoken[]>([]);
  protected recording = signal(false);
  protected transcribing = signal(false);
  protected current = signal<Spoken | null>(null);
  protected typed = signal('');
  protected micFailed = signal(false);
  protected micLevel = signal(0);
  private raf = 0;

  // result
  protected assessment = signal<SpeakingAssessment | null>(null);
  protected result = signal<{ quizLevel: Level; quizScore: number; speakingLevel: Level | null; final: Level; confidence: number; tentative: boolean } | null>(null);
  protected saving = signal(false);
  private testStored = false;

  constructor() {
    const q = inject(ActivatedRoute).snapshot.queryParamMap;
    if (q.has('manual')) this.step.set('manual');
    else if (q.has('start')) this.step.set('self');
  }

  /** Back arrow: one step back where it makes sense, otherwise leave. */
  back(): void {
    const s = this.step();
    if (s === 'self' || s === 'manual') this.step.set('intro');
    else if (s === 'intro') this.router.navigateByUrl(this.retake() ? '/profile' : '/welcome');
    else if (confirm('Prekinuti test? Odgovori do sada se neće sačuvati.')) this.router.navigateByUrl(this.retake() ? '/profile' : '/welcome');
  }

  levelLabel(l: Level): string { const n = LEVEL_NAMES[l].split('– ')[1] ?? l; return n[0].toUpperCase() + n.slice(1); }

  levelText(l: Level): string { return SELF_LEVELS.find(s => s.level === l)?.text ?? ''; }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    if (this.recorder.recording) this.recorder.stop();
    speechSynthesis.cancel();
  }

  // ---------- self assessment + quiz ----------
  startQuiz(): void {
    this.idx = Math.max(0, LEVELS.indexOf(this.selfLevel()));
    this.used.clear();
    this.answers.set([]);
    this.next();
    this.step.set('quiz');
  }

  private next(): void {
    const level = LEVELS[this.idx];
    const pool = QUESTION_BANK.filter(q => q.level === level && !this.used.has(q.id));
    const q = pool[Math.floor(Math.random() * pool.length)] ?? QUESTION_BANK.find(x => !this.used.has(x.id))!;
    this.used.add(q.id);
    this.picked.set(null);
    this.question.set(q);
  }

  /** Tap an option to select it; "Dalje" confirms. */
  pick(i: number): void { this.picked.set(i); }

  confirm(): void {
    const q = this.question(), i = this.picked();
    if (!q || i === null) return;
    const correct = i === q.answer;
    this.answers.update(a => [...a, { q, chosen: i, correct }]);
    // Staircase: harder after a correct answer, easier after a wrong one.
    this.idx = Math.min(LEVELS.length - 1, Math.max(0, this.idx + (correct ? 1 : -1)));
    if (this.answers().length >= QUIZ_LENGTH) this.afterQuiz();
    else this.next();
  }

  /** Quiz ability on a 0..4 scale: around the level where the learner gets ~half right. */
  private quizAbility(): number {
    const a = this.answers().slice(5);
    if (!a.length) return 0;
    const mean = a.reduce((s, x) => s + LEVELS.indexOf(x.q.level as Level) + (x.correct ? 0.5 : -0.5), 0) / a.length;
    return Math.min(4, Math.max(0, mean));
  }

  private afterQuiz(): void {
    this.step.set(this.store.groqKey() ? 'speak' : 'key');
    this.task.set(0);
    this.spoken.set([]);
  }

  // ---------- speaking ----------
  async listenTask(): Promise<void> {
    await this.voice.ready;
    this.voice.speak(this.tasks[this.task()].en, { voice: this.voice.pick('female'), rate: 0.95 });
  }

  async toggleRecord(): Promise<void> {
    if (this.recording()) return this.stopRecord();
    speechSynthesis.cancel();
    try {
      await this.recorder.start({ autoStop: true, silenceMs: 3500, maxWaitMs: 20000, onSilence: () => this.stopRecord(), onNoSpeech: () => this.stopRecord() });
      this.recording.set(true);
      this.current.set(null);
      const meter = () => { this.micLevel.set(this.recorder.level()); this.raf = requestAnimationFrame(meter); };
      meter();
    } catch {
      this.micFailed.set(true);
      this.toast.show('Mikrofon nije dostupan. Dozvoli mikrofon u pregledaču, ili otkucaj odgovor.');
    }
  }

  private async stopRecord(): Promise<void> {
    if (!this.recording()) return;
    this.recording.set(false);
    cancelAnimationFrame(this.raf);
    this.micLevel.set(0);
    const r = await this.recorder.stop();
    if (!r) return;
    if (!r.hadVoice) { this.current.set({ text: '', seconds: r.seconds }); return; }
    this.transcribing.set(true);
    try {
      this.current.set({ text: await this.ai.transcribe(r.blob), seconds: r.seconds });
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.transcribing.set(false);
    }
  }

  nextTask(): void {
    const typed = this.typed().trim();
    const ans: Spoken = this.micFailed() && typed ? { text: typed, seconds: Math.max(10, typed.split(/\s+/).length / 1.6) } : (this.current() ?? { text: '', seconds: 0 });
    this.spoken.update(s => [...s, ans]);
    this.current.set(null);
    this.typed.set('');
    if (this.task() < this.tasks.length - 1) this.task.update(t => t + 1);
    else this.evaluate();
  }

  skipSpeaking(): void { this.finish(null); }

  private async evaluate(): Promise<void> {
    this.step.set('eval');
    const answers = this.spoken().map((s, i) => ({ task: this.tasks[i].en, text: s.text, seconds: s.seconds }));
    if (answers.every(a => !a.text)) { this.finish(null); return; }
    try {
      const a = await this.ai.assessSpeaking(answers);
      this.assessment.set(a);
      this.finish(a);
    } catch (e) {
      this.toast.error(e);
      this.finish(null);
    }
  }

  private finish(a: SpeakingAssessment | null): void {
    const quiz = this.quizAbility();
    const quizLevel = LEVELS[Math.min(4, Math.floor(quiz + 0.25))];
    let speak: number | null = null;
    if (a) {
      const criteria = [a.range, a.accuracy, a.fluency, a.coherence].map(Number).filter(n => n >= 1 && n <= 5);
      const crit = criteria.length ? criteria.reduce((s, n) => s + n, 0) / criteria.length - 1 : 0;
      const aiIdx = LEVELS.indexOf(a.level as Level);
      speak = aiIdx >= 0 ? (crit + aiIdx) / 2 : crit;
    }
    let final: number, confidence: number, tentative = false;
    if (speak === null) { final = quiz; confidence = 0.5; tentative = true; }
    else {
      const diff = Math.abs(quiz - speak);
      if (diff >= 1.5) { final = Math.min(quiz, speak); confidence = 0.45; tentative = true; } // big mismatch → the lower one
      else { final = 0.4 * quiz + 0.6 * speak; confidence = Math.max(0.5, 1 - diff / 3); }
    }
    const finalLevel = LEVELS[Math.min(4, Math.max(0, Math.round(final)))];
    this.result.set({
      quizLevel, quizScore: this.answers().filter(x => x.correct).length / Math.max(1, this.answers().length),
      speakingLevel: speak === null ? null : LEVELS[Math.min(4, Math.max(0, Math.round(speak)))],
      final: finalLevel, confidence: Math.round(confidence * 100) / 100, tentative,
    });
    this.step.set('result');
  }

  // ---------- save ----------
  async saveResult(): Promise<void> {
    const r = this.result();
    if (!r || this.saving()) return;
    this.saving.set(true);
    try {
      const a = this.assessment();
      const { error } = this.testStored ? { error: null } : await supabase.from('placement_tests').insert({
        self_level: this.selfLevel(), quiz_level: r.quizLevel, quiz_score: r.quizScore, speaking_level: r.speakingLevel,
        speaking: a ? { ...a, answers: this.spoken().map((s, i) => ({ task: this.tasks[i].en, ...s })) } : null,
        final_level: r.final, confidence: r.confidence,
      });
      if (error) console.warn('Placement test not stored', error); else this.testStored = true;
      await this.store.setLevel(r.final, 'test', r.confidence);
      await this.auth.updateProfile({ onboarding_done: true });
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.saving.set(false);
    }
  }

  async saveManual(): Promise<void> {
    this.saving.set(true);
    try {
      this.store.update('level', this.manualLevel());
      await this.auth.updateProfile({ level: this.manualLevel(), level_source: 'manual', onboarding_done: true });
      this.router.navigate(['/']);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.saving.set(false);
    }
  }

  progressPct(): number {
    const s = this.step();
    if (s === 'quiz') return 10 + (this.answers().length / QUIZ_LENGTH) * 45;
    if (s === 'speak' || s === 'key') return 55 + (this.task() / this.tasks.length) * 40;
    if (s === 'eval' || s === 'result') return 100;
    return 5;
  }
}

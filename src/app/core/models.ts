export type Gender = 'female' | 'male';
export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const LEVEL_NAMES: Record<Level, string> = { A1: 'A1 – početni', A2: 'A2 – osnovni', B1: 'B1 – srednji', B2: 'B2 – viši srednji', C1: 'C1 – napredni' };
export type ExplainLang = 'sr' | 'en';

export interface PersonaLook {
  skin: string;
  hair: string;
  hairStyle: 'long' | 'short' | 'bun';
  shirt: string;
  eyes: string;
  lips: string;
  beard?: boolean;
  glasses?: boolean;
}

export interface Persona3D {
  url: string;
  body: 'M' | 'F';
  mood?: string;
  baseline?: Record<string, number>;
  retarget?: Record<string, unknown>;
  /** Per-model camera tweak (TalkingHead setView options) */
  camera?: { cameraY?: number; cameraDistance?: number };
}

export interface Persona {
  id: string;
  name: string;
  role: string;
  gender: Gender;
  personality: string;
  look: PersonaLook;
  /** 3D model used by the realistic avatar */
  model3d: Persona3D;
  /** Groq Orpheus voice id */
  aiVoice: string;
}

export interface Topic {
  id: string;
  icon: string;
  title: string;
  level: string;
  persona: string;
  scenario: string;
  agenda: string[];
  phrases: string[];
}

export interface Settings {
  name: string;
  level: Level;
  duration: number;
  rate: number;
  lang: ExplainLang;
  handsFree: boolean;
  silence: number;
  captions: boolean;
  showTranscript: boolean;
  /** 'toon' = cartoon pictures (default), '3d' = realistic 3D, '2d' = simple drawing */
  avatarStyle: 'toon' | '3d' | '2d';
  voiceMode: 'browser' | 'groq';
  /** Training session length in minutes (0 = no limit) */
  coachDuration: number;
  /** Voice for Serbian coach explanations: '' = automatic, 'off' = text only, else voice name */
  srVoice: string;
  liveCorr: boolean;
  /** Colours: follow the phone, or always light/dark */
  theme: 'auto' | 'light' | 'dark';
}

export interface ChatTurn {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface Correction {
  hasMistakes: boolean;
  corrected?: string;
  mistakes?: { wrong: string; right: string; why?: string }[];
  tip?: string;
}

export interface Hint {
  en: string;
  sr: string;
}

export interface Report {
  score: number;
  level?: string;
  summary: string;
  strengths?: string[];
  mistakes?: { original: string; corrected: string; explanation: string }[];
  betterPhrases?: { original: string; better: string }[];
  vocabulary?: { word: string; meaning: string; example: string }[];
  nextTip?: string;
}

/** What is needed to start (or repeat) a meeting. */
export interface MeetingConfig {
  mode?: 'meeting' | 'coach';
  topicId?: string;
  freestyle?: string;
  personaId?: string;
}

export interface HistoryEntry {
  date: number;
  day: string;
  title: string;
  topicId: string;
  minutes: number;
  userTurns: number;
  level: Level;
  transcript: ChatTurn[];
  report: Report | null;
  config: MeetingConfig;
  mode?: 'meeting' | 'coach';
  coachStats?: CoachStats;
}

/** Training: right on first try / fixed after correction / skipped after 3 tries */
export interface CoachStats { clean: number; fixed: number; skipped: number; }

export interface CoachCheck {
  ok: boolean;
  corrected: string;
  explanationSr: string;
  tipSr?: string;
  praiseSr?: string;
}

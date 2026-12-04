import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { StorageService } from './storage.service';
import { ChatTurn, CoachCheck, Correction, ExplainLang, Hint, Level, Persona, Report, Topic } from './models';

const LEVEL_GUIDE: Record<Level, string> = {
  A1: 'The learner is A1 (beginner). Use only the most basic, frequent words and very short sentences (max 8 words). Present simple mostly. Speak slowly and clearly, repeat key words, and ask simple yes/no or either/or questions.',
  A2: 'The learner is A2 (elementary). Use very simple, common words and short sentences (max 12 words each). Speak in present simple and simple past mostly. Avoid idioms and phrasal verbs.',
  B1: 'The learner is B1 (intermediate). Use clear, everyday English with mostly common vocabulary. Short sentences. Occasionally use a useful business phrase.',
  B2: 'The learner is B2 (upper-intermediate). Use natural, professional English at normal complexity, including some common idioms and phrasal verbs.',
  C1: 'The learner is C1 (advanced). Speak naturally and fluently like a native professional, with idioms, nuance and complex structures. Challenge them with open, thought-provoking questions.',
};

// Whisper sometimes "hears" these on silence/noise
const HALLUCINATIONS = /^(thank you\.?|thanks for watching!?|you|bye\.?|\.+|subtitles by.*|thank you for watching\.?)$/i;

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export interface SpeakingAssessment { range: number; accuracy: number; fluency: number; coherence: number; level: string; summarySr: string; strengthsSr?: string[]; weaknessesSr?: string[]; }

export interface ServerStatus { ready: boolean; mock: boolean; keySource: 'user' | 'server' | 'none' | 'mock'; models?: Record<string, string>; }

function parseJSON<T>(text: string): T | null {
  try { return JSON.parse(text) as T; } catch { /* try to extract */ }
  const m = text.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]) as T; } catch { /* ignore */ } }
  return null;
}

/** Keep the prompt small (free-tier token limits): last N messages. */
function trim<T>(history: T[], keep = 14): T[] {
  return history.length > keep ? history.slice(-keep) : history;
}

/** Prompts + calls to the local server, which forwards them to Groq. */
@Injectable({ providedIn: 'root' })
export class AiService {
  private store = inject(StorageService);
  private auth = inject(AuthService);

  /** Every request carries the login token and the user's own Groq key. */
  private async headers(extra: Record<string, string> = {}, key = this.store.groqKey()): Promise<Record<string, string>> {
    const h: Record<string, string> = { ...extra };
    const token = await this.auth.token();
    if (token) h['Authorization'] = `Bearer ${token}`;
    if (key) h['x-groq-key'] = key;
    return h;
  }

  private async post<T>(url: string, body: unknown): Promise<T> {
    const r = await fetch(url, { method: 'POST', headers: await this.headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new ApiError(data.error || `HTTP ${r.status}`, r.status);
    return data as T;
  }

  private async chat(kind: string, messages: ChatTurn[], opts: { json?: boolean; temperature?: number; maxTokens?: number } = {}): Promise<string> {
    const { content } = await this.post<{ content: string }>('/api/chat', { kind, messages, ...opts });
    return content ?? '';
  }

  /** Natural AI voice (Groq Orpheus). Returns WAV bytes. Max ~200 characters per call. */
  async tts(text: string, voice: string): Promise<ArrayBuffer> {
    const r = await fetch('/api/tts', { method: 'POST', headers: await this.headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ text, voice }) });
    if (!r.ok) {
      const data = await r.json().catch(() => ({}));
      const e = new ApiError(data.error || `HTTP ${r.status}`, r.status) as ApiError & { code?: string };
      e.code = data.code;
      throw e;
    }
    return r.arrayBuffer();
  }

  /** Checks the server and validates the Groq key (pass `key` to test a key before saving it). */
  async status(key?: string): Promise<ServerStatus> {
    const headers = await this.headers({}, key !== undefined ? key : this.store.groqKey());
    const r = await fetch('/api/status', { headers });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new ApiError(data.error || `HTTP ${r.status}`, r.status);
    return data as ServerStatus;
  }

  async transcribe(blob: Blob): Promise<string> {
    const r = await fetch('/api/transcribe', { method: 'POST', headers: await this.headers({ 'Content-Type': blob.type || 'audio/webm' }), body: blob });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new ApiError(data.error || `HTTP ${r.status}`, r.status);
    const t = String(data.text || '').trim();
    return HALLUCINATIONS.test(t) ? '' : t;
  }

  buildSystemPrompt(p: { persona: Persona; topic?: Topic; freestyle?: string; level: Level; minutes: number; userName: string; coach?: boolean }): string {
    const situation = !p.topic
      ? (p.freestyle?.trim()
        ? `This is an informal video meeting. The topic the user wants to talk about: "${p.freestyle.trim()}". Lead the conversation around this topic.`
        : "This is an informal video call with a friendly colleague. Chat naturally about anything: work, life, hobbies, news, plans. Follow the user's interests.")
      : `${p.topic.category === 'life' ? 'Conversation' : 'Meeting'}: "${p.topic.title}". Situation: ${p.topic.scenario}\nAgenda (go through it naturally, one point at a time): ${p.topic.agenda.map((a, i) => `${i + 1}. ${a}`).join(' ')}`;
    const role = p.topic?.role || p.persona.role;
    const where = p.topic?.category === 'life' ? 'a live conversation (a role-play of an everyday situation)' : 'a live video meeting';
    return `You are ${p.persona.name}, ${role}. Personality: ${p.persona.personality}.
You are in ${where} with ${p.userName || 'the user'}, who is practising spoken English. Everything you write will be spoken aloud by a text-to-speech voice.
${situation}
${p.coach
      ? `This is a TRAINING session: a separate coach stops the user when they make a mistake and they repeat the sentence, so keep the conversation simple and steady. Ask short, clear questions that make the user answer with full sentences, and vary the grammar they need (past, present, future, present perfect, comparisons, conditionals).${p.minutes ? ` The session is planned for about ${p.minutes} minutes.` : ''}`
      : `The meeting is planned for about ${p.minutes} minutes.`}

${LEVEL_GUIDE[p.level]}

Rules:
- Stay in character as a real person in this situation. Never say you are an AI or a language model.
- Keep every reply SHORT: 1–3 sentences (max ~45 words), like real spoken conversation.
- Ask only ONE question at a time, and make the user do most of the talking.
- React to what the user actually said (show interest, agree, disagree politely, ask follow-up questions).
- Do NOT correct the user's grammar in your replies – a separate tool does that. Just continue naturally.
- If the user's message is unclear (speech recognition can make mistakes), ask them politely to repeat or guess what they meant.
- If the user seems stuck or answers very briefly, help them: rephrase your question more simply or give two options to choose from.
- If the user writes in Serbian or another language, answer in English and kindly ask them to try saying it in English.
- Plain spoken text only: no emojis, no lists, no markdown, no stage directions like *smiles*.`;
  }

  openingInstruction(topic?: Topic): string {
    return topic
      ? `Start the meeting now: greet the user, briefly say what the meeting is about ("${topic.title}"), and ask the first question.`
      : 'Start the call now: greet the user warmly, say one short friendly thing, and ask your first question.';
  }

  async reply(system: string, history: ChatTurn[], timeNote?: string): Promise<string> {
    const messages: ChatTurn[] = [{ role: 'system', content: system }];
    if (timeNote) messages.push({ role: 'system', content: timeNote });
    messages.push(...trim(history));
    const content = await this.chat('chat', messages, { temperature: 0.8, maxTokens: 160 });
    return content.replace(/\*[^*]+\*/g, '').replace(/[#_`]/g, '').trim();
  }

  async correct(userText: string, previousAiLine: string, level: Level, lang: ExplainLang): Promise<Correction | null> {
    const explain = lang === 'sr'
      ? 'IMPORTANT: every "why" explanation and the "tip" MUST be written in Serbian (Latin script, e.g. "Za prošlost koristimo..."), short and simple. Only the quoted English words stay in English.'
      : 'Write the "why" explanations and the "tip" in very simple English.';
    const content = await this.chat('correction', [
      { role: 'system', content: `You are a friendly English teacher checking SPOKEN English from a ${level} learner. The text comes from speech recognition, so ignore punctuation, capitalisation and small recognition errors. Only flag real grammar, word choice or unnatural phrasing mistakes. Do not flag informal but correct spoken English. ${explain}
Return JSON only: {"hasMistakes": boolean, "corrected": "the whole sentence corrected (natural spoken English)", "mistakes": [{"wrong": "...", "right": "...", "why": "..."}], "tip": "optional: a more natural way to say it, or empty string"}` },
      { role: 'user', content: `${previousAiLine ? `Context – the other person said: "${previousAiLine}"\n` : ''}Learner said: "${userText}"` },
    ], { json: true, temperature: 0.2, maxTokens: 400 });
    return parseJSON<Correction>(content);
  }

  async hint(history: ChatTurn[], level: Level): Promise<Hint[]> {
    const last = [...history].reverse().find(m => m.role === 'assistant')?.content || '';
    const content = await this.chat('hint', [
      { role: 'system', content: `You help a ${level} English learner who is stuck in a meeting. Suggest 3 different short answers (each max 15 words) they could say next, at their level. Include a Serbian (Latin script) translation of each. Return JSON only: {"suggestions":[{"en":"...","sr":"..."}]}` },
      { role: 'user', content: `Recent conversation:\n${trim(history, 6).map(m => `${m.role === 'user' ? 'Learner' : 'Other person'}: ${m.content}`).join('\n')}\n\nThe other person just said: "${last}"` },
    ], { json: true, temperature: 0.7, maxTokens: 300 });
    return parseJSON<{ suggestions: Hint[] }>(content)?.suggestions ?? [];
  }

  /** Training mode: is the learner's sentence good enough, and if not, what to say (in Serbian)? */
  async coachCheck(p: { text: string; question: string; level: Level; attempt: number; firstAttempt: string; expected: string }): Promise<CoachCheck> {
    const retry = p.attempt > 0
      ? `\nThis is the learner's retry (attempt ${p.attempt + 1}). First they said: "${p.firstAttempt}". A correct version is: "${p.expected}". Accept ANY grammatically correct sentence with the same meaning (it does not have to match word for word).`
      : '';
    const content = await this.chat('coach', [
      { role: 'system', content: `You are a patient English coach for a Serbian speaker (level ${p.level}). Check the learner's spoken answer. The text comes from speech recognition: ignore punctuation, capitalisation, filler words (um, uh) and tiny recognition glitches.
Set "ok": false ONLY for clear mistakes a teacher would stop a ${p.level} learner for: wrong verb tense or form, subject-verb agreement, missing or wrong article where it matters, wrong preposition, wrong word order, wrong word choice, or Serbian words instead of English. Small stylistic issues are ok: true (put a short tip instead).${retry}
Return JSON only:
{"ok": boolean, "corrected": "the whole sentence in correct, natural spoken English with the same meaning", "explanationSr": "only if not ok: 1-2 short sentences in Serbian (Latin script), spoken like a friendly teacher, explaining the MAIN problem simply; put English words in quotes. Do NOT give the full corrected sentence here. Empty if ok.", "tipSr": "only if ok: optional very short tip in Serbian, else empty", "praiseSr": "only if ok: 1-4 words of praise in Serbian, e.g. Odlično!"}` },
      { role: 'user', content: `Question: "${p.question}"\nLearner said: "${p.text}"` },
    ], { json: true, temperature: 0.2, maxTokens: 350 });
    const r = parseJSON<CoachCheck>(content);
    if (!r) throw new ApiError('Neispravan odgovor AI-ja', 500);
    return { ...r, corrected: r.corrected || p.text, explanationSr: r.explanationSr || '' };
  }

  async translate(text: string): Promise<string> {
    return (await this.chat('translate', [
      { role: 'system', content: 'Translate the English text to natural Serbian (Latin script). Reply with the translation only.' },
      { role: 'user', content: text },
    ], { temperature: 0.2, maxTokens: 300 })).trim();
  }

  async report(p: { transcript: ChatTurn[]; level: Level; lang: ExplainLang; title: string; minutes: number }): Promise<Report | null> {
    const explain = p.lang === 'sr'
      ? 'IMPORTANT: "summary", "strengths", every "explanation", every "meaning" and "nextTip" MUST be written in Serbian (Latin script). Only English examples and corrected sentences stay in English. Speak directly to the learner using the informal "ti" form (e.g. "Uspeo si da...", "Vežbaj..."), never in the third person.'
      : 'Write everything in simple English and speak directly to the learner ("you").';
    const userLines = p.transcript.filter(m => m.role === 'user').length;
    const content = await this.chat('report', [
      { role: 'system', content: `You are an encouraging but honest English teacher. Evaluate the learner's SPOKEN English in this meeting (target level ${p.level}). The learner's lines came from speech recognition: ignore punctuation and capitalisation. ${explain}
Return JSON only:
{"score": integer 1-10, "level": "estimated CEFR level like A2, B1, B2", "summary": "2-3 sentences", "strengths": ["..."], "mistakes": [{"original": "...", "corrected": "...", "explanation": "..."}], "betterPhrases": [{"original": "what learner said", "better": "more natural/professional version"}], "vocabulary": [{"word": "useful word or phrase for this topic", "meaning": "...", "example": "..."}], "nextTip": "one concrete thing to practise next time"}
Give max 8 mistakes (most important first), max 5 betterPhrases, 5-8 vocabulary items. If the learner said very little, say so kindly and give a lower score.` },
      { role: 'user', content: `Meeting: ${p.title} (${p.minutes} min planned). Learner spoke ${userLines} times.\n\nTranscript:\n${p.transcript.map(m => `${m.role === 'user' ? 'LEARNER' : 'PARTNER'}: ${m.content}`).join('\n')}` },
    ], { json: true, temperature: 0.3, maxTokens: 1800 });
    return parseJSON<Report>(content);
  }

  /** Placement test: CEFR rating of a few spoken answers (text from speech recognition + timing). */
  async assessSpeaking(answers: { task: string; text: string; seconds: number }[]): Promise<SpeakingAssessment | null> {
    const content = await this.chat('assess', [
      { role: 'system', content: `You are a certified CEFR speaking examiner. Rate a Serbian learner's SPOKEN English from a short placement test. The answers come from speech recognition: ignore punctuation, capitalisation and small recognition glitches, but do count real grammar and vocabulary errors. Very short or empty answers mean the learner could not do the task.
Rate each criterion 1-5 using the CEFR qualitative aspects of spoken language (1 = A1, 2 = A2, 3 = B1, 4 = B2, 5 = C1):
- range: variety and complexity of vocabulary and structures
- accuracy: grammatical control
- fluency: length and flow of answers (use words per minute and answer length)
- coherence: linking ideas (because, so, however, first/then)
Calibration: "I am Marko. I am from Serbia. I work in shop." ≈ range 1, accuracy 2. "Last weekend I went to the mountains with my friends and it was really nice, but the weather was a bit cold." ≈ range 3, accuracy 3, coherence 3.
Return JSON only:
{"range": n, "accuracy": n, "fluency": n, "coherence": n, "level": "A1|A2|B1|B2|C1", "summarySr": "2 sentences in Serbian (Latin script, informal ti form): what the learner can already do", "strengthsSr": ["..."], "weaknessesSr": ["... (most important things to improve, Serbian, max 3)"]}` },
      { role: 'user', content: answers.map((a, i) => {
        const words = a.text.split(/\s+/).filter(Boolean).length;
        return `Task ${i + 1}: ${a.task}\nAnswer (${words} words in ${Math.round(a.seconds)} s, ${a.seconds > 3 ? Math.round(words / (a.seconds / 60)) : 0} wpm): "${a.text || '(no answer)'}"`;
      }).join('\n\n') },
    ], { json: true, temperature: 0.1, maxTokens: 600 });
    return parseJSON<SpeakingAssessment>(content);
  }
}

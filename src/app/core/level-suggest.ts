import { HistoryEntry, LEVELS, Level } from './models';

export interface LevelSuggestion { level: Level; dir: 'up' | 'down'; reason: string; basedOn: number; }

const idx = (l: string | undefined) => LEVELS.indexOf((l ?? '').trim().toUpperCase().slice(0, 2) as Level);

/** First-try accuracy of a training session (0..1), or null if too short. */
export function coachAccuracy(e: HistoryEntry): number | null {
  const s = e.coachStats;
  if (!s) return null;
  const total = s.clean + s.fixed + s.skipped;
  return total >= 6 ? s.clean / total : null;
}

/**
 * Continuous level check after sessions:
 * - 3 reports in a row estimate a level above (below) the current one → suggest one level up (down);
 * - 3 trainings in a row with > 85 % right on the first try → the level is too easy.
 */
export function suggestLevel(history: HistoryEntry[], current: Level, dismissedAt?: string | null): LevelSuggestion | null {
  const cur = LEVELS.indexOf(current);
  const since = dismissedAt ? Date.parse(dismissedAt) : 0;
  const recent = history.filter(h => h.date > since);

  const rated = recent.filter(h => idx(h.report?.level) >= 0).slice(-3);
  if (rated.length === 3) {
    const lv = rated.map(h => idx(h.report?.level));
    if (lv.every(l => l > cur) && cur < LEVELS.length - 1)
      return { level: LEVELS[cur + 1], dir: 'up', reason: `Poslednja 3 izveštaja procenjuju tvoj govor iznad nivoa ${current}.`, basedOn: rated.at(-1)!.date };
    if (lv.every(l => l < cur) && cur > 0)
      return { level: LEVELS[cur - 1], dir: 'down', reason: `Poslednja 3 izveštaja procenjuju tvoj govor ispod nivoa ${current} – lakši razgovori će ti više koristiti.`, basedOn: rated.at(-1)!.date };
  }

  const coach = recent.filter(h => coachAccuracy(h) !== null).slice(-3);
  if (coach.length === 3 && coach.every(h => coachAccuracy(h)! > 0.85) && cur < LEVELS.length - 1)
    return { level: LEVELS[cur + 1], dir: 'up', reason: 'Na poslednja 3 treninga si više od 85 % rečenica rekao/la tačno iz prve.', basedOn: coach.at(-1)!.date };

  return null;
}

/** Rough category of a mistake, from the (Serbian) explanation and the words involved. */
export function mistakeCategory(m: { original: string; corrected: string; explanation: string }): string {
  const t = `${m.explanation} `.toLowerCase();
  if (/vreme|prošl|sadašnj|budućn|present|past|perfect|future|continuous|tense/.test(t)) return 'Glagolska vremena';
  if (/član|\bthe\b|\ban?\b|article/.test(t)) return 'Članovi (a/an/the)';
  if (/predlog|preposition|\b(in|on|at|to|for)\b/.test(t)) return 'Predlozi';
  if (/red reči|word order|redosled/.test(t)) return 'Red reči';
  if (/množin|jednin|plural|singular|-s\b/.test(t)) return 'Jednina/množina i slaganje';
  if (/pitanj|question|do\/does|did/.test(t)) return 'Pitanja i odrične rečenice';
  if (/reč|izraz|word|vocabulary|prirodnij|natural/.test(t)) return 'Izbor reči';
  return 'Ostalo';
}

// Pure Qurdle game logic, shared by every screen. No React or native imports here,
// so it runs under plain Node for the unit tests in tests/.
import { ANSWERS, VALID, type Answer } from '../data/roots';

export const ROWS = 6;
export const LEN = 3;
/** Qurdle #1 is 9 December 2026 in the player's local time zone (same as the website). */
export const LAUNCH = Date.UTC(2026, 11, 9);
export const SITE = 'qurdle.wahabshaikh.com';

export type Mark = 'g' | 'y' | 'x';
export type Mode = 'daily' | 'archive' | 'practice';

/** Arabic letters in alphabetical order with a learner-friendly transliteration. */
export const KEYS: readonly [string, string][] = [
  ['ء', 'ʾ'], ['ب', 'b'], ['ت', 't'], ['ث', 'th'], ['ج', 'j'], ['ح', 'ḥ'], ['خ', 'kh'], ['د', 'd'], ['ذ', 'dh'], ['ر', 'r'],
  ['ز', 'z'], ['س', 's'], ['ش', 'sh'], ['ص', 'ṣ'], ['ض', 'ḍ'], ['ط', 'ṭ'], ['ظ', 'ẓ'], ['ع', 'ʿ'], ['غ', 'gh'], ['ف', 'f'],
  ['ق', 'q'], ['ك', 'k'], ['ل', 'l'], ['م', 'm'], ['ن', 'n'], ['ه', 'h'], ['و', 'w'], ['ي', 'y'],
];
export const TRANSLIT: Record<string, string> = Object.fromEntries(KEYS);
export const LETTERS = new Set(KEYS.map((k) => k[0]));
/** Maps letter variants a hardware Arabic keyboard may send onto the 28 game letters. */
export const NORMALISE: Record<string, string> = {
  'أ': 'ء', 'إ': 'ء', 'آ': 'ء', 'ؤ': 'ء', 'ئ': 'ء', 'ا': 'ء', 'ى': 'ي', 'ة': 'ت', 'ک': 'ك', 'ی': 'ي', 'ۀ': 'ه',
};
const ORD = ['first', 'second', 'third'];

export const isValidRoot = (w: string) => VALID.has(w);

/** Puzzle number for a local calendar date (1 = 9 Dec 2026). */
export function dayNumber(d: Date = new Date()): number {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - LAUNCH) / 86400000) + 1;
}
export const todayNumber = (d: Date = new Date()) => Math.max(1, dayNumber(d));
export const answerFor = (n: number): Answer => ANSWERS[(((n - 1) % ANSWERS.length) + ANSWERS.length) % ANSWERS.length];
export const randomAnswerIndex = () => Math.floor(Math.random() * ANSWERS.length);
export const answerAt = (i: number): Answer => ANSWERS[i % ANSWERS.length];

/** Local midnight that starts puzzle n. */
export function dateForPuzzle(n: number): Date {
  const utc = new Date(LAUNCH + (n - 1) * 86400000);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

/** Wordle-style scoring with correct handling of repeated letters. */
export function score(guess: readonly string[], target: readonly string[]): Mark[] {
  const res: Mark[] = Array(LEN).fill('x');
  const pool: Record<string, number> = {};
  target.forEach((c, i) => {
    if (guess[i] === c) res[i] = 'g';
    else pool[c] = (pool[c] || 0) + 1;
  });
  guess.forEach((c, i) => {
    if (res[i] !== 'g' && pool[c]) {
      res[i] = 'y';
      pool[c]--;
    }
  });
  return res;
}

/** Hard mode: every revealed clue must be used in the next guess. Returns a message or null. */
export function hardModeError(guess: readonly string[], previous: readonly string[], target: readonly string[]): string | null {
  for (const prev of previous) {
    const p = [...prev];
    const m = score(p, target);
    for (let i = 0; i < LEN; i++) {
      if (m[i] === 'g' && guess[i] !== p[i]) return `The ${ORD[i]} letter must be ${p[i]}`;
    }
    const need: Record<string, number> = {};
    p.forEach((c, i) => {
      if (m[i] === 'y' || m[i] === 'g') need[c] = (need[c] || 0) + 1;
    });
    for (const [c, n] of Object.entries(need)) {
      if (guess.filter((x) => x === c).length < n) return `Guess must contain ${c}`;
    }
  }
  return null;
}

/** Best known state of each letter across all guesses, for colouring the keyboard. */
export function keyStates(guesses: readonly string[], target: readonly string[]): Record<string, Mark> {
  const st: Record<string, Mark> = {};
  const rank = { x: 1, y: 2, g: 3 };
  for (const g of guesses) {
    const m = score([...g], target);
    [...g].forEach((ch, i) => {
      if (!st[ch] || rank[m[i]] > rank[st[ch]]) st[ch] = m[i];
    });
  }
  return st;
}

export type Stats = {
  played: number;
  wins: number;
  streak: number;
  best: number;
  dist: number[];
  lastWinDay: number;
  lastPlayedDay: number;
};
export const emptyStats = (): Stats => ({ played: 0, wins: 0, streak: 0, best: 0, dist: [0, 0, 0, 0, 0, 0], lastWinDay: 0, lastPlayedDay: 0 });

/** Applies a finished daily puzzle to the stats. Idempotent per day. */
export function recordDaily(s: Stats, day: number, won: boolean, tries: number): Stats {
  if (s.lastPlayedDay === day) return s;
  const next = { ...s, dist: [...s.dist], played: s.played + 1, lastPlayedDay: day };
  if (won) {
    next.wins++;
    next.streak = s.lastWinDay === day - 1 ? s.streak + 1 : 1;
    next.best = Math.max(s.best, next.streak);
    next.dist[tries - 1]++;
    next.lastWinDay = day;
  } else {
    next.streak = 0;
  }
  return next;
}

/** Streak as shown today: it lapses once a full day passes without a win. */
export const currentStreak = (s: Stats, today: number) => (s.lastWinDay >= today - 1 ? s.streak : 0);

export type ShareInput = {
  label: string; // "#12" or "practice"
  guesses: readonly string[];
  target: readonly string[];
  won: boolean;
  hard: boolean;
  hint: boolean;
  streak: number;
  dark: boolean;
  contrast: boolean;
};

/** Spoiler-free emoji grid, identical in format to the website's. */
export function shareText(i: ShareInput): string {
  const em = i.contrast ? { g: '🟧', y: '🟦', x: i.dark ? '⬛' : '⬜' } : { g: '🟩', y: '🟨', x: i.dark ? '⬛' : '⬜' };
  // Reverse each row so the grid reads right to left like the board.
  const rows = i.guesses.map((g) => score([...g], i.target).reverse().map((m) => em[m]).join('')).join('\n');
  const head = `Qurdle ${i.label} ${i.won ? i.guesses.length : 'X'}/6${i.hard ? '*' : ''}${i.hint ? ' 💡' : ''}`;
  const streak = i.streak >= 2 ? `\n🔥 ${i.streak} day streak` : '';
  return `${head}${streak}\n\n${rows}\n\n${SITE}`;
}

export const WIN_WORDS = ['Subhan Allah!', 'Masha Allah!', 'Wonderful!', 'Great!', 'Nice!', 'Phew!'];

/** Time left until the next local midnight, as HH:MM:SS. */
export function untilMidnight(now: Date = new Date()): string {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const ms = Math.max(0, next.getTime() - now.getTime());
  const h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4), s = Math.floor((ms % 6e4) / 1000);
  return [h, m, s].map((x) => String(x).padStart(2, '0')).join(':');
}

export const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

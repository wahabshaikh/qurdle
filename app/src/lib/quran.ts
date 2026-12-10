// Bundled Quran content for every daily answer, so the result card works offline.
// Source: Quran.com API v4 (Uthmani text, Saheeh International, Mishary Alafasy).
import data from '../data/verses.json';
import { answerFor, todayNumber } from './game';
import type { Answer } from '../data/roots';

const WORD_AUDIO = 'https://audio.qurancdn.com/';

type Raw = { words: [number, string, string | null][]; tr: string; audio: string | null };
const verses = data.verses as unknown as Record<string, Raw>;
const chapters = data.chapters as Record<string, string>;

export type Verse = {
  key: string;
  surah: string;
  ayah: number;
  chapterName: string;
  words: { position: number; text: string; audio: string | null }[];
  translation: string;
  audio: string | null;
};

export function getVerse(key: string): Verse | null {
  const v = verses[key];
  if (!v) return null;
  const [surah, ayah] = key.split(':');
  return {
    key,
    surah,
    ayah: Number(ayah),
    chapterName: chapters[surah] ?? `Surah ${surah}`,
    words: v.words.map(([position, text, audio]) => ({ position, text, audio: audio ? WORD_AUDIO + audio : null })),
    translation: v.tr,
    audio: v.audio,
  };
}

/** The recitation and word audio needed to finish a puzzle. */
export function audioFor(a: Answer): (string | null)[] {
  const v = getVerse(a.k);
  return [v?.audio ?? null, v?.words.find((w) => w.position === a.w)?.audio ?? null];
}

/** Audio for today's and the next few days' answers, saved ahead of time for offline play. */
export function upcomingAudio(days = 3): (string | null)[] {
  const t = todayNumber();
  const out: (string | null)[] = [];
  for (let n = t; n < t + days; n++) out.push(...audioFor(answerFor(n)));
  return out;
}

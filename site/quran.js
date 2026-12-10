// Small client for the Qurdle /api/quran proxy (Quran.com / Quran Foundation content API).

const API = '/api/quran';
const AUDIO_BASE = 'https://verses.quran.com/';
const WORD_AUDIO_BASE = 'https://audio.qurancdn.com/';
export const SAHEEH = 20; // Saheeh International (English)
export const ALAFASY = 7; // Mishary Rashid Alafasy

const memo = new Map();
async function get(path) {
  if (memo.has(path)) return memo.get(path);
  const p = fetch(API + path).then((r) => {
    if (!r.ok) throw new Error('Quran API ' + r.status);
    return r.json();
  });
  memo.set(path, p);
  p.catch(() => memo.delete(path));
  return p;
}

const stripTags = (s) => s.replace(/<sup[^>]*>.*?<\/sup>/g, '').replace(/<[^>]+>/g, '');

/** A verse with words, Arabic text, English translation and recitation URL. */
export async function getVerse(key, { translation = SAHEEH, reciter = ALAFASY } = {}) {
  const [v, a] = await Promise.all([
    get(`/verses/by_key/${key}?words=true&word_fields=text_uthmani&translations=${translation}&fields=text_uthmani`),
    get(`/recitations/${reciter}/by_ayah/${key}`).catch(() => null),
  ]);
  const verse = v.verse;
  const words = verse.words.filter((w) => w.char_type_name === 'word');
  const audioPath = a?.audio_files?.[0]?.url;
  return {
    key,
    text: verse.text_uthmani,
    words: words.map((w) => ({
      position: w.position,
      text: w.text_uthmani,
      translation: w.translation?.text || '',
      transliteration: w.transliteration?.text || '',
      audio: w.audio_url ? WORD_AUDIO_BASE + w.audio_url : null,
    })),
    translation: stripTags(verse.translations?.[0]?.text || ''),
    audio: audioPath ? (audioPath.startsWith('http') ? audioPath : AUDIO_BASE + audioPath) : null,
  };
}

const CHAPTERS = get('/chapters?language=en');
export async function chapterName(n) {
  try {
    const c = (await CHAPTERS).chapters.find((x) => x.id === Number(n));
    return c ? c.name_simple : `Surah ${n}`;
  } catch {
    return `Surah ${n}`;
  }
}

/** One shared audio element so only one clip plays at a time. */
const player = new Audio();
player.preload = 'none';
let current = null; // { url, stopped }
export function playAudio(url, stopped) {
  if (!url) return;
  if (current && current.url === url && !player.paused) {
    player.pause();
    return;
  }
  const prev = current;
  current = { url, stopped };
  prev?.stopped?.();
  player.src = url;
  player.currentTime = 0;
  player.play().catch(() => {
    if (current?.url === url) { current.stopped?.(); current = null; }
  });
}
export function stopAudio() { player.pause(); }
function settle() {
  if (player.paused && current) { const c = current; current = null; c.stopped?.(); }
}
player.addEventListener('ended', settle);
player.addEventListener('pause', settle);

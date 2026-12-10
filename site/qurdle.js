import { VALID, ANSWERS } from './data.js';
import { getVerse, chapterName, playAudio } from './quran.js';

const ROWS = 6;
const LEN = 3;
const LAUNCH = Date.UTC(2026, 11, 9); // Qurdle #1 = 9 Dec 2026 (local date)
const STORE = 'qurdle:v1';
const SETTINGS = 'qurdle:settings';
const SITE = 'qurdle.wahabshaikh.com';

// Arabic letters in alphabetical order, with a learner-friendly transliteration.
const KEYS = [
  ['ء', 'ʾ'], ['ب', 'b'], ['ت', 't'], ['ث', 'th'], ['ج', 'j'], ['ح', 'ḥ'], ['خ', 'kh'], ['د', 'd'], ['ذ', 'dh'], ['ر', 'r'],
  ['ز', 'z'], ['س', 's'], ['ش', 'sh'], ['ص', 'ṣ'], ['ض', 'ḍ'], ['ط', 'ṭ'], ['ظ', 'ẓ'], ['ع', 'ʿ'], ['غ', 'gh'], ['ف', 'f'],
  ['ق', 'q'], ['ك', 'k'], ['ل', 'l'], ['م', 'm'], ['ن', 'n'], ['ه', 'h'], ['و', 'w'], ['ي', 'y'],
];
const TRANSLIT = Object.fromEntries(KEYS);
const LETTERS = new Set(KEYS.map((k) => k[0]));
const NORMALISE = { 'أ': 'ء', 'إ': 'ء', 'آ': 'ء', 'ؤ': 'ء', 'ئ': 'ء', 'ا': 'ء', 'ى': 'ي', 'ة': 'ت', 'ک': 'ك', 'ی': 'ي', 'ۀ': 'ه' };
const ORD = ['first', 'second', 'third'];

// ---------- analytics ----------
// Sends each event to the Google Tag Manager dataLayer (for GA4 tags) and as a
// DataFast custom goal (lowercase names, string values, max 10 params).
function track(name, params = {}) {
  try { (window.dataLayer ||= []).push({ event: name, ...params }); } catch {}
  const clean = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]));
  try { window.datafast?.(name, clean); } catch {}
}

// ---------- day + mode ----------
function localDayNumber(d = new Date()) {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - LAUNCH) / 86400000) + 1;
}
const today = Math.max(1, localDayNumber());
const params = new URLSearchParams(location.search);
const askedN = parseInt(params.get('n'), 10);
const mode = params.has('practice') ? 'practice' : (askedN >= 1 && askedN < today ? 'archive' : 'daily');
const puzzleNo = mode === 'practice' ? null : mode === 'archive' ? askedN : today;
const answerFor = (n) => ANSWERS[(n - 1) % ANSWERS.length];
const answer = mode === 'practice' ? ANSWERS[Math.floor(Math.random() * ANSWERS.length)] : answerFor(puzzleNo);
const target = [...answer.r];

// ---------- storage ----------
function readJSON(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } }
function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }
const store = readJSON(STORE);
store.stats ||= { played: 0, wins: 0, streak: 0, best: 0, dist: [0, 0, 0, 0, 0, 0], lastWinDay: 0, lastPlayedDay: 0 };
store.archive ||= {}; // n -> { won, tries }
const settings = Object.assign({ hard: false, theme: null, contrast: false, translit: true }, readJSON(SETTINGS));

let game = { guesses: [], hint: false, done: false, won: false, hard: settings.hard };
if (mode === 'daily' && store.day === today && store.game) game = { hard: false, ...store.game };
let current = [];
let busy = false;

function persist() {
  if (mode !== 'daily') return;
  store.day = today;
  store.game = game;
  writeJSON(STORE, store);
}

// ---------- scoring ----------
function score(guess) {
  const res = Array(LEN).fill('x');
  const pool = {};
  target.forEach((c, i) => { if (guess[i] === c) res[i] = 'g'; else pool[c] = (pool[c] || 0) + 1; });
  guess.forEach((c, i) => { if (res[i] !== 'g' && pool[c]) { res[i] = 'y'; pool[c]--; } });
  return res;
}

// Hard mode: every revealed clue must be used in the next guess.
function hardModeError(guess) {
  for (const prev of game.guesses) {
    const p = [...prev];
    const m = score(p);
    for (let i = 0; i < LEN; i++) {
      if (m[i] === 'g' && guess[i] !== p[i]) return `The ${ORD[i]} letter must be ${p[i]}`;
    }
    const need = {};
    p.forEach((c, i) => { if (m[i] === 'y' || m[i] === 'g') need[c] = (need[c] || 0) + 1; });
    for (const [c, n] of Object.entries(need)) {
      if (guess.filter((x) => x === c).length < n) return `Guess must contain ${c}`;
    }
  }
  return null;
}

// ---------- rendering ----------
const $ = (id) => document.getElementById(id);
const boardEl = $('board');
const kbEl = $('keyboard');

$('num').textContent = mode === 'practice' ? 'practice' : `#${puzzleNo}`;
$('set-num').textContent = today;
if (mode !== 'daily') {
  $('mode-note').hidden = false;
  $('mode-note').innerHTML = mode === 'practice'
    ? `Practice round. It won't count toward your streak. <a href="/">Back to today's Qurdle</a>`
    : `Archive puzzle #${puzzleNo}. It won't count toward your streak. <a href="/">Back to today's Qurdle</a>`;
}

function buildBoard() {
  boardEl.innerHTML = '';
  for (let r = 0; r < ROWS; r++) {
    const row = document.createElement('div');
    row.className = 'row';
    row.setAttribute('role', 'row');
    for (let c = 0; c < LEN; c++) {
      const t = document.createElement('div');
      t.className = 'tile';
      t.setAttribute('role', 'gridcell');
      row.appendChild(t);
    }
    boardEl.appendChild(row);
  }
}

const MARK_LABEL = { g: 'correct', y: 'in the root, wrong spot', x: 'not in the root' };
function paintRow(r, letters, marks, animate) {
  const tiles = boardEl.children[r].children;
  for (let c = 0; c < LEN; c++) {
    const t = tiles[c];
    t.textContent = letters[c] || '';
    t.className = 'tile' + (letters[c] ? ' filled' : '');
    t.style.animationDelay = '';
    const label = letters[c] ? `${letters[c]} (${TRANSLIT[letters[c]]})` : 'empty';
    if (marks) {
      const apply = () => { t.className = 'tile ' + marks[c]; };
      if (animate) {
        t.style.animationDelay = `${c * 180}ms`;
        t.classList.add('flip');
        setTimeout(apply, c * 180 + 250);
      } else apply();
      t.setAttribute('aria-label', `${label}, ${MARK_LABEL[marks[c]]}`);
    } else {
      t.setAttribute('aria-label', label);
    }
  }
}

function keyState() {
  const st = {};
  const rank = { x: 1, y: 2, g: 3 };
  for (const g of game.guesses) {
    const m = score([...g]);
    [...g].forEach((ch, i) => { if (!st[ch] || rank[m[i]] > rank[st[ch]]) st[ch] = m[i]; });
  }
  return st;
}

function buildKeyboard() {
  const rows = [KEYS.slice(0, 10), KEYS.slice(10, 20), KEYS.slice(20)];
  kbEl.innerHTML = rows.map((row, i) => {
    let html = row.map(([l, t]) => `<button class="key" data-k="${l}" aria-label="${l} ${t}"><span class="l">${l}</span><span class="t">${t}</span></button>`).join('');
    if (i === 2) {
      html = `<button class="key wide" data-k="enter" aria-label="Enter">Enter</button>` + html +
        `<button class="key wide" data-k="back" aria-label="Delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 12l6-7h12v14H9z" transform="matrix(-1 0 0 1 24 0)"/><path d="M10 9l5 6M15 9l-5 6"/></svg></button>`;
    }
    return `<div class="krow">${html}</div>`;
  }).join('');
  kbEl.addEventListener('click', (e) => {
    const b = e.target.closest('.key');
    if (b) { b.blur(); press(b.dataset.k); }
  });
}

function paintKeys() {
  const st = keyState();
  kbEl.querySelectorAll('.key[data-k]').forEach((k) => {
    const s = st[k.dataset.k];
    k.classList.remove('g', 'y', 'x');
    if (s) k.classList.add(s);
  });
}

function renderAll() {
  game.guesses.forEach((g, r) => paintRow(r, [...g], score([...g]), false));
  for (let r = game.guesses.length; r < ROWS; r++) paintRow(r, r === game.guesses.length ? current : [], null);
  paintKeys();
  renderHint();
}

function renderHint() {
  const misses = game.guesses.length;
  $('hint-btn').hidden = game.done || game.hint || misses < 3;
  $('hint').hidden = !game.hint || game.done;
  if (game.hint) $('hint').innerHTML = `Hint: a word from this root means <b>“${escape(answer.en)}”</b>`;
}

let toastTimer;
function toast(msg, ms = 1600) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function escape(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- input ----------
function press(k) {
  if (game.done || busy) return;
  if (k === 'enter') return submit();
  if (k === 'back') { current.pop(); paintRow(game.guesses.length, current, null); return; }
  if (!LETTERS.has(k) || current.length >= LEN) return;
  current.push(k);
  paintRow(game.guesses.length, current, null);
}

let started = false;
function submit() {
  const rowEl = boardEl.children[game.guesses.length];
  if (current.length < LEN) { shake(rowEl); return toast('Three letters, please'); }
  const word = current.join('');
  if (!VALID.has(word)) { shake(rowEl); track('invalid_guess'); return toast('Not a root in the Quran'); }
  if (game.hard) {
    const err = hardModeError(current);
    if (err) { shake(rowEl); return toast(err); }
  }
  if (!started && game.guesses.length === 0) {
    started = true;
    track('level_start', { level_name: puzzleLabel(), mode, hard_mode: game.hard });
  }
  const marks = score(current);
  game.guesses.push(word);
  const r = game.guesses.length - 1;
  current = [];
  busy = true;
  paintRow(r, [...word], marks, true);
  const won = marks.every((m) => m === 'g');
  if (won || game.guesses.length === ROWS) {
    game.done = true;
    game.won = won;
    recordResult(won, game.guesses.length);
    track('level_end', { level_name: puzzleLabel(), success: won, guesses: game.guesses.length, mode, hard_mode: game.hard, hint_used: game.hint });
  }
  persist();
  setTimeout(() => {
    busy = false;
    paintKeys();
    renderHint();
    if (game.done) {
      if (won) celebrate(r);
      toast(won ? ['Subhan Allah!', 'Masha Allah!', 'Wonderful!', 'Great!', 'Nice!', 'Phew!'][r] : answer.r.split('').join(' '), 1800);
      setTimeout(showResult, 1500);
    }
  }, LEN * 180 + 350);
}

function celebrate(r) {
  [...boardEl.children[r].children].forEach((t, i) => {
    t.style.animationDelay = `${i * 100}ms`;
    t.classList.add('bounce');
  });
}

function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.querySelector('dialog[open]')) return;
  if (e.target.closest?.('summary, a, input, textarea')) return;
  if (e.key === 'Enter') { e.preventDefault(); press('enter'); return; }
  if (e.key === 'Backspace') { e.preventDefault(); press('back'); return; }
  const ch = NORMALISE[e.key] || e.key;
  if (LETTERS.has(ch)) press(ch);
});

// ---------- stats ----------
function recordResult(won, tries) {
  if (mode === 'archive') {
    store.archive[puzzleNo] = { won, tries };
    writeJSON(STORE, store);
    return;
  }
  if (mode !== 'daily') return;
  const s = store.stats;
  if (s.lastPlayedDay === today) return;
  s.played++;
  if (won) {
    s.wins++;
    s.streak = s.lastWinDay === today - 1 ? s.streak + 1 : 1;
    s.best = Math.max(s.best, s.streak);
    s.dist[tries - 1]++;
    s.lastWinDay = today;
  } else {
    s.streak = 0;
  }
  s.lastPlayedDay = today;
}

const currentStreak = () => {
  const s = store.stats;
  return s.lastWinDay >= today - 1 ? s.streak : 0;
};

function statsHTML() {
  const s = store.stats;
  const max = Math.max(1, ...s.dist);
  const cur = mode === 'daily' && game.done && game.won ? game.guesses.length : -1;
  return `
    <div class="stat-row">
      <div><b>${s.played}</b><span>Played</span></div>
      <div><b>${s.played ? Math.round((s.wins / s.played) * 100) : 0}</b><span>Win %</span></div>
      <div><b>${currentStreak()}</b><span>Current streak</span></div>
      <div><b>${s.best}</b><span>Max streak</span></div>
    </div>
    <h3 class="sub">Guess distribution</h3>
    <div class="dist">${s.dist.map((n, i) => `<div>${i + 1}<span class="bar-fill ${cur === i + 1 ? 'cur' : ''}" style="width:${8 + (n / max) * 88}%">${n}</span></div>`).join('')}</div>`;
}

function showStats() {
  $('stats-body').innerHTML = `<h2>Statistics</h2>${statsHTML()}
    ${mode === 'daily' && game.done ? `<button class="primary green" id="stats-share">Share today's result</button>` : ''}
    ${mode === 'daily' && game.done ? `<p class="next">Next Qurdle in <b class="countdown"></b></p>` : ''}`;
  $('stats-share')?.addEventListener('click', share);
  $('stats').showModal();
  startCountdown();
}

// ---------- sharing ----------
function puzzleLabel() { return mode === 'practice' ? 'practice' : `#${puzzleNo}`; }

function shareText() {
  const dark = document.documentElement.dataset.theme === 'dark';
  const em = settings.contrast
    ? { g: '🟧', y: '🟦', x: dark ? '⬛' : '⬜' }
    : { g: '🟩', y: '🟨', x: dark ? '⬛' : '⬜' };
  // Reverse each row so the emoji grid reads right to left like the board.
  const rows = game.guesses.map((g) => score([...g]).reverse().map((m) => em[m]).join('')).join('\n');
  const head = `Qurdle ${puzzleLabel()} ${game.won ? game.guesses.length : 'X'}/6${game.hard ? '*' : ''}${game.hint ? ' 💡' : ''}`;
  const streak = mode === 'daily' && currentStreak() >= 2 ? `\n🔥 ${currentStreak()} day streak` : '';
  return `${head}${streak}\n\n${rows}\n\n${SITE}`;
}

async function share() {
  const text = shareText();
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text });
      track('share', { method: 'native', content_type: 'result', item_id: puzzleLabel() });
      return;
    }
  } catch (e) {
    if (e?.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied results to clipboard');
    track('share', { method: 'clipboard', content_type: 'result', item_id: puzzleLabel() });
  } catch {
    toast('Could not copy. Try again.');
  }
}

const PLAY = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`;
const PAUSE = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>`;

function wireAudio(btn, url, what) {
  if (!btn) return;
  if (!url) { btn.hidden = true; return; }
  btn.addEventListener('click', () => {
    btn.classList.add('playing');
    btn.innerHTML = PAUSE;
    track('play_audio', { content_type: what });
    playAudio(url, () => { btn.classList.remove('playing'); btn.innerHTML = PLAY; });
  });
}

let countdownTimer;
function startCountdown() {
  const tick = () => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const ms = next - now;
    if (ms < 1000 && mode === 'daily') { setTimeout(() => location.reload(), 1500); }
    const h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4), sec = Math.floor((ms % 6e4) / 1000);
    const txt = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    document.querySelectorAll('.countdown').forEach((el) => { el.textContent = txt; });
  };
  tick();
  clearInterval(countdownTimer);
  countdownTimer = setInterval(tick, 1000);
}

function showResult() {
  const root = [...answer.r];
  const [s, a] = answer.k.split(':');
  const nextArchive = mode === 'archive' && puzzleNo + 1 < today ? puzzleNo + 1 : null;
  $('result-body').innerHTML = `
    <div class="res-head">
      <p class="verdict">${game.won ? 'Masha Allah!' : 'Today’s root was'}</p>
      <div class="res-root ${game.won ? '' : 'lost'}" dir="rtl">${root.map((c) => `<span>${c}</span>`).join('')}</div>
      <p class="res-meta">${root.map((c) => TRANSLIT[c]).join('-')} · ${answer.n.toLocaleString()} words in the Quran come from this root</p>
    </div>
    ${mode === 'daily' ? statsHTML() : ''}
    <div class="share-row">
      ${mode === 'daily' ? `<p class="next">Next Qurdle<br><b class="countdown"></b></p>` : ''}
      <button class="primary green" id="share-btn">Share <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/></svg></button>
    </div>
    <div class="card">
      <h3>A word from this root</h3>
      <div class="word-line">
        <button class="play-btn" id="word-play" aria-label="Hear the word">${PLAY}</button>
        <span class="w" dir="rtl">${escape(answer.ar)}</span>
        <span class="gl">“${escape(answer.en)}”</span>
      </div>
    </div>
    <div class="card">
      <h3 id="ayah-title">Where it appears · ${answer.k}</h3>
      <div id="ayah"><p class="loading">Loading the ayah…</p></div>
    </div>
    ${nextArchive ? `<a class="secondary" href="/?n=${nextArchive}">Play Qurdle #${nextArchive}</a>` : ''}
    <a class="secondary" href="/?practice">${mode === 'practice' ? 'Another practice root' : 'Play a practice root'}</a>
    ${mode !== 'daily' ? `<a class="secondary" href="/">Today's Qurdle</a>` : ''}`;
  $('share-btn').addEventListener('click', share);
  $('result').showModal();
  if (mode === 'daily') startCountdown();

  Promise.all([getVerse(answer.k), chapterName(s)]).then(([v, name]) => {
    $('ayah-title').textContent = `Where it appears · ${name} ${answer.k}`;
    const word = v.words.find((w) => w.position === answer.w);
    wireAudio($('word-play'), word?.audio, 'word');
    const arabic = v.words.map((w) => (w.position === answer.w ? `<mark>${escape(w.text)}</mark>` : escape(w.text))).join(' ');
    $('ayah').innerHTML = `
      <p class="ayah-ar">${arabic} ﴿${Number(a).toLocaleString('ar-EG')}﴾</p>
      <p class="ayah-en">${escape(v.translation)}</p>
      <div class="ayah-foot">
        <button class="play-btn" id="ayah-play" aria-label="Play recitation">${PLAY}</button>
        <span style="flex:1">Recited by Mishary Alafasy · Saheeh International</span>
        <a href="https://quran.com/${answer.k}" target="_blank" rel="noopener">Read more</a>
      </div>`;
    wireAudio($('ayah-play'), v.audio, 'ayah');
  }).catch(() => {
    $('ayah').innerHTML = `<p class="loading">Couldn’t load the ayah right now. <a href="https://quran.com/${answer.k}" target="_blank" rel="noopener">Open it on Quran.com</a>.</p>`;
    $('word-play').hidden = true;
  });
}

// ---------- archive ----------
function showArchive() {
  const cells = [];
  for (let n = today; n >= 1; n--) {
    const res = n === today ? (store.day === today && store.game?.done ? { won: store.game.won, tries: store.game.guesses.length } : null) : store.archive[n];
    const label = res ? (res.won ? `${res.tries}/6` : 'X/6') : (n === today ? 'Today' : 'Play');
    const cls = res ? (res.won ? 'won' : 'lost') : '';
    cells.push(`<a class="arc ${cls}" href="${n === today ? '/' : `/?n=${n}`}"><b>#${n}</b><span>${label}</span></a>`);
  }
  $('archive-grid').innerHTML = cells.join('');
  $('archive').showModal();
  track('view_archive');
}

// ---------- settings ----------
function applySettings() {
  const root = document.documentElement;
  const dark = settings.theme ? settings.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'dark' : 'light';
  if (settings.contrast) root.dataset.contrast = 'high'; else delete root.dataset.contrast;
  document.body.classList.toggle('no-translit', !settings.translit);
  const set = (id, on) => $(id).setAttribute('aria-checked', String(on));
  set('set-hard', game.done ? settings.hard : game.hard);
  set('set-dark', dark);
  set('set-contrast', settings.contrast);
  set('set-translit', settings.translit);
}
function saveSettings() { writeJSON(SETTINGS, settings); applySettings(); }

$('set-hard').addEventListener('click', () => {
  if (game.guesses.length && !game.done) return toast('Hard mode can only be changed at the start of a round', 2200);
  settings.hard = !settings.hard;
  if (!game.done) game.hard = settings.hard;
  persist();
  saveSettings();
  track('setting_change', { setting: 'hard_mode', value: settings.hard });
});
$('set-dark').addEventListener('click', () => {
  settings.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  saveSettings();
  track('setting_change', { setting: 'theme', value: settings.theme });
});
$('set-contrast').addEventListener('click', () => {
  settings.contrast = !settings.contrast;
  saveSettings();
  track('setting_change', { setting: 'high_contrast', value: settings.contrast });
});
$('set-translit').addEventListener('click', () => {
  settings.translit = !settings.translit;
  saveSettings();
});

// ---------- dialogs ----------
document.querySelectorAll('dialog').forEach((d) => {
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-close]')) d.close();
  });
});
$('help-btn').addEventListener('click', () => { $('help').showModal(); track('view_help'); });
$('stats-btn').addEventListener('click', showStats);
$('settings-btn').addEventListener('click', () => { applySettings(); $('settings').showModal(); });
$('archive-btn').addEventListener('click', showArchive);
$('hint-btn').addEventListener('click', () => { game.hint = true; persist(); renderHint(); track('hint_used', { level_name: puzzleLabel() }); });

// ---------- boot ----------
buildBoard();
buildKeyboard();
applySettings();
renderAll();
if (!store.seenHelp) {
  store.seenHelp = true;
  writeJSON(STORE, store);
  $('help').showModal();
  track('tutorial_begin');
} else if (game.done) {
  setTimeout(showResult, 400);
}

/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  answerFor, currentStreak, dateForPuzzle, dayNumber, emptyStats, hardModeError, isValidRoot, keyStates,
  recordDaily, score, shareText, untilMidnight,
} from '../src/lib/game';
import { ANSWERS, VALID } from '../src/data/roots';
import { getVerse } from '../src/lib/quran';

const t = (s: string) => [...s];

test('puzzle #1 is 9 Dec 2026 local, #2 the next day', () => {
  assert.equal(dayNumber(new Date(2026, 11, 9, 0, 0, 1)), 1);
  assert.equal(dayNumber(new Date(2026, 11, 9, 23, 59)), 1);
  assert.equal(dayNumber(new Date(2026, 11, 10, 0, 0)), 2);
  assert.equal(dayNumber(new Date(2027, 0, 1, 12)), 24);
  // Across a DST change the numbering still advances by exactly one per local day.
  assert.equal(dayNumber(new Date(2027, 2, 14, 12)) - dayNumber(new Date(2027, 2, 13, 12)), 1);
  assert.equal(dateForPuzzle(1).getDate(), 9);
  assert.equal(dateForPuzzle(24).getFullYear(), 2027);
});

test('daily answers match the website (first answer rahma, wraps around)', () => {
  assert.equal(answerFor(1).r, 'رحم');
  assert.equal(answerFor(ANSWERS.length + 1).r, 'رحم');
  assert.equal(answerFor(2).r, ANSWERS[1].r);
});

test('every answer is a valid root and has bundled ayah data with the highlighted word', () => {
  for (const a of ANSWERS) {
    assert.ok(VALID.has(a.r), a.r);
    const v = getVerse(a.k);
    assert.ok(v, `verse ${a.k}`);
    assert.ok(v!.words.some((w) => w.position === a.w), `word ${a.k}:${a.w}`);
    assert.ok(v!.audio?.startsWith('https://'), `audio ${a.k}`);
    assert.ok(v!.translation.length > 5);
  }
});

test('scoring handles greens, yellows and repeated letters', () => {
  assert.deepEqual(score(t('رحم'), t('رحم')), ['g', 'g', 'g']);
  assert.deepEqual(score(t('حرم'), t('رحم')), ['y', 'y', 'g']);
  assert.deepEqual(score(t('بتث'), t('رحم')), ['x', 'x', 'x']);
  // Doubled letter in the guess but only one in the target: only one gets credit.
  assert.deepEqual(score(t('ححم'), t('رحم')), ['x', 'g', 'g']);
  assert.deepEqual(score(t('ححر'), t('رحم')), ['x', 'g', 'y']);
  // Doubled letter in the target.
  assert.deepEqual(score(t('ردد'), t('حدد')), ['x', 'g', 'g']);
  assert.deepEqual(score(t('ددر'), t('حدد')), ['y', 'g', 'x']);
});

test('hard mode requires revealed letters', () => {
  const target = t('رحم');
  assert.equal(hardModeError(t('رمل'), ['رسل'], target), null);
  assert.match(hardModeError(t('سلم')!, ['رسل'], target) ?? '', /first letter must be ر/);
  assert.match(hardModeError(t('رسل'), ['حسب'], target) ?? '', /must contain ح/);
});

test('keyboard keeps the best state per letter', () => {
  const st = keyStates(['حرم', 'رحم'], t('رحم'));
  assert.equal(st['ر'], 'g');
  assert.equal(st['ح'], 'g');
});

test('validity check', () => {
  assert.ok(isValidRoot('كتب'));
  assert.ok(!isValidRoot('ككك'));
});

test('streaks', () => {
  let s = emptyStats();
  s = recordDaily(s, 1, true, 3);
  s = recordDaily(s, 1, true, 3); // same day again is ignored
  assert.equal(s.played, 1);
  s = recordDaily(s, 2, true, 4);
  assert.equal(s.streak, 2);
  assert.equal(currentStreak(s, 3), 2);
  assert.equal(currentStreak(s, 4), 0); // missed day 3
  s = recordDaily(s, 4, true, 2);
  assert.equal(s.streak, 1);
  assert.equal(s.best, 2);
  s = recordDaily(s, 5, false, 6);
  assert.equal(s.streak, 0);
  assert.deepEqual(s.dist, [0, 1, 1, 1, 0, 0]);
  assert.equal(s.wins, 3);
  assert.equal(s.played, 4);
});

test('share text matches the website format', () => {
  const txt = shareText({
    label: '#2', guesses: ['حرم', 'رحم'], target: t('رحم'), won: true, hard: true, hint: false, streak: 3, dark: false, contrast: false,
  });
  assert.equal(txt, 'Qurdle #2 2/6*\n🔥 3 day streak\n\n🟩🟨🟨\n🟩🟩🟩\n\nqurdle.wahabshaikh.com');
  const lost = shareText({
    label: 'practice', guesses: ['بتث'], target: t('رحم'), won: false, hard: false, hint: true, streak: 0, dark: true, contrast: true,
  });
  assert.equal(lost, 'Qurdle practice X/6 💡\n\n⬛⬛⬛\n\nqurdle.wahabshaikh.com');
});

test('countdown', () => {
  assert.equal(untilMidnight(new Date(2026, 11, 10, 23, 59, 30)), '00:00:30');
  assert.equal(untilMidnight(new Date(2026, 11, 10, 0, 0, 0)), '24:00:00');
});

test('bundled roots are in sync with the website (run npm run sync-data after editing site/data.js)', async () => {
  const site = await import('../../site/data.js');
  assert.deepEqual([...site.VALID].sort(), [...VALID].sort());
  assert.deepEqual(site.ANSWERS, ANSWERS);
});

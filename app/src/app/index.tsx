import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as StoreReview from 'expo-store-review';
import { Board, FLIP_STAGGER, type BoardHandle } from '../components/Board';
import { FLIP_MS } from '../components/Tile';
import { Keyboard } from '../components/Keyboard';
import { Toast, type ToastHandle } from '../components/Toast';
import { CalendarIcon, GearIcon, HelpIcon, StatsIcon } from '../components/Icons';
import { answerOf, useApp, type Round } from '../lib/store';
import { hardModeError, isValidRoot, keyStates, LEN, LETTERS, NORMALISE, ROWS, score, WIN_WORDS, type Mode } from '../lib/game';
import { haptic } from '../lib/haptics';
import { fonts } from '../lib/theme';

export default function GameScreen() {
  const params = useLocalSearchParams<{ n?: string; practice?: string }>();
  const { today } = useApp();
  const askedN = parseInt(params.n ?? '', 10);
  const mode: Mode = params.practice ? 'practice' : askedN >= 1 && askedN < today ? 'archive' : 'daily';
  const n = mode === 'archive' ? askedN : mode === 'daily' ? today : undefined;
  // A fresh game component per puzzle (also remounts at midnight when today changes).
  return <Game key={`${mode}-${n ?? params.practice}`} mode={mode} n={n} />;
}

function Game({ mode, n }: { mode: Mode; n?: number }) {
  const { colors, settings, data, update, startRound, saveRound, today } = useApp();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [round, setRound] = useState<Round>(() => startRound(mode, n));
  const [current, setCurrent] = useState<string[]>([]);
  const [revealRow, setRevealRow] = useState<number | null>(null);
  const [winRow, setWinRow] = useState<number | null>(null);
  const [keysShown, setKeysShown] = useState(round.guesses);
  const [playSize, setPlaySize] = useState({ width: 0, height: 0 });
  const busy = useRef(false);
  const board = useRef<BoardHandle>(null);
  const toast = useRef<ToastHandle>(null);
  const answer = answerOf(round);
  const target = useMemo(() => [...answer.r], [answer.r]);

  // First launch: show how to play. Returning to a finished daily puzzle: show the result.
  useEffect(() => {
    if (!data.seenHelp) {
      update({ seenHelp: true });
      setTimeout(() => router.push('/help'), 350);
    } else if (round.done && mode === 'daily') {
      setTimeout(() => router.push({ pathname: '/result', params: { id: round.id } }), 450);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hard mode is chosen per round, before the first guess.
  useEffect(() => {
    if (!round.guesses.length && !round.done && round.hard !== settings.hard) setRound((r) => ({ ...r, hard: settings.hard }));
  }, [settings.hard, round.guesses.length, round.done, round.hard]);

  const finish = useCallback((r: Round) => {
    const row = r.guesses.length - 1;
    // Website waits until the last tile has flipped, then paints keys and celebrates.
    const revealMs = (LEN - 1) * FLIP_STAGGER + FLIP_MS + 40;
    setTimeout(() => {
      busy.current = false;
      setRevealRow(null);
      setKeysShown(r.guesses);
      if (!r.done) return;
      if (r.won) {
        setWinRow(row);
        haptic.win();
      } else {
        haptic.lose();
      }
      toast.current?.show(r.won ? WIN_WORDS[row] : answer.r.split('').join(' '), 1800);
      setTimeout(() => router.push({ pathname: '/result', params: { id: r.id } }), 1500);
      // Ask for an App Store rating once, after a few daily wins.
      if (r.won && r.mode === 'daily' && !data.reviewAsked && data.stats.wins + 1 >= 3) {
        setTimeout(async () => {
          if (await StoreReview.hasAction().catch(() => false)) {
            update({ reviewAsked: true });
            StoreReview.requestReview().catch(() => {});
          }
        }, 6000);
      }
    }, revealMs);
  }, [answer.r, data.reviewAsked, data.stats.wins, update]);

  const submit = useCallback(() => {
    if (current.length < LEN) {
      board.current?.shake();
      haptic.error();
      return toast.current?.show('Three letters, please');
    }
    const word = current.join('');
    if (!isValidRoot(word)) {
      board.current?.shake();
      haptic.error();
      return toast.current?.show('Not a root in the Quran');
    }
    if (round.hard) {
      const err = hardModeError(current, round.guesses, target);
      if (err) {
        board.current?.shake();
        haptic.error();
        return toast.current?.show(err, 2000);
      }
    }
    const marks = score(current, target);
    const guesses = [...round.guesses, word];
    const won = marks.every((m) => m === 'g');
    const done = won || guesses.length === ROWS;
    const next: Round = { ...round, guesses, done, won };
    busy.current = true;
    setRevealRow(guesses.length - 1);
    setCurrent([]);
    setRound(next);
    saveRound(next);
    finish(next);
  }, [current, round, target, saveRound, finish]);

  const press = useCallback((k: string) => {
    if (round.done || busy.current) return;
    if (k === 'enter') return submit();
    if (k === 'back' || k === 'clear') {
      if (current.length) haptic.key();
      return setCurrent((c) => (k === 'clear' ? [] : c.slice(0, -1)));
    }
    if (!LETTERS.has(k) || current.length >= LEN) return;
    haptic.key();
    setCurrent((c) => (c.length >= LEN ? c : [...c, k]));
  }, [round.done, current.length, submit]);

  // Physical keyboards (web preview, iPad keyboards in the browser build).
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') press('enter');
      else if (e.key === 'Backspace') press('back');
      else press(NORMALISE[e.key] || e.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press]);

  const showHint = () => {
    haptic.tap();
    const next = { ...round, hint: true };
    setRound(next);
    saveRound(next);
  };

  // Layout: fit six rows and the keyboard on every iPhone, from SE to Pro Max.
  const contentW = Math.min(width, 520) - 16;
  const keyH = settings.translit ? 56 : 50;
  const keyboardH = keyH * 3 + 14;
  const headerH = 54;
  const hintH = 44;
  const noteH = mode === 'daily' ? 0 : 48;
  const avail = (playSize.height || height - insets.top - insets.bottom - headerH - keyboardH - hintH - noteH - 36);
  const boardW = playSize.width || contentW;
  const tile = Math.floor(Math.max(36, Math.min(70, (avail - 5 * 6) / 6, (boardW - 40) / 3.6)));

  const states = useMemo(() => keyStates(keysShown, target), [keysShown, target]);
  const label = mode === 'practice' ? 'practice' : `#${round.n}`;
  const icon = (testID: string, a11y: string, el: React.ReactNode, onPress: () => void) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y} hitSlop={6} onPress={() => { haptic.tap(); onPress(); }} style={styles.icon}>
      {el}
    </Pressable>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg, paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={[styles.bar, { borderBottomColor: colors.tileLine, height: headerH }]}>
        <View style={styles.side}>
          {icon('help-btn', 'How to play', <HelpIcon color={colors.ink} />, () => router.push('/help'))}
          {icon('archive-btn', 'Past puzzles', <CalendarIcon color={colors.ink} />, () => router.push('/archive'))}
        </View>
        <Text style={[styles.title, { color: colors.ink }]} accessibilityRole="header">
          Qurdle <Text style={[styles.num, { color: colors.inkSoft }]}>{label}</Text>
        </Text>
        <View style={[styles.side, { justifyContent: 'flex-end' }]}>
          {icon('stats-btn', 'Statistics', <StatsIcon color={colors.ink} />, () => router.push('/stats'))}
          {icon('settings-btn', 'Settings', <GearIcon color={colors.ink} />, () => router.push('/settings'))}
        </View>
      </View>

      {mode !== 'daily' ? (
        <Pressable onPress={() => router.replace('/')} style={[styles.note, { minHeight: noteH }]} accessibilityRole="link">
          <Text style={[styles.noteText, { color: colors.inkSoft }]}>
            {mode === 'practice' ? 'Practice round' : `Archive puzzle #${round.n}`}, won't count toward your streak.{' '}
            <Text style={{ color: colors.ink, textDecorationLine: 'underline' }}>Back to today</Text>
          </Text>
        </Pressable>
      ) : null}

      <View
        style={styles.play}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          setPlaySize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        }}
      >
        <Board ref={board} guesses={round.guesses} current={current} target={target} tile={tile} revealRow={revealRow} winRow={winRow} />
      </View>

      <View style={[styles.hintRow, { height: hintH }]}>
        {round.done ? null : round.hint ? (
          <Text testID="hint" style={[styles.hint, { color: colors.inkSoft }]}>
            Hint: a word from this root means <Text style={{ fontFamily: fonts.bold, color: colors.ink }}>“{answer.en}”</Text>
          </Text>
        ) : round.guesses.length >= 3 ? (
          <Pressable testID="hint-btn" onPress={showHint} style={[styles.hintBtn, { borderColor: colors.tileLine }]} accessibilityRole="button">
            <Text style={[styles.hintBtnText, { color: colors.ink }]}>💡 Show a hint</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={{ alignItems: 'center', flexShrink: 0 }}>
        <Keyboard states={states} onKey={press} width={contentW} keyHeight={keyH} />
      </View>
      {round.done && revealRow === null ? (
        <Pressable
          testID="see-result"
          onPress={() => router.push({ pathname: '/result', params: { id: round.id } })}
          style={[styles.resultPill, { backgroundColor: colors.g, bottom: insets.bottom + keyboardH + 20 }]}
        >
          <Text style={styles.resultPillText}>{mode === 'daily' && today === round.n ? "See today's result" : 'See result'}</Text>
        </Pressable>
      ) : null}
      <Toast ref={toast} offset={noteH} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'stretch' },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth, width: '100%', maxWidth: 560, alignSelf: 'center', flexShrink: 0 },
  side: { flex: 1, flexDirection: 'row', gap: 2 },
  icon: { padding: 8 },
  title: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.6 },
  num: { fontFamily: fonts.semibold, fontSize: 14, letterSpacing: 0 },
  note: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  noteText: { fontFamily: fonts.body, fontSize: 13, textAlign: 'center' },
  play: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hintRow: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, flexShrink: 0 },
  hint: { fontFamily: fonts.body, fontSize: 14, textAlign: 'center' },
  hintBtn: { borderWidth: 1.5, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 16 },
  hintBtnText: { fontFamily: fonts.semibold, fontSize: 14 },
  resultPill: { position: 'absolute', alignSelf: 'center', borderRadius: 999, paddingVertical: 10, paddingHorizontal: 20 },
  resultPillText: { fontFamily: fonts.bold, color: '#fff', fontSize: 15 },
});

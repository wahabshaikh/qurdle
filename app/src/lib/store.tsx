// App state: settings, stats, the archive and in-progress rounds. Persisted on device.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { readJSON, writeJSON } from './storage';
import {
  answerAt, answerFor, emptyStats, randomAnswerIndex, recordDaily, todayNumber, type Mode, type Stats,
} from './game';
import { ANSWERS } from '../data/roots';
import { palette, type Palette } from './theme';

const STORE = 'qurdle:v1';
const SETTINGS = 'qurdle:settings';

export type Settings = {
  hard: boolean;
  theme: 'light' | 'dark' | null; // null = follow the system
  contrast: boolean;
  translit: boolean;
  haptics: boolean;
  reminder: boolean;
  reminderHour: number;
  reminderMinute: number;
};
const DEFAULT_SETTINGS: Settings = {
  hard: false, theme: null, contrast: false, translit: true, haptics: true, reminder: false, reminderHour: 9, reminderMinute: 0,
};

export type Round = {
  id: string;
  mode: Mode;
  n: number | null; // puzzle number, null for practice
  answerIndex: number;
  guesses: string[];
  hint: boolean;
  done: boolean;
  won: boolean;
  hard: boolean;
};

type Persisted = {
  stats: Stats;
  archive: Record<string, { won: boolean; tries: number }>;
  day: number;
  game: Round | null; // today's daily round
  seenHelp: boolean;
  reviewAsked: boolean;
  reminderPrompted: boolean;
};

type Ctx = {
  today: number;
  settings: Settings;
  setSettings: (patch: Partial<Settings>) => void;
  colors: Palette;
  dark: boolean;
  data: Persisted;
  update: (patch: Partial<Persisted>) => void;
  getRound: (id: string) => Round | undefined;
  startRound: (mode: Mode, n?: number) => Round;
  saveRound: (r: Round) => void;
};

const AppCtx = createContext<Ctx | null>(null);

const idFor = (mode: Mode, n: number | null, seed?: number) =>
  mode === 'practice' ? `practice-${seed}` : `${mode}-${n}`;

export function AppProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const [settings, setSettingsState] = useState<Settings>(() => readJSON(SETTINGS, DEFAULT_SETTINGS));
  const [data, setData] = useState<Persisted>(() =>
    readJSON<Persisted>(STORE, {
      stats: emptyStats(), archive: {}, day: 0, game: null, seenHelp: false, reviewAsked: false, reminderPrompted: false,
    }),
  );
  const [today, setToday] = useState(todayNumber);
  const rounds = useRef(new Map<string, Round>());
  const dataRef = useRef(data);
  dataRef.current = data;

  // Roll over to the next puzzle at local midnight and whenever the app returns to the foreground.
  useEffect(() => {
    const check = () => setToday(todayNumber());
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    const id = setInterval(check, 30_000);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, []);

  const update = useCallback((patch: Partial<Persisted>) => {
    setData((d) => {
      const next = { ...d, ...patch };
      writeJSON(STORE, next);
      return next;
    });
  }, []);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((s) => {
      const next = { ...s, ...patch };
      writeJSON(SETTINGS, next);
      return next;
    });
  }, []);

  const getRound = useCallback((id: string) => {
    const d = dataRef.current;
    if (d.game && d.game.id === id) return d.game;
    return rounds.current.get(id);
  }, []);

  const startRound = useCallback(
    (mode: Mode, n?: number): Round => {
      if (mode === 'daily') {
        const d = dataRef.current;
        if (d.day === today && d.game && d.game.id === idFor('daily', today)) return d.game;
        const r: Round = {
          id: idFor('daily', today), mode, n: today, answerIndex: ANSWERS.indexOf(answerFor(today)),
          guesses: [], hint: false, done: false, won: false, hard: settings.hard,
        };
        return r;
      }
      if (mode === 'archive' && n) {
        const id = idFor('archive', n);
        const existing = rounds.current.get(id);
        if (existing && !existing.done) return existing;
        const r: Round = {
          id, mode, n, answerIndex: ANSWERS.indexOf(answerFor(n)), guesses: [], hint: false, done: false, won: false, hard: settings.hard,
        };
        rounds.current.set(id, r);
        return r;
      }
      const seed = Date.now();
      const r: Round = {
        id: idFor('practice', null, seed), mode: 'practice', n: null, answerIndex: randomAnswerIndex(),
        guesses: [], hint: false, done: false, won: false, hard: settings.hard,
      };
      rounds.current.set(r.id, r);
      return r;
    },
    [today, settings.hard],
  );

  const saveRound = useCallback(
    (r: Round) => {
      if (r.mode !== 'daily') {
        rounds.current.set(r.id, r);
        if (r.mode === 'archive' && r.done && r.n) {
          update({ archive: { ...dataRef.current.archive, [r.n]: { won: r.won, tries: r.guesses.length } } });
        }
        return;
      }
      const d = dataRef.current;
      const patch: Partial<Persisted> = { day: r.n!, game: r };
      if (r.done) {
        patch.stats = recordDaily(d.stats, r.n!, r.won, r.guesses.length);
        patch.archive = { ...d.archive, [r.n!]: { won: r.won, tries: r.guesses.length } };
      }
      update(patch);
    },
    [update],
  );

  const dark = settings.theme ? settings.theme === 'dark' : scheme === 'dark';
  const colors = useMemo(() => palette(dark, settings.contrast), [dark, settings.contrast]);

  const value = useMemo<Ctx>(
    () => ({ today, settings, setSettings, colors, dark, data, update, getRound, startRound, saveRound }),
    [today, settings, setSettings, colors, dark, data, update, getRound, startRound, saveRound],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside AppProvider');
  return c;
}

export const answerOf = (r: Round) => answerAt(r.answerIndex);

// One shared player, so only one clip (a word or an ayah) plays at a time.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { cache, cachedUri } from './cache';

type Stopped = (error?: boolean) => void;
let player: AudioPlayer | null = null;
let current: { url: string; stopped?: Stopped } | null = null;
let loadTimer: ReturnType<typeof setTimeout> | undefined;

function finish(error = false) {
  clearTimeout(loadTimer);
  const c = current;
  current = null;
  c?.stopped?.(error);
}

function ensurePlayer(): AudioPlayer {
  if (player) return player;
  // Recitation should be heard even with the ring/silent switch on, and pause other audio briefly.
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
  player = createAudioPlayer(null);
  player.addListener('playbackStatusUpdate', (s) => {
    if (!current) return;
    if (s.isLoaded) clearTimeout(loadTimer);
    if (s.error) {
      finish(true);
    } else if (s.didJustFinish) {
      finish(false);
    }
  });
  return player;
}

/** Plays a clip, or pauses it if that clip is already playing. `stopped` fires when it ends. */
export function playAudio(url: string, stopped?: Stopped) {
  const p = ensurePlayer();
  if (current?.url === url) {
    p.pause();
    finish(false);
    return;
  }
  if (current) {
    p.pause();
    finish(false);
  }
  current = { url, stopped };
  const local = cachedUri(url);
  p.replace({ uri: local ?? url });
  p.seekTo(0).catch(() => {});
  p.play();
  if (!local) {
    // Not saved yet: if nothing loads within 12s (offline), give up and tell the caller.
    loadTimer = setTimeout(() => {
      if (current?.url === url && !p.isLoaded) {
        p.pause();
        finish(true);
      }
    }, 12000);
    cache(url);
  }
}

export function stopAudio() {
  if (player && current) {
    player.pause();
    finish(false);
  }
}

export const isCached = (url: string) => cachedUri(url) !== null;
export const prefetchAudio = (urls: (string | null | undefined)[]) =>
  Promise.all(urls.filter((u): u is string => !!u).map((u) => cache(u)));

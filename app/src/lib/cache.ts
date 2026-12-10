// Saves recitation and word audio on the device so it plays offline after the first listen.
import { Directory, File, Paths } from 'expo-file-system';

const dir = new Directory(Paths.document, 'audio');
const nameFor = (url: string) => url.replace(/^https?:\/\//, '').replace(/[^a-z0-9.]+/gi, '_');
const inflight = new Map<string, Promise<string | null>>();

function ensureDir() {
  try {
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  } catch {}
}

/** Local file URI if this URL has been saved, otherwise null. */
export function cachedUri(url: string): string | null {
  try {
    const f = new File(dir, nameFor(url));
    return f.exists && (f.size ?? 0) > 0 ? f.uri : null;
  } catch {
    return null;
  }
}

/** Downloads the URL into the cache (no-op if already cached). Resolves to the local URI or null. */
export function cache(url: string): Promise<string | null> {
  const hit = cachedUri(url);
  if (hit) return Promise.resolve(hit);
  const running = inflight.get(url);
  if (running) return running;
  ensureDir();
  const p = File.downloadFileAsync(url, new File(dir, nameFor(url)), { idempotent: true })
    .then((f) => f.uri)
    .catch(() => null)
    .finally(() => inflight.delete(url));
  inflight.set(url, p);
  return p;
}

// Qurdle worker: serves the static game from ./dist and a cached proxy to the Quran.com content API.
const QURAN_API = 'https://api.quran.com/api/v4';
const ONE_DAY = 60 * 60 * 24;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

async function quranProxy(url, ctx) {
  const path = url.pathname.replace(/^\/api\/quran/, '');
  if (!/^\/[a-z0-9_\/:\-.]+$/i.test(path)) return json({ error: 'bad path' }, 400);
  const upstream = QURAN_API + path + url.search;
  const cache = caches.default;
  const key = new Request(upstream, { method: 'GET' });
  let res = await cache.match(key);
  if (res) return res;
  const r = await fetch(upstream, { headers: { accept: 'application/json' }, cf: { cacheTtl: ONE_DAY, cacheEverything: true } });
  if (!r.ok) return json({ error: 'upstream', status: r.status }, 502);
  res = new Response(r.body, r);
  res.headers.set('cache-control', `public, max-age=${ONE_DAY}`);
  res.headers.delete('set-cookie');
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/quran/')) {
      if (request.method !== 'GET') return json({ error: 'method' }, 405);
      return quranProxy(url, ctx);
    }
    return env.ASSETS.fetch(request);
  },
};

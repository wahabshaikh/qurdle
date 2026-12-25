// Qurdle worker: serves the static game from ./dist and a cached proxy to the Quran.com content API,
// and tells Hoot (hootstats.com) when a crawler reads a page.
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

// AI crawlers don't run scripts, so only the server can see them. Nothing waits for Hoot, and a failure changes nothing.
// Without the HOOT_API_KEY secret (local runs, forks) nothing is sent.
const CRAWLERS = /bot|crawl|spider|-user|-external|GoogleOther|Deep-Research|anthropic|cohere|Claude-Web/i;
const FILES = /\.(css|js|map|png|jpe?g|gif|svg|webp|avif|ico|woff2?|webmanifest)$/i;

function reportCrawler(request, url, status, env, ctx) {
  const agent = request.headers.get('user-agent') ?? '';
  if (!env.HOOT_API_KEY || !CRAWLERS.test(agent) || url.pathname.startsWith('/api/') || FILES.test(url.pathname)) return;
  ctx.waitUntil(
    fetch('https://hootstats.com/api/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.HOOT_API_KEY}` },
      body: JSON.stringify({ site: 'qurdle.wahabshaikh.com', events: [{ url: url.href, user_agent: agent, status }] }),
    }).catch(() => {}),
  );
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/quran/')) {
      if (request.method !== 'GET') return json({ error: 'method' }, 405);
      return quranProxy(url, ctx);
    }
    const response = await env.ASSETS.fetch(request);
    reportCrawler(request, url, response.status, env, ctx);
    return response;
  },
};

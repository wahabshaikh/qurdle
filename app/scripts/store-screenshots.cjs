// Regenerates the App Store screenshots into /tmp/store (then copy *.png to store/screenshots).
// First serve a web export: npx expo export -p web && npx serve -s dist -l 4403. Needs Playwright.
require('fs').mkdirSync('/tmp/store', { recursive: true });
const { chromium } = require('playwright');
const W = 440, H = 956; // iPhone 6.9" logical size; x3 = 1320x2868
const APP_H = 760;
const stats = { played: 41, wins: 39, streak: 17, best: 23, dist: [1, 6, 14, 11, 5, 2], lastWinDay: 1, lastPlayedDay: 1 };
const base = (game, extra = {}) => ({ stats, archive: {}, day: 2, game, seenHelp: true, reviewAsked: true, reminderPrompted: true, ...extra });
const g = (guesses, done = false, won = false, hint = false) => ({ id: 'daily-2', mode: 'daily', n: 2, answerIndex: 1, guesses, hint, done, won, hard: false });
const shots = [
  { file: '1-play', title: 'A daily word puzzle<br>from the Quran', sub: 'Guess the three-letter Arabic root in six tries', data: base(g(['رحم', 'كتب', 'قول'])), path: '/', typed: ['ق', 'ر'] },
  { file: '2-ayah', title: 'Hear the ayah<br>it comes from', sub: 'Recited by Mishary Alafasy, with translation', data: base(g(['رحم', 'كتب', 'قول', 'قرء'], true, true, false), { stats: { ...stats, played: 42, wins: 40, streak: 18, lastWinDay: 2, lastPlayedDay: 2, dist: [1, 6, 14, 12, 5, 2] } }), path: '/result?id=daily-2', scroll: 880 },
  { file: '3-streak', title: 'Build a daily<br>streak', sub: 'Stats, streaks and a spoiler-free share grid', data: base(g(['رحم', 'كتب', 'قول', 'قرء'], true, true), { stats: { ...stats, played: 42, wins: 40, streak: 18, lastWinDay: 2, lastPlayedDay: 2, dist: [1, 6, 14, 12, 5, 2] } }), path: '/result?id=daily-2' },
  { file: '4-learn', title: 'No Arabic?<br>No problem', sub: 'Every key shows its sound, and hints help', data: base(g(['رحم', 'كتب', 'قول'], false, false, true)), path: '/', dark: true },
  { file: '5-help', title: 'Learn one root<br>every day', sub: 'Works offline. No ads, no account, no tracking', data: base(g([])), path: '/help' },
];
(async () => {
  const b = await chromium.launch();
  for (const s of shots) {
    const ctx = await b.newContext({ viewport: { width: 390, height: APP_H }, deviceScaleFactor: 3, colorScheme: s.dark ? 'dark' : 'light', hasTouch: true, isMobile: true });
    await ctx.addInitScript(({ d, target }) => {
      const O = Date; const delta = target - O.now();
      class D extends O { constructor(...a) { if (a.length) super(...a); else super(O.now() + delta); } static now() { return O.now() + delta; } }
      window.Date = D;
      localStorage.setItem('qurdle:v1', JSON.stringify(d));
    }, { d: s.data, target: new Date(2026, 11, 10, 15, 0, 0).getTime() });
    const p = await ctx.newPage();
    await p.goto('http://localhost:4403' + s.path); await p.waitForTimeout(2500);
    if (s.typed) for (const ch of s.typed) { await p.getByLabel(new RegExp('^' + ch + ',')).first().click(); await p.waitForTimeout(100); }
    if (s.scroll) { await p.mouse.move(200, 400); await p.mouse.wheel(0, s.scroll); await p.waitForTimeout(600); }
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `/tmp/store/app-${s.file}.png` });
    await ctx.close();
    const bg = s.dark ? '#17150f' : '#1d1a16';
    const html = `<html><head><style>
      @font-face{font-family:F;src:url('file://${require('path').resolve(__dirname, '../node_modules')}/@expo-google-fonts/fraunces/800ExtraBold/Fraunces_800ExtraBold.ttf')}
      @font-face{font-family:I;src:url('file://${require('path').resolve(__dirname, '../node_modules')}/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf')}
      body{margin:0;width:${W}px;height:${H}px;background:${bg};color:#f6f3ec;display:flex;flex-direction:column;align-items:center;overflow:hidden}
      h1{font-family:F;font-size:38px;line-height:1.08;text-align:center;margin:46px 20px 10px;letter-spacing:-.5px}
      p{font-family:I;font-size:17px;color:#cfc7b8;text-align:center;margin:0 30px 26px}
      .ph{width:370px;height:${Math.round(370*APP_H/390)}px;border-radius:44px;overflow:hidden;border:7px solid #3d3a34;box-shadow:0 20px 50px rgba(0,0,0,.5)}
      .ph img{width:100%;height:100%;display:block}
      .bar{position:absolute;left:0;right:0;bottom:0;height:6px;background:linear-gradient(90deg,#8a8578 33%,#d6a52b 33% 66%,#3a9b6f 66%)}
    </style></head><body><h1>${s.title}</h1><p>${s.sub}</p><div class="ph"><img src="file:///tmp/store/app-${s.file}.png"></div></body></html>`;
    require('fs').writeFileSync(`/tmp/store/${s.file}.html`, html);
    const c2 = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3 });
    const q = await c2.newPage();
    await q.goto(`file:///tmp/store/${s.file}.html`); await q.waitForTimeout(600);
    await q.screenshot({ path: `/tmp/store/${s.file}.png` });
    await c2.close();
  }
  await b.close();
})();

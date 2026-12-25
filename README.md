# Qurdle

**A daily word puzzle from the Quran.** Guess the hidden three-letter Arabic root in six tries, share your spoiler-free grid, keep your streak, then hear the ayah the root comes from.

▶️ Play at **[qurdle.wahabshaikh.com](https://qurdle.wahabshaikh.com)**

![Qurdle preview](site/public/og.png)

## Features

- **One puzzle a day for everyone.** A new root unlocks at local midnight, numbered from Qurdle #1 (9 December 2026).
- **Spoiler-free sharing.** Share an emoji grid (🟩🟨⬜) with your score and streak via the native share sheet or clipboard.
- **Stats and streaks.** Played, win %, current and max streak, guess distribution. Stored in `localStorage`, no account.
- **Hard mode.** Revealed letters must be reused; shared scores get an `*`.
- **Learner friendly.** Every key shows its English sound, and a hint unlocks after three misses.
- **Learn something every day.** The result card shows a word from the root and plays the ayah where it appears (Mishary Alafasy, Saheeh International translation).
- **Archive and practice.** Replay any past puzzle or play unlimited random roots without touching your streak.
- **Dark theme, high-contrast mode, installable PWA.**

## How it works

| Piece | What it does |
| --- | --- |
| `site/index.html` | The page, SEO/Open Graph tags, JSON-LD (WebApplication + FAQPage) and the FAQ content |
| `site/qurdle.js` | Game logic: daily puzzle selection, scoring, hard mode, stats, sharing, archive, settings, analytics goals |
| `site/data.js` | `VALID` (every 3-letter root in the Quran) and `ANSWERS` (hand-picked daily roots with a sample word and ayah) |
| `site/quran.js` | Tiny client for verse text, word audio and recitation |
| `src/worker.js` | Cloudflare Worker: serves the static build and a cached proxy at `/api/quran/*` to the Quran.com API |

The daily answer is `ANSWERS[(puzzleNumber - 1) % ANSWERS.length]`, where the puzzle number is days since launch in the player's local time zone.

## Development

Requires Node 22+.

```sh
npm install
npm run build
npx wrangler dev      # serves dist/ and the /api proxy at http://localhost:8787
```

`npm run dev` runs Vite with hot reload and proxies `/api` to a running `wrangler dev`.

### Analytics

Qurdle uses [DataFast](https://datafa.st) through the `wahabshaikh.com` website, which [tracks every subdomain](https://datafa.st/docs/subdomain-tracking) with one script (`data-domain="wahabshaikh.com"`). Google Tag Manager (which carries the GA4 tag) is configured with `VITE_GTM_ID` in `.env`; the tags are left out of the build when it is empty. Every event below is pushed to the GTM `dataLayer` (`{ event: name, ...params }`) and sent to DataFast (`window.datafast()`): `level_start`, `level_end`, `share`, `hint_used`, `play_audio`, `invalid_guess`, `view_archive`, `view_help`, `setting_change`, `tutorial_begin`. [Hoot](https://hootstats.com) also counts page views, with one first-party cookie (`_hoot`), as its own site, `qurdle.wahabshaikh.com`; it does not get the events above. Forks should remove or replace the DataFast script tag in `site/index.html`, and the Hoot tag there, in `site/404.html` and in `site/public/privacy.html`.

### AI crawlers

Crawlers such as GPTBot don't run scripts, so `src/worker.js` reports their page visits to Hoot. It needs a Hoot key with write access in the Worker secret `HOOT_API_KEY` (`npx wrangler secret put HOOT_API_KEY`); without it nothing is sent. Page requests run the Worker first (`run_worker_first` in `wrangler.jsonc`); images, scripts and styles do not. Forks should change the site name in `reportCrawler`.

## Deployment

The site is a Cloudflare Worker with static assets, served on the custom domain in `wrangler.jsonc`. With Cloudflare Workers Builds connected to this repo, every push to `main` runs `npm run build` and `npx wrangler deploy`. To deploy by hand: `npm run deploy`.

## Contributing

Bug reports, new daily roots and translations are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Please be respectful: this game is built around the Quran, and changes to Quranic text or translations need a cited source.

## Credits

- Roots and morphology: [Quranic Arabic Corpus](https://corpus.quran.com) (Kais Dukes, University of Leeds), GNU GPL.
- Quran text, word-by-word audio, translation and recitation: [Quran.com](https://quran.com) / Quran Foundation API.
- Inspired by Wordle by Josh Wardle. Qurdle is an independent project and is not affiliated with The New York Times.

## License

Code is released under the [MIT License](LICENSE). The root list in `site/data.js` is derived from the Quranic Arabic Corpus and remains subject to its [terms](https://corpus.quran.com/license.jsp). Quranic content fetched at runtime is subject to Quran.com's terms.

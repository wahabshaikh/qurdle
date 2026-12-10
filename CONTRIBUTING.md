# Contributing to Qurdle

Thanks for helping! Qurdle is small on purpose: plain HTML, CSS and JavaScript built with Vite, served by a Cloudflare Worker.

## Ground rules

- Be kind. See the [Code of Conduct](CODE_OF_CONDUCT.md).
- Quranic text, translations and root data must come from a cited, reputable source (Quranic Arabic Corpus, Quran.com). Please don't hand-type Arabic text.
- Keep the game spoiler-free: never expose today's answer in URLs, page titles, share text or analytics events.
- Don't reorder or remove existing entries in `ANSWERS`: that would change past and upcoming puzzles for everyone. Append new roots to the end.

## Getting started

```sh
npm install
npm run build
npx wrangler dev
```

## Proposing a new daily root

Add an object to the end of `ANSWERS` in `site/data.js`:

```js
{ "r": "رحم", "n": 339, "k": "1:3", "w": 1, "ar": "ٱلرَّحْمَـٰنِ", "en": "the Most Gracious" }
```

`r` root, `n` number of words from the root in the Quran, `k` verse key, `w` word position in that verse (1-based), `ar` the word in Uthmani script, `en` its meaning. Pick verses with a positive or neutral context and a short, clear meaning.

## Pull requests

1. Fork and create a branch from `main`.
2. Make your change and run `npm run build`.
3. Test on a phone-sized screen and in dark mode.
4. Open a PR describing what changed and why. CI must pass.

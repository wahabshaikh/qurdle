# Qurdle for iOS and Android

The native Qurdle app, built with [Expo](https://expo.dev) (SDK 58, Expo Router). Same daily puzzle, numbering and share format as [qurdle.wahabshaikh.com](https://qurdle.wahabshaikh.com), plus:

- **Works offline.** Every root and the ayah for every daily answer (Uthmani text, Saheeh International) are bundled. Recitations download the first time they play and the next three days' recitations are saved ahead, so they play offline after that.
- **Haptics** on keys, tile flips, invalid guesses and wins (can be turned off).
- **Daily reminder** as local notifications at a time you pick, skipped automatically once you've played that day. No server or push token.
- **No accounts, ads, analytics or tracking.** Stats live on the device (SQLite key-value store).

## Develop

```sh
cd app
npm install
npx expo start          # press i for the iOS Simulator (macOS) or w for a web preview
npm test                # game logic and data checks
npm run typecheck
```

Native modules (audio, notifications, haptics) need a development build: `npx eas-cli build --profile development`.

## Data

`src/data/roots.ts` and `src/data/verses.json` are generated from the website's `site/data.js` and the Quran.com API. After editing `site/data.js`, run:

```sh
npm run sync-data
```

The tests fail if the app's roots drift from the website's.

## Release

Builds and store submissions run on Expo Services (EAS). Signing credentials are managed by Expo and are never committed.

```sh
npx eas-cli build --platform ios --profile production
npx eas-cli submit --platform ios --latest
```

Build numbers increment remotely (`appVersionSource: remote`). Bump `version` in `app.json` for each App Store release.

#!/usr/bin/env node
// Prepares the App Store version in App Store Connect and, with --submit,
// sends it to App Review. Runs inside an EAS Workflow (see .eas/workflows):
// the App Store Connect API key is read from Expo's credentials service with
// the job's EXPO_TOKEN, so no key or personal detail lives in this repo.
//
//   node scripts/asc-release.mjs            # screenshots, build, review info, price, availability
//   node scripts/asc-release.mjs --submit   # the same, then submit for review
import { createHash, sign } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const eas = JSON.parse(readFileSync(join(ROOT, 'eas.json'), 'utf8'));
const appJson = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo;
const STORE = JSON.parse(readFileSync(join(ROOT, 'store.config.json'), 'utf8')).apple;
const APP_ID = eas.submit.production.ios.ascAppId;
const OWNER = appJson.owner;
const VERSION = appJson.version;
const SUBMIT = process.argv.includes('--submit');
const SHOTS_DIR = join(ROOT, 'store', 'screenshots');
const DISPLAY_TYPE = 'APP_IPHONE_67'; // the 6.9" slot; accepts 1320x2868
const REVIEW_NOTES =
  'Qurdle is a free daily word puzzle. No account or login is needed. ' +
  'Type a three-letter Arabic root with the on-screen keyboard (each key shows its English sound) and press Enter. ' +
  'After solving or using all six guesses, the result screen plays the ayah where the word appears. ' +
  'Unlimited practice puzzles are under Practice on the result screen. The app collects no data.';

const problems = [];
const log = (...a) => console.log(...a);

// ---------- Expo: fetch the stored App Store Connect API key ----------
async function expoGql(query, variables) {
  const token = process.env.EXPO_TOKEN;
  if (!token) throw new Error('EXPO_TOKEN is not set');
  const res = await fetch('https://api.expo.dev/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(json.errors.map((e) => e.message).join('; '));
  return json.data;
}

async function getAscKey() {
  const list = await expoGql(
    `query($name: String!) { account { byName(accountName: $name) {
      appStoreConnectApiKeysPaginated(first: 20) { edges { node { id keyIdentifier } } } } } }`,
    { name: OWNER },
  );
  const nodes = list.account.byName.appStoreConnectApiKeysPaginated.edges.map((e) => e.node);
  if (!nodes.length) throw new Error('No App Store Connect API key stored on Expo');
  const full = await expoGql(
    `query($id: ID!) { appStoreConnectApiKey { byId(id: $id) { keyIdentifier issuerIdentifier keyP8 } } }`,
    { id: nodes[0].id },
  );
  const k = full.appStoreConnectApiKey.byId;
  log(`Using App Store Connect API key …${k.keyIdentifier.slice(-4)} (${nodes.length} stored)`);
  return k;
}

// ---------- App Store Connect API ----------
let KEY;
function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid: KEY.keyIdentifier, typ: 'JWT' });
  const body = b64({ iss: KEY.issuerIdentifier, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key: KEY.keyP8, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}

async function asc(method, path, body) {
  const url = path.startsWith('http') ? path : `https://api.appstoreconnect.apple.com${path.startsWith('/v') ? '' : '/v1'}${path}`;
  const res = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${jwt()}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail = json?.errors?.map((e) => `${e.code}: ${e.detail ?? e.title}`).join('; ') ?? text;
    const err = new Error(`${method} ${path} -> ${res.status} ${detail}`);
    err.status = res.status;
    throw err;
  }
  return json;
}
const ref = (type, id) => ({ data: { type, id } });

async function step(name, fn) {
  try {
    log(`\n== ${name}`);
    await fn();
  } catch (e) {
    problems.push(`${name}: ${e.message}`);
    log(`!! ${e.message}`);
  }
}

// ---------- Steps ----------
async function findVersion() {
  const r = await asc('GET', `/apps/${APP_ID}/appStoreVersions?filter[platform]=IOS&limit=20`);
  const v = r.data.find((x) => x.attributes.versionString === VERSION) ?? r.data[0];
  if (!v) throw new Error('No App Store version exists');
  log(`Version ${v.attributes.versionString}: ${v.attributes.appStoreState}`);
  for (const x of r.data) if (x !== v) log(`(also version ${x.attributes.versionString}: ${x.attributes.appStoreState})`);
  return v;
}

async function screenshots(version) {
  const files = readdirSync(SHOTS_DIR).filter((f) => f.endsWith('.png')).sort();
  const locs = await asc('GET', `/appStoreVersions/${version.id}/appStoreVersionLocalizations`);
  const loc = locs.data.find((l) => l.attributes.locale === 'en-US') ?? locs.data[0];
  const sets = await asc('GET', `/appStoreVersionLocalizations/${loc.id}/appScreenshotSets`);
  let set = sets.data.find((s) => s.attributes.screenshotDisplayType === DISPLAY_TYPE);
  if (!set) {
    set = (await asc('POST', '/appScreenshotSets', {
      data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: DISPLAY_TYPE },
        relationships: { appStoreVersionLocalization: ref('appStoreVersionLocalizations', loc.id) } },
    })).data;
  }
  const existing = (await asc('GET', `/appScreenshotSets/${set.id}/appScreenshots?limit=20`)).data;
  const done = existing.filter((s) => s.attributes.assetDeliveryState?.state === 'COMPLETE');
  const md5 = (f) => createHash('md5').update(readFileSync(join(SHOTS_DIR, f))).digest('hex');
  if (existing.length === files.length && done.length === files.length &&
      files.every((f, i) => existing[i]?.attributes.fileName === f && existing[i]?.attributes.sourceFileChecksum === md5(f))) {
    log(`${files.length} screenshots already uploaded`);
    return;
  }
  for (const s of existing) await asc('DELETE', `/appScreenshots/${s.id}`);
  for (const f of files) {
    const buf = readFileSync(join(SHOTS_DIR, f));
    const shot = (await asc('POST', '/appScreenshots', {
      data: { type: 'appScreenshots', attributes: { fileName: f, fileSize: buf.length },
        relationships: { appScreenshotSet: ref('appScreenshotSets', set.id) } },
    })).data;
    for (const op of shot.attributes.uploadOperations) {
      const headers = Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value]));
      const res = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
      if (!res.ok) throw new Error(`upload ${f} -> ${res.status}`);
    }
    await asc('PATCH', `/appScreenshots/${shot.id}`, {
      data: { type: 'appScreenshots', id: shot.id,
        attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(buf).digest('hex') } },
    });
    log(`uploaded ${f}`);
  }
  // Wait for Apple to process them so a failure shows up here, not at review.
  for (let i = 0; i < 24; i++) {
    const now = (await asc('GET', `/appScreenshotSets/${set.id}/appScreenshots?limit=20`)).data;
    const states = now.map((s) => s.attributes.assetDeliveryState?.state);
    if (states.some((s) => s === 'FAILED')) {
      throw new Error(`processing failed: ${JSON.stringify(now.map((s) => s.attributes.assetDeliveryState))}`);
    }
    if (states.every((s) => s === 'COMPLETE')) { log('screenshots processed'); return; }
    await new Promise((r) => setTimeout(r, 5000));
  }
  log('screenshots still processing (fine, Apple finishes in the background)');
}

async function attachBuild(version) {
  const r = await asc('GET', `/builds?filter[app]=${APP_ID}&filter[preReleaseVersion.version]=${VERSION}&sort=-uploadedDate&limit=20`);
  for (const b of r.data) log(`build ${b.attributes.version}: ${b.attributes.processingState}${b.attributes.expired ? ' (expired)' : ''}`);
  const best = r.data
    .filter((b) => b.attributes.processingState === 'VALID' && !b.attributes.expired)
    .sort((a, b) => Number(b.attributes.version) - Number(a.attributes.version))[0];
  if (!best) throw new Error('No processed build yet');
  await asc('PATCH', `/appStoreVersions/${version.id}/relationships/build`, ref('builds', best.id));
  log(`attached build ${best.attributes.version}`);
}

async function reviewDetails(version) {
  const users = await asc('GET', '/users?filter[roles]=ACCOUNT_HOLDER&limit=5');
  const holder = users.data[0]?.attributes;
  const attributes = { demoAccountRequired: false, notes: REVIEW_NOTES };
  if (holder) Object.assign(attributes, {
    contactFirstName: holder.firstName, contactLastName: holder.lastName, contactEmail: holder.username,
  });
  let detail = null;
  try { detail = (await asc('GET', `/appStoreVersions/${version.id}/appStoreReviewDetail`)).data; } catch (e) { if (e.status !== 404) throw e; }
  if (detail) {
    // Keep whatever contact details are already there; only fill gaps.
    for (const k of Object.keys(attributes)) if (k.startsWith('contact') && detail.attributes[k]) delete attributes[k];
    await asc('PATCH', `/appStoreReviewDetails/${detail.id}`, { data: { type: 'appStoreReviewDetails', id: detail.id, attributes } });
  } else if (process.env.REVIEW_PHONE) {
    attributes.contactPhone = process.env.REVIEW_PHONE;
    detail = (await asc('POST', '/appStoreReviewDetails', {
      data: { type: 'appStoreReviewDetails', attributes, relationships: { appStoreVersion: ref('appStoreVersions', version.id) } },
    })).data;
  } else {
    throw new Error('Review contact phone number is missing (enter name, email and phone under App Review Information)');
  }
  const now = (await asc('GET', `/appStoreReviewDetails/${detail.id}`)).data.attributes;
  log(`review contact: name ${now.contactFirstName ? 'set' : 'MISSING'}, email ${now.contactEmail ? 'set' : 'MISSING'}, phone ${now.contactPhone ? 'set' : 'MISSING'}`);
  if (!now.contactPhone) problems.push('Review contact phone number is missing (enter it under App Review Information)');
}

async function contentRights() {
  // The ayah text, translation and recitations come from Quran.com.
  await asc('PATCH', `/apps/${APP_ID}`, {
    data: { type: 'apps', id: APP_ID, attributes: { contentRightsDeclaration: 'USES_THIRD_PARTY_CONTENT' } },
  });
  log('content rights declared');
}

async function freePrice() {
  try {
    const cur = await asc('GET', `/apps/${APP_ID}/appPriceSchedule?include=manualPrices`);
    if (cur?.included?.length) { log('price already set'); return; }
  } catch (e) { if (e.status !== 404) throw e; }
  let url = `/apps/${APP_ID}/appPricePoints?filter[territory]=USA&limit=200`;
  let free;
  while (url && !free) {
    const r = await asc('GET', url);
    free = r.data.find((p) => Number(p.attributes.customerPrice) === 0);
    url = r.links?.next;
  }
  if (!free) throw new Error('No free price point found');
  await asc('POST', '/appPriceSchedules', {
    data: { type: 'appPriceSchedules', relationships: {
      app: ref('apps', APP_ID), baseTerritory: ref('territories', 'USA'),
      manualPrices: { data: [{ type: 'appPrices', id: '${price0}' }] } } },
    included: [{ type: 'appPrices', id: '${price0}', attributes: { startDate: null },
      relationships: { appPricePoint: ref('appPricePoints', free.id) } }],
  });
  log('price set to Free');
}

async function availability() {
  try {
    const cur = await asc('GET', `/apps/${APP_ID}/appAvailabilityV2`);
    if (cur?.data) { log(`availability already set (new territories: ${cur.data.attributes.availableInNewTerritories})`); return; }
  } catch (e) { if (e.status !== 404) throw e; }
  const territories = [];
  let url = '/territories?limit=200';
  while (url) { const r = await asc('GET', url); territories.push(...r.data.map((t) => t.id)); url = r.links?.next; }
  await asc('POST', '/v2/appAvailabilities', {
    data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: true }, relationships: {
      app: ref('apps', APP_ID),
      territoryAvailabilities: { data: territories.map((t) => ({ type: 'territoryAvailabilities', id: `\${${t}}` })) } } },
    included: territories.map((t) => ({ type: 'territoryAvailabilities', id: `\${${t}}`, attributes: { available: true },
      relationships: { territory: ref('territories', t) } })),
  });
  log(`available in all ${territories.length} territories`);
}

async function submit(version) {
  const open = await asc('GET', `/reviewSubmissions?filter[app]=${APP_ID}&filter[platform]=IOS&limit=20`);
  const active = open.data.find((s) => ['WAITING_FOR_REVIEW', 'IN_REVIEW'].includes(s.attributes.state));
  if (active) { log(`already submitted (${active.attributes.state})`); return; }
  let sub = open.data.find((s) => s.attributes.state === 'READY_FOR_REVIEW');
  if (!sub) {
    sub = (await asc('POST', '/reviewSubmissions', {
      data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: ref('apps', APP_ID) } },
    })).data;
  }
  const items = await asc('GET', `/reviewSubmissions/${sub.id}/items`);
  if (!items.data.length) {
    await asc('POST', '/reviewSubmissionItems', {
      data: { type: 'reviewSubmissionItems', relationships: {
        reviewSubmission: ref('reviewSubmissions', sub.id), appStoreVersion: ref('appStoreVersions', version.id) } },
    });
  }
  await asc('PATCH', `/reviewSubmissions/${sub.id}`, { data: { type: 'reviewSubmissions', id: sub.id, attributes: { submitted: true } } });
  log('SUBMITTED for App Review');
}

async function versionInfo(version) {
  // eas metadata fails on this for a brand-new app, so set it here.
  const attributes = { copyright: STORE.copyright, releaseType: 'AFTER_APPROVAL' };
  if (version.attributes.versionString !== VERSION) attributes.versionString = VERSION;
  await asc('PATCH', `/appStoreVersions/${version.id}`, { data: { type: 'appStoreVersions', id: version.id, attributes } });
  log(`version ${VERSION}, copyright and automatic release set`);
}

async function ageRating() {
  // Apple keeps adding questions, so answer every unanswered one "none"/"no".
  const infos = await asc('GET', `/apps/${APP_ID}/appInfos`);
  const info = infos.data.find((i) => i.attributes.state !== 'READY_FOR_DISTRIBUTION') ?? infos.data[0];
  const decl = (await asc('GET', `/appInfos/${info.id}/ageRatingDeclaration`)).data;
  const advisory = STORE.advisory;
  const attributes = {};
  log(`age rating questions: ${Object.entries(decl.attributes).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  const skip = /override|kidsAgeBand|url|number|classification/i;
  for (const [k, v] of Object.entries(decl.attributes)) {
    if (skip.test(k)) continue;
    if (k in advisory && advisory[k] !== null) attributes[k] = advisory[k];
    else if (v === null) attributes[k] = /Themes|References|Humor|Nudity|Violence|Information|Simulated|Contests|Weapons/.test(k) ? 'NONE' : false;
  }
  for (let i = 0; i < 6; i++) {
    try {
      await asc('PATCH', `/ageRatingDeclarations/${decl.id}`, { data: { type: 'ageRatingDeclarations', id: decl.id, attributes } });
      log(`age rating answered (${Object.keys(attributes).length} questions)`);
      return;
    } catch (e) {
      // Flip the type of any attribute Apple says is invalid, then retry.
      const bad = [...e.message.matchAll(/'([a-zA-Z]+)'/g)].map((m) => m[1]).filter((k) => k in attributes);
      log(`Apple said: ${e.message}`);
      if (!bad.length) throw e;
      for (const k of bad) attributes[k] = attributes[k] === 'NONE' ? false : 'NONE';
      log(`retrying age rating with ${bad.join(', ')} changed`);
    }
  }
  throw new Error('age rating not accepted');
}

// ---------- Run ----------
KEY = await getAscKey();
const version = await findVersion();
await step('Version info', () => versionInfo(version));
await step('Age rating', ageRating);
await step('Screenshots', () => screenshots(version));
await step('Build', () => attachBuild(version));
await step('Review information', () => reviewDetails(version));
await step('Content rights', contentRights);
await step('Price', freePrice);
await step('Availability', availability);
if (SUBMIT) {
  if (problems.length) log('\nSkipping submission because of the problems below.');
  else await step('Submit for review', () => submit(version));
}
const final = (await asc('GET', `/appStoreVersions/${version.id}`)).data.attributes.appStoreState;
log(`\nVersion state now: ${final}`);
log(`App Store Connect: https://appstoreconnect.apple.com/apps/${APP_ID}/distribution/ios/version/inflight`);
if (problems.length) {
  log('\nNeeds attention:\n- ' + problems.join('\n- '));
  process.exit(1);
}

#!/usr/bin/env node
/**
 * Checks every source link in the data and lists the ones that do not answer.
 *
 * Collects the URLs from
 *  - the GeoJSON datasets (properties.source.url),
 *  - the project files (*.twr.json: sources[].url, except the templates),
 *  - the sources register (reference/sources.json: url, license_url).
 *
 * Each URL is requested with HEAD; servers that refuse HEAD (403, 405, 501 …)
 * get a GET. Polite: a few requests at a time, at most one per host every
 * HOST_DELAY_MS, a timeout and retries for network errors and 429/5xx.
 *
 * Not part of CI: external sites go down, block bots or rate-limit, so the
 * result varies from run to run. Run it by hand before a release.
 *
 * Usage: npm run check:links
 *        npm run check:links -- --verbose   (also list the links that work)
 */

import fs from 'node:fs';
import path from 'node:path';

const DATA_ROOT = 'public/data';
const CONCURRENCY = 4;
const HOST_DELAY_MS = 1000;
const TIMEOUT_MS = 15000;
const RETRIES = 2;
const USER_AGENT = 'TheWorldsResources-LinkChecker/1.0 (+https://theworldsresources.org/sources)';
const verbose = process.argv.includes('--verbose');

// ---------------------------------------------------------------------------
// Collect URLs → where they are used

function listFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full, ext);
    return entry.name.endsWith(ext) ? [full] : [];
  });
}

const usedBy = new Map(); // url → [ "file: id" ]
function add(url, where) {
  if (typeof url !== 'string' || !/^https?:\/\/[^/]+/.test(url)) return;
  if (!usedBy.has(url)) usedBy.set(url, []);
  usedBy.get(url).push(where);
}

for (const file of listFiles(path.join(DATA_ROOT, 'geojson'), '.geojson')) {
  const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
  for (const f of data.features || []) add(f.properties?.source?.url, `${path.basename(file)}: ${f.properties?.id}`);
}
// Templates use placeholder links (example.org): skip them
for (const file of listFiles(DATA_ROOT, '.twr.json').filter(f => !f.includes(`${path.sep}templates${path.sep}`))) {
  const project = JSON.parse(fs.readFileSync(file, 'utf-8'));
  for (const s of project.sources || []) add(s.url, `${path.basename(file)}: source ${s.id}`);
}
const register = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'reference', 'sources.json'), 'utf-8'));
for (const [id, s] of Object.entries(register.sources || {})) {
  add(s.url, `sources.json: ${id}`);
  add(s.license_url, `sources.json: ${id} (license)`);
}

// ---------------------------------------------------------------------------
// Check

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const nextSlot = new Map(); // host → earliest time for the next request

async function politeFetch(url, method) {
  const host = new URL(url).host;
  for (;;) {
    const now = Date.now();
    const slot = nextSlot.get(host) || 0;
    if (slot <= now) { nextSlot.set(host, now + HOST_DELAY_MS); break; }
    await sleep(slot - now);
  }
  const res = await fetch(url, {
    method,
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'User-Agent': USER_AGENT, Accept: '*/*' }
  });
  if (method === 'GET') res.body?.cancel().catch(() => {}); // the status is enough
  return res;
}

// Status codes after which a GET is worth trying (HEAD not allowed or answered oddly)
const RETRY_WITH_GET = new Set([400, 403, 404, 405, 406, 429, 500, 501, 503]);
const TRANSIENT = new Set([429, 500, 502, 503, 504]);

async function check(url) {
  let last = { ok: false, status: 'error', detail: '' };
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    if (attempt) await sleep(2000 * attempt);
    try {
      let res = await politeFetch(url, 'HEAD');
      if (!res.ok && RETRY_WITH_GET.has(res.status)) res = await politeFetch(url, 'GET');
      last = { ok: res.ok, status: res.status, detail: res.redirected ? `→ ${res.url}` : '' };
      if (res.ok || !TRANSIENT.has(res.status)) return last;
    } catch (err) {
      const reason = err.name === 'TimeoutError' ? `timeout after ${TIMEOUT_MS / 1000} s` : (err.cause?.code || err.message);
      last = { ok: false, status: 'error', detail: reason };
    }
  }
  return last;
}

const urls = [...usedBy.keys()];
console.log(`Checking ${urls.length} links from ${DATA_ROOT} …`);
const results = new Map();
let next = 0;
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (next < urls.length) {
    const url = urls[next++];
    results.set(url, await check(url));
    process.stdout.write('.');
  }
}));
process.stdout.write('\n');

// ---------------------------------------------------------------------------
// Report

const broken = urls.filter(u => !results.get(u).ok);
const rows = (list) => list.map(u => {
  const r = results.get(u);
  const where = usedBy.get(u);
  const shown = where.slice(0, 3).join(', ') + (where.length > 3 ? ` (+${where.length - 3})` : '');
  return `| ${r.status} | ${u} | ${shown} | ${r.detail} |`;
});

if (broken.length) {
  console.log(`\n${broken.length} of ${urls.length} links failed:\n`);
  console.log('| Status | URL | Used by | Detail |');
  console.log('|---|---|---|---|');
  console.log(rows(broken).join('\n'));
  console.log('\n403 and 429 often mean the site blocks automated requests: open those in a browser before changing the data.');
} else {
  console.log(`\nAll ${urls.length} links answered.`);
}
if (verbose) {
  console.log('\nWorking links:\n');
  console.log(rows(urls.filter(u => results.get(u).ok)).join('\n'));
}
process.exit(broken.length ? 1 : 0);

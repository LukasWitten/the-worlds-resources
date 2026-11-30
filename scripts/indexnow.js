#!/usr/bin/env node
/**
 * IndexNow: tell Bing, Yandex, Seznam and others which pages changed, so they
 * recrawl them soon after a deploy (https://www.indexnow.org).
 *
 * Reads the live sitemap, fetches every page and hashes its <main> content
 * (the part that carries the page's information; navigation and footer changes
 * alone do not count). Pages whose hash differs from the last run, or that are
 * new, are submitted in one request. The hashes are kept in a state file that
 * the GitHub workflow carries from run to run (actions/cache).
 *
 *   node scripts/indexnow.js                    # submit changed pages of the live site
 *   node scripts/indexnow.js --dry-run          # only list what would be submitted
 *   BASE_URL=http://localhost:4321 node scripts/indexnow.js --dry-run
 *
 * Env: BASE_URL (where pages are fetched, default: the live site),
 *      INDEXNOW_STATE (state file, default .indexnow/state.json),
 *      INDEXNOW_ENDPOINT (for tests; default api.indexnow.org).
 * The key is public by design: IndexNow checks that /<key>.txt on the site holds it.
 */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const SITE = 'https://www.theworldsresources.org';
const BASE_URL = (process.env.BASE_URL || SITE).replace(/\/$/, '');
const STATE_FILE = process.env.INDEXNOW_STATE || '.indexnow/state.json';
const ENDPOINT = process.env.INDEXNOW_ENDPOINT || 'https://api.indexnow.org/indexnow';
const DRY_RUN = process.argv.includes('--dry-run');
const CONCURRENCY = 6;
const USER_AGENT = "TheWorldsResources-IndexNow/1.0 (+https://www.theworldsresources.org)";

// The key file in public/: 32 hex characters, file name = content.
const keyFile = readdirSync('public').find(f => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) {
  console.error('No IndexNow key file (public/<32 hex characters>.txt) found.');
  process.exit(1);
}
const key = readFileSync(path.join('public', keyFile), 'utf-8').trim();
if (`${key}.txt` !== keyFile) {
  console.error(`public/${keyFile} must contain exactly its own name without .txt.`);
  process.exit(1);
}

const get = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
};

/** Page URLs of the sitemap (index → child sitemaps → <loc>), as canonical URLs. */
async function sitemapUrls() {
  const index = await get(`${BASE_URL}/sitemap-index.xml`);
  const children = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(SITE, BASE_URL));
  const urls = [];
  for (const child of children) {
    const xml = await get(child);
    urls.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
  }
  return urls;
}

/** Hash of the page's <main> element (whole page if it has none). */
const contentHash = (html) => createHash('sha256')
  .update(html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html)
  .digest('hex')
  .slice(0, 16);

async function main() {
  const urls = await sitemapUrls();
  const previous = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf-8')).pages || {} : {};
  const current = {};
  const failed = [];

  // Fetch the pages a few at a time.
  const queue = [...urls];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const url = queue.shift();
      try {
        current[url] = contentHash(await get(url.replace(SITE, BASE_URL)));
      } catch (err) {
        failed.push(err.message);
        if (previous[url]) current[url] = previous[url]; // try again next time
      }
    }
  }));

  const changed = urls.filter(url => current[url] && current[url] !== previous[url]);
  const firstRun = Object.keys(previous).length === 0;
  console.log(`${urls.length} pages in the sitemap, ${changed.length} new or changed${firstRun ? ' (first run: all pages)' : ''}.`);
  changed.forEach(url => console.log(`  ${url}`));
  failed.forEach(msg => console.warn(`  ⚠ could not fetch ${msg}`));

  if (DRY_RUN) {
    console.log('Dry run: nothing submitted, state not saved.');
    return;
  }

  if (changed.length) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'User-Agent': USER_AGENT },
      body: JSON.stringify({
        host: new URL(SITE).host,
        key,
        keyLocation: `${SITE}/${keyFile}`,
        urlList: changed.slice(0, 10000)
      })
    });
    // 200 OK and 202 Accepted are both success (202: key not yet verified).
    if (res.status !== 200 && res.status !== 202) {
      console.error(`IndexNow answered HTTP ${res.status}: ${await res.text()}`);
      process.exit(1);
    }
    console.log(`Submitted ${changed.length} URLs (HTTP ${res.status}).`);
  }

  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify({ updated: new Date().toISOString(), pages: current }, null, 1));
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});

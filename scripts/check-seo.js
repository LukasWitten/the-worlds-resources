#!/usr/bin/env node
/**
 * SEO checks on the built site (dist/), without a browser and without JavaScript:
 * what a crawler gets is exactly what these checks read.
 *
 *  - every page: title, description, canonical, one <h1>, lang, readable text in <main>
 *  - no inline scripts (the CSP only allows script-src 'self'); JSON-LD parses
 *  - internal links and images point to files that exist
 *  - sitemap lists every indexable page (and nothing else), robots.txt and llms.txt
 *  - /data/pages.json (the map's links to the pages): every state that pageFor()
 *    resolves leads to a built page
 *  - hreflang: every alternate is built, lists the page itself, points back
 *    (reciprocal) and has an x-default; the sitemap carries the same pairs
 *  - vercel.json redirects point to built pages; every country page has its
 *    ISO-code redirect (/countries/de → /countries/germany) and no other
 *    /countries/<xx> redirect exists (npm run data:redirects); the same for
 *    the German pages (/de/laender/de → /de/laender/deutschland)
 *  - German versions (DE.4): every place and supply chain page has a German page
 *    with a German preview image and embed; German pages link places and chains
 *    in German (an English link must say hreflang="en"); a German place or chain
 *    page without its own German text is noindex
 *
 * Usage: npm run build && npm run check:seo
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { PAGE_INDEX_PATH, pageFor, routePageFor } from '../src/modules/pages.js';

const DIST = path.resolve('dist');
const SITE = 'https://www.theworldsresources.org';
const errors = [];
const warnings = [];
const error = (where, message) => errors.push(`${where}: ${message}`);
const warn = (where, message) => warnings.push(`${where}: ${message}`);

if (!existsSync(DIST)) {
  console.error('dist/ not found – run `npm run build` first.');
  process.exit(1);
}

function listHtml(dir) {
  return readdirSync(dir).flatMap(name => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return name === '_astro' || name === 'data' ? [] : listHtml(file);
    return name.endsWith('.html') ? [file] : [];
  });
}

/** dist/map.html → /map, dist/index.html → /, dist/de/impressum.html → /de/impressum */
const urlPath = (file) => '/' + path.relative(DIST, file).replace(/\\/g, '/').replace(/(index)?\.html$/, '').replace(/\/$/, '');

/** Does a site path (/map, /favicon.svg, /data/…) resolve to a built file? */
function resolves(sitePath) {
  const clean = decodeURIComponent(sitePath.split(/[?#]/)[0]).replace(/\/$/, '') || '/';
  if (clean === '/') return existsSync(path.join(DIST, 'index.html'));
  const target = path.join(DIST, clean);
  return [target, `${target}.html`, path.join(target, 'index.html')].some(f => existsSync(f) && statSync(f).isFile());
}

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i'))?.[1] ?? null;
const decode = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const textOf = (html) => decode(html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// 1. Pages ------------------------------------------------------------------
const pages = listHtml(DIST).map(file => {
  const html = readFileSync(file, 'utf-8');
  const where = urlPath(file);
  const metaContent = (name) => {
    const tag = html.match(new RegExp(`<meta[^>]+(?:name|property)="${name}"[^>]*>`, 'i'))?.[0];
    return tag ? decode(attr(tag, 'content') ?? '') : null;
  };
  const noindex = /<meta[^>]+name="robots"[^>]+noindex/i.test(html);
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? '');
  const description = metaContent('description');
  const canonical = attr(html.match(/<link[^>]+rel="canonical"[^>]*>/i)?.[0] ?? '', 'href');

  if (!title) error(where, 'missing <title>');
  else if (title.length > 70 && !noindex) warn(where, `title is ${title.length} characters (aim for ≤ 60): "${title}"`);
  if (!description) error(where, 'missing meta description');
  else if (description.length > 160) warn(where, `description is ${description.length} characters (aim for ≤ 155)`);
  if (!/<html[^>]+lang="[a-z-]+"/i.test(html)) error(where, '<html> has no lang attribute');

  if (noindex) {
    if (canonical) warn(where, 'noindex page has a canonical link');
  } else {
    const expected = SITE + (where === '/' ? '/' : where);
    if (canonical !== expected) error(where, `canonical is ${canonical ?? 'missing'}, expected ${expected}`);
    for (const key of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card']) {
      if (!metaContent(key)) error(where, `missing ${key}`);
    }
    // The preview image must exist and be a PNG or JPEG (most networks ignore SVG)
    const ogImage = metaContent('og:image');
    if (ogImage?.startsWith(SITE)) {
      const imagePath = new URL(ogImage).pathname;
      if (!resolves(imagePath)) error(where, `og:image ${imagePath} does not exist`);
      else if (!/\.(png|jpe?g)$/i.test(imagePath)) error(where, `og:image ${imagePath} is not a PNG or JPEG`);
    }
  }

  const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
  if (h1Count !== 1) error(where, `${h1Count} <h1> elements (expected exactly 1)`);

  // Readable without JavaScript: the content is in the HTML, not filled in by scripts
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? '';
  const words = textOf(main.replace(/<noscript>[\s\S]*?<\/noscript>/gi, '')).split(' ').filter(Boolean).length;
  if (where !== '/map' && !noindex && words < 80) error(where, `only ${words} words of text in <main> without JavaScript`);

  // Scripts: external files or JSON-LD only (CSP script-src 'self')
  for (const [, tag, body] of html.matchAll(/(<script[^>]*>)([\s\S]*?)<\/script>/gi)) {
    const type = attr(tag, 'type');
    if (type === 'application/ld+json') {
      try {
        const data = JSON.parse(body);
        if (!data['@context'] || !data['@type']) error(where, 'JSON-LD without @context or @type');
        if (data['@type'] === 'BreadcrumbList') {
          data.itemListElement.forEach((item, i) => {
            if (item.position !== i + 1) error(where, 'BreadcrumbList positions are not 1, 2, 3 …');
            if (!item.item?.startsWith(SITE)) error(where, `BreadcrumbList item outside the site: ${item.item}`);
          });
        }
      } catch (err) {
        error(where, `JSON-LD does not parse: ${err.message}`);
      }
    } else if (!attr(tag, 'src')) {
      error(where, 'inline <script> (blocked by the Content-Security-Policy)');
    } else if (/^(https?:)?\/\//.test(attr(tag, 'src'))) {
      error(where, `script from another origin: ${attr(tag, 'src')}`);
    }
  }

  // Internal links and images
  for (const [, href] of html.matchAll(/<a\s[^>]*href="([^"]+)"/gi)) {
    if (href.startsWith('/') && !href.startsWith('//') && !resolves(href)) error(where, `broken link ${href}`);
  }
  for (const [tag] of html.matchAll(/<img\s[^>]*>/gi)) {
    if (attr(tag, 'alt') === null) error(where, `<img> without alt: ${tag.slice(0, 80)}`);
    const src = attr(tag, 'src');
    if (src?.startsWith('/') && !resolves(src)) error(where, `missing image ${src}`);
  }

  // hreflang alternates (src/lib/alternates.js)
  const alternates = [...html.matchAll(/<link[^>]+rel="alternate"[^>]*>/gi)]
    .map(([tag]) => ({ lang: attr(tag, 'hreflang'), href: attr(tag, 'href') }))
    .filter(a => a.lang);

  // Links from German pages to English place and chain pages (only allowed with hreflang="en")
  const enEntityLinks = where.startsWith('/de/') || where === '/de'
    ? [...html.matchAll(/<a\s[^>]*>/gi)].map(([tag]) => tag)
      .filter(tag => /^\/(infrastructure|supply-chains)(\/|$)/.test(attr(tag, 'href') ?? '') && attr(tag, 'hreflang') !== 'en')
      .map(tag => attr(tag, 'href'))
    : [];
  // German place and chain pages mark the note shown while their German text is missing
  const noGermanText = /data-no-german-text/.test(html);
  return { where, noindex, alternates, ogImage: metaContent('og:image'), enEntityLinks, noGermanText };
});

// 1b. hreflang --------------------------------------------------------------
const byPath = new Map(pages.map(p => [p.where, p]));
for (const { where, noindex, alternates } of pages) {
  const langs = alternates.filter(a => a.lang !== 'x-default');
  if (langs.length === 0) continue;
  const self = SITE + (where === '/' ? '/' : where);
  if (!langs.some(a => a.href === self)) error(where, 'hreflang alternates do not include the page itself');
  if (!alternates.some(a => a.lang === 'x-default')) error(where, 'hreflang alternates without x-default');
  if (noindex) error(where, 'noindex page has hreflang alternates');
  for (const a of langs) {
    if (!a.href?.startsWith(SITE)) { error(where, `hreflang ${a.lang} outside the site: ${a.href}`); continue; }
    const target = byPath.get(new URL(a.href).pathname.replace(/\/$/, '') || '/');
    if (!target) { error(where, `hreflang ${a.lang} → ${a.href} is not built`); continue; }
    if (target.noindex) error(where, `hreflang ${a.lang} → ${a.href} is noindex`);
    if (!target.alternates.some(b => b.href === self)) error(where, `hreflang ${a.lang} → ${a.href} does not point back`);
  }
}

// 1c. German place and supply chain pages (docs/b4-de-plan.md DE.4) ----------
const GERMAN_OF = [[/^\/infrastructure\/([^/]+)$/, '/de/infrastruktur/'], [/^\/supply-chains\/([^/]+)$/, '/de/lieferketten/']];
for (const { where } of pages) {
  for (const [pattern, dePrefix] of GERMAN_OF) {
    const id = where.match(pattern)?.[1];
    if (!id) continue;
    const de = byPath.get(dePrefix + id);
    if (!de) { error(where, `no German page ${dePrefix}${id}`); continue; }
    const image = de.ogImage && new URL(de.ogImage).pathname;
    if (!image?.startsWith('/og/de/') || !resolves(image)) error(de.where, `German preview image missing or not under /og/de/: ${image}`);
    if (!resolves(`/embed${de.where}`)) error(de.where, `German embed /embed${de.where} is not built`);
    // Without the owner's German text the page must not be indexed (same minimum content rule as English)
    if (de.noGermanText && !de.noindex) error(de.where, 'indexed without German text (summary_de … or title_de and question_de)');
  }
}
for (const { where, enEntityLinks } of pages) {
  for (const href of enEntityLinks) error(where, `links the English page ${href}; link the German page or mark it hreflang="en"`);
}

// 2. Sitemap ----------------------------------------------------------------
const indexFile = path.join(DIST, 'sitemap-index.xml');
const sitemapUrls = new Set();
// URL → hreflang pairs listed in the sitemap ("lang href", sorted)
const sitemapAlternates = new Map();
if (!existsSync(indexFile)) {
  error('sitemap', 'dist/sitemap-index.xml is missing');
} else {
  for (const [, loc] of readFileSync(indexFile, 'utf-8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const file = path.join(DIST, new URL(loc).pathname);
    if (!existsSync(file)) { error('sitemap', `${loc} listed in the index but not built`); continue; }
    for (const [, block] of readFileSync(file, 'utf-8').matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      const url = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
      if (!url) continue;
      sitemapUrls.add(url);
      sitemapAlternates.set(url, [...block.matchAll(/<xhtml:link[^>]*>/g)].map(([tag]) => `${attr(tag, 'hreflang')} ${attr(tag, 'href')}`).sort());
    }
  }
}
for (const url of sitemapUrls) {
  const { pathname } = new URL(url);
  if (!url.startsWith(SITE)) error('sitemap', `URL outside the site: ${url}`);
  if (!resolves(pathname)) error('sitemap', `${url} does not resolve to a built page`);
  if (pathname.length > 1 && pathname.endsWith('/')) error('sitemap', `${url} has a trailing slash (the site has none)`);
}
for (const { where, noindex, alternates } of pages) {
  const url = SITE + (where === '/' ? '/' : where);
  if (!noindex && !sitemapUrls.has(url)) error('sitemap', `${where} is missing from the sitemap`);
  const inPage = alternates.filter(a => a.lang !== 'x-default').map(a => `${a.lang} ${a.href}`).sort().join(', ');
  const inSitemap = (sitemapAlternates.get(url) || []).join(', ');
  if (sitemapUrls.has(url) && inPage !== inSitemap) error('sitemap', `${where}: hreflang in the sitemap (${inSitemap || 'none'}) differs from the page (${inPage || 'none'})`);
  if (noindex && sitemapUrls.has(url)) error('sitemap', `${where} is noindex but listed in the sitemap`);
}

// 2b. Redirects (vercel.json) ----------------------------------------------
const redirects = JSON.parse(readFileSync('vercel.json', 'utf-8')).redirects || [];
for (const r of redirects) {
  if (!resolves(r.destination)) error('vercel.json', `redirect ${r.source} → ${r.destination}: target page does not exist`);
}
const isoRedirects = new Set(redirects.filter(r => /^(\/de\/laender|\/countries)\/[a-z]{2}$/.test(r.source)).map(r => r.destination));
const countryPages = pages.map(p => p.where).filter(w => /^(\/de\/laender|\/countries)\/[^/]+$/.test(w));
for (const where of countryPages) {
  if (!isoRedirects.has(where)) error('vercel.json', `no ISO-code redirect to ${where} (run npm run data:redirects)`);
}

// 2c. Header rules (vercel.json): noindex only for single paths, never site-wide
for (const rule of JSON.parse(readFileSync('vercel.json', 'utf-8')).headers || []) {
  const robots = rule.headers.find(h => h.key.toLowerCase() === 'x-robots-tag');
  if (robots && /noindex/i.test(robots.value) && (rule.source === '/((?!embed/).*)' || rule.source === '/(.*)')) error('vercel.json', 'X-Robots-Tag: noindex on every page');
}

// 3. robots.txt and llms.txt -------------------------------------------------
const robots = existsSync(path.join(DIST, 'robots.txt')) ? readFileSync(path.join(DIST, 'robots.txt'), 'utf-8') : '';
if (!robots) error('robots.txt', 'missing');
if (/^Disallow:\s*\/\s*$/m.test(robots)) error('robots.txt', 'disallows the whole site');
const sitemapLine = robots.match(/^Sitemap:\s*(\S+)/m)?.[1];
if (!sitemapLine) error('robots.txt', 'no Sitemap: line');
else if (!resolves(new URL(sitemapLine).pathname)) error('robots.txt', `Sitemap ${sitemapLine} does not exist`);

const llmsFile = path.join(DIST, 'llms.txt');
if (!existsSync(llmsFile)) {
  error('llms.txt', 'missing');
} else {
  for (const [, url] of readFileSync(llmsFile, 'utf-8').matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
    if (url.startsWith(SITE) && !resolves(new URL(url).pathname)) error('llms.txt', `broken link ${url}`);
  }
}

// 4. Page index for the map (pageFor) ------------------------------------------
const pageIndexFile = path.join(DIST, PAGE_INDEX_PATH);
if (!existsSync(pageIndexFile)) {
  error(PAGE_INDEX_PATH, 'missing');
} else {
  const index = JSON.parse(readFileSync(pageIndexFile, 'utf-8'));
  const states = [
    ...Object.keys(index.countries || {}).map(country => ({ country })),
    ...Object.keys(index.resources || {}).map(good => ({ view: 'good', good })),
    ...(index.infrastructure || []).map(feature => ({ feature })),
    ...(index.stories || []).map(story => ({ story }))
  ];
  for (const state of states) {
    const page = pageFor(state, index);
    if (!page) error(PAGE_INDEX_PATH, `no page for ${JSON.stringify(state)}`);
    else if (!resolves(page.path)) error(PAGE_INDEX_PATH, `${page.path} is not built`);
  }
  for (const key of Object.keys(index.routes || {})) {
    const [good, from, to] = key.split('|');
    const page = routePageFor(from, to, good, index);
    if (!page || !resolves(page)) error(PAGE_INDEX_PATH, `route ${key} → ${page} is not built`);
  }
}

// Report ----------------------------------------------------------------------
for (const w of warnings) console.warn(`⚠ ${w}`);
for (const e of errors) console.error(`✖ ${e}`);
console.log(`\nSEO check: ${pages.length} pages, ${sitemapUrls.size} sitemap URLs, ${errors.length} errors, ${warnings.length} warnings.`);
process.exit(errors.length ? 1 : 0);

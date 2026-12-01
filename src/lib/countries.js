/**
 * Country pages /countries/<slug> (SEO plan B2b, 5.1): a country's resource
 * imports and exports from the trade profiles in public/data/trade/<year>/by-country/.
 *
 * A country gets a page only if at least one resource passes the candidate
 * threshold of the map extension plan (5.1): at least $100 million and either
 * 2 % of the country's total goods trade (N) or 5 % of world trade in that
 * resource (G), in exports or imports (SEO plan 3.3).
 */

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadData, readPublicJson } from './data.js';
import { countryName, infrastructurePath, chainLink, nameDe, TYPE_LABELS, TYPE_LABELS_DE } from './infrastructure.js';
import { resourceForGood, resourcePath } from './resources.js';
import { SUPPLY_CHAINS } from './featured.js';
import { countryNameDe, slugDe } from './i18n.js';

export const TRADE_YEAR = 2024;
const PROFILE_DIR = `/data/trade/${TRADE_YEAR}/by-country`;
const MIN_VALUE = 1e8;
const MIN_N = 0.02;
const MIN_G = 0.05;
/** Goods below this value are left out of the tables (noise). */
const TABLE_MIN = 1e6;

/** Slugs that differ from the name in countries.json (shorter, as people search). */
const SLUG_OVERRIDES = { KR: 'south-korea', RU: 'russia', SZ: 'eswatini', BN: 'brunei', LA: 'laos', KP: 'north-korea' };
/** Short names for page titles, where the full name makes the title too long. */
const SHORT_NAMES = { CD: 'DR Congo', CG: 'Congo', AE: 'UAE', KR: 'South Korea', KP: 'North Korea', RU: 'Russia', GB: 'UK', US: 'USA', LA: 'Laos' };
export const shortName = (code) => SHORT_NAMES[code] || countryName(code);

/** Names that take "the" in running text. */
const WITH_ARTICLE = new Set(['US', 'GB', 'NL', 'AE', 'CD', 'CG', 'DO', 'PH', 'CZ', 'RU', 'KR', 'BS', 'GM', 'CF', 'KM', 'MV', 'SB', 'MH', 'VA', 'KY', 'VG', 'TC', 'FO']);

const slugify = (name) => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** German slugs come from the German name (/de/laender/oesterreich, /de/laender/usa). */
export const countrySlug = (code, lang = 'en') => (lang === 'de' ? slugDe(countryNameDe(code)) : SLUG_OVERRIDES[code] || slugify(countryName(code)));
export const countryPath = (code, lang = 'en') => (lang === 'de' ? `/de/laender/${countrySlug(code, 'de')}` : `/countries/${countrySlug(code)}`);

/** "the United States" / "Germany"; capitalised at the start of a sentence. */
export const inText = (code, start = false) => {
  const name = countryName(code);
  if (!WITH_ARTICLE.has(code)) return name;
  return `${start ? 'The' : 'the'} ${name}`;
};

const passes = (row) => row.valueUsd >= MIN_VALUE && (row.N >= MIN_N || row.G >= MIN_G);

let cache;
/** All countries with a page: [{ code, slug, profile }], sorted by name. */
export function countriesWithPages() {
  if (cache) return cache;
  const dir = join(process.cwd(), 'public', PROFILE_DIR);
  cache = readdirSync(dir).filter(f => f.endsWith('.json'))
    .map(f => readPublicJson(`${PROFILE_DIR}/${f}`))
    .filter(p => [...(p.exports || []), ...(p.imports || [])].some(passes))
    .map(profile => ({ code: profile.meta.country, slug: countrySlug(profile.meta.country), profile }))
    .sort((a, b) => countryName(a.code).localeCompare(countryName(b.code)));
  return cache;
}

export const hasCountryPage = (code) => countriesWithPages().some(c => c.code === code);
/** Link target for a country, or null if it has no page. */
export const countryLink = (code, lang = 'en') => (code && hasCountryPage(code) ? countryPath(code, lang) : null);

/** Everything one country page prints; lang 'de' gives German names, labels and links. */
export function countryEntry(code, lang = 'en') {
  const entry = countriesWithPages().find(c => c.code === code);
  if (!entry) throw new Error(`No country page for ${code}`);
  const { profile } = entry;
  const { goods, dataService, supplyChain } = loadData();
  const de = lang === 'de';
  const nameOf = (c) => (de ? countryNameDe(c) : countryName(c));

  const row = (r) => {
    const resource = resourceForGood(r.good);
    return {
      good: r.good,
      label: goods.label(r.good, lang),
      color: goods.color(r.good),
      path: resource ? resourcePath(resource.slug, lang) : null,
      value: r.valueUsd,
      netUsd: r.netUsd,
      N: r.N,
      G: r.G,
      rank: r.rank,
      leader: r.leader,
      hhi: r.hhi,
      passes: passes(r),
      partners: r.partners.filter(([c]) => c !== 'ZZ').slice(0, 3)
        .map(([c, value, share]) => ({ code: c, name: nameOf(c), path: countryLink(c, lang), value, share })),
      partnerCount: r.partnerCount
    };
  };
  const table = (list) => (list || []).filter(r => r.valueUsd >= TABLE_MIN).sort((a, b) => b.valueUsd - a.valueUsd).map(row);

  const infrastructure = dataService.getAllFeatures()
    .map(f => f.properties)
    .filter(p => p.country === code)
    .sort((a, b) => (de ? nameDe(a).localeCompare(nameDe(b), 'de') : a.name.localeCompare(b.name)))
    .map(p => ({ name: de ? nameDe(p) : p.name, path: infrastructurePath(p.id, lang), type: (de ? TYPE_LABELS_DE : TYPE_LABELS)[p.type] || p.type, good: goods.label(p.resource, lang) }));

  const chains = SUPPLY_CHAINS.filter(c => {
    const chain = supplyChain.getChain(c.id);
    return chain && supplyChain.features(chain).some(f => f.properties.country === code);
  }).map(c => chainLink(c, lang));

  return {
    code,
    slug: entry.slug,
    slugDe: countrySlug(code, 'de'),
    name: nameOf(code),
    year: profile.meta.year,
    totals: profile.totals,
    imports: table(profile.imports),
    exports: table(profile.exports),
    infrastructure,
    chains
  };
}

/* ---------- Formatting ---------- */

/** Lower case for running text, keeping acronyms such as LNG. */
export const lowerLabel = (label) => label.split(' ').map(w => (w.length > 1 && w === w.toUpperCase() ? w : w.toLowerCase())).join(' ');

export const share = (s) => {
  const p = s * 100;
  if (p >= 10) return `${Math.round(p)}%`;
  if (p >= 0.1) return `${p.toFixed(1).replace(/\.0$/, '')}%`;
  return '<0.1%';
};

export function money(value) {
  if (value >= 1e9) return `$${(value / 1e9).toFixed(value >= 1e10 ? 0 : 1).replace(/\.0$/, '')} billion`;
  if (value >= 1e6) return `$${Math.round(value / 1e6).toLocaleString('en-US')} million`;
  return `$${Math.round(value / 1e3).toLocaleString('en-US')} thousand`;
}

/** Supplier concentration from the Herfindahl–Hirschman index (0–1), as the plan's thresholds. */
export const concentration = (hhi) => (hhi >= 0.25 ? 'high' : hhi >= 0.15 ? 'moderate' : 'low');

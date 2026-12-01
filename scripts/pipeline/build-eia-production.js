#!/usr/bin/env node
/**
 * Production of crude oil, natural gas and coal by country from the U.S. EIA
 * International Energy Statistics (bulk file INTL.zip), in the same format as
 * the USGS tables: public/data/production/eia-international.json.
 *
 * Raw file (public domain, about 25 MB, updated by EIA several times a year):
 *   data-raw/eia/INTL.zip   https://www.eia.gov/opendata/bulk/INTL.zip
 *
 * Series used (annual):
 *   crude_oil    INTL.57-1-<ISO3>-TBPD   crude oil including lease condensate, thousand barrels per day
 *   natural_gas  INTL.26-1-<ISO3>-BCM    dry natural gas, billion cubic metres
 *   coal         INTL.7-1-<ISO3>-MT      coal (all ranks), thousand metric tons
 *
 * Countries are matched by ISO3 code to public/data/reference/countries.json.
 * EIA areas without a match (regions, former states, small territories) go
 * into "ZZ" (other countries), so every table adds up to the EIA world total.
 *
 * Usage: node scripts/pipeline/build-eia-production.js [--zip data-raw/eia/INTL.zip] [--years 2023,2024]
 */

import fs from 'node:fs';
import path from 'node:path';
import { RAW_DIR, REST_OF_WORLD, parseArgs, requireFile, writeJson, zipLines } from './lib.js';

const args = parseArgs();
const ZIP = args.zip || path.join(RAW_DIR, 'eia', 'INTL.zip');
const YEARS = String(args.years || '2023,2024').split(',').map(Number);
const OUT = 'public/data/production/eia-international.json';
const SOURCE_ID = 'eia-international';

const SERIES = {
  crude_oil: { product: 57, unit: 'TBPD', tableUnit: 'kb/d', basis: 'crude oil including lease condensate', basis_de: 'Rohöl einschließlich Lease-Kondensat' },
  natural_gas: { product: 26, unit: 'BCM', tableUnit: 'bcm', basis: 'dry natural gas', basis_de: 'trockenes Erdgas' },
  coal: { product: 7, unit: 'MT', tableUnit: 'kt', basis: 'all coal ranks, gross weight', basis_de: 'alle Kohlesorten, Bruttogewicht' }
};
// Aggregates that are not countries (the world total is read separately)
const WORLD = 'WORL';
/** Decimals kept per unit: kb/d and bcm to 0.001, kt to whole numbers. */
const DECIMALS = { 'kb/d': 3, bcm: 3, kt: 0 };

requireFile(ZIP, 'Download https://www.eia.gov/opendata/bulk/INTL.zip into data-raw/eia/.');

const countries = JSON.parse(fs.readFileSync('public/data/reference/countries.json', 'utf-8')).countries;
const byIso3 = new Map(Object.entries(countries).map(([iso2, c]) => [c.iso3, iso2]));

const wanted = new Map(Object.entries(SERIES).map(([good, s]) => [`${s.product}-1`, { good, ...s }]));
const raw = new Map(Object.keys(SERIES).map(good => [good, { world: null, areas: new Map() }]));
let lastUpdated = null;

for await (const line of zipLines(ZIP, 'INTL.txt')) {
  if (!line.startsWith('{"series_id":"INTL.')) continue;
  const m = line.match(/^\{"series_id":"INTL\.(\d+-\d+)-([A-Z0-9]+)-([A-Z]+)\.A"/);
  if (!m) continue;
  const spec = wanted.get(m[1]);
  if (!spec || m[3] !== spec.unit) continue;
  const series = JSON.parse(line);
  if (series.last_updated && (!lastUpdated || series.last_updated > lastUpdated)) lastUpdated = series.last_updated;
  const values = Object.fromEntries(series.data.map(([year, v]) => [Number(year), typeof v === 'number' ? v : null]));
  const entry = raw.get(spec.good);
  if (m[2] === WORLD) entry.world = values;
  else entry.areas.set(m[2], values);
}

const round = (v, unit) => (v === null ? null : Number(v.toFixed(DECIMALS[unit])));
const goods = {};
for (const [good, { world, areas }] of raw) {
  const spec = SERIES[good];
  if (!world) throw new Error(`No world series for ${good}`);
  const columns = ['country', ...YEARS.map(y => `production${y}`)];
  const rows = [];
  const listed = YEARS.map(() => 0);
  const unmatched = [];
  for (const [iso3, values] of areas) {
    const iso2 = byIso3.get(iso3);
    const vals = YEARS.map(y => values[y] ?? null);
    if (!vals.some(v => v > 0)) continue;
    if (!iso2) { unmatched.push(iso3); continue; }
    vals.forEach((v, i) => { listed[i] += v || 0; });
    rows.push([iso2, ...vals.map(v => round(v, spec.tableUnit))]);
  }
  // Areas EIA aggregates differently (regions, territories): the gap to the world total
  const rest = YEARS.map((y, i) => Math.max(0, (world[y] ?? 0) - listed[i]));
  if (rest.some(v => v > 0)) rows.push([REST_OF_WORLD, ...rest.map(v => round(v, spec.tableUnit))]);
  rows.sort((a, b) => (a[0] === REST_OF_WORLD) - (b[0] === REST_OF_WORLD) || (b.at(-1) ?? 0) - (a.at(-1) ?? 0));
  goods[good] = {
    basis: spec.basis,
    basis_de: spec.basis_de,
    unit: spec.tableUnit,
    stage: 'production',
    columns,
    rows,
    world: Object.fromEntries(YEARS.map(y => [`production${y}`, round(world[y], spec.tableUnit)]))
  };
  const shares = rest.map((v, i) => `${(v / world[YEARS[i]] * 100).toFixed(2)} %`).join(', ');
  console.log(`${good}: ${rows.length} rows, other/unmatched ${shares}${unmatched.length ? ` (${unmatched.join(' ')})` : ''}`);
}

writeJson(OUT, {
  meta: {
    description: 'Annual production by country from the U.S. EIA International Energy Statistics (bulk file INTL.zip), generated by scripts/pipeline/build-eia-production.js. Crude oil in thousand barrels per day (kb/d), dry natural gas in billion cubic metres (bcm), coal in thousand metric tons (kt). "ZZ" = areas EIA lists without an ISO country match, so each table adds up to the EIA world total. Values are EIA estimates where national data is missing.',
    provenance: { sourceId: SOURCE_ID, kind: 'observed' },
    years: YEARS,
    sourceUpdated: lastUpdated ? lastUpdated.slice(0, 10) : null
  },
  goods
}, { pretty: false });
console.log(`Wrote ${OUT}`);

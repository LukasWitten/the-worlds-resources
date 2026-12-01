/**
 * Production of the raw materials by country (stage A4, EP Phase 4 item 17):
 * USGS Mineral Commodity Summaries for metals and minerals, EIA International
 * Energy Statistics for crude oil, natural gas and coal (public/data/production/).
 *
 * Pure helpers (used by the build and the map) plus a small loader for the map.
 * Every figure keeps its unit, basis, year and source: the tables count
 * different things (copper content, usable ore, barrels per day …), so they
 * are never added up across goods.
 */

/** Production files, in the order they are read; the first file with a table for a good wins. */
export const PRODUCTION_FILES = [
  { file: '/data/production/usgs-mcs-2026.json', short: 'USGS', label: 'USGS Mineral Commodity Summaries 2026', url: 'https://doi.org/10.3133/mcs2026' },
  { file: '/data/production/eia-international.json', short: 'EIA', label: 'U.S. EIA International Energy Statistics', url: 'https://www.eia.gov/international/data/world' }
];

/** Rows of a column-format table as objects. */
export const asObjects = ({ columns, rows }) => rows.map(row => Object.fromEntries(columns.map((c, i) => [c, row[i]])));

/** Years a table has for its stage (mine2024, mine2025 → [2024, 2025]). */
export function tableYears(table) {
  const stage = table.stage || 'mine';
  return table.columns.filter(c => c.startsWith(stage) && /\d{4}$/.test(c)).map(c => Number(c.slice(-4))).sort();
}

/**
 * One good's production table in a year (the latest available if the year is
 * missing): { year, stage, unit, basis, world, rows: [{ code, qty, share, rank }] }
 * rows: countries with production > 0, largest first; 'ZZ' (other countries) left out.
 */
export function productionTable(table, year = null) {
  if (!table) return null;
  const years = tableYears(table);
  const y = year && years.includes(year) ? year : years.at(-1);
  const stage = table.stage || 'mine';
  const col = `${stage}${y}`;
  const world = table.world?.[col] ?? null;
  const rows = asObjects(table)
    .filter(r => r.country !== 'ZZ' && r[col] > 0)
    .sort((a, b) => b[col] - a[col])
    .map((r, i) => ({ code: r.country, qty: r[col], share: world ? r[col] / world : null, rank: i + 1 }));
  return { year: y, stage, unit: table.unit, basis: table.basis, world, rows };
}

const NBSP = '\u00a0';
/** Number with at most `digits` decimals: 1.5 / 1,5, 12,345 / 12.345. */
const num = (n, digits, lang) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { maximumFractionDigits: digits });
/** "1.5 million t" / "1,5 Mio. t" */
const big = (n, digits, en, de, unit, lang) => (lang === 'de' ? `${num(n, digits, lang)}${NBSP}${de}${NBSP}${unit.de ?? unit}` : `${num(n, digits, lang)} ${en} ${unit.en ?? unit}`);

/**
 * Production quantity in its table unit: barrels per day (kb/d), cubic metres (bcm) or tonnes.
 * lang 'de' gives German number formats and units (1,5 Mio. t, 10,9 Mio. Barrel/Tag).
 */
export function amount(qty, unit, lang = 'en') {
  if (unit === 'kb/d') {
    const bpd = { en: 'b/d', de: 'Barrel/Tag' };
    if (qty >= 1000) return big(Number((qty / 1000).toFixed(qty >= 10000 ? 1 : 2)), 2, 'million', 'Mio.', bpd, lang);
    return big(Math.round(qty), 0, 'thousand', 'Tsd.', bpd, lang);
  }
  if (unit === 'bcm') {
    if (qty >= 1) return big(qty >= 100 ? Math.round(qty) : Number(qty.toFixed(1)), 1, 'billion', 'Mrd.', 'm³', lang);
    return big(Math.round(qty * 1000), 0, 'million', 'Mio.', 'm³', lang);
  }
  return tonnes(qty, unit, lang);
}

/** Quantity in t, kt, Mt or kg as readable tonnes. */
export function tonnes(qty, unit, lang = 'en') {
  const t = unit === 'kt' ? qty * 1e3 : unit === 'Mt' ? qty * 1e6 : unit === 'kg' ? qty / 1e3 : qty;
  if (t >= 1e9) return big(Number((t / 1e9).toFixed(1)), 1, 'billion', 'Mrd.', 't', lang);
  if (t >= 1e6) return big(Number((t / 1e6).toFixed(t >= 1e7 ? 0 : 1)), 1, 'million', 'Mio.', 't', lang);
  const space = lang === 'de' ? NBSP : ' ';
  if (t < 10 && !Number.isInteger(t)) return `${t.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${space}t`;
  return `${num(Math.round(t), 0, lang)}${space}t`;
}

/** Loader for the map: both files, fetched once on first use. */
class Production {
  constructor() {
    this.files = null;
    this.loading = null;
  }

  load() {
    this.loading ||= Promise.all(PRODUCTION_FILES.map(src => fetch(src.file)
      .then(r => (r.ok ? r.json() : null))
      .then(data => (data ? { ...src, data } : null))
      .catch(() => null)))
      .then(files => { this.files = files.filter(Boolean); return this; });
    return this.loading;
  }

  /** Table of a good (productionTable plus its source), or null. */
  table(good, year = null) {
    const src = this.files?.find(f => f.data.goods?.[good]);
    if (!src) return null;
    return { ...productionTable(src.data.goods[good], year), source: { short: src.short, label: src.label, url: src.url } };
  }

  /** A country's production of a good: { qty, share, rank, year, unit, basis, source }, or null. */
  of(good, country, year = null) {
    const table = this.table(good, year);
    const row = table?.rows.find(r => r.code === country);
    if (!row) return null;
    return { ...row, year: table.year, unit: table.unit, basis: table.basis, stage: table.stage, source: table.source, producers: table.rows.length };
  }
}

export const production = new Production();

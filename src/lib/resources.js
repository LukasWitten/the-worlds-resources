/**
 * Resource pages /resources/<slug> (SEO plan B2a, 5.2): production (USGS),
 * trade (CEPII BACI), curated infrastructure and supply chains of one good.
 * Every figure carries its year and source; template sentences appear only
 * when the data supports them.
 */

import { loadData, readPublicJson } from './data.js';
import { countryName, infrastructurePath, TYPE_LABELS } from './infrastructure.js';
import { SUPPLY_CHAINS, supplyChainPath } from './featured.js';

/** Goods with a resource page, in this order. `name` is used in running text, `short` in the page title if `name` is too long; `plural` for names such as rare earths. */
export const RESOURCES = [
  { good: 'crude_oil', slug: 'crude-oil', name: 'crude oil' },
  { good: 'natural_gas', slug: 'natural-gas', name: 'natural gas' },
  { good: 'coal', slug: 'coal', name: 'coal' },
  { good: 'uranium', slug: 'uranium', name: 'uranium' },
  { good: 'lithium', slug: 'lithium', name: 'lithium' },
  { good: 'cobalt', slug: 'cobalt', name: 'cobalt' },
  { good: 'nickel', slug: 'nickel', name: 'nickel' },
  { good: 'graphite', slug: 'graphite', name: 'graphite' },
  { good: 'manganese', slug: 'manganese-ore', name: 'manganese ore', short: 'Manganese' },
  { good: 'rare_earths', slug: 'rare-earths', name: 'rare earths', plural: true },
  { good: 'silicon', slug: 'silicon', name: 'silicon' },
  { good: 'copper', slug: 'copper', name: 'copper' },
  { good: 'iron_ore', slug: 'iron-ore', name: 'iron ore' },
  { good: 'bauxite', slug: 'bauxite', name: 'bauxite' },
  { good: 'aluminium', slug: 'aluminium', name: 'aluminium' },
  { good: 'zinc', slug: 'zinc', name: 'zinc' },
  { good: 'tin', slug: 'tin', name: 'tin' },
  { good: 'gold', slug: 'gold', name: 'gold' },
  { good: 'platinum', slug: 'platinum', name: 'platinum' }
];

export const resourcePath = (slug) => `/resources/${slug}`;
export const resourceForGood = (good) => RESOURCES.find(r => r.good === good);

const TRADE_YEAR = 2024;
const PRODUCTION_FILE = '/data/production/usgs-mcs-2026.json';
const TOP = 10;

let production;
const productionTables = () => (production ??= readPublicJson(PRODUCTION_FILE));

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Rows of a column-format file as objects. */
const asObjects = ({ columns, rows }) => rows.map(row => Object.fromEntries(columns.map((c, i) => [c, row[i]])));

function productionOf(good) {
  const file = productionTables();
  const table = file.goods[good];
  if (!table) return null;
  const rows = asObjects(table);
  const year = Math.max(...file.meta.years);
  const stage = table.stage || 'mine';
  const col = `${stage}${year}`;
  const world = table.world[col];
  const countries = rows.filter(r => r.country !== 'ZZ' && r[col] > 0)
    .sort((a, b) => b[col] - a[col])
    .map(r => ({ code: r.country, name: countryName(r.country), qty: r[col], share: r[col] / world, reserves: r.reserves }));
  const other = rows.find(r => r.country === 'ZZ');
  return {
    year,
    stage,
    hasReserves: table.columns.includes('reserves'),
    estimated: true,
    unit: table.unit,
    reservesUnit: table.reservesUnit,
    basis: table.basis,
    page: table.page,
    world,
    worldReserves: table.world.reserves,
    countries,
    other: other ? { qty: other[col], reserves: other.reserves } : null,
    notes: table.notes || [],
    withheld: rows.filter(r => r.country !== 'ZZ' && r[col] === null).map(r => countryName(r.country))
  };
}

function tradeOf(good) {
  const data = readPublicJson(`/data/trade/${TRADE_YEAR}/by-good/${good}.json`);
  const rows = asObjects(data);
  const world = data.meta.worldUsd;
  const exporters = new Map();
  const importers = new Map();
  for (const r of rows) {
    const e = exporters.get(r.from) || { value: 0, buyers: new Map() };
    e.value += r.valueUsd;
    if (r.to !== 'ZZ') e.buyers.set(r.to, (e.buyers.get(r.to) || 0) + r.valueUsd);
    exporters.set(r.from, e);
    if (r.to !== 'ZZ') importers.set(r.to, (importers.get(r.to) || 0) + r.valueUsd);
  }
  const top = (map, value) => [...map.entries()].filter(([c]) => c !== 'ZZ').sort((a, b) => value(b[1]) - value(a[1]));
  return {
    year: data.meta.year,
    world,
    minFlowUsd: data.meta.minFlowUsd,
    exporters: top(exporters, e => e.value).slice(0, TOP).map(([code, e]) => {
      const [buyer, buyerValue] = [...e.buyers.entries()].sort((a, b) => b[1] - a[1])[0] || [];
      return { code, name: countryName(code), value: e.value, share: e.value / world, buyer: buyer && countryName(buyer), buyerShare: buyer ? buyerValue / e.value : null };
    }),
    importers: top(importers, v => v).slice(0, TOP).map(([code, value]) => ({ code, name: countryName(code), value, share: value / world })),
    exporterCount: exporters.size,
    importerCount: importers.size
  };
}

export function resourceEntry(slug) {
  const r = RESOURCES.find(x => x.slug === slug);
  if (!r) throw new Error(`Unknown resource ${slug}`);
  const { dataService, goods } = loadData();
  const g = goods.get(r.good);
  const infrastructure = dataService.getAllFeatures()
    .filter(f => f.properties.resource === r.good)
    .map(f => f.properties)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(p => ({ id: p.id, name: p.name, type: TYPE_LABELS[p.type] || p.type, typeKey: p.type, country: p.country && p.country !== 'INT' ? countryName(p.country) : '', path: infrastructurePath(p.id) }));
  const chains = SUPPLY_CHAINS
    .filter(c => dataService.getFeatureById(c.id)?.properties.resource === r.good)
    .map(c => ({ title: c.title, route: c.route, path: supplyChainPath(c.slug) }));

  return {
    ...r,
    label: g.label,
    Name: capitalize(r.name),
    color: g.style?.color,
    hs: g.hs,
    production: productionOf(r.good),
    trade: tradeOf(r.good),
    infrastructure,
    chains
  };
}

/* ---------- Formatting ---------- */

export const pct = (share) => {
  const p = share * 100;
  return `${p >= 10 ? Math.round(p) : p >= 1 ? p.toFixed(1).replace(/\.0$/, '') : p.toFixed(1)}%`;
};

export function usd(value) {
  if (value >= 1e9) return `$${(value / 1e9).toFixed(value >= 1e10 ? 0 : 1).replace(/\.0$/, '')} billion`;
  return `$${Math.round(value / 1e6).toLocaleString('en-US')} million`;
}

/** Production quantity in its table unit (t or kt) as readable tonnes. */
export function tonnes(qty, unit) {
  const t = unit === 'kt' ? qty * 1e3 : unit === 'Mt' ? qty * 1e6 : unit === 'kg' ? qty / 1e3 : qty;
  if (t >= 1e9) return `${(t / 1e9).toFixed(1).replace(/\.0$/, '')} billion t`;
  if (t >= 1e6) return `${(t / 1e6).toFixed(t >= 1e7 ? 0 : 1).replace(/\.0$/, '')} million t`;
  if (t < 10 && !Number.isInteger(t)) return `${t.toFixed(1)} t`;
  return `${Math.round(t).toLocaleString('en-US')} t`;
}

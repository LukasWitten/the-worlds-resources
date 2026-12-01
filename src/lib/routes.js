/**
 * Trade route pages /routes/<origin>-<destination>-<good> (SEO plan B2b, 3.1, 3.3).
 *
 * A route gets a page when its 2024 flow (CEPII BACI) is at least $1 billion and
 * makes up at least 10 % of the origin's exports or of the destination's imports
 * of that good, or when it is a corridor curated on the map (a supply chain from
 * a site in one country to a plant in another) with recorded direct trade.
 */

import { loadData, readPublicJson } from './data.js';
import { countryName, infrastructurePath, TYPE_GROUPS, TYPE_GROUPS_DE } from './infrastructure.js';
import { countryNameDe, slugDe } from './i18n.js';
import { countrySlug, countryLink } from './countries.js';
import { resourceForGood, resourcePath } from './resources.js';
import { SUPPLY_CHAINS, supplyChainPath } from './featured.js';

export const ROUTE_YEAR = 2024;
const MIN_VALUE = 1e9;
const MIN_SHARE = 0.10;

const goodSlug = (good) => resourceForGood(good)?.slug || good.replace(/_/g, '-');
/** German part of the slug: the resource page slug (rohoel), else the German catalogue name (strom, kakaobohnen). */
const goodSlugDe = (good) => resourceForGood(good)?.de.slug || slugDe(loadData().goods.label(good, 'de'));
/** /routes/saudi-arabia-china-crude-oil, in German /de/routen/saudi-arabien-china-rohoel */
export const routeSlug = (from, to, good, lang = 'en') => (lang === 'de'
  ? `${countrySlug(from, 'de')}-${countrySlug(to, 'de')}-${goodSlugDe(good)}`
  : `${countrySlug(from)}-${countrySlug(to)}-${goodSlug(good)}`);
export const routePath = (from, to, good, lang = 'en') => (lang === 'de' ? `/de/routen/${routeSlug(from, to, good, 'de')}` : `/routes/${routeSlug(from, to, good)}`);
/** Page of a route object from allRoutes(). */
export const routeHref = (route, lang = 'en') => (lang === 'de' ? `/de/routen/${route.slugDe}` : `/routes/${route.slug}`);

let cache;
let tradeCache;

/** Per good: the flows with totals per exporter and importer. */
function tradeByGood() {
  const { goods } = loadData();
  const out = new Map();
  for (const good of goods.goods.keys()) {
    let data;
    try { data = readPublicJson(`/data/trade/${ROUTE_YEAR}/by-good/${good}.json`); } catch { continue; }
    const exports = new Map(), imports = new Map();
    for (const [from, to, value] of data.rows) {
      exports.set(from, (exports.get(from) || 0) + value);
      imports.set(to, (imports.get(to) || 0) + value);
    }
    out.set(good, { rows: data.rows, world: data.meta.worldUsd, exports, imports });
  }
  return out;
}

/** All routes with a page, largest first. */
export function allRoutes() {
  if (cache) return cache;
  const { supplyChain } = loadData();
  const trade = (tradeCache ??= tradeByGood());
  const corridors = new Map(supplyChain.corridors()
    .filter(c => c.from !== c.to)
    .map(c => [`${c.good}|${c.from}|${c.to}`, c]));

  const routes = [];
  for (const [good, t] of trade) {
    for (const [from, to, value, qty] of t.rows) {
      if (from === 'ZZ' || to === 'ZZ') continue;
      const shareOfExports = value / t.exports.get(from);
      const shareOfImports = value / t.imports.get(to);
      const corridor = corridors.get(`${good}|${from}|${to}`) || null;
      const big = value >= MIN_VALUE && (shareOfExports >= MIN_SHARE || shareOfImports >= MIN_SHARE);
      if (!big && !corridor) continue;
      routes.push({ good, from, to, value, qty, shareOfExports, shareOfImports, worldShare: value / t.world, corridor, slug: routeSlug(from, to, good), slugDe: routeSlug(from, to, good, 'de') });
    }
  }
  cache = routes.sort((a, b) => b.value - a.value);
  return cache;
}

let indexCache;
const routeIndex = () => (indexCache ??= new Map(allRoutes().map(r => [`${r.good}|${r.from}|${r.to}`, r])));
/** Link to a route page, or null if there is none. */
export const routeLink = (from, to, good, lang = 'en') => {
  const r = routeIndex().get(`${good}|${from}|${to}`);
  return r ? routeHref(r, lang) : null;
};

/** Curated corridors without a route page because BACI records no direct trade for them. */
export function corridorsWithoutTrade() {
  const { supplyChain } = loadData();
  const index = routeIndex();
  return supplyChain.corridors().filter(c => c.from !== c.to && !index.has(`${c.good}|${c.from}|${c.to}`));
}

/** Everything one route page prints (slug: the English slug); lang 'de' gives German names, labels and links. */
export function routeEntry(slug, lang = 'en') {
  const route = allRoutes().find(r => r.slug === slug);
  const de = lang === 'de';
  const nameOf = de ? countryNameDe : countryName;
  if (!route) throw new Error(`Unknown route ${slug}`);
  const { goods, dataService } = loadData();
  tradeCache ??= tradeByGood();
  const t = tradeCache.get(route.good);
  const { from, to, good } = route;

  // Rank of this destination among the origin's buyers, and of this origin among the destination's suppliers.
  const buyers = t.rows.filter(r => r[0] === from && r[1] !== 'ZZ').sort((a, b) => b[2] - a[2]);
  const suppliers = t.rows.filter(r => r[1] === to && r[0] !== 'ZZ').sort((a, b) => b[2] - a[2]);
  const side = (rows, key, total) => rows.slice(0, 6).map(r => ({
    code: r[key], name: nameOf(r[key]), value: r[2], share: r[2] / total,
    countryPath: countryLink(r[key], lang),
    routePath: key === 1 ? routeLink(from, r[1], good, lang) : routeLink(r[0], to, good, lang),
    current: key === 1 ? r[1] === to : r[0] === from
  }));

  // Curated corridor: its places and routes, grouped by type, and the curated chains that use it.
  let corridor = null;
  if (route.corridor) {
    const features = [...route.corridor.ids].map(id => dataService.getFeatureById(id)).filter(Boolean).map(f => f.properties);
    corridor = {
      groups: TYPE_GROUPS.map(([type, heading]) => ({ heading: de ? TYPE_GROUPS_DE[type] : heading, items: features.filter(p => p.type === type).map(p => ({ name: p.name, path: infrastructurePath(p.id) })) })).filter(g => g.items.length),
      count: features.length,
      ids: [...route.corridor.ids],
      chains: SUPPLY_CHAINS.filter(c => route.corridor.ids.has(c.id)).map(c => ({ title: c.title, path: supplyChainPath(c.slug) }))
    };
  }

  const resource = resourceForGood(good);
  return {
    ...route,
    label: goods.label(good, lang),
    hs: goods.get(good)?.hs || null,
    color: goods.color(good),
    resourcePath: resource ? resourcePath(resource.slug, lang) : null,
    fromName: nameOf(from),
    toName: nameOf(to),
    fromPath: countryLink(from, lang),
    toPath: countryLink(to, lang),
    rankAsBuyer: buyers.findIndex(r => r[1] === to) + 1,
    rankAsSupplier: suppliers.findIndex(r => r[0] === from) + 1,
    buyerCount: buyers.length,
    supplierCount: suppliers.length,
    otherBuyers: side(buyers, 1, t.exports.get(from)),
    otherSuppliers: side(suppliers, 0, t.imports.get(to)),
    corridor
  };
}


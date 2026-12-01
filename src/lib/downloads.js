/**
 * Downloads per page (SEO plan 6.2, Phase 3): the tables of a country,
 * resource or route page as CSV and JSON under /downloads/.
 *
 * Every file names its licence and sources. BACI is under Etalab Open Licence
 * 2.0, which asks for the source, a link and the date of its last update, and
 * for no suggestion that the producer endorses the reuse. USGS and EIA data are
 * U.S. public domain. Our compilation is under CC BY 4.0 (compatible with Etalab 2.0).
 *
 * CSV files start with "#" comment lines (licence, sources); most tools can
 * skip them (e.g. pandas: comment='#').
 */
import { loadData, readPublicJson } from './data.js';
import { SITE, absoluteUrl } from './site.js';
import { citation } from './cite.js';
import { countryEntry, countryPath } from './countries.js';
import { resourceEntry, resourcePath } from './resources.js';
import { routeEntry } from './routes.js';

export const LICENSE = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' };

const register = () => readPublicJson('/data/reference/sources.json').sources;

/** Attribution of one source as required by its licence. */
function sourceNote(id) {
  const s = register()[id];
  if (!s) throw new Error(`Unknown source ${id}`);
  const updated = s.updated ? `, last updated ${s.updated}` : '';
  const endorsement = s.license === 'Etalab-2.0' ? ` Derived and aggregated by ${SITE.name}; ${s.publisher} does not endorse this reuse.` : '';
  return {
    id,
    name: s.name,
    publisher: s.publisher || null,
    version: s.version,
    updated: s.updated || null,
    url: s.url,
    license: s.license,
    license_url: s.license_url || null,
    citation: s.citation || null,
    text: `${s.publisher && !s.name.includes(s.publisher) ? `${s.publisher}, ` : ''}${s.name}, version ${s.version}${updated}, ${s.url} (${s.license}).${s.citation ? ` Reference: ${s.citation}` : ''}${endorsement}`
  };
}

const PRODUCTION_SOURCE_IDS = { USGS: 'usgs-mcs-2026', EIA: 'eia-international' };

/* ---------- Formats ---------- */

const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? String(Number(v.toPrecision(12))) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One table as CSV with "#" header lines. */
export function toCsv(download, table) {
  const t = download.tables[table];
  const comments = [
    `${download.title} (${t.description})`,
    `Page: ${download.page}`,
    `License: ${LICENSE.name}, ${LICENSE.url}. Please credit "${SITE.name}" and link to the page.`,
    ...download.sources.map(s => `Source: ${s.text}`),
    `Columns: ${t.columns.map(c => `${c.key} = ${c.label}`).join('; ')}`
  ].map(line => `# ${line.replace(/\n/g, ' ')}`);
  const header = t.columns.map(c => c.key).join(',');
  const rows = t.rows.map(row => t.columns.map(c => csvCell(row[c.key])).join(','));
  return [...comments, header, ...rows].join('\n') + '\n';
}

/** All tables as JSON, with licence, sources and citation. */
export function toJson(download) {
  return JSON.stringify({
    title: download.title,
    page: download.page,
    license: LICENSE,
    citation: download.citation,
    sources: download.sources.map(({ text, ...s }) => s),
    tables: Object.fromEntries(Object.entries(download.tables).map(([key, t]) => [key, {
      description: t.description,
      columns: t.columns,
      rows: t.rows
    }]))
  }, null, 1) + '\n';
}

/** German button labels for the /de/ pages (the files themselves stay in English). */
const TABLE_LABELS_DE = {
  'Imports and exports': 'Importe und Exporte',
  Production: 'Förderung',
  'Largest exporters': 'Größte Exporteure',
  'Largest buyers': 'Größte Abnehmer',
  'This route': 'Diese Route'
};
/** Tables whose English label names a country ("Buyers from Chile"): German label by table key. */
const TABLE_KEYS_DE = { buyers: 'Abnehmer', suppliers: 'Lieferländer' };

/** Download links of a page: [{ label, href, format }]. */
export function downloadLinks(kind, slug, download, lang = 'en') {
  const base = `/downloads/${kind}/${slug}`;
  const label = (text, key) => (lang === 'de' && (TABLE_LABELS_DE[text] || TABLE_KEYS_DE[key])) || text;
  return [
    ...Object.keys(download.tables).map(table => ({ label: `${label(download.tables[table].label, table)} (CSV)`, href: `${base}-${table}.csv`, format: 'CSV' })),
    { label: lang === 'de' ? 'Alle Tabellen (JSON)' : 'All tables (JSON)', href: `${base}.json`, format: 'JSON' }
  ];
}

const col = (key, label) => ({ key, label });
const r4 = (x) => (x === null || x === undefined ? null : Number(x.toFixed(4)));

/* ---------- Page types ---------- */

export function countryDownload(code) {
  const c = countryEntry(code);
  const path = countryPath(code);
  const title = `${c.name}: resource imports and exports (${c.year})`;
  const rows = [];
  for (const [direction, list] of [['export', c.exports], ['import', c.imports]]) {
    for (const r of list) {
      const partners = Object.fromEntries(r.partners.flatMap((p, i) => [[`partner_${i + 1}`, p.code], [`partner_${i + 1}_share`, r4(p.share)]]));
      rows.push({ direction, good: r.good, resource: r.label, value_usd: Math.round(r.value), net_usd: r.netUsd, share_of_country_total: r4(r.N), share_of_world: r4(r.G), world_rank: r.rank, supplier_hhi: r4(r.hhi), ...partners });
    }
  }
  const partnerCols = [1, 2, 3].flatMap(i => [col(`partner_${i}`, `${i}. largest partner (ISO 3166-1 alpha-2)`), col(`partner_${i}_share`, `share of that partner (0–1)`)]);
  return {
    title,
    page: absoluteUrl(path),
    citation: citation({ title, path, data: `CEPII BACI ${c.year}` }).text,
    sources: [sourceNote('baci-202601')],
    tables: {
      trade: {
        label: 'Imports and exports',
        description: `resources traded in ${c.year} worth at least $1 million, values in US dollars`,
        columns: [
          col('direction', 'export or import'), col('good', 'resource id'), col('resource', 'resource name'),
          col('value_usd', `trade value ${c.year}, US dollars`),
          col('net_usd', `exports minus imports of the resource ${c.year}, US dollars; negative = net importer`),
          col('share_of_country_total', `share of ${c.name}'s total goods exports or imports (0–1)`),
          col('share_of_world', 'share of world trade in the resource (0–1)'),
          col('world_rank', `rank of ${c.name} among the world's exporters or importers of the resource`),
          col('supplier_hhi', 'concentration of partners, Herfindahl–Hirschman index (0–1)'),
          ...partnerCols
        ],
        rows
      }
    }
  };
}

export function resourceDownload(slug) {
  const r = resourceEntry(slug);
  const path = resourcePath(slug);
  const { production: prod, trade } = r;
  const title = `${r.Name}: production and trade by country`;
  const tables = {};
  const sources = [];
  if (prod) {
    sources.push(sourceNote(PRODUCTION_SOURCE_IDS[prod.source.short]));
    tables.production = {
      label: 'Production',
      description: `${prod.stage === 'production' ? '' : `${prod.stage} `}production ${prod.year}, ${prod.basis}, unit ${prod.unit}${prod.estimated ? ', estimates' : ''}`,
      columns: [
        col('country', 'ISO 3166-1 alpha-2 (ZZ = other countries)'), col('country_name', 'country'),
        col('production', `production ${prod.year} in ${prod.unit}`), col('share_of_world', 'share of world production (0–1)'),
        ...(prod.hasReserves ? [col('reserves', `reserves in ${prod.reservesUnit}`)] : [])
      ],
      rows: [
        ...prod.countries.map(c => ({ country: c.code, country_name: c.name, production: c.qty, share_of_world: r4(c.share), ...(prod.hasReserves ? { reserves: c.reserves ?? null } : {}) })),
        ...(prod.other ? [{ country: 'ZZ', country_name: 'Other countries', production: prod.other.qty || null, share_of_world: prod.other.qty ? r4(prod.other.qty / prod.world) : null, ...(prod.hasReserves ? { reserves: prod.other.reserves ?? null } : {}) }] : []),
        { country: 'WLD', country_name: 'World', production: prod.world, share_of_world: 1, ...(prod.hasReserves ? { reserves: prod.worldReserves ?? null } : {}) }
      ]
    };
  }
  sources.push(sourceNote('baci-202601'));
  tables.exporters = {
    label: 'Largest exporters',
    description: `exporters ${trade.year}, values in US dollars`,
    columns: [col('country', 'ISO 3166-1 alpha-2'), col('country_name', 'country'), col('value_usd', `exports ${trade.year}, US dollars`), col('share_of_world', 'share of world exports (0–1)'), col('main_buyer', 'largest buyer'), col('main_buyer_share', 'share of the largest buyer (0–1)')],
    rows: trade.exporters.map(e => ({ country: e.code, country_name: e.name, value_usd: Math.round(e.value), share_of_world: r4(e.share), main_buyer: e.buyer || null, main_buyer_share: r4(e.buyerShare) }))
  };
  tables.buyers = {
    label: 'Largest buyers',
    description: `importers ${trade.year}, values in US dollars`,
    columns: [col('country', 'ISO 3166-1 alpha-2'), col('country_name', 'country'), col('value_usd', `imports ${trade.year}, US dollars`), col('share_of_world', 'share of world imports (0–1)')],
    rows: trade.importers.map(i => ({ country: i.code, country_name: i.name, value_usd: Math.round(i.value), share_of_world: r4(i.share) }))
  };
  const data = prod ? `${prod.source.label}, production ${prod.year}; CEPII BACI ${trade.year}` : `CEPII BACI ${trade.year}`;
  return { title, page: absoluteUrl(path), citation: citation({ title, path, data }).text, sources, tables };
}

export function routeDownload(slug) {
  const r = routeEntry(slug);
  const path = `/routes/${r.slug}`;
  const title = `${r.label}: ${r.fromName} → ${r.toName} (2024)`;
  const side = (list) => list.map(x => ({ country: x.code, country_name: x.name, value_usd: Math.round(x.value), share: r4(x.share) }));
  const cols = (what) => [col('country', 'ISO 3166-1 alpha-2'), col('country_name', 'country'), col('value_usd', 'trade value 2024, US dollars'), col('share', what)];
  return {
    title,
    page: absoluteUrl(path),
    citation: citation({ title, path, data: 'CEPII BACI 2024' }).text,
    sources: [sourceNote('baci-202601')],
    tables: {
      route: {
        label: 'This route',
        description: 'trade value and quantity 2024',
        columns: [col('origin', 'exporter, ISO 3166-1 alpha-2'), col('destination', 'importer, ISO 3166-1 alpha-2'), col('good', 'resource id'), col('value_usd', 'trade value 2024, US dollars'), col('quantity_t', 'quantity 2024, tonnes (empty if not reported)'), col('share_of_origin_exports', `share of the origin's exports of the resource (0–1)`), col('share_of_destination_imports', `share of the destination's imports of the resource (0–1)`), col('share_of_world', 'share of world trade in the resource (0–1)')],
        rows: [{ origin: r.from, destination: r.to, good: r.good, value_usd: Math.round(r.value), quantity_t: r.qty > 0 ? Math.round(r.qty) : null, share_of_origin_exports: r4(r.shareOfExports), share_of_destination_imports: r4(r.shareOfImports), share_of_world: r4(r.worldShare) }]
      },
      buyers: { label: `Buyers from ${r.fromName}`, description: `largest buyers of ${r.fromName}'s exports of the resource, 2024`, columns: cols(`share of the origin's exports (0–1)`), rows: side(r.otherBuyers) },
      suppliers: { label: `Suppliers of ${r.toName}`, description: `largest suppliers of ${r.toName}'s imports of the resource, 2024`, columns: cols(`share of the destination's imports (0–1)`), rows: side(r.otherSuppliers) }
    }
  };
}

/* ---------- GeoJSON (places, routes, supply chains) ---------- */

/**
 * A place or route with its whole supply chain, or a curated chain, as a
 * GeoJSON FeatureCollection. Our own curated data (CC BY 4.0); each feature
 * keeps its own source. "role" says where a feature sits relative to the
 * selected one: selected, upstream or downstream.
 */
export function chainGeoJson(id, { title, path }) {
  const { supplyChain } = loadData();
  const chain = supplyChain.getChain(id);
  if (!chain) throw new Error(`Unknown feature ${id}`);
  const tag = (role) => (f) => ({ type: 'Feature', geometry: f.geometry, properties: { ...f.properties, role } });
  const features = [
    ...chain.upstream.flat().map(tag('upstream')),
    tag('selected')(chain.selected),
    ...chain.downstream.flat().map(tag('downstream'))
  ];
  return JSON.stringify({
    type: 'FeatureCollection',
    name: title,
    page: absoluteUrl(path),
    license: LICENSE,
    attribution: `${SITE.name}, ${absoluteUrl(path)} (CC BY 4.0). Coordinates are approximate (about 1 km) and set by hand from operator information and public maps; each feature names its source.`,
    citation: citation({ title, path, data: 'curated places and routes with their sources' }).text,
    features
  }) + '\n';
}

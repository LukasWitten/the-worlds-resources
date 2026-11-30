/**
 * One page per place and route on the map: /infrastructure/<feature id>
 * (SEO plan, stage B2a). Facts, text and the supply chain come from the
 * datasets, the map image from staticMap.js.
 */

import { loadData, readPublicJson } from './data.js';

export const infrastructurePath = (id) => `/infrastructure/${encodeURIComponent(id)}`;
export const infrastructureImage = (id) => `/images/infrastructure/${encodeURIComponent(id)}.svg`;
export const mapHref = (id) => `/map#map/${encodeURIComponent(id)}`;

/**
 * Pages with less editorial text than this (summary, description, aha moment) are
 * built and linked, but not indexed and not in the sitemap (minimum content rule).
 */
const MIN_WORDS = 40;

export const TYPE_LABELS = {
  oil_field: 'Oil field',
  extraction_site: 'Extraction site',
  import_hub: 'Port and import hub',
  processing_hub: 'Processing plant',
  storage_hub: 'Storage site',
  transit_point: 'Shipping approach',
  pipeline: 'Pipeline',
  shipping_route: 'Sea route',
  rail_corridor: 'Rail corridor',
  road_corridor: 'Road corridor'
};

/** Plural headings for the index page, in this order. */
export const TYPE_GROUPS = [
  ['oil_field', 'Oil fields'],
  ['extraction_site', 'Mines and extraction sites'],
  ['import_hub', 'Ports and import hubs'],
  ['processing_hub', 'Refineries and processing plants'],
  ['storage_hub', 'Storage sites'],
  ['transit_point', 'Shipping approaches'],
  ['pipeline', 'Pipelines'],
  ['shipping_route', 'Sea routes'],
  ['rail_corridor', 'Rail corridors'],
  ['road_corridor', 'Road corridors']
];

const STATUS_LABELS = { operational: 'In operation', under_expansion: 'Being expanded' };
const STAGE_LABELS = {
  extraction: 'Extraction', export: 'Export', transport: 'Transport', import: 'Import',
  processing: 'Processing', transmission: 'Transmission'
};

const isRoute = (p) => Boolean(p.from_node_id && p.to_node_id);
const words = (s) => String(s || '').split(/\s+/).filter(Boolean).length;

let countryNames;
export function countryName(code) {
  if (!code || code === 'INT') return code === 'INT' ? 'International waters' : '';
  countryNames ??= readPublicJson('/data/reference/countries.json').countries;
  return countryNames[code]?.name || code;
}

/** All features with an id, sorted by name. */
export function allInfrastructure() {
  const { dataService } = loadData();
  return dataService.getAllFeatures()
    .filter(f => f.properties?.id)
    .sort((a, b) => a.properties.name.localeCompare(b.properties.name));
}

export function editorialWords(p) {
  return words(p.summary) + words(p.description) + words(p.aha_moment?.title)
    + words(p.aha_moment?.explanation) + words(p.aha_moment?.everyday_impact);
}

export const isIndexable = (p) => editorialWords(p) >= MIN_WORDS;

/** Paths of the pages that are not indexed (for the sitemap filter). */
export function noindexInfrastructurePaths() {
  return new Set(allInfrastructure().map(f => f.properties).filter(p => !isIndexable(p)).map(p => infrastructurePath(p.id)));
}

/** Everything one page prints. */
export function infrastructureEntry(id) {
  const { dataService, supplyChain, goods } = loadData();
  const feature = dataService.getFeatureById(id);
  if (!feature) throw new Error(`Unknown feature ${id}`);
  const p = feature.properties;
  const link = (f) => ({ id: f.properties.id, name: f.properties.name, type: TYPE_LABELS[f.properties.type] || f.properties.type, path: infrastructurePath(f.properties.id) });

  const facts = [
    ['Type', TYPE_LABELS[p.type] || p.type],
    ['Resource', goods.label(p.resource)],
    ['Country', p.country ? countryName(p.country) : null],
    ['Region', p.region],
    ['Operator', p.operator],
    [p.reserves_billion_bbl ? 'Reserves' : 'Capacity', p.reserves_billion_bbl ? `about ${p.reserves_billion_bbl} billion barrels` : p.capacity],
    ['Length', p.length_km ? `${p.length_km.toLocaleString('en-US')} km` : null],
    ['Direction of flow', p.flow_direction],
    ['Status', STATUS_LABELS[p.status] || p.status],
    ['Supply chain stage', STAGE_LABELS[p.supply_chain_stage] || p.supply_chain_stage]
  ].filter(([, v]) => v);

  const chain = supplyChain.getChain(id);
  const levels = chain ? [...[...chain.upstream].reverse(), [chain.selected], ...chain.downstream] : [[feature]];
  const selectedIndex = chain ? chain.upstream.length : 0;
  const steps = levels.map((level, i) => ({ current: i === selectedIndex, items: level.map(link) }));
  const all = levels.flat();
  const countries = [...new Set(all.map(f => f.properties.country).filter(c => c && c !== 'INT'))].map(countryName);

  return {
    p,
    typeLabel: TYPE_LABELS[p.type] || p.type,
    resourceLabel: goods.label(p.resource),
    resourceColor: goods.color(p.resource),
    facts,
    from: isRoute(p) ? dataService.getFeatureById(p.from_node_id) : null,
    to: isRoute(p) ? dataService.getFeatureById(p.to_node_id) : null,
    steps,
    chainSize: all.length,
    countries,
    indexable: isIndexable(p)
  };
}

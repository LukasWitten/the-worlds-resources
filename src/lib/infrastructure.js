/**
 * One page per place and route on the map: /infrastructure/<feature id>
 * (SEO plan, stage B2a). Facts, text and the supply chain come from the
 * datasets, the map image from staticMap.js.
 */

import { loadData, readPublicJson } from './data.js';
import { SUPPLY_CHAINS, supplyChainPath, hasGermanText } from './featured.js';
import { countryNameDe } from './i18n.js';

/** lang 'de' gives the German page /de/infrastruktur/<id> (same id). */
export const infrastructurePath = (id, lang = 'en') => `${lang === 'de' ? '/de/infrastruktur' : '/infrastructure'}/${encodeURIComponent(id)}`;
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
  power_plant: 'Power plant',
  import_hub: 'Port and import hub',
  processing_hub: 'Processing plant',
  storage_hub: 'Storage site',
  transit_point: 'Shipping approach',
  pipeline: 'Pipeline',
  shipping_route: 'Sea route',
  rail_corridor: 'Rail corridor',
  road_corridor: 'Road corridor',
  power_line: 'Power line'
};

/** German type labels for the /de/ pages. */
export const TYPE_LABELS_DE = {
  oil_field: 'Ölfeld',
  extraction_site: 'Abbaustätte',
  power_plant: 'Kraftwerk',
  import_hub: 'Hafen und Importterminal',
  processing_hub: 'Verarbeitungsanlage',
  storage_hub: 'Speicher',
  transit_point: 'Schifffahrtsweg',
  pipeline: 'Pipeline',
  shipping_route: 'Seeweg',
  rail_corridor: 'Bahnkorridor',
  road_corridor: 'Straßenkorridor',
  power_line: 'Stromleitung'
};

/** Plural headings for the index page, in this order. */
export const TYPE_GROUPS = [
  ['oil_field', 'Oil fields'],
  ['extraction_site', 'Mines and extraction sites'],
  ['power_plant', 'Power plants'],
  ['import_hub', 'Ports and import hubs'],
  ['processing_hub', 'Refineries and processing plants'],
  ['storage_hub', 'Storage sites'],
  ['transit_point', 'Shipping approaches'],
  ['pipeline', 'Pipelines'],
  ['shipping_route', 'Sea routes'],
  ['rail_corridor', 'Rail corridors'],
  ['road_corridor', 'Road corridors'],
  ['power_line', 'Power lines']
];

/** The same headings in German (/de/rohstoffe). */
export const TYPE_GROUPS_DE = {
  oil_field: 'Ölfelder',
  extraction_site: 'Bergwerke und Abbaustätten',
  power_plant: 'Kraftwerke',
  import_hub: 'Häfen und Importterminals',
  processing_hub: 'Raffinerien und Verarbeitungsanlagen',
  storage_hub: 'Speicher',
  transit_point: 'Schifffahrtswege',
  pipeline: 'Pipelines',
  shipping_route: 'Seewege',
  rail_corridor: 'Bahnkorridore',
  road_corridor: 'Straßenkorridore',
  power_line: 'Stromleitungen'
};

const STATUS_LABELS = { operational: 'In operation', under_expansion: 'Being expanded', planned: 'Planned / under construction' };
const STATUS_LABELS_DE = { operational: 'In Betrieb', under_expansion: 'Wird erweitert', planned: 'Geplant oder im Bau', decommissioned: 'Stillgelegt' };
export const STAGE_LABELS = {
  extraction: 'Extraction', export: 'Export', transport: 'Transport', import: 'Import',
  processing: 'Processing', transmission: 'Transmission'
};
export const STAGE_LABELS_DE = {
  extraction: 'Förderung', export: 'Export', transport: 'Transport', import: 'Import',
  processing: 'Verarbeitung', transmission: 'Übertragung', distribution: 'Verteilung', consumer: 'Verbrauch'
};

/**
 * Optional German fields of a feature (docs/b4-de-plan.md DE.4). They hold the
 * owner's reviewed German version of the English text field of the same name
 * and are never machine-translated. A German page prints a section only when its
 * German field is filled in; the minimum content rule counts the German fields.
 */
export const GERMAN_FIELDS = [
  'name_de', 'summary_de', 'description_de', 'aha_moment_de',
  'consumer_products_de', 'capacity_de', 'region_de', 'flow_direction_de'
];

/** German name of a place (name_de, otherwise the original name, which is often a proper name). */
export const nameDe = (p) => p.name_de || p.name;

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

export function editorialWordsDe(p) {
  return words(p.summary_de) + words(p.description_de) + words(p.aha_moment_de?.title)
    + words(p.aha_moment_de?.explanation) + words(p.aha_moment_de?.everyday_impact);
}

/** Same minimum as English, counted on the German fields only. */
export const isIndexable = (p, lang = 'en') => (lang === 'de' ? editorialWordsDe(p) : editorialWords(p)) >= MIN_WORDS;

/** Paths of the pages that are not indexed, in both languages (for the sitemap filter). */
export function noindexInfrastructurePaths() {
  const all = allInfrastructure().map(f => f.properties);
  return new Set([
    ...all.filter(p => !isIndexable(p)).map(p => infrastructurePath(p.id)),
    ...all.filter(p => !isIndexable(p, 'de')).map(p => infrastructurePath(p.id, 'de')),
    ...SUPPLY_CHAINS.filter(c => !hasGermanText(c)).map(c => supplyChainPath(c.slug, 'de'))
  ]);
}

/**
 * Title of a curated chain. German: title_de, or while it is empty a title built
 * from the data ("Lieferkette Rohöl: Rheinland Refinery").
 */
export function chainTitle(chain, lang = 'en') {
  if (lang !== 'de') return chain.title;
  if (chain.title_de) return chain.title_de;
  const { dataService, goods } = loadData();
  const end = dataService.getFeatureById(chain.id)?.properties;
  const name = shortName(end ? nameDe(end) : chain.id);
  return `Lieferkette ${goods.label(end?.resource, 'de')}: ${name.length > 24 ? name.replace(/\s+–\s+[^–]+$/, '') : name}`;
}

/** Curated chains as links in one language: title, route (German: only route_de) and path. */
export const chainLink = (chain, lang = 'en') => ({
  title: chainTitle(chain, lang),
  route: lang === 'de' ? chain.route_de || '' : chain.route,
  path: supplyChainPath(chain.slug, lang)
});

/** "Rheinland Refinery (Shell)" → "Rheinland Refinery" */
export const shortName = (name) => name.replace(/\s*\(.*\)$/, '');

const numberDe = (n) => n.toLocaleString('de-DE');

/**
 * Everything one page prints. lang 'de': German labels, names and links; the text
 * fields come only from the German fields (null where they are empty).
 */
export function infrastructureEntry(id, lang = 'en') {
  const de = lang === 'de';
  const { dataService, supplyChain, goods } = loadData();
  const feature = dataService.getFeatureById(id);
  if (!feature) throw new Error(`Unknown feature ${id}`);
  const p = feature.properties;
  const types = de ? TYPE_LABELS_DE : TYPE_LABELS;
  const typeOf = (q) => types[q.type] || q.type;
  const nameOf = (q) => (de ? nameDe(q) : q.name);
  const countryOf = de ? countryNameDe : countryName;
  const link = (f) => ({ id: f.properties.id, name: nameOf(f.properties), type: typeOf(f.properties), path: infrastructurePath(f.properties.id, lang) });

  // [key, label, value]: the key lets the pages find a fact in either language
  const facts = (de ? [
    ['type', 'Typ', typeOf(p)],
    ['resource', 'Rohstoff', goods.label(p.resource, 'de')],
    ['country', 'Land', p.country ? countryNameDe(p.country) : null],
    ['region', 'Region', p.region_de],
    ['operator', 'Betreiber', p.operator],
    p.reserves_billion_bbl
      ? ['capacity', 'Reserven', `etwa ${numberDe(p.reserves_billion_bbl)} Mrd. Barrel`]
      : ['capacity', 'Kapazität', p.capacity_de],
    ['length', 'Länge', p.length_km ? `${numberDe(p.length_km)} km` : null],
    ['flow', 'Fließrichtung', p.flow_direction_de],
    ['status', 'Status', STATUS_LABELS_DE[p.status] || null],
    ['stage', 'Stufe der Lieferkette', STAGE_LABELS_DE[p.supply_chain_stage] || null]
  ] : [
    ['type', 'Type', typeOf(p)],
    ['resource', 'Resource', goods.label(p.resource)],
    ['country', 'Country', p.country ? countryName(p.country) : null],
    ['region', 'Region', p.region],
    ['operator', 'Operator', p.operator],
    [p.reserves_billion_bbl ? 'reserves' : 'capacity', p.reserves_billion_bbl ? 'Reserves' : 'Capacity', p.reserves_billion_bbl ? `about ${p.reserves_billion_bbl} billion barrels` : p.capacity],
    ['length', 'Length', p.length_km ? `${p.length_km.toLocaleString('en-US')} km` : null],
    ['flow', 'Direction of flow', p.flow_direction],
    ['status', 'Status', STATUS_LABELS[p.status] || p.status],
    ['stage', 'Supply chain stage', STAGE_LABELS[p.supply_chain_stage] || p.supply_chain_stage]
  ]).filter(([, , v]) => v);

  const chain = supplyChain.getChain(id);
  const levels = chain ? [...[...chain.upstream].reverse(), [chain.selected], ...chain.downstream] : [[feature]];
  const selectedIndex = chain ? chain.upstream.length : 0;
  const steps = levels.map((level, i) => ({ current: i === selectedIndex, items: level.map(link) }));
  const all = levels.flat();
  const countryCodes = [...new Set(all.map(f => f.properties.country).filter(c => c && c !== 'INT'))];
  const end = (code) => (code ? dataService.getFeatureById(code) : null);

  return {
    p,
    name: nameOf(p),
    // German text fields (null where the owner has not written them yet)
    text: de ? {
      summary: p.summary_de || null,
      description: p.description_de || null,
      aha: p.aha_moment_de?.title ? p.aha_moment_de : null,
      products: p.consumer_products_de?.length ? p.consumer_products_de : null
    } : {
      summary: p.summary,
      description: p.description,
      aha: p.aha_moment?.title ? p.aha_moment : null,
      products: p.consumer_products?.length ? p.consumer_products : null
    },
    typeLabel: typeOf(p),
    resourceLabel: goods.label(p.resource, lang),
    resourceColor: goods.color(p.resource),
    countryLabel: p.country ? countryOf(p.country) : '',
    facts,
    from: isRoute(p) ? link(end(p.from_node_id)) : null,
    to: isRoute(p) ? link(end(p.to_node_id)) : null,
    steps,
    chainSize: all.length,
    countries: countryCodes.map(countryOf),
    indexable: isIndexable(p, lang)
  };
}

/** Curated chains (featured.js) that a feature is part of, for the "part of" links. */
export function curatedChainsWith(id, lang = 'en') {
  const { supplyChain } = loadData();
  return SUPPLY_CHAINS.filter(c => supplyChain.getChain(c.id)?.ids.has(id)).map(c => chainLink(c, lang));
}

/**
 * Everything a curated chain page prints: the steps with their features, countries
 * and sources. lang 'de': German labels, names and links; title from chainTitle(),
 * question and route only from question_de and route_de, the summary of each step
 * only from summary_de.
 */
export function supplyChainEntry(slug, lang = 'en') {
  const de = lang === 'de';
  const curated = SUPPLY_CHAINS.find(c => c.slug === slug);
  if (!curated) throw new Error(`Unknown supply chain ${slug}`);
  const { supplyChain, goods } = loadData();
  const chain = supplyChain.getChain(curated.id);
  if (!chain) throw new Error(`Supply chain ${slug}: unknown feature ${curated.id}`);
  const levels = [...[...chain.upstream].reverse(), [chain.selected], ...chain.downstream];
  const all = levels.flat();
  const types = de ? TYPE_LABELS_DE : TYPE_LABELS;
  const countryOf = de ? countryNameDe : countryName;
  const nameOf = (p) => (de ? nameDe(p) : p.name);
  const place = (p) => ({ id: p.id, name: nameOf(p), path: infrastructurePath(p.id, lang) });
  const item = (f) => {
    const p = f.properties;
    return {
      ...place(p),
      type: types[p.type] || p.type,
      country: p.country && p.country !== 'INT' ? countryOf(p.country) : '',
      capacity: p.reserves_billion_bbl
        ? (de ? `etwa ${numberDe(p.reserves_billion_bbl)} Mrd. Barrel` : `about ${p.reserves_billion_bbl} billion barrels in reserve`)
        : (de ? p.capacity_de : p.capacity),
      // German label of the figure (Reserven or Kapazität)
      capacityLabel: p.reserves_billion_bbl ? 'Reserven' : 'Kapazität',
      summary: de ? p.summary_de || '' : p.summary,
      isRoute: isRoute(p)
    };
  };
  const stages = de ? STAGE_LABELS_DE : STAGE_LABELS;
  const steps = levels.map((level, i) => {
    const stage = level[0].properties.supply_chain_stage || (level[0].properties.type === 'oil_field' ? 'extraction' : null);
    return { number: i + 1, stage: stages[stage] || null, items: level.map(item), isEnd: level.includes(chain.selected) };
  });
  const countryCodes = [...new Set(all.map(f => f.properties.country).filter(c => c && c !== 'INT'))];
  const sources = [];
  const seen = new Set();
  for (const f of all) {
    const src = f.properties.source;
    if (!src?.url || seen.has(src.url)) continue;
    seen.add(src.url);
    sources.push({ name: src.name, url: src.url, year: src.year });
  }
  const count = (types) => all.filter(f => types.includes(f.properties.type)).length;
  const endProps = chain.selected.properties;
  return {
    ...curated,
    title: chainTitle(curated, lang),
    question: de ? curated.question_de || '' : curated.question,
    route: de ? curated.route_de || '' : curated.route,
    indexable: de ? hasGermanText(curated) : true,
    end: endProps,
    endPlace: place(endProps),
    starts: levels[0].map(f => f.properties),
    startPlaces: levels[0].map(f => place(f.properties)),
    // Where the chain continues beyond the curated end point (e.g. Bayernoil → MiRO)
    beyond: chain.downstream.length ? chain.downstream.at(-1).map(f => f.properties) : [],
    beyondPlaces: chain.downstream.length ? chain.downstream.at(-1).map(f => place(f.properties)) : [],
    products: de ? endProps.consumer_products_de || [] : endProps.consumer_products || [],
    steps,
    countries: countryCodes.map(countryOf),
    countryCodes,
    counts: {
      places: all.filter(f => !isRoute(f.properties)).length,
      routes: all.filter(f => isRoute(f.properties)).length,
      seaRoutes: count(['shipping_route']),
      pipelines: count(['pipeline']),
      land: count(['rail_corridor', 'road_corridor'])
    },
    resourceLabel: goods.label(endProps.resource, lang),
    resourceColor: goods.color(endProps.resource),
    sources
  };
}

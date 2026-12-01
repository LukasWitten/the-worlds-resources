/**
 * Embeds (SEO plan Phase 3): /embed/<kind>/<slug> shows the static map of a
 * page with its key figure, source and a link back. Meant for iframes on other
 * sites (own CSP with frame-ancestors *, see vercel.json), never indexed.
 *
 * The interactive map is not embeddable yet; that follows the switch to MapLibre.
 */
import { countriesWithPages, countryEntry, countryPath, money, share, inText, lowerLabel } from './countries.js';
import { RESOURCES, resourceEntry, resourcePath, resourceForGood, pct } from './resources.js';
import { allRoutes, routeEntry, routeHref } from './routes.js';
import { deCountry, deFrom, deTo, deIn, dePlural, money as moneyIn, share as shareIn } from './i18n.js';
import { allInfrastructure, infrastructureEntry, infrastructurePath, infrastructureImage } from './infrastructure.js';
import { SUPPLY_CHAINS, supplyChainPath } from './featured.js';
import { supplyChainEntry } from './infrastructure.js';

export const EMBED_HEIGHT = 560;
export const embedPath = (path) => `/embed${path}`;

const lower = lowerLabel;
/** "Germany's", "the United States'" */
const poss = (name) => (name.endsWith('s') ? `${name}'` : `${name}'s`);

/**
 * German embeds (/embed/de/<laender|rohstoffe|routen|infrastruktur|lieferketten>/<German slug>, DE.6 and DE.4):
 * the path follows the German page, so embedPath(page path) works for both languages.
 */
export function allEmbedsDe() {
  const at = (path) => path.replace(/^\/de\/([^/]+)\/(.+)$/, '$1|$2').split('|');
  const entry = (path, build) => { const [kind, slug] = at(path); return { kind, slug, build }; };
  return [
    ...countriesWithPages().map(c => entry(countryPath(c.code, 'de'), () => countryEmbedDe(c.code))),
    ...RESOURCES.map(r => entry(resourcePath(r.slug, 'de'), () => resourceEmbedDe(r.slug))),
    ...allRoutes().map(r => entry(routeHref(r, 'de'), () => routeEmbedDe(r.slug))),
    ...allInfrastructure().map(f => entry(infrastructurePath(f.properties.id, 'de'), () => infrastructureEmbedDe(f.properties.id))),
    ...SUPPLY_CHAINS.map(c => entry(supplyChainPath(c.slug, 'de'), () => chainEmbedDe(c.slug)))
  ];
}

const stepsDe = (steps, countries) => `${steps} Schritte über ${countries} ${countries === 1 ? 'Land' : 'Länder'}`;

/** German text only from the German fields; otherwise a sentence from the data. */
function infrastructureEmbedDe(id) {
  const e = infrastructureEntry(id, 'de');
  const { p } = e;
  const good = resourceForGood(p.resource)?.de.name || e.resourceLabel;
  const what = `${e.typeLabel} für ${good}${p.country ? ` ${deIn(p.country)}` : ''}.`;
  return {
    title: e.name,
    text: e.text.summary || `${what}${e.chainSize > 1 ? ` Lieferkette: ${stepsDe(e.steps.length, e.countries.length)}.` : ''}`,
    image: infrastructureImage(id),
    alt: `Karte: ${e.name} und die Lieferkette.`,
    source: p.source?.name ? `${p.source.name}${p.source.year ? `, ${p.source.year}` : ''}` : 'kuratiert',
    path: infrastructurePath(id, 'de')
  };
}

function chainEmbedDe(slug) {
  const c = supplyChainEntry(slug, 'de');
  return {
    title: c.title,
    text: `${c.question ? `${c.question} ` : ''}${stepsDe(c.steps.length, c.countries.length)}${c.route ? `: ${c.route}` : ''}.`,
    image: `/images/supply-chains/${slug}.svg`,
    alt: c.route ? `Karte der Lieferkette: ${c.route}.` : `Karte der Lieferkette: ${c.title}.`,
    source: `${c.sources.length} öffentliche Quellen`,
    path: supplyChainPath(slug, 'de')
  };
}

const moneyDe = (v) => moneyIn(v, 'de');
const shareDe = (s) => shareIn(s, 'de');

function countryEmbedDe(code) {
  const c = countryEntry(code, 'de');
  const [e1] = c.exports, [i1] = c.imports;
  const parts = [];
  if (e1) parts.push(`Wichtigster Rohstoffexport ${c.year}: ${e1.label} (${moneyDe(e1.value)}, ${shareDe(e1.G)} der Weltexporte).`);
  if (i1) parts.push(`Wichtigster Rohstoffimport: ${i1.label} (${moneyDe(i1.value)}).`);
  return {
    title: `${c.name}: Rohstoffimporte und -exporte`,
    text: parts.join(' '),
    image: `/images/countries/${c.slug}.svg`,
    alt: `Weltkarte: größte Rohstofflieferanten und -abnehmer von ${deCountry(code, 'dat')} im Jahr ${c.year}.`,
    source: `CEPII BACI ${c.year}`,
    path: countryPath(code, 'de')
  };
}

function resourceEmbedDe(slug) {
  const r = resourceEntry(slug, 'de');
  const { production: prod, trade } = r;
  const [p1] = prod?.countries || [], [e1] = trade.exporters;
  const smelter = prod?.stage === 'smelter';
  const stageNoun = smelter ? 'Hüttenproduktion' : prod?.stage === 'mine' ? 'Bergwerksförderung' : 'Förderung';
  const parts = [];
  if (p1) parts.push(`${smelter ? 'Größter Produzent' : 'Größtes Förderland'} ${prod.year}: ${p1.name} (${shareDe(p1.share)} der weltweiten ${stageNoun}).`);
  if (e1) parts.push(`Größter Exporteur ${trade.year}: ${e1.name} (${shareDe(e1.share)} der Weltexporte).`);
  return {
    title: `Woher ${r.de.plural ? 'kommen' : 'kommt'} ${r.de.name}?`,
    text: parts.join(' '),
    image: `/images/resources/${slug}.svg`,
    alt: `Weltkarte der größten Handelsströme im Jahr ${trade.year}: ${r.de.name}.`,
    source: prod ? `${prod.source.short} ${prod.year}, CEPII BACI ${trade.year}` : `CEPII BACI ${trade.year}`,
    path: resourcePath(slug, 'de')
  };
}

function routeEmbedDe(slug) {
  const r = routeEntry(slug, 'de');
  const good = resourceForGood(r.good)?.de.name || r.label;
  return {
    title: `${good}: ${r.fromName} → ${r.toName}`,
    text: `${deCountry(r.from, 'nom', true)} ${dePlural(r.from) ? 'exportierten' : 'exportierte'} 2024 ${good} im Wert von ${moneyDe(r.value)} ${deTo(r.to)}: ${shareDe(r.shareOfExports)} aller Exporte von ${good} ${deFrom(r.from)} und ${shareDe(r.shareOfImports)} aller Importe von ${good} ${deTo(r.to)}.`,
    image: `/images/routes/${slug}.svg`,
    alt: `Karte der Handelsroute: ${good} ${deFrom(r.from)} ${deTo(r.to)}.`,
    source: 'CEPII BACI 2024',
    path: routeHref(r, 'de')
  };
}

/** All embeds: [{ kind, slug, build }] */
export function allEmbeds() {
  return [
    ...countriesWithPages().map(c => ({ kind: 'countries', slug: c.slug, build: () => countryEmbed(c.code) })),
    ...RESOURCES.map(r => ({ kind: 'resources', slug: r.slug, build: () => resourceEmbed(r.slug) })),
    ...allRoutes().map(r => ({ kind: 'routes', slug: r.slug, build: () => routeEmbed(r.slug) })),
    ...allInfrastructure().map(f => ({ kind: 'infrastructure', slug: f.properties.id, build: () => infrastructureEmbed(f.properties.id) })),
    ...SUPPLY_CHAINS.map(c => ({ kind: 'supply-chains', slug: c.slug, build: () => chainEmbed(c.slug) }))
  ];
}

function countryEmbed(code) {
  const c = countryEntry(code);
  const [e1] = c.exports, [i1] = c.imports;
  const parts = [];
  if (e1) parts.push(`${poss(inText(code, true))} largest resource export in ${c.year} was ${lower(e1.label)} (${money(e1.value)}, ${share(e1.G)} of world exports).`);
  if (i1) parts.push(`${e1 ? 'Its' : poss(inText(code, true))} largest resource import was ${lower(i1.label)} (${money(i1.value)}).`);
  return {
    title: `${c.name}: resource imports and exports`,
    text: parts.join(' '),
    image: `/images/countries/${c.slug}.svg`,
    alt: `World map of ${c.name}'s largest resource suppliers and buyers in ${c.year}.`,
    source: `CEPII BACI ${c.year}`,
    path: countryPath(code)
  };
}

function resourceEmbed(slug) {
  const r = resourceEntry(slug);
  const { production: prod, trade } = r;
  const [p1] = prod?.countries || [], [e1] = trade.exporters;
  const parts = [];
  if (p1) parts.push(`${inText(p1.code, true)} produced ${pct(p1.share)} of the world's ${r.name} in ${prod.year}.`);
  if (e1) parts.push(`The largest exporter in ${trade.year} was ${inText(e1.code)}, with ${pct(e1.share)} of world exports.`);
  return {
    title: `Where ${r.plural ? 'do' : 'does'} ${r.name} come from?`,
    text: parts.join(' '),
    image: `/images/resources/${slug}.svg`,
    alt: `World map of the largest ${r.name} trade flows in ${trade.year}.`,
    source: prod ? `${prod.source.short} ${prod.year}, CEPII BACI ${trade.year}` : `CEPII BACI ${trade.year}`,
    path: resourcePath(slug)
  };
}

function routeEmbed(slug) {
  const r = routeEntry(slug);
  return {
    title: `${r.label}: ${r.fromName} → ${r.toName}`,
    text: `${inText(r.from, true)} exported ${lower(r.label)} worth ${money(r.value)} to ${inText(r.to)} in 2024: ${share(r.shareOfExports)} of its exports of the resource and ${share(r.shareOfImports)} of ${poss(inText(r.to))} imports.`,
    image: `/images/routes/${slug}.svg`,
    alt: `Map of the ${lower(r.label)} trade route from ${r.fromName} to ${r.toName}.`,
    source: 'CEPII BACI 2024',
    path: `/routes/${slug}`
  };
}

function infrastructureEmbed(id) {
  const { p } = infrastructureEntry(id);
  return {
    title: p.name,
    text: p.summary || '',
    image: infrastructureImage(id),
    alt: `Map of ${p.name} and its supply chain.`,
    source: p.source?.name ? `${p.source.name}${p.source.year ? `, ${p.source.year}` : ''}` : 'curated',
    path: infrastructurePath(id)
  };
}

function chainEmbed(slug) {
  const c = supplyChainEntry(slug);
  return {
    title: c.title,
    text: `${c.question} ${c.steps.length} steps across ${c.countries.length} countries: ${c.route}.`,
    image: `/images/supply-chains/${slug}.svg`,
    alt: `Map of the supply chain: ${c.route}.`,
    source: `${c.sources.length} public sources`,
    path: supplyChainPath(slug)
  };
}

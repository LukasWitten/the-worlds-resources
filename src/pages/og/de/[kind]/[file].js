/**
 * /og/de/<kind>/<slug>.png: German link preview images (docs/b4-de-plan.md DE.6) for
 * the country, resource, route, infrastructure and supply chain pages (DE.4); same maps as the English images
 * (src/pages/og/[kind]/[file].js), German kicker and title. <slug> is the
 * English slug, as in /images/<kind>/<slug>.svg.
 */
import { countriesWithPages, countryEntry } from '../../../../lib/countries.js';
import { RESOURCES, resourceForGood } from '../../../../lib/resources.js';
import { allRoutes, routeEntry } from '../../../../lib/routes.js';
import { allInfrastructure, supplyChainEntry, nameDe, chainTitle } from '../../../../lib/infrastructure.js';
import { SUPPLY_CHAINS } from '../../../../lib/featured.js';
import { countryFlowMap, flowMap, routeMap, chainMap } from '../../../../lib/staticMap.js';
import { ogPng } from '../../../../lib/ogImage.js';

const KINDS = {
  countries: () => countriesWithPages().map(c => [c.slug, () => ({ kicker: 'Rohstoffhandel', title: `${countryEntry(c.code, 'de').name}: Importe und Exporte`, mapSvg: countryFlowMap(c.code, c.profile) })]),
  resources: () => RESOURCES.map(r => [r.slug, () => ({ kicker: 'Rohstoff', title: `Woher ${r.de.plural ? 'kommen' : 'kommt'} ${r.de.name}?`, mapSvg: flowMap(r.good) })]),
  routes: () => allRoutes().map(r => [r.slug, () => {
    const e = routeEntry(r.slug, 'de');
    return { kicker: `Handelsroute · ${resourceForGood(e.good)?.de.name || e.label}`, title: `${e.fromName} → ${e.toName}`, mapSvg: routeMap(e, e.otherSuppliers, e.corridor?.ids || []) };
  }]),
  infrastructure: () => allInfrastructure().map(f => [f.properties.id, () => ({ kicker: 'Lieferkettenkarte', title: nameDe(f.properties), mapSvg: chainMap(f.properties.id).svg })]),
  'supply-chains': () => SUPPLY_CHAINS.map(c => [c.slug, () => {
    const entry = supplyChainEntry(c.slug, 'de');
    const extraLabels = entry.starts.length <= 3 ? entry.starts.map(p => p.id) : [];
    return { kicker: 'Lieferkette', title: chainTitle(c, 'de'), mapSvg: chainMap(entry.id, { extraLabels }).svg };
  }])
};

export function getStaticPaths() {
  return Object.entries(KINDS).flatMap(([kind, list]) => list().map(([slug, build]) => ({ params: { kind, file: `${slug}.png` }, props: { build } })));
}

export function GET({ props }) {
  return new Response(ogPng(props.build()), { headers: { 'Content-Type': 'image/png' } });
}

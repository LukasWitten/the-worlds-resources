/**
 * /og/<kind>/<slug>.png: link preview images of the entity pages (src/lib/ogImage.js),
 * drawn from the same static maps as the pages.
 */
import { countriesWithPages, countryEntry } from '../../../lib/countries.js';
import { RESOURCES, resourceEntry } from '../../../lib/resources.js';
import { allRoutes, routeEntry } from '../../../lib/routes.js';
import { allInfrastructure, supplyChainEntry } from '../../../lib/infrastructure.js';
import { SUPPLY_CHAINS } from '../../../lib/featured.js';
import { countryFlowMap, flowMap, routeMap, chainMap } from '../../../lib/staticMap.js';
import { ogPng } from '../../../lib/ogImage.js';

const KINDS = {
  countries: () => countriesWithPages().map(c => [c.slug, () => ({ kicker: 'Resource trade', title: `${countryEntry(c.code).name}: imports and exports`, mapSvg: countryFlowMap(c.code, c.profile) })]),
  resources: () => RESOURCES.map(r => [r.slug, () => ({ kicker: 'Resource', title: `Where ${r.plural ? 'do' : 'does'} ${r.name} come from?`, mapSvg: flowMap(r.good) })]),
  routes: () => allRoutes().map(r => [r.slug, () => {
    const e = routeEntry(r.slug);
    return { kicker: `Trade route · ${e.label}`, title: `${e.fromName} → ${e.toName}`, mapSvg: routeMap(e, e.otherSuppliers, e.corridor?.ids || []) };
  }]),
  infrastructure: () => allInfrastructure().map(f => [f.properties.id, () => ({ kicker: 'Supply chain map', title: f.properties.name, mapSvg: chainMap(f.properties.id).svg })]),
  'supply-chains': () => SUPPLY_CHAINS.map(c => [c.slug, () => {
    const entry = supplyChainEntry(c.slug);
    const extraLabels = entry.starts.length <= 3 ? entry.starts.map(p => p.id) : [];
    return { kicker: 'Supply chain', title: c.title, mapSvg: chainMap(entry.id, { extraLabels }).svg };
  }])
};

export function getStaticPaths() {
  return Object.entries(KINDS).flatMap(([kind, list]) => list().map(([slug, build]) => ({ params: { kind, file: `${slug}.png` }, props: { build } })));
}

export function GET({ props }) {
  return new Response(ogPng(props.build()), { headers: { 'Content-Type': 'image/png' } });
}

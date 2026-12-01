/**
 * /og/de/<kind>/<slug>.png: German link preview images (docs/b4-de-plan.md DE.6) for
 * the country, resource and route pages; same maps as the English images
 * (src/pages/og/[kind]/[file].js), German kicker and title. <slug> is the
 * English slug, as in /images/<kind>/<slug>.svg.
 */
import { countriesWithPages, countryEntry } from '../../../../lib/countries.js';
import { RESOURCES, resourceForGood } from '../../../../lib/resources.js';
import { allRoutes, routeEntry } from '../../../../lib/routes.js';
import { countryFlowMap, flowMap, routeMap } from '../../../../lib/staticMap.js';
import { ogPng } from '../../../../lib/ogImage.js';

const KINDS = {
  countries: () => countriesWithPages().map(c => [c.slug, () => ({ kicker: 'Rohstoffhandel', title: `${countryEntry(c.code, 'de').name}: Importe und Exporte`, mapSvg: countryFlowMap(c.code, c.profile) })]),
  resources: () => RESOURCES.map(r => [r.slug, () => ({ kicker: 'Rohstoff', title: `Woher ${r.de.plural ? 'kommen' : 'kommt'} ${r.de.name}?`, mapSvg: flowMap(r.good) })]),
  routes: () => allRoutes().map(r => [r.slug, () => {
    const e = routeEntry(r.slug, 'de');
    return { kicker: `Handelsroute · ${resourceForGood(e.good)?.de.name || e.label}`, title: `${e.fromName} → ${e.toName}`, mapSvg: routeMap(e, e.otherSuppliers, e.corridor?.ids || []) };
  }])
};

export function getStaticPaths() {
  return Object.entries(KINDS).flatMap(([kind, list]) => list().map(([slug, build]) => ({ params: { kind, file: `${slug}.png` }, props: { build } })));
}

export function GET({ props }) {
  return new Response(ogPng(props.build()), { headers: { 'Content-Type': 'image/png' } });
}

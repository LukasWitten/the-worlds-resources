/**
 * /downloads/<kind>/<slug>-<table>.csv and /downloads/<kind>/<slug>.json:
 * the tables of country, resource and route pages (src/lib/downloads.js).
 * Served with X-Robots-Tag: noindex (vercel.json).
 */
import { countriesWithPages } from '../../../lib/countries.js';
import { RESOURCES } from '../../../lib/resources.js';
import { allRoutes } from '../../../lib/routes.js';
import { countryDownload, resourceDownload, routeDownload, toCsv, toJson } from '../../../lib/downloads.js';

const KINDS = {
  countries: { slugs: () => countriesWithPages().map(c => [c.slug, () => countryDownload(c.code)]) },
  resources: { slugs: () => RESOURCES.map(r => [r.slug, () => resourceDownload(r.slug)]) },
  routes: { slugs: () => allRoutes().map(r => [r.slug, () => routeDownload(r.slug)]) }
};

export function getStaticPaths() {
  return Object.entries(KINDS).flatMap(([kind, { slugs }]) => slugs().flatMap(([slug, build]) => {
    const download = build();
    return [
      { params: { kind, file: `${slug}.json` }, props: { body: toJson(download), type: 'application/json' } },
      ...Object.keys(download.tables).map(table => ({
        params: { kind, file: `${slug}-${table}.csv` },
        props: { body: toCsv(download, table), type: 'text/csv; charset=utf-8' }
      }))
    ];
  }));
}

export function GET({ props }) {
  return new Response(props.body, { headers: { 'Content-Type': props.type } });
}

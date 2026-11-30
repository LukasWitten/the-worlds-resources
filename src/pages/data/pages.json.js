/**
 * /data/pages.json: which static pages exist, so the map can link a state to its
 * page with pageFor() (src/modules/pages.js). Built from the same lists that
 * generate the pages, so the two cannot drift apart.
 */
import { countriesWithPages } from '../../lib/countries.js';
import { RESOURCES } from '../../lib/resources.js';
import { allRoutes } from '../../lib/routes.js';
import { allInfrastructure } from '../../lib/infrastructure.js';
import { STORIES } from '../../lib/stories.js';

export function GET() {
  const index = {
    countries: Object.fromEntries(countriesWithPages().map(c => [c.code, c.slug])),
    resources: Object.fromEntries(RESOURCES.map(r => [r.good, r.slug])),
    routes: Object.fromEntries(allRoutes().map(r => [`${r.good}|${r.from}|${r.to}`, r.slug])),
    infrastructure: allInfrastructure().map(f => f.properties.id),
    stories: STORIES.map(s => s.id)
  };
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
}

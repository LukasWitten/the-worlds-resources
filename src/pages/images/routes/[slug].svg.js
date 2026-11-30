/** Map of one trade route, with the destination's other suppliers and the curated corridor. */
import { allRoutes, routeEntry } from '../../../lib/routes.js';
import { routeMap } from '../../../lib/staticMap.js';

export function getStaticPaths() {
  return allRoutes().map(r => ({ params: { slug: r.slug } }));
}

export function GET({ params }) {
  const r = routeEntry(params.slug);
  return new Response(routeMap(r, r.otherSuppliers, r.corridor?.ids || []), { headers: { 'Content-Type': 'image/svg+xml' } });
}

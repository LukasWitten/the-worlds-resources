/** Static map of one place or route with its supply chain (built once, served as a file). */
import { allInfrastructure } from '../../../lib/infrastructure.js';
import { chainMap } from '../../../lib/staticMap.js';

export function getStaticPaths() {
  return allInfrastructure().map(f => ({ params: { id: f.properties.id } }));
}

export function GET({ params }) {
  return new Response(chainMap(params.id).svg, { headers: { 'Content-Type': 'image/svg+xml' } });
}

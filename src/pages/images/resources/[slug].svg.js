/** Trade map of one resource: largest flows between countries plus curated infrastructure. */
import { RESOURCES } from '../../../lib/resources.js';
import { flowMap } from '../../../lib/staticMap.js';

export function getStaticPaths() {
  return RESOURCES.map(r => ({ params: { slug: r.slug }, props: { good: r.good } }));
}

export function GET({ props }) {
  return new Response(flowMap(props.good), { headers: { 'Content-Type': 'image/svg+xml' } });
}

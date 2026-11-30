/** Static map of a curated supply chain, with its starting points and end point labelled. */
import { SUPPLY_CHAINS } from '../../../lib/featured.js';
import { supplyChainEntry } from '../../../lib/infrastructure.js';
import { chainMap } from '../../../lib/staticMap.js';

export function getStaticPaths() {
  return SUPPLY_CHAINS.map(c => ({ params: { slug: c.slug } }));
}

export function GET({ params }) {
  const entry = supplyChainEntry(params.slug);
  // Label the starting points only when there are few enough to stay readable.
  const extraLabels = entry.starts.length <= 3 ? entry.starts.map(p => p.id) : [];
  return new Response(chainMap(entry.id, { extraLabels }).svg, { headers: { 'Content-Type': 'image/svg+xml' } });
}

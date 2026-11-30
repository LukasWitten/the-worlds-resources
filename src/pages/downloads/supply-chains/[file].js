/** /downloads/supply-chains/<slug>.geojson: a curated supply chain (src/lib/downloads.js). */
import { SUPPLY_CHAINS, supplyChainPath } from '../../../lib/featured.js';
import { chainGeoJson } from '../../../lib/downloads.js';

export function getStaticPaths() {
  return SUPPLY_CHAINS.map(c => ({ params: { file: `${c.slug}.geojson` }, props: { chain: c } }));
}

export function GET({ props: { chain } }) {
  const body = chainGeoJson(chain.id, { title: chain.title, path: supplyChainPath(chain.slug) });
  return new Response(body, { headers: { 'Content-Type': 'application/geo+json' } });
}

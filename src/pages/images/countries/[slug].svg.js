/** World map of one country's resource trade (largest suppliers and buyers per good). */
import { countriesWithPages } from '../../../lib/countries.js';
import { countryFlowMap } from '../../../lib/staticMap.js';

export function getStaticPaths() {
  return countriesWithPages().map(c => ({ params: { slug: c.slug }, props: { code: c.code, profile: c.profile } }));
}

export function GET({ props }) {
  return new Response(countryFlowMap(props.code, props.profile), { headers: { 'Content-Type': 'image/svg+xml' } });
}

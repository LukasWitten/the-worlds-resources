/** /downloads/infrastructure/<id>.geojson: a place or route with its supply chain (src/lib/downloads.js). */
import { allInfrastructure, infrastructurePath } from '../../../lib/infrastructure.js';
import { chainGeoJson } from '../../../lib/downloads.js';

export function getStaticPaths() {
  return allInfrastructure().map(f => ({ params: { file: `${f.properties.id}.geojson` }, props: { id: f.properties.id, name: f.properties.name } }));
}

export function GET({ props }) {
  const body = chainGeoJson(props.id, { title: `${props.name} and its supply chain`, path: infrastructurePath(props.id) });
  return new Response(body, { headers: { 'Content-Type': 'application/geo+json' } });
}

/**
 * "Open in editor" (stage C2.5, vision assessment 4.3): website data → project.
 *
 * Places become nodes, routes become edges with their drawn course as bends
 * (`via`), oil fields become a place at their centre. Every element keeps a
 * `ref` to its website id, its good, its country and its source; a source
 * with a link makes the element "documented". Pure, so it is tested and runs
 * the same on the map page and in a script.
 */

import { newProject, today } from './project.js';

/** Website node types the project format names differently. */
const NODE_TYPE = { power_plant: 'extraction_site', oil_field: 'extraction_site' };
const PROJECT_NODE_TYPES = new Set(['extraction_site', 'processing_hub', 'import_hub', 'storage_hub', 'transit_point', 'retail', 'region']);
/** Means of transport by route type, where a route has no `mode` of its own. */
const MODE_BY_TYPE = { shipping_route: 'sea', pipeline: 'pipeline', rail_corridor: 'rail', road_corridor: 'road', power_line: 'grid' };
const PROJECT_MODES = new Set(['sea', 'pipeline', 'rail', 'road', 'inland_waterway', 'air', 'grid', 'mixed']);
/** At most this many bends per route (the drawn course is thinned out evenly). */
const MAX_VIA = 40;

const isRoute = (f) => Boolean(f?.properties?.from_node_id && f?.properties?.to_node_id);

/** Centre of a polygon's outer ring (mean of its points; good enough for a marker). */
function centre(ring) {
  const pts = ring.slice(0, -1).length ? ring.slice(0, -1) : ring;
  const sum = pts.reduce(([x, y], [a, b]) => [x + a, y + b], [0, 0]);
  return [sum[0] / pts.length, sum[1] / pts.length].map(v => Math.round(v * 1e4) / 1e4);
}

/** Inner points of a line, thinned out to at most MAX_VIA. */
function bends(coords) {
  const inner = coords.slice(1, -1);
  if (inner.length <= MAX_VIA) return inner;
  const step = inner.length / MAX_VIA;
  return Array.from({ length: MAX_VIA }, (_, i) => inner[Math.floor(i * step)]);
}

/**
 * features: the website features to take over (places, routes, oil fields)
 * byId:     id → feature, to add the places at both ends of a route that is not in `features`
 * title:    project title
 * version:  data version for the refs (e.g. the datasets' last update)
 */
export function projectFromFeatures(features, { byId = () => null, title = 'From the map', version = today() } = {}) {
  const project = newProject(title);
  project.meta.basedOn = `The World's Resources map data (${version})`;
  const sources = new Map(); // url → source
  const nodes = new Map();
  const edges = [];

  const sourceOf = (p) => {
    const list = Array.isArray(p.sources) && p.sources.length ? p.sources : [p.source];
    const ids = [];
    for (const s of list) {
      const src = typeof s === 'string' ? { url: s } : s;
      if (!src?.url || !/^https?:\/\//.test(src.url)) continue;
      if (!sources.has(src.url)) {
        sources.set(src.url, {
          id: `s${sources.size + 1}`,
          title: src.name || src.title || src.url,
          url: src.url,
          ...(src.publisher ? { publisher: src.publisher } : {}),
          type: 'secondary',
          accessed: src.accessed || (src.year ? String(src.year) : today())
        });
      }
      ids.push(sources.get(src.url).id);
    }
    return ids;
  };
  const claimOf = (p) => {
    const sourceIds = sourceOf(p);
    return [{ confidence: sourceIds.length ? 'documented' : 'plausible', sourceIds, note: 'Taken over from the map of The World\'s Resources.' }];
  };
  const common = (p) => ({
    ...(p.resource ? { goods: [p.resource] } : {}),
    ...(p.summary ? { text: p.summary } : {}),
    ref: { dataset: 'twr', id: p.id, version },
    claims: claimOf(p)
  });

  const addNode = (f) => {
    const p = f?.properties;
    if (!p || nodes.has(p.id)) return;
    const g = f.geometry;
    const coord = g?.type === 'Point' ? g.coordinates : g?.type === 'Polygon' ? centre(g.coordinates[0]) : null;
    if (!coord) return;
    const type = NODE_TYPE[p.type] || p.type;
    nodes.set(p.id, {
      id: p.id,
      kind: p.type === 'import_hub' || p.type === 'transit_point' ? 'transfer' : 'site',
      type: PROJECT_NODE_TYPES.has(type) ? type : 'processing_hub',
      name: p.name || p.id,
      coord,
      ...(p.country && /^[A-Z]{2}$/.test(p.country) ? { country: p.country } : {}),
      ...common(p)
    });
  };

  for (const f of features) if (!isRoute(f)) addNode(f);
  for (const f of features) {
    if (!isRoute(f)) continue;
    const p = f.properties;
    addNode(byId(p.from_node_id));
    addNode(byId(p.to_node_id));
    if (!nodes.has(p.from_node_id) || !nodes.has(p.to_node_id) || p.from_node_id === p.to_node_id) continue;
    const lines = f.geometry?.type === 'MultiLineString' ? f.geometry.coordinates : [f.geometry?.coordinates || []];
    const longest = lines.reduce((a, b) => (b.length > a.length ? b : a), []);
    const mode = PROJECT_MODES.has(p.mode) ? p.mode : MODE_BY_TYPE[p.type] || 'mixed';
    edges.push({
      id: p.id,
      from: p.from_node_id,
      to: p.to_node_id,
      ...(longest.length > 2 ? { via: bends(longest) } : {}),
      mode,
      goods: p.resource ? [p.resource] : [],
      ...(p.summary ? { text: p.summary } : {}),
      ref: { dataset: 'twr', id: p.id, version },
      claims: claimOf(p)
    });
  }

  project.sources = [...sources.values()];
  project.nodes = [...nodes.values()];
  project.edges = edges;
  return project;
}

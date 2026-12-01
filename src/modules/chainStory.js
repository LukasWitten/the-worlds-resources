/**
 * Auto-story of a supply chain (stage C1): from the first sources to the place
 * the chain ends at, one step per place level with the routes that leave it,
 * then the whole chain. Titles and texts come from the data (names and
 * summaries of the places), the chain's title from the curated list
 * (src/lib/featured.js). Same scene format as storyScene.js.
 *
 * chain: supplyChain.getChain(id) → { upstream, selected, downstream }
 */

const isRoute = (f) => Boolean(f.properties?.from_node_id && f.properties?.to_node_id);

/** One element per line part; a MultiLineString becomes `id`, `id~1`, `id~2` … */
function lineParts(f) {
  const g = f.geometry;
  const parts = g.type === 'MultiLineString' ? g.coordinates : [g.coordinates];
  return parts.map((coords, i) => ({ id: i ? `${f.properties.id}~${i}` : f.properties.id, coords }));
}

/** [[w, s], [e, n]] around points, with a margin in degrees (at least a few degrees wide). */
function boundsOf(points, margin = 3) {
  const lons = points.map(p => p[0]);
  const lats = points.map(p => p[1]);
  return [
    [Math.min(...lons) - margin, Math.max(-80, Math.min(...lats) - margin)],
    [Math.max(...lons) + margin, Math.min(80, Math.max(...lats) + margin)]
  ];
}

const coordsOf = (el) => (el.kind === 'line' ? el.coords : [el.coords]);

/**
 * title:   curated title of the chain
 * colorOf: feature → colour (routes: getEdgeColor; places: colour of their good)
 */
export function chainScene(chain, { title = '', colorOf = () => '#e2e8f0', durationMs = 4500 } = {}) {
  if (!chain) return null;
  const levels = [...[...chain.upstream].reverse(), [chain.selected], ...chain.downstream];
  const elements = new Map();
  const idsOf = new Map(); // feature id → element ids
  for (const f of levels.flat()) {
    const p = f.properties;
    if (f.geometry?.type === 'Point') {
      elements.set(p.id, { kind: 'node', coords: f.geometry.coordinates, name: p.name || '', color: colorOf(f), hub: p.id === chain.selected.properties.id });
      idsOf.set(p.id, [p.id]);
    } else if (isRoute(f) && /LineString/.test(f.geometry?.type || '')) {
      const parts = lineParts(f);
      parts.forEach(({ id, coords }) => elements.set(id, { kind: 'line', coords, color: colorOf(f), width: 3, name: p.name || '', ends: [p.from_node_id, p.to_node_id] }));
      idsOf.set(p.id, parts.map(x => x.id));
    }
  }

  // Steps: a level of places together with the routes that leave them
  const steps = [];
  for (let i = 0; i < levels.length; i++) {
    const level = levels[i];
    if (level.every(isRoute)) {
      if (i === 0) steps.push({ features: [], routes: level });
      continue;
    }
    const routes = levels[i + 1]?.every(isRoute) ? levels[i + 1] : [];
    steps.push({ features: level.filter(f => idsOf.has(f.properties.id)), routes });
  }

  const storySteps = steps.map(({ features, routes }, n) => {
    const placeIds = features.map(f => f.properties.id);
    const routeIds = routes.flatMap(r => idsOf.get(r.properties.id) || []);
    const reveal = [...placeIds, ...routeIds];
    const names = features.map(f => f.properties.name).filter(Boolean);
    const first = features[0]?.properties || routes[0]?.properties || {};
    const points = reveal.flatMap(id => coordsOf(elements.get(id)));
    return {
      id: `level-${n + 1}`,
      title: names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ') || first.name || '',
      text: first.summary || '',
      camera: { bounds: boundsOf(points.length ? points : [chain.selected.geometry.coordinates]) },
      transition: 'fly',
      reveal,
      focus: placeIds.length ? placeIds : routeIds,
      durationMs
    };
  });
  const all = [...elements.values()].flatMap(coordsOf);
  storySteps.push({
    id: 'whole-chain',
    title: title || chain.selected.properties.name || '',
    text: `The whole chain: ${new Set(levels.flat().filter(f => f.geometry?.type === 'Point').map(f => f.properties.id)).size} places and ${levels.flat().filter(isRoute).length} routes.`,
    camera: { bounds: boundsOf(all, 5) },
    transition: 'fly',
    reveal: [],
    focus: [],
    durationMs
  });
  if (storySteps.length) storySteps[0].transition = 'cut';

  // Sources of the features a step shows, numbered once per scene
  const sources = new Map();
  for (const step of storySteps) {
    const ids = new Set();
    for (const id of step.reveal) {
      const fid = id.replace(/~\d+$/, '');
      const f = levels.flat().find(x => x.properties.id === fid);
      for (const s of sourceList(f)) {
        if (!sources.has(s.url)) sources.set(s.url, { id: s.url, url: s.url, publisher: s.publisher || hostOf(s.url), title: s.title || hostOf(s.url) });
        ids.add(s.url);
      }
    }
    step.sourceIds = [...ids].slice(0, 4);
  }

  return { story: { steps: storySteps }, elements, sources, meta: { title: title || chain.selected.properties.name, language: 'en' } };
}

/** Sources of a feature: the `sources` list (W5) or the single `source` ({ name, url } or a URL). */
function sourceList(f) {
  const p = f?.properties || {};
  const list = Array.isArray(p.sources) && p.sources.length ? p.sources : [p.source];
  return list
    .map(s => (typeof s === 'string' ? { url: s } : s))
    .filter(s => s?.url && /^https?:/.test(s.url))
    .map(s => ({ url: s.url, publisher: s.publisher || s.name, title: s.title || s.name }));
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * Static SVG maps for the entity pages, drawn at build time (no tiles, no JavaScript):
 * country outlines from src/data/world.json (Natural Earth, see
 * scripts/pipeline/build-world.js) and the features from the datasets.
 *
 * chainMap(id) shows one place or route with its whole supply chain; the feature
 * itself is highlighted and labelled.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadData } from './data.js';
import { getEdgeColor } from '../modules/colors.js';

export const MAP_SIZE = { w: 1000, h: 600 };

const C = { bg: '#0f172a', land: '#1e293b', border: '#334155', home: '#283548', text: '#f8fafc', accent: '#fbbf24' };
const FONT = "-apple-system, 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif";

let world;
const loadWorld = () => (world ??= JSON.parse(readFileSync(join(process.cwd(), 'src/data/world.json'), 'utf-8')).countries);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (n) => Math.round(n * 10) / 10;

const MAX_LAT = 85;
const mx = (lon) => (lon + 180) / 360;
const my = (lat) => {
  const s = Math.sin((Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};

/** All [lon, lat] positions of a GeoJSON geometry. */
function positions(geometry) {
  const { type, coordinates: c } = geometry || {};
  if (type === 'Point') return [c];
  if (type === 'LineString' || type === 'MultiPoint') return c;
  if (type === 'Polygon' || type === 'MultiLineString') return c.flat();
  if (type === 'MultiPolygon') return c.flat(2);
  return [];
}

/** Projection that fits the features into the image, with padding and a minimum extent. */
function fit(features, { w, h }, pad = 0.14) {
  const pts = features.flatMap(f => positions(f.geometry));
  let x0 = Math.min(...pts.map(p => mx(p[0]))), x1 = Math.max(...pts.map(p => mx(p[0])));
  let y0 = Math.min(...pts.map(p => my(p[1]))), y1 = Math.max(...pts.map(p => my(p[1])));
  // At least about 8° wide, so a single place still shows its surroundings.
  const minSpan = 8 / 360;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const sx = Math.max(x1 - x0, minSpan), sy = Math.max(y1 - y0, minSpan * h / w);
  const k = Math.min(w / (sx * (1 + 2 * pad)), h / (sy * (1 + 2 * pad)));
  return ([lon, lat]) => [w / 2 + (mx(lon) - cx) * k, h / 2 + (my(lat) - cy) * k];
}

function countriesSvg(project, { w, h }, home, tolerance = 1.2) {
  const out = [];
  for (const c of loadWorld()) {
    let d = '';
    for (const ring of c.rings) {
      let last = null, seg = '', n = 0;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const pt of ring) {
        const [x, y] = project(pt);
        if (last && Math.abs(x - last[0]) < tolerance && Math.abs(y - last[1]) < tolerance) continue;
        seg += `${n ? 'L' : 'M'}${Math.round(x)} ${Math.round(y)}`;
        last = [x, y]; n++;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      const outside = maxX < 0 || maxY < 0 || minX > w || minY > h;
      if (n > 2 && !outside && (maxX - minX > tolerance + 0.3 || maxY - minY > tolerance + 0.3)) d += seg + 'Z';
    }
    if (d) out.push(`<path d="${d}" fill="${home.has(c.iso2) ? C.home : C.land}"/>`);
  }
  return `<g stroke="${C.border}" stroke-width="0.7" stroke-linejoin="round">${out.join('')}</g>`;
}

const pathOf = (coords, project) => coords.map((p, i) => {
  const [x, y] = project(p);
  return `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`;
}).join('');

/**
 * SVG of the supply chain of one feature. alt text is returned alongside, so
 * the page can describe what the image shows.
 */
export function chainMap(id, { size = MAP_SIZE, extraLabels = [] } = {}) {
  const { supplyChain, goods } = loadData();
  const chain = supplyChain.getChain(id);
  if (!chain) return null;
  const features = supplyChain.features(chain);
  const selected = chain.selected;
  const project = fit(features, size);
  const home = new Set(features.map(f => f.properties.country).filter(Boolean));

  const areas = [], lines = [], dots = [];
  for (const f of features) {
    const p = f.properties;
    const isSelected = f === selected;
    const { type, coordinates } = f.geometry;
    const color = goods.get(p.resource)?.style?.color || '#94a3b8';
    if (type === 'Polygon') {
      areas.push(`<path d="${coordinates.map(r => pathOf(r, project) + 'Z').join('')}" fill="${color}" fill-opacity="${isSelected ? 0.45 : 0.25}" stroke="${isSelected ? C.accent : color}" stroke-width="${isSelected ? 2.5 : 1}"/>`);
    } else if (type === 'LineString') {
      const d = pathOf(coordinates, project);
      const routeColor = getEdgeColor(f);
      if (isSelected) lines.push(`<path d="${d}" fill="none" stroke="${C.accent}" stroke-opacity="0.35" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`);
      lines.push(`<path d="${d}" fill="none" stroke="${routeColor}" stroke-width="${isSelected ? 5 : 3}" stroke-opacity="${isSelected ? 1 : 0.8}" stroke-linecap="round" stroke-linejoin="round"${p.type === 'shipping_route' ? ' stroke-dasharray="1 7"' : ''}/>`);
    } else if (type === 'Point') {
      const [x, y] = project(coordinates);
      dots.push(`<circle cx="${r1(x)}" cy="${r1(y)}" r="${isSelected ? 8 : 5}" fill="${color}" stroke="${C.bg}" stroke-width="2"/>`);
    }
  }

  // Ring and label for the feature itself; `extraLabels` names further features
  // (e.g. the mines a curated chain starts at), drawn smaller and without a ring.
  const labelFor = (f, strong) => {
    const pts = positions(f.geometry).map(project);
    const [lx, ly] = f.geometry.type === 'LineString'
      ? pts[Math.floor(pts.length / 2)]
      : [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
    const name = f.properties.name.replace(/\s*\(.*\)$/, '');
    const fontSize = strong ? 22 : 17;
    const gap = strong ? 24 : 12;
    // Text to the right of the point unless it would run off the image (width estimated).
    const width = name.length * fontSize * 0.56;
    const right = lx + gap + width <= size.w - 12 || lx < size.w * 0.3;
    return (strong ? `<circle cx="${r1(lx)}" cy="${r1(ly)}" r="16" fill="none" stroke="${C.accent}" stroke-width="2.5"/>` : '')
      + `<text x="${r1(right ? lx + gap : lx - gap)}" y="${r1(ly + fontSize * 0.35)}" font-size="${fontSize}" font-weight="${strong ? 700 : 500}" fill="${strong ? C.text : '#cbd5e1'}" text-anchor="${right ? 'start' : 'end'}" stroke="${C.bg}" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${esc(name)}</text>`;
  };
  const extra = extraLabels.map(x => features.find(f => f.properties.id === x)).filter(f => f && f !== selected);
  const label = [...extra.map(f => labelFor(f, false)), labelFor(selected, true)].join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.w}" height="${size.h}" viewBox="0 0 ${size.w} ${size.h}" font-family="${FONT}">
<rect width="100%" height="100%" fill="${C.bg}"/>
${countriesSvg(project, size, home)}
<g>${areas.join('')}</g>
<g>${lines.join('')}</g>
<g>${dots.join('')}</g>
${label}
</svg>
`;
  return { svg, steps: supplyChain.steps(chain), countries: supplyChain.countries(chain) };
}

let anchorCache;
const countryAnchors = () => (anchorCache ??= JSON.parse(readFileSync(join(process.cwd(), 'public/data/reference/countries.json'), 'utf-8')).countries);

/**
 * World map with trade flows as arcs between countries (label points of
 * public/data/reference/countries.json), width by value. flows: [{ from, to, value, color }].
 * `infra` draws curated features underneath; `focus` (an ISO code) gets a ring.
 * Flows more than 160° of longitude apart are drawn across the Pacific (e.g. Chile → China);
 * up to that they stay on the map (Brazil → China ships really go round the Cape).
 */
function arcsMap(flows, { infra = [], focus = null, size = MAP_SIZE } = {}) {
  const anchors = countryAnchors();
  // The whole world from edge to edge, so arcs across the date line can wrap around.
  const frame = [{ geometry: { type: 'MultiPoint', coordinates: [[-180, -55], [180, 75]] } }];
  const project = fit(frame, size, 0);
  const worldWidth = project([180, 0])[0] - project([-180, 0])[0];
  const home = new Set(focus ? [focus] : []);

  const under = [];
  for (const f of infra) {
    const { type, coordinates } = f.geometry;
    const color = loadData().goods.color(f.properties.resource);
    if (type === 'LineString') under.push(`<path d="${pathOf(coordinates, project)}" fill="none" stroke="${getEdgeColor(f)}" stroke-width="1.5" stroke-opacity="0.45" stroke-linecap="round"/>`);
    else if (type === 'Point') { const [x, y] = project(coordinates); under.push(`<circle cx="${r1(x)}" cy="${r1(y)}" r="2.5" fill="${color}" fill-opacity="0.6"/>`); }
  }

  const usable = flows.filter(f => f.from !== f.to && anchors[f.from]?.anchor && anchors[f.to]?.anchor);
  const max = Math.max(1, ...usable.map(f => f.value));
  const arcs = [], dots = new Map();
  const WRAP = 160;
  for (const { from, to, value, color, opacity = 0.7 } of [...usable].sort((a, b) => (a.opacity ?? 0.7) - (b.opacity ?? 0.7) || a.value - b.value)) {
    const a = anchors[from].anchor, b = anchors[to].anchor;
    const d = b[0] - a[0];
    const shift = d > WRAP ? -360 : d < -WRAP ? 360 : 0;
    const [x1, y1] = project(a), [x2, y2] = project([b[0] + shift, b[1]]);
    // Bend each arc a little to one side of its direction.
    const dx = x2 - x1, dy = y2 - y1;
    const cx = (x1 + x2) / 2 - dy * 0.18, cy = (y1 + y2) / 2 + dx * 0.18;
    const w = 1.2 + 9 * Math.sqrt(value / max);
    const arc = (offset) => `<path d="M${r1(x1 + offset)} ${r1(y1)}Q${r1(cx + offset)} ${r1(cy)} ${r1(x2 + offset)} ${r1(y2)}" fill="none" stroke="${color}" stroke-width="${r1(w)}" stroke-opacity="${opacity}" stroke-linecap="round"/>`;
    arcs.push(arc(0));
    // The part that leaves one edge comes back in at the other.
    if (shift) arcs.push(arc(shift > 0 ? -worldWidth : worldWidth));
    if (!focus) home.add(from);
    dots.set(from, { at: project(a), exporter: true, color });
    if (!dots.get(to)?.exporter) dots.set(to, { at: project(b), exporter: false, color });
  }
  const points = [...dots.entries()].map(([code, { at: [x, y], exporter, color }]) => code === focus
    ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="7" fill="${C.accent}" stroke="${C.bg}" stroke-width="2"/><circle cx="${r1(x)}" cy="${r1(y)}" r="14" fill="none" stroke="${C.accent}" stroke-width="2"/>`
    : exporter
      ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="4.5" fill="${color}" stroke="${C.bg}" stroke-width="1.5"/>`
      : `<circle cx="${r1(x)}" cy="${r1(y)}" r="3.5" fill="${C.bg}" stroke="${color}" stroke-width="1.5"/>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.w}" height="${size.h}" viewBox="0 0 ${size.w} ${size.h}" font-family="${FONT}">
<rect width="100%" height="100%" fill="${C.bg}"/>
${countriesSvg(project, size, home, 2.2)}
<g>${under.join('')}</g>
<g>${arcs.join('')}</g>
<g>${points.join('')}</g>
</svg>
`;
}

/** World map of one good's trade: its 30 largest flows (CEPII BACI) over its curated infrastructure. */
export function flowMap(good, { year = 2024, top = 30 } = {}) {
  const { dataService, goods } = loadData();
  const data = JSON.parse(readFileSync(join(process.cwd(), `public/data/trade/${year}/by-good/${good}.json`), 'utf-8'));
  const color = goods.color(good);
  const anchors = countryAnchors();
  const flows = data.rows
    .filter(([from, to]) => from !== 'ZZ' && to !== 'ZZ' && anchors[from]?.anchor && anchors[to]?.anchor)
    .slice(0, top)
    .map(([from, to, value]) => ({ from, to, value, color }));
  return arcsMap(flows, { infra: dataService.getAllFeatures().filter(f => f.properties.resource === good) });
}

/**
 * World map of one country's resource trade: for each good, its largest suppliers
 * (arcs into the country) and buyers (arcs out of it), coloured by good.
 */
export function countryFlowMap(code, profile, { perGood = 4, top = 40 } = {}) {
  const { goods } = loadData();
  const flows = [];
  for (const [list, inbound] of [[profile.imports || [], true], [profile.exports || [], false]]) {
    for (const r of list) {
      for (const [partner, value] of r.partners.filter(([c]) => c !== 'ZZ').slice(0, perGood)) {
        flows.push(inbound ? { from: partner, to: code, value, color: goods.color(r.good) } : { from: code, to: partner, value, color: goods.color(r.good) });
      }
    }
  }
  return arcsMap(flows.sort((a, b) => b.value - a.value).slice(0, top), { focus: code });
}

/**
 * Map of one trade route: the flow itself, the destination's other suppliers of
 * that good faintly for context, and the curated corridor (if any) underneath.
 */
export function routeMap(route, suppliers, corridorIds = []) {
  const { goods, dataService } = loadData();
  const color = goods.color(route.good);
  const flows = [
    ...suppliers.filter(s => s.code !== route.from).map(s => ({ from: s.code, to: route.to, value: s.value, color, opacity: 0.22 })),
    { from: route.from, to: route.to, value: route.value, color, opacity: 0.95 }
  ];
  const infra = corridorIds.map(id => dataService.getFeatureById(id)).filter(Boolean);
  return arcsMap(flows, { infra, focus: route.to });
}

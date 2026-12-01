/**
 * Story scenes (stage C1): the things a story can show, and what they look
 * like at one moment of the story.
 *
 * A scene is { story, elements, sources, meta }:
 *   story     the step list (project-1.schema.json, src/modules/story.js)
 *   elements  Map id → { kind: 'node' | 'line' | 'waypoint', coords, color, width, name, ends }
 *             ends: ids of a line's start and end node (a focused node also highlights its lines;
 *             lines without ends are only bright when the step focuses them)
 *   sources   Map id → { title, publisher, url }
 *   meta      title, subtitle, language, dataYear … of the project file
 *
 * projectScene() builds a scene from a project file (*.twr.json); the export and
 * import views build theirs from the trade data (tradeView.js). frameFeatures()
 * turns a scene and a frame of frameAt() into GeoJSON for the map and the image
 * export. Both are pure: the same story and time always give the same picture (W7).
 */

import { arcWidth } from './mapStyle.js';

const NEUTRAL = '#e2e8f0';
/** Opacity of elements outside the focus of a step. */
export const DIMMED = 0.28;

/**
 * Scene of a project file.
 * colorOf: good id → colour (goods catalogue)
 */
export function projectScene(project, colorOf = () => NEUTRAL) {
  const nodes = new Map((project.nodes || []).map(n => [n.id, n]));
  const elements = new Map();
  for (const n of nodes.values()) {
    if (!Array.isArray(n.coord)) continue;
    elements.set(n.id, {
      kind: n.kind === 'waypoint' ? 'waypoint' : 'node',
      coords: n.coord,
      name: n.name || '',
      // Supplier countries in the colour of their good; ports and the destination stay neutral
      color: n.kind === 'site' && n.goods?.length === 1 ? colorOf(n.goods[0]) : NEUTRAL,
      hub: n.kind !== 'site' || (n.goods?.length || 0) > 1
    });
  }
  for (const e of project.edges || []) {
    const from = nodes.get(e.from)?.coord;
    const to = nodes.get(e.to)?.coord;
    if (!from || !to) continue;
    const via = (e.via || []).map(v => (typeof v === 'string' ? nodes.get(v)?.coord : v)).filter(Array.isArray);
    elements.set(e.id, {
      kind: 'line',
      coords: [from, ...via, to],
      color: colorOf(e.goods?.[0]),
      width: e.qty?.share != null ? Math.min(6, 0.6 * arcWidth(e.qty.share)) + 1 : 2,
      name: e.text || '',
      ends: [e.from, e.to]
    });
  }
  return {
    story: project.story || { steps: [] },
    elements,
    sources: new Map((project.sources || []).map(s => [s.id, s])),
    meta: project.meta || {}
  };
}

/** The first share k (0–1) of a line, measured along its length. */
export function sliceLine(coords, k) {
  if (k >= 1 || coords.length < 2) return coords;
  const lengths = [];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    const d = Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]);
    lengths.push(d);
    total += d;
  }
  let left = Math.max(0, k) * total;
  const out = [coords[0]];
  for (let i = 1; i < coords.length; i++) {
    const d = lengths[i - 1];
    if (left >= d) {
      out.push(coords[i]);
      left -= d;
      if (left <= 0) break;
      continue;
    }
    const f = d ? left / d : 0;
    const [x0, y0] = coords[i - 1];
    out.push([x0 + (coords[i][0] - x0) * f, y0 + (coords[i][1] - y0) * f]);
    break;
  }
  // A line needs two points, even at the very start of its growth
  return out.length > 1 ? out : [coords[0], coords[0]];
}

/** Is an element in the focus of the step (or does nothing have focus)? */
function inFocus(id, el, focus) {
  if (!focus.size) return true;
  return focus.has(id) || Boolean(el.ends?.some(end => focus.has(end)));
}

/**
 * GeoJSON of one frame (frameAt(scene.story, t)):
 *   lines    kind 'line',  _color, _width, _opacity (grown to their share of visibility)
 *   nodes    kind 'node',  _color, _radius, _opacity, name, _focus, _hub
 *   focused waypoints (a strait, a cape): kind 'waypoint' with a ring and a name
 * Lines first, so places are drawn on top.
 */
export function frameFeatures(scene, frame) {
  const lines = [];
  const points = [];
  if (!frame) return { type: 'FeatureCollection', features: [] };
  for (const [id, v] of frame.visible) {
    const el = scene.elements.get(id);
    if (!el || v <= 0) continue;
    const focused = inFocus(id, el, frame.focus);
    const opacity = focused ? 1 : DIMMED;
    if (el.kind === 'line') {
      lines.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: sliceLine(el.coords, v) },
        properties: { id, kind: 'line', _color: el.color, _width: el.width, _opacity: opacity * 0.9 }
      });
    } else if (el.kind === 'area') {
      lines.unshift({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: el.coords },
        properties: { id, kind: 'area', _color: el.color, _opacity: opacity * v }
      });
    } else if (el.kind === 'node') {
      points.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: el.coords },
        properties: {
          id, kind: 'node', name: el.name, _color: el.color, _hub: Boolean(el.hub),
          _radius: (el.hub ? 6 : 5) * (0.4 + 0.6 * v) + (frame.focus.has(id) ? 2 : 0),
          _opacity: opacity * v * (el.dim ? DIMMED : 1), _focus: frame.focus.has(id)
        }
      });
    }
  }
  // Waypoints appear only when a step points at them
  for (const id of frame.focus) {
    const el = scene.elements.get(id);
    if (el?.kind !== 'waypoint') continue;
    points.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: el.coords },
      properties: { id, kind: 'waypoint', name: el.name, _color: '#fbbf24', _radius: 10, _opacity: Math.min(1, frame.progress / 0.2), _focus: true }
    });
  }
  return { type: 'FeatureCollection', features: [...lines, ...points] };
}

/**
 * Scene of one picture (the current map view as an image): a single step that
 * shows all elements, with a camera and the texts of the picture.
 * elements: Map id → element (as above); camera: { bounds }
 */
export function snapshotScene({ elements, camera, title, text = '', credits = '', sources = new Map(), meta = {} }) {
  return {
    story: { steps: [{ id: 'view', title, text, camera, transition: 'cut', reveal: [...elements.keys()], focus: [], sourceIds: [...sources.keys()] }] },
    elements,
    sources,
    credits,
    meta: { title, language: 'en', ...meta }
  };
}

/** [[w, s], [e, n]] around everything a story shows (fallback camera for steps without one). */
export function sceneBounds(scene) {
  const coords = [...scene.elements.values()].filter(el => el.kind !== 'waypoint')
    .flatMap(el => (el.kind === 'line' ? el.coords : el.kind === 'area' ? el.coords[0] : [el.coords]));
  if (!coords.length) return [[-170, -60], [180, 75]];
  const lons = coords.map(c => c[0]);
  const lats = coords.map(c => c[1]);
  return [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]];
}

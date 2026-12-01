/**
 * Entry point of the editor page (/editor, stage C2.1, docs/c2-editor-plan.md).
 *
 * Draw places, waypoints and routes on the map, edit their fields, undo and
 * redo, keep the work in this browser (autosave) and save or open it as a
 * project file (*.twr.json). The map draws the project with the same layers
 * and scene functions as the story player and the image export
 * (storyLayers.js, storyScene.js), so what you draw is what a story will show.
 */

import maplibregl from './modules/maplibre.js';
import { basemap } from './modules/basemap.js';
import { goods } from './modules/goods.js';
import { GOODS_PATH } from './modules/datasets.js';
import { escapeHtml as e } from './modules/html.js';
import { addStoryLayers, STORY_SOURCE } from './modules/storyLayers.js';
import { projectScene, frameFeatures } from './modules/storyScene.js';
import { checkProject } from './modules/projectCheck.js';
import {
  newProject, readProject, addNode, addEdge, updateElement, moveNode, deleteElement,
  History, fileName, NODE_TYPES, MODES, roundCoord
} from './modules/editor/project.js';

const STORAGE_KEY = 'twr-editor:project';
const COUNTRIES_PATH = '/data/reference/countries.json';
const EXAMPLE_PATH = '/data/templates/project.example.twr.json';

const HINTS = {
  select: 'Click a place or route to edit it. Drag a place to move it.',
  place: 'Click on the map to add a place.',
  waypoint: 'Click on the map to add a waypoint (an invisible point routes can share, e.g. a strait).',
  route: 'Click the place where the route starts.',
  routeOn: 'Click on the map for bends, on a waypoint to pass through it, on a place to finish. Esc cancels.'
};

const state = {
  history: null,
  mode: 'select',
  selected: null,
  route: null, // { from, via: [] } while drawing a route
  countries: {},
  goodIds: new Set()
};

const $ = (sel) => document.querySelector(sel);
let map;

// ---------------------------------------------------------------- storage

function loadStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? readProject(JSON.parse(raw)).project || null : null;
  } catch {
    return null;
  }
}

let saveTimer = null;
function autosave(project) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      status('Saved in this browser. Use “Save file” to keep a copy.');
    } catch {
      status('Could not save in this browser (storage full or blocked). Save the file instead.');
    }
  }, 400);
}

function status(text) {
  const el = $('#editor-status');
  if (el) el.textContent = text;
}

// ---------------------------------------------------------------- project changes

const project = () => state.history.present;

/** Apply a change: a new undo step, redraw, autosave. */
function commit(next, { select } = {}) {
  if (!next || next === project()) return;
  state.history.push(next);
  if (select !== undefined) state.selected = select;
  refresh();
}

function refresh() {
  const p = project();
  if (state.selected && ![...p.nodes, ...p.edges].some(x => x.id === state.selected)) state.selected = null;
  draw();
  renderPanel();
  syncToolbar();
  autosave(p);
}

function replaceProject(next, message) {
  state.history = new History(next);
  state.selected = null;
  state.route = null;
  setMode('select');
  refresh();
  if (message) status(message);
  fitProject();
}

// ---------------------------------------------------------------- map

function initMap() {
  map = new maplibregl.Map({
    container: 'editor-map',
    style: {
      version: 8,
      sources: { basemap: { type: 'raster', tiles: basemap.tiles(), tileSize: 256, maxzoom: basemap.maxZoom() } },
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': '#070a12' } },
        { id: 'basemap', type: 'raster', source: 'basemap' }
      ]
    },
    center: [10, 30],
    zoom: 1.3,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    doubleClickZoom: false
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  $('#editor-attribution').innerHTML = basemap.attributionHtml();
  if (import.meta.env.DEV) window.__twrEditorMap = map;

  return new Promise(resolve => map.once('load', () => {
    addStoryLayers(map);
    // Wide invisible lines and the preview of a route being drawn
    map.addLayer({ id: 'editor-hit', type: 'line', source: STORY_SOURCE, filter: ['==', ['get', 'kind'], 'line'], paint: { 'line-color': '#000', 'line-width': 14, 'line-opacity': 0 } }, 'story-waypoints');
    map.addSource('editor-draft', { type: 'geojson', data: empty() });
    map.addLayer({ id: 'editor-draft', type: 'line', source: 'editor-draft', paint: { 'line-color': '#fbbf24', 'line-width': 2, 'line-dasharray': [2, 2] } });
    bindMapEvents();
    resolve();
  }));
}

const empty = () => ({ type: 'FeatureCollection', features: [] });

/** Everything in the project, the selected element in focus; waypoints always visible as rings. */
function draw() {
  if (!map?.getSource(STORY_SOURCE)) return;
  const p = project();
  const scene = projectScene(p, (good) => goods.color(good));
  const visible = new Map([...scene.elements.keys()].filter(id => scene.elements.get(id).kind !== 'waypoint').map(id => [id, 1]));
  const focus = new Set(state.selected ? [state.selected] : []);
  const fc = frameFeatures(scene, { visible, focus, progress: 1 });
  for (const n of p.nodes.filter(n => n.kind === 'waypoint')) {
    if (focus.has(n.id)) continue;
    fc.features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: n.coord }, properties: { id: n.id, kind: 'waypoint', name: '', _color: '#94a3b8', _radius: 5, _opacity: 0.8 } });
  }
  // A selected route is highlighted in yellow on top
  if (state.selected && scene.elements.get(state.selected)?.kind === 'line') {
    const line = fc.features.find(f => f.properties.id === state.selected);
    if (line) line.properties = { ...line.properties, _width: line.properties._width + 2, _opacity: 1 };
  }
  map.getSource(STORY_SOURCE).setData(fc);
  drawLabels(fc.features.filter(f => f.properties.kind === 'node' || (f.properties.kind === 'waypoint' && f.properties.name)));
}

const labels = new Map();
function drawLabels(points) {
  const keep = new Set();
  for (const f of points) {
    const p = f.properties;
    keep.add(p.id);
    let label = labels.get(p.id);
    if (!label) {
      const element = document.createElement('div');
      element.className = 'story-label';
      label = { element, marker: new maplibregl.Marker({ element, anchor: 'left', offset: [9, 0] }).setLngLat(f.geometry.coordinates).addTo(map) };
      labels.set(p.id, label);
    }
    label.marker.setLngLat(f.geometry.coordinates);
    label.element.textContent = p.name;
    label.element.style.opacity = String(Math.max(0.35, p._opacity));
    label.element.classList.toggle('is-focus', Boolean(p._focus));
  }
  for (const [id, { marker }] of labels) {
    if (keep.has(id)) continue;
    marker.remove();
    labels.delete(id);
  }
}

/** The node or route under a point: places and waypoints first, then routes. */
function hit(point) {
  const box = [[point.x - 10, point.y - 10], [point.x + 10, point.y + 10]];
  const f = map.queryRenderedFeatures(box, { layers: ['story-nodes', 'story-waypoints'] })[0]
    || map.queryRenderedFeatures(box, { layers: ['editor-hit'] })[0];
  return f?.properties.id || null;
}

const nodeById = (id) => project().nodes.find(n => n.id === id);

function bindMapEvents() {
  let drag = null;

  map.on('mousedown', (ev) => {
    if (state.mode !== 'select' || ev.originalEvent.button !== 0) return;
    const id = hit(ev.point);
    const node = id && nodeById(id);
    if (!node) return;
    ev.preventDefault();
    map.dragPan.disable();
    drag = { id, start: project(), moved: false };
    state.selected = id;
  });
  map.on('mousemove', (ev) => {
    if (drag) {
      drag.moved = true;
      state.history.replace(moveNode(project(), drag.id, [ev.lngLat.lng, ev.lngLat.lat]));
      draw();
      return;
    }
    if (state.route) drawDraft([ev.lngLat.lng, ev.lngLat.lat]);
    map.getCanvas().style.cursor = state.mode === 'select' ? (hit(ev.point) ? 'pointer' : '') : 'crosshair';
  });
  map.on('mouseup', () => {
    if (!drag) return;
    map.dragPan.enable();
    const { start, moved, id } = drag;
    drag = null;
    if (moved) {
      // One undo step for the whole drag
      const end = project();
      state.history.replace(start);
      commit(end, { select: id });
    } else {
      refresh();
    }
  });

  map.on('click', (ev) => {
    const coord = roundCoord([ev.lngLat.lng, ev.lngLat.lat]);
    const id = hit(ev.point);
    if (state.mode === 'select') {
      state.selected = id;
      draw();
      renderPanel();
    } else if (state.mode === 'place') {
      const { project: next, id: newId } = addNode(project(), coord);
      commit(next, { select: newId });
      setMode('select');
      $('#editor-panel input[name="name"]')?.select();
    } else if (state.mode === 'waypoint') {
      const { project: next, id: newId } = addNode(project(), coord, { kind: 'waypoint' });
      commit(next, { select: newId });
    } else if (state.mode === 'route') {
      routeClick(id, coord);
    }
  });
}

/** Route tool: start at a place, bends and waypoints in between, finish at another place. */
function routeClick(id, coord) {
  const node = id && nodeById(id);
  if (!state.route) {
    if (!node || node.kind === 'waypoint') return status('A route starts at a place, not on the empty map or a waypoint.');
    state.route = { from: node.id, via: [] };
    hint(HINTS.routeOn);
    return;
  }
  if (node && node.kind === 'waypoint') {
    state.route.via.push(node.id);
  } else if (node && node.id !== state.route.from) {
    const from = nodeById(state.route.from);
    const { project: next, id: newId } = addEdge(project(), state.route.from, node.id, {
      via: state.route.via,
      // A route carries what its start place has, until the user says otherwise
      goods: from?.goods?.slice(0, 1) || []
    });
    state.route = null;
    drawDraft(null);
    commit(next, { select: newId });
    setMode('select');
  } else if (!node) {
    state.route.via.push(coord);
  }
}

function drawDraft(mouse) {
  const src = map.getSource('editor-draft');
  if (!src) return;
  if (!state.route || !mouse) return src.setData(empty());
  const at = (v) => (typeof v === 'string' ? nodeById(v)?.coord : v);
  const coords = [at(state.route.from), ...state.route.via.map(at), mouse].filter(Boolean);
  src.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: {} }] });
}

function fitProject() {
  const coords = project().nodes.map(n => n.coord);
  if (!map || !coords.length) return;
  const lons = coords.map(c => c[0]);
  const lats = coords.map(c => c[1]);
  map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: 60, maxZoom: 6, duration: 0 });
}

// ---------------------------------------------------------------- toolbar and keys

function hint(text) {
  $('#editor-hint').textContent = text;
}

function setMode(mode) {
  state.mode = mode;
  if (mode !== 'route') {
    state.route = null;
    drawDraft(null);
  }
  hint(HINTS[mode]);
  syncToolbar();
}

function syncToolbar() {
  document.querySelectorAll('[data-mode]').forEach(b => {
    const on = b.dataset.mode === state.mode;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  if (state.history) {
    $('[data-action="undo"]').disabled = !state.history.canUndo;
    $('[data-action="redo"]').disabled = !state.history.canRedo;
  }
}

function saveFile() {
  const p = project();
  const blob = new Blob([JSON.stringify(p, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName(p);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  status(`Saved ${a.download}`);
}

async function openFile(file) {
  try {
    const { project: p, error } = readProject(JSON.parse(await file.text()));
    if (error) return status(error);
    replaceProject(p, `Opened ${file.name}`);
  } catch {
    status('The file could not be read as JSON.');
  }
}

async function openExample() {
  try {
    const res = await fetch(EXAMPLE_PATH);
    const { project: p, error } = readProject(await res.json());
    if (error) return status(error);
    replaceProject(p, 'Opened the example project (invented example data).');
  } catch {
    status('The example could not be loaded.');
  }
}

function bindToolbar() {
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  const actions = {
    new: () => {
      if (project().nodes.length && !confirm('Start a new project? The current one is replaced in this browser (save it as a file first if you want to keep it).')) return;
      replaceProject(newProject(), 'New project');
    },
    open: () => $('#editor-file').click(),
    example: () => {
      if (project().nodes.length && !confirm('Open the example? The current project is replaced in this browser.')) return;
      openExample();
    },
    save: saveFile,
    undo: () => { state.history.undo(); refresh(); },
    redo: () => { state.history.redo(); refresh(); }
  };
  document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => actions[b.dataset.action]?.()));
  $('#editor-file').addEventListener('change', (ev) => {
    const file = ev.target.files?.[0];
    if (file) openFile(file);
    ev.target.value = '';
  });

  document.addEventListener('keydown', (ev) => {
    const tag = ev.target?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    const mod = ev.metaKey || ev.ctrlKey;
    if (mod && ev.key.toLowerCase() === 'z' && !typing) {
      ev.preventDefault();
      (ev.shiftKey ? actions.redo : actions.undo)();
    } else if (mod && ev.key.toLowerCase() === 'y' && !typing) {
      ev.preventDefault();
      actions.redo();
    } else if (mod && ev.key.toLowerCase() === 's') {
      ev.preventDefault();
      saveFile();
    } else if (typing || mod) {
      return;
    } else if (ev.key === 'Escape') {
      setMode('select');
    } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && state.selected) {
      commit(deleteElement(project(), state.selected), { select: null });
    } else if (ev.key === 'v') setMode('select');
    else if (ev.key === 'p') setMode('place');
    else if (ev.key === 'r') setMode('route');
    else if (ev.key === 'w') setMode('waypoint');
  });
}

// ---------------------------------------------------------------- panel

const field = (label, html, hintText = '') => `
  <label class="block mb-3">
    <span class="block text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-1">${label}</span>
    ${html}
    ${hintText ? `<span class="block text-[11px] text-slate-500 mt-1">${hintText}</span>` : ''}
  </label>`;
const input = (name, value, attrs = '') => `<input name="${name}" value="${e(value ?? '')}" ${attrs} class="editor-input">`;
const select = (name, value, options) => `<select name="${name}" class="editor-input">${Object.entries(options).map(([v, l]) => `<option value="${e(v)}"${v === value ? ' selected' : ''}>${e(l)}</option>`).join('')}</select>`;

function renderPanel() {
  const panel = $('#editor-panel');
  const p = project();
  const el = [...p.nodes, ...p.edges].find(x => x.id === state.selected);
  const issues = checkProject(p, { goodIds: state.goodIds, countryCodes: new Set(Object.keys(state.countries)) });
  panel.innerHTML = `
    ${el ? elementForm(el) : projectForm(p)}
    <h2 class="text-xs uppercase tracking-wider font-semibold text-slate-400 mt-6 mb-2">Checks</h2>
    ${issues.length
      ? `<ul class="space-y-1 text-xs">${issues.slice(0, 30).map(x => `<li><button type="button" class="text-left text-rose-300 hover:text-rose-200" ${x.id ? `data-select="${e(x.id)}"` : ''}>⚠ ${e(x.msg)}</button></li>`).join('')}</ul>`
      : '<p class="text-xs text-emerald-300">✓ No problems found.</p>'}
    <datalist id="editor-goods">${goods.ids().map(id => `<option value="${e(id)}">${e(goods.label(id))}</option>`).join('')}</datalist>
    <datalist id="editor-countries">${Object.entries(state.countries).map(([code, c]) => `<option value="${e(code)}">${e(c.name)}</option>`).join('')}</datalist>`;
  bindPanel(panel, el);
}

function projectForm(p) {
  const places = p.nodes.filter(n => n.kind !== 'waypoint').length;
  const waypoints = p.nodes.length - places;
  return `
    <h2 class="text-base font-bold text-white mb-3">Project</h2>
    ${field('Title', input('title', p.meta.title))}
    ${field('Subtitle', input('subtitle', p.meta.subtitle || ''))}
    ${field('Author (optional)', input('author', p.meta.author || ''))}
    <p class="text-xs text-slate-400">${places} places · ${p.edges.length} routes · ${waypoints} waypoints</p>
    <p class="text-xs text-slate-500 mt-3 leading-relaxed">Your project is kept in this browser only. Save it as a file to keep it safe or to share it; the file format is open (<a class="underline" href="/data/schemas/project-1.schema.json">schema</a>).</p>
    ${p.meta.example ? '<p class="text-xs text-amber-300 mt-3">This is example data. It does not describe any real company or supply chain.</p>' : ''}`;
}

function elementForm(el) {
  const p = project();
  const isEdge = 'from' in el;
  const name = (id) => nodeById(id)?.name || id;
  const del = `<button type="button" data-delete class="mt-2 text-xs text-rose-300 hover:text-rose-200">Delete ${isEdge ? 'route' : el.kind === 'waypoint' ? 'waypoint' : 'place'}</button>`;
  const back = '<button type="button" data-select="" class="text-xs text-slate-400 hover:text-white mb-3">← Project</button>';
  if (isEdge) {
    return `${back}
      <h2 class="text-base font-bold text-white mb-1">Route</h2>
      <p class="text-xs text-slate-400 mb-3">${e(name(el.from))} → ${e(name(el.to))}${el.via?.length ? ` · ${el.via.length} bend${el.via.length > 1 ? 's' : ''} or waypoints` : ''}</p>
      ${field('Transport', select('mode', el.mode || 'road', MODES))}
      ${field('Goods', input('goods', (el.goods || []).join(', '), 'list="editor-goods"'), 'Ids from the goods catalogue, separated by commas (e.g. crude_oil, lithium).')}
      ${field('Note', `<textarea name="text" rows="3" class="editor-input">${e(el.text || '')}</textarea>`)}
      <p class="text-[11px] text-slate-500">Id: ${e(el.id)}</p>${del}`;
  }
  if (el.kind === 'waypoint') {
    return `${back}
      <h2 class="text-base font-bold text-white mb-1">Waypoint</h2>
      <p class="text-xs text-slate-400 mb-3">An invisible point that routes can pass through and share, e.g. a strait or a canal. Draw a route and click it on the way.</p>
      ${field('Name (optional)', input('name', el.name || ''))}
      <p class="text-[11px] text-slate-500">${el.coord.join(', ')} · id ${e(el.id)}</p>${del}`;
  }
  const routes = p.edges.filter(x => x.from === el.id || x.to === el.id).length;
  return `${back}
    <h2 class="text-base font-bold text-white mb-3">Place</h2>
    ${field('Name', input('name', el.name || ''))}
    ${field('Kind', select('kind', el.kind, { site: 'Place (where something happens)', transfer: 'Transfer point (port, hub)' }))}
    ${field('Type', select('type', el.type || 'processing_hub', NODE_TYPES))}
    ${field('Country', input('country', el.country || '', 'list="editor-countries" maxlength="2" autocapitalize="characters"'), 'Two-letter code, e.g. DE, CL.')}
    ${field('Goods', input('goods', (el.goods || []).join(', '), 'list="editor-goods"'), 'What is produced, handled or used here: ids from the goods catalogue.')}
    ${field('Description', `<textarea name="text" rows="3" class="editor-input">${e(el.text || '')}</textarea>`)}
    <p class="text-[11px] text-slate-500">${el.coord.join(', ')} · ${routes} route${routes === 1 ? '' : 's'} · id ${e(el.id)}</p>${del}`;
}

const list = (v) => v.split(',').map(s => s.trim()).filter(Boolean);

function bindPanel(panel, el) {
  panel.querySelectorAll('[data-select]').forEach(b => b.addEventListener('click', () => {
    state.selected = b.dataset.select || null;
    draw();
    renderPanel();
  }));
  panel.querySelector('[data-delete]')?.addEventListener('click', () => commit(deleteElement(project(), el.id), { select: null }));
  // Fields: one undo step per change (on blur or Enter), not per key
  panel.querySelectorAll('input[name], select[name], textarea[name]').forEach(input => {
    input.addEventListener('change', () => {
      const v = input.value.trim();
      const key = input.name;
      if (!el) {
        const meta = { ...project().meta, [key]: v || undefined };
        if (key === 'title' && !v) meta.title = 'Untitled project';
        for (const k of Object.keys(meta)) if (meta[k] === undefined) delete meta[k];
        return commit({ ...project(), meta });
      }
      let value = v || undefined;
      if (key === 'goods') value = list(v);
      if (key === 'country') value = v ? v.toUpperCase() : undefined;
      if (key === 'name' && !v && el.kind !== 'waypoint') value = el.name;
      commit(updateElement(project(), el.id, { [key]: value }), { select: el.id });
    });
  });
}

// ---------------------------------------------------------------- start

async function start() {
  const [, ref] = await Promise.all([
    goods.load(GOODS_PATH),
    fetch(COUNTRIES_PATH).then(r => (r.ok ? r.json() : { countries: {} })).catch(() => ({ countries: {} }))
  ]);
  state.countries = ref.countries || {};
  state.goodIds = new Set(goods.ids());
  const stored = loadStored();
  state.history = new History(stored || newProject());
  bindToolbar();
  await initMap();
  setMode('select');
  refresh();
  if (stored) {
    fitProject();
    status('Restored your project from this browser.');
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();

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
import { addStoryLayers, jumpToCamera, STORY_SOURCE } from './modules/storyLayers.js';
import { storyPlayer } from './modules/storyPlayer.js';
import { projectScene, frameFeatures } from './modules/storyScene.js';
import { checkProject } from './modules/projectCheck.js';
import {
  newProject, readProject, addNode, addEdge, updateElement, moveNode, deleteElement,
  History, fileName, NODE_TYPES, MODES, roundCoord,
  STAGES, addGood, updateGood, deleteGood, goodUsage, setProcess, goodColor, goodLabel,
  SOURCE_TYPES, CONFIDENCE, addSource, updateSource, deleteSource, sourceUsage, setMainClaim, mainClaim, unsupported,
  addStep, updateStep, moveStep, deleteStep, unrevealed, EDITOR_IMPORT_KEY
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
  goodIds: new Set(),
  playing: false // the story player has the map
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

/** A project the map page left for the editor (#import), taken once. */
function takeImport() {
  if (location.hash !== '#import') return null;
  history.replaceState(null, '', location.pathname);
  try {
    const raw = localStorage.getItem(EDITOR_IMPORT_KEY);
    localStorage.removeItem(EDITOR_IMPORT_KEY);
    return raw ? readProject(JSON.parse(raw)).project || null : null;
  } catch {
    return null;
  }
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
  if (!map?.getSource(STORY_SOURCE) || state.playing) return;
  const p = project();
  const scene = projectScene(p, (good) => goodColor(p, good, (g) => goods.color(g)));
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

  // Dragging a place: with the mouse, or with one finger on a touch screen
  const startDrag = (ev) => {
    if (state.playing || state.mode !== 'select') return;
    const id = hit(ev.point);
    const node = id && nodeById(id);
    if (!node) return;
    ev.preventDefault();
    map.dragPan.disable();
    drag = { id, start: project(), moved: false };
    state.selected = id;
  };
  const moveDrag = (ev) => {
    if (!drag) return false;
    drag.moved = true;
    state.history.replace(moveNode(project(), drag.id, [ev.lngLat.lng, ev.lngLat.lat]));
    draw();
    return true;
  };
  const endDrag = () => {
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
  };

  map.on('mousedown', (ev) => { if (ev.originalEvent.button === 0) startDrag(ev); });
  map.on('touchstart', (ev) => { if (ev.points?.length === 1) startDrag(ev); });
  map.on('mousemove', (ev) => {
    if (moveDrag(ev)) return;
    if (state.route) drawDraft([ev.lngLat.lng, ev.lngLat.lat]);
    map.getCanvas().style.cursor = state.mode === 'select' ? (hit(ev.point) ? 'pointer' : '') : 'crosshair';
  });
  map.on('touchmove', (ev) => { if (drag) { ev.preventDefault(); moveDrag(ev); } });
  map.on('mouseup', endDrag);
  map.on('touchend', endDrag);
  map.on('touchcancel', endDrag);

  map.on('click', (ev) => {
    if (state.playing) return;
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
    // While a story plays, its own keys (← → Esc) apply
    if (state.playing) return;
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
    ${p.meta.example ? '<p class="text-xs text-amber-300 mt-3">This is example data. It does not describe any real company or supply chain.</p>' : ''}
    ${storyHtml(p)}
    ${ownGoodsHtml(p)}
    ${sourcesHtml(p)}`;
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
      ${field('Goods', goodsPicker(el.goods), 'What travels on this route.')}
      ${field('Note', `<textarea name="text" rows="3" class="editor-input">${e(el.text || '')}</textarea>`)}
      ${evidenceEditor(el)}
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
    ${field('Goods', goodsPicker(el.goods), 'What is produced, handled or sold here.')}
    ${el.kind === 'site' ? processEditor(el) : ''}
    ${field('Description', `<textarea name="text" rows="3" class="editor-input">${e(el.text || '')}</textarea>`)}
    ${evidenceEditor(el)}
    <p class="text-[11px] text-slate-500">${el.coord.join(', ')} · ${routes} route${routes === 1 ? '' : 's'} · id ${e(el.id)}</p>${del}`;
}

const labelOf = (id) => goodLabel(project(), id, (g) => goods.label(g));
const colorOf = (id) => goodColor(project(), id, (g) => goods.color(g));
const dot = (id) => `<span class="inline-block w-2 h-2 rounded-full shrink-0" style="background:${e(colorOf(id))}"></span>`;

/** Options of every good: own goods first, then the catalogue. */
function goodOptions(selected = '') {
  const own = Object.entries(project().goods || {});
  const opt = (id, label) => `<option value="${e(id)}"${id === selected ? ' selected' : ''}>${e(label)}</option>`;
  return `<option value="">${selected ? '' : 'Choose a good…'}</option>
    ${own.length ? `<optgroup label="Own goods">${own.map(([id, g]) => opt(id, g.label)).join('')}</optgroup>` : ''}
    <optgroup label="Catalogue">${goods.ids().map(id => opt(id, goods.label(id))).join('')}</optgroup>`;
}

/** Chips of the goods on a place or route, plus a picker to add one. */
function goodsPicker(list = []) {
  return `<div class="flex flex-wrap gap-1.5 mb-1.5">${list.map(id => `
      <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 pl-2 pr-1 py-0.5 text-xs">${dot(id)}${e(labelOf(id))}
        <button type="button" data-good-remove="${e(id)}" class="w-4 h-4 rounded-full text-slate-400 hover:text-white" aria-label="Remove ${e(labelOf(id))}">✕</button></span>`).join('')}</div>
    <select data-good-add class="editor-input">${goodOptions()}</select>`;
}

/** Inputs and outputs of a place (process): good, quantity, unit per row. */
function processEditor(el) {
  const rows = (side) => (el.process?.[side] || []).map((a, i) => `
      <div class="grid grid-cols-[1fr_4.5rem_4rem_1.5rem] gap-1.5 mb-1.5 items-center" data-process-row="${side}:${i}">
        <select data-process-field="good" class="editor-input !px-1.5">${goodOptions(a.good)}</select>
        <input data-process-field="qty" type="number" min="0" step="any" value="${e(a.qty)}" class="editor-input !px-1.5" aria-label="Quantity">
        <input data-process-field="unit" value="${e(a.unit)}" class="editor-input !px-1.5" aria-label="Unit">
        <button type="button" data-process-remove="${side}:${i}" class="text-slate-400 hover:text-white" aria-label="Remove">✕</button>
      </div>`).join('');
  const block = (side, label) => `
    <p class="text-[11px] text-slate-400 mb-1">${label}</p>
    ${rows(side)}
    <button type="button" data-process-add="${side}" class="text-xs text-indigo-300 hover:text-indigo-200 mb-2">+ ${side === 'inputs' ? 'input' : 'output'}</button>`;
  return `
    <h3 class="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mt-4 mb-2">What happens here</h3>
    ${block('inputs', 'Goes in')}
    ${block('outputs', 'Comes out')}
    <p class="text-[11px] text-slate-500 mb-3">E.g. 1.25 t cocoa beans in, 1 t cocoa mass out. Units are free text (t, m3, pcs, t/yr).</p>`;
}

/** Evidence of a place or route: how sure, which sources, a note (the main claim). */
function evidenceEditor(el) {
  const claim = mainClaim(el);
  const sources = project().sources;
  return `
    <h3 class="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mt-4 mb-2">Evidence</h3>
    <div data-evidence>
      ${field('How sure is this?', `<select data-claim="confidence" class="editor-input">${Object.entries(CONFIDENCE).map(([v, l]) => `<option value="${v}"${v === claim.confidence ? ' selected' : ''}>${l}</option>`).join('')}</select>`)}
      <p class="text-[11px] text-slate-400 mb-1">Sources</p>
      ${sources.length ? `<div class="space-y-1 mb-1.5">${sources.map(src => `
        <label class="flex items-start gap-2 text-xs"><input type="checkbox" data-claim-source="${e(src.id)}"${(claim.sourceIds || []).includes(src.id) ? ' checked' : ''} class="mt-0.5">
          <span>${e(src.title)}${src.publisher ? ` <span class="text-slate-500">· ${e(src.publisher)}</span>` : ''}</span></label>`).join('')}</div>` : '<p class="text-xs text-slate-500 mb-1.5">No sources in the project yet.</p>'}
      <button type="button" data-claim-new-source class="text-xs text-indigo-300 hover:text-indigo-200 mb-3">+ New source</button>
      ${field('Note (optional)', `<input data-claim="note" value="${e(claim.note || '')}" class="editor-input" placeholder="e.g. page 12, or why this is an estimate">`)}
    </div>`;
}

/** Sources of the project (title, link, publisher, kind, date accessed) and the elements without any. */
function sourcesHtml(p) {
  const missing = unsupported(p);
  return `
    <h3 class="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mt-5 mb-2">Sources</h3>
    ${p.sources.map(src => `
      <div class="rounded-lg border border-slate-800 p-2 mb-2" data-source="${e(src.id)}">
        <div class="flex items-center gap-2 mb-1.5">
          <input data-source-field="title" value="${e(src.title)}" class="editor-input" aria-label="Title">
          <button type="button" data-source-delete="${e(src.id)}" class="text-slate-400 hover:text-rose-300 px-1" aria-label="Delete ${e(src.title)}">✕</button>
        </div>
        <input data-source-field="url" value="${e(src.url || '')}" class="editor-input !px-1.5 mb-1.5" placeholder="https://…" aria-label="Link">
        <div class="grid grid-cols-2 gap-1.5">
          <input data-source-field="publisher" value="${e(src.publisher || '')}" class="editor-input !px-1.5" placeholder="Publisher" aria-label="Publisher">
          <input data-source-field="accessed" value="${e(src.accessed || '')}" class="editor-input !px-1.5" placeholder="YYYY-MM-DD" aria-label="Accessed">
          <select data-source-field="type" class="editor-input !px-1.5 col-span-2" aria-label="Kind">${Object.entries(SOURCE_TYPES).map(([v, l]) => `<option value="${v}"${v === src.type ? ' selected' : ''}>${l}</option>`).join('')}</select>
        </div>
      </div>`).join('')}
    <button type="button" data-source-new class="text-xs text-indigo-300 hover:text-indigo-200">+ Add source</button>
    <h3 class="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mt-5 mb-2">Without a source (${missing.length})</h3>
    ${missing.length
      ? `<ul class="space-y-1 text-xs">${missing.map(x => `<li><button type="button" data-select="${e(x.id)}" class="text-left text-amber-300 hover:text-amber-200">${e(x.name || ('from' in x ? `${nodeById(x.from)?.name || x.from} → ${nodeById(x.to)?.name || x.to}` : x.id))}</button></li>`).join('')}</ul>`
      : '<p class="text-xs text-emerald-300">✓ Every place and route has a source.</p>'}`;
}

/** Story steps: add from the current view, edit, reorder, play. */
function storyHtml(p) {
  const steps = p.story?.steps || [];
  const fresh = unrevealed(p).length;
  return `
    <h3 class="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mt-5 mb-2">Story</h3>
    <p class="text-[11px] text-slate-500 mb-2">A story shows the chain step by step. Move the map to what a step should show, then add the step: it shows everything drawn since the last step.</p>
    ${steps.map((st, i) => `
      <div class="rounded-lg border border-slate-800 p-2 mb-2" data-step="${e(st.id)}">
        <div class="flex items-center gap-1.5 mb-1.5">
          <span class="text-xs text-amber-300 w-5 shrink-0">${i + 1}.</span>
          <input data-step-field="title" value="${e(st.title)}" class="editor-input" aria-label="Title of step ${i + 1}">
          <button type="button" data-step-play="${i + 1}" class="text-slate-300 hover:text-white px-1" title="Play from this step" aria-label="Play from step ${i + 1}">▶</button>
        </div>
        <textarea data-step-field="text" rows="2" class="editor-input mb-1.5" placeholder="Text of this step" aria-label="Text of step ${i + 1}">${e(st.text || '')}</textarea>
        <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
          <span>${(st.reveal || []).length} new</span>
          <label class="flex items-center gap-1">Seconds <input data-step-field="seconds" type="number" min="1" max="60" step="0.5" value="${(st.durationMs || 5000) / 1000}" class="editor-input !w-14 !px-1.5"></label>
          <select data-step-field="transition" class="editor-input !w-auto !px-1.5" aria-label="Transition">
            <option value="fly"${st.transition !== 'cut' ? ' selected' : ''}>Fly</option><option value="cut"${st.transition === 'cut' ? ' selected' : ''}>Cut</option>
          </select>
          <button type="button" data-step-camera class="text-indigo-300 hover:text-indigo-200" title="Use the current map view for this step">Use view</button>
          <span class="ml-auto flex gap-1">
            <button type="button" data-step-move="-1" class="px-1 hover:text-white disabled:opacity-30" aria-label="Move up"${i === 0 ? ' disabled' : ''}>↑</button>
            <button type="button" data-step-move="1" class="px-1 hover:text-white disabled:opacity-30" aria-label="Move down"${i === steps.length - 1 ? ' disabled' : ''}>↓</button>
            <button type="button" data-step-delete class="px-1 hover:text-rose-300" aria-label="Delete step ${i + 1}">✕</button>
          </span>
        </div>
      </div>`).join('')}
    <div class="flex items-center gap-3">
      <button type="button" data-step-new class="text-xs text-indigo-300 hover:text-indigo-200">+ Add step (current view${fresh ? `, ${fresh} new` : ''})</button>
      ${steps.length ? '<button type="button" data-step-play="1" class="ml-auto editor-btn editor-btn-primary">▶ Play story</button>' : ''}
    </div>`;
}

/** Own goods of the project: label, stage, unit, made from (parent), colour. */
function ownGoodsHtml(p) {
  const own = Object.entries(p.goods || {});
  const parentOptions = (id, parent) => `<option value="">–</option>${[...own.filter(([g]) => g !== id).map(([g, x]) => [g, x.label]), ...goods.ids().map(g => [g, goods.label(g)])]
    .map(([g, label]) => `<option value="${e(g)}"${g === parent ? ' selected' : ''}>${e(label)}</option>`).join('')}`;
  return `
    <h3 class="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mt-5 mb-2">Own goods</h3>
    <p class="text-[11px] text-slate-500 mb-2">Goods that are not in the catalogue, e.g. cotton yarn or a dining table.</p>
    ${own.map(([id, g]) => `
      <div class="rounded-lg border border-slate-800 p-2 mb-2" data-own-good="${e(id)}">
        <div class="flex items-center gap-2 mb-1.5">
          <input type="color" data-good-field="color" value="${e(g.color || '#e2e8f0')}" class="w-7 h-7 bg-transparent border-0 p-0 cursor-pointer" aria-label="Colour">
          <input data-good-field="label" value="${e(g.label)}" class="editor-input" aria-label="Name">
          <button type="button" data-good-delete="${e(id)}" class="text-slate-400 hover:text-rose-300 px-1" aria-label="Delete ${e(g.label)}">✕</button>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <select data-good-field="stage" class="editor-input !px-1.5" aria-label="Stage">${Object.entries(STAGES).map(([v, l]) => `<option value="${v}"${v === g.stage ? ' selected' : ''}>${l}</option>`).join('')}</select>
          <input data-good-field="unit" value="${e(g.unit || '')}" class="editor-input !px-1.5" aria-label="Unit" placeholder="Unit (t, m3, pcs)">
          <label class="col-span-2 text-[11px] text-slate-400">Made from <select data-good-field="parent" class="editor-input !px-1.5 mt-0.5">${parentOptions(id, g.parent)}</select></label>
        </div>
      </div>`).join('')}
    <button type="button" data-good-new class="text-xs text-indigo-300 hover:text-indigo-200">+ Add own good</button>`;
}

function bindPanel(panel, el) {
  panel.querySelectorAll('[data-select]').forEach(b => b.addEventListener('click', () => {
    state.selected = b.dataset.select || null;
    draw();
    renderPanel();
  }));
  panel.querySelector('[data-delete]')?.addEventListener('click', () => commit(deleteElement(project(), el.id), { select: null }));
  bindGoods(panel, el);
  bindSources(panel, el);
  if (!el) bindStory(panel);
  // Fields: one undo step per change (on blur or Enter), not per key
  panel.querySelectorAll('input[name], select[name], textarea[name]').forEach(input => {
    if (input.closest('[data-own-good], [data-process-row], [data-evidence], [data-source], [data-step]')) return;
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
      if (key === 'country') value = v ? v.toUpperCase() : undefined;
      if (key === 'name' && !v && el.kind !== 'waypoint') value = el.name;
      commit(updateElement(project(), el.id, { [key]: value }), { select: el.id });
    });
  });
}

/** Goods chips, the process rows and the own goods list. */
function bindGoods(panel, el) {
  const on = (sel, type, fn) => panel.querySelectorAll(sel).forEach(x => x.addEventListener(type, () => fn(x)));
  if (el) {
    on('[data-good-remove]', 'click', (b) => commit(updateElement(project(), el.id, { goods: (el.goods || []).filter(g => g !== b.dataset.goodRemove) }), { select: el.id }));
    on('[data-good-add]', 'change', (sel) => {
      if (!sel.value || (el.goods || []).includes(sel.value)) return;
      commit(updateElement(project(), el.id, { goods: [...(el.goods || []), sel.value] }), { select: el.id });
    });
    const proc = () => ({ inputs: [...(el.process?.inputs || [])], outputs: [...(el.process?.outputs || [])] });
    on('[data-process-add]', 'click', (b) => {
      const next = proc();
      const side = b.dataset.processAdd;
      next[side].push({ good: el.goods?.[0] || Object.keys(project().goods || {})[0] || goods.ids()[0], qty: 1, unit: 't' });
      commit(setProcess(project(), el.id, next), { select: el.id });
    });
    on('[data-process-remove]', 'click', (b) => {
      const [side, i] = b.dataset.processRemove.split(':');
      const next = proc();
      next[side].splice(Number(i), 1);
      commit(setProcess(project(), el.id, next), { select: el.id });
    });
    on('[data-process-field]', 'change', (input) => {
      const [side, i] = input.closest('[data-process-row]').dataset.processRow.split(':');
      const next = proc();
      const key = input.dataset.processField;
      const value = key === 'qty' ? Math.max(0, Number(input.value) || 0) : input.value.trim();
      if (!value && key !== 'qty') return renderPanel();
      next[side][Number(i)] = { ...next[side][Number(i)], [key]: value };
      commit(setProcess(project(), el.id, next), { select: el.id });
    });
    return;
  }
  on('[data-good-new]', 'click', () => commit(addGood(project()).project));
  on('[data-good-delete]', 'click', (b) => {
    const id = b.dataset.goodDelete;
    const uses = goodUsage(project(), id).length;
    if (uses && !confirm(`"${labelOf(id)}" is used ${uses} time${uses === 1 ? '' : 's'}. Delete it everywhere?`)) return;
    commit(deleteGood(project(), id));
  });
  on('[data-good-field]', 'change', (input) => {
    const id = input.closest('[data-own-good]').dataset.ownGood;
    const key = input.dataset.goodField;
    const v = input.value.trim();
    // Name and unit are required by the format
    if ((key === 'label' || key === 'unit') && !v) return renderPanel();
    commit(updateGood(project(), id, { [key]: v || undefined }));
  });
}

/** Evidence of the selected element, and the project's source list. */
function bindSources(panel, el) {
  const on = (sel, type, fn) => panel.querySelectorAll(sel).forEach(x => x.addEventListener(type, () => fn(x)));
  if (el) {
    const claimNow = () => mainClaim(nodeById(el.id) || project().edges.find(x => x.id === el.id));
    on('[data-claim="confidence"]', 'change', (sel) => commit(setMainClaim(project(), el.id, { confidence: sel.value }), { select: el.id }));
    on('[data-claim="note"]', 'change', (input) => commit(setMainClaim(project(), el.id, { note: input.value.trim() }), { select: el.id }));
    on('[data-claim-source]', 'change', (box) => {
      const ids = new Set(claimNow().sourceIds || []);
      if (box.checked) ids.add(box.dataset.claimSource);
      else ids.delete(box.dataset.claimSource);
      // Keep the order of the project's source list
      const sourceIds = project().sources.map(x => x.id).filter(id => ids.has(id));
      commit(setMainClaim(project(), el.id, { sourceIds }), { select: el.id });
    });
    on('[data-claim-new-source]', 'click', () => {
      const { project: next, id } = addSource(project());
      commit(setMainClaim(next, el.id, { sourceIds: [...(claimNow().sourceIds || []), id] }), { select: null });
      status('New source added: give it a title and a link under Project → Sources.');
    });
    return;
  }
  on('[data-source-new]', 'click', () => commit(addSource(project()).project));
  on('[data-source-delete]', 'click', (b) => {
    const id = b.dataset.sourceDelete;
    const uses = sourceUsage(project(), id).length;
    if (uses && !confirm(`This source is cited ${uses} time${uses === 1 ? '' : 's'}. Delete it and remove it everywhere?`)) return;
    commit(deleteSource(project(), id));
  });
  on('[data-source-field]', 'change', (input) => {
    const id = input.closest('[data-source]').dataset.source;
    const key = input.dataset.sourceField;
    const v = input.value.trim();
    // Title and date are required; a link must start with http(s)://
    if ((key === 'title' || key === 'accessed') && !v) return renderPanel();
    if (key === 'accessed' && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(v)) return status('Use the date format YYYY-MM-DD.');
    if (key === 'url' && v && !/^https?:\/\//.test(v)) return status('A link starts with https:// or http://');
    commit(updateSource(project(), id, { [key]: v || undefined }));
  });
}

/** The current map view as a step camera. */
function currentCamera() {
  const b = map.getBounds();
  const r = (v) => Math.round(v * 100) / 100;
  return { bounds: [[r(b.getWest()), r(Math.max(-85, b.getSouth()))], [r(b.getEast()), r(Math.min(85, b.getNorth()))]] };
}

function bindStory(panel) {
  const on = (sel, type, fn) => panel.querySelectorAll(sel).forEach(x => x.addEventListener(type, () => fn(x)));
  const stepOf = (x) => x.closest('[data-step]').dataset.step;
  on('[data-step-new]', 'click', () => commit(addStep(project(), { camera: map ? currentCamera() : undefined }).project));
  on('[data-step-camera]', 'click', (b) => {
    commit(updateStep(project(), stepOf(b), { camera: currentCamera() }));
    status('The step now uses the current map view.');
  });
  on('[data-step-move]', 'click', (b) => commit(moveStep(project(), stepOf(b), Number(b.dataset.stepMove))));
  on('[data-step-delete]', 'click', (b) => commit(deleteStep(project(), stepOf(b))));
  on('[data-step-field]', 'change', (input) => {
    const key = input.dataset.stepField;
    const v = input.value.trim();
    if (key === 'title' && !v) return renderPanel();
    const patch = key === 'seconds'
      ? { durationMs: Math.round(Math.min(60, Math.max(1, Number(v) || 5)) * 1000) }
      : { [key]: v || undefined };
    commit(updateStep(project(), stepOf(input), patch));
  });
  on('[data-step-play]', 'click', (b) => playStory(Number(b.dataset.stepPlay)));
}

/** The story player of the map page, drawing on the editor's map (C1). */
const playerMap = {
  get map() { return map; },
  setStoryMode(on) {
    state.playing = on;
    document.body.classList.toggle('story-playing', on);
    $('#editor-hint').hidden = on;
    if (!on) draw();
  },
  setStoryFrame(fc) {
    if (!fc || !map?.getSource(STORY_SOURCE)) return;
    map.getSource(STORY_SOURCE).setData(fc);
    drawLabels(fc.features.filter(f => f.geometry.type === 'Point' && f.properties.name));
  },
  jumpToStoryCamera(camera, padding) {
    jumpToCamera(map, camera, padding);
  }
};

function playStory(step = 1) {
  if (!map) return;
  storyPlayer.close({ notify: false });
  storyPlayer.open('editor', step);
}

function setupPlayer() {
  storyPlayer.map = playerMap;
  storyPlayer.host = $('#editor-map').closest('.relative');
  storyPlayer.addLoader((id) => {
    if (id !== 'editor') return null;
    const p = project();
    const scene = projectScene(p, (good) => goodColor(p, good, (g) => goods.color(g)));
    return scene.story.steps.length ? scene : null;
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
  let stored = loadStored();
  const imported = takeImport();
  let message = stored ? 'Restored your project from this browser.' : '';
  if (imported) {
    const replace = !stored?.nodes.length || confirm(`Open "${imported.meta.title}" from the map? It replaces the project in this browser (save that as a file first if you want to keep it).`);
    if (replace) {
      stored = imported;
      message = `Opened "${imported.meta.title}" from the map, with its sources.`;
    }
  }
  state.history = new History(stored || newProject());
  bindToolbar();
  // The panel works before the map has loaded (slow connections)
  renderPanel();
  syncToolbar();
  await initMap();
  setupPlayer();
  setMode('select');
  refresh();
  if (stored) {
    fitProject();
    status(message);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();

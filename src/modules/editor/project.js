/**
 * Editor (stage C2): the project being edited and the changes the editor can
 * make to it. Pure functions on plain project objects (*.twr.json,
 * project-1.schema.json): each takes a project and returns a new one, so the
 * undo history can keep the old ones unchanged. Unknown fields are kept
 * (vision assessment 4.1: forward compatibility).
 */

export const FORMAT = 'twr-project';
export const FORMAT_VERSION = '1.0.0';
/** Where the map page leaves a project for the editor ("Open in editor"). */
export const EDITOR_IMPORT_KEY = 'twr-editor:import';

/** Node types the schema allows, with a label for the editor. */
export const NODE_TYPES = {
  extraction_site: 'Extraction site (mine, field, farm)',
  processing_hub: 'Processing (refinery, plant, factory)',
  import_hub: 'Port or terminal',
  storage_hub: 'Storage',
  transit_point: 'Transit point',
  retail: 'Shop or end customer',
  region: 'Region or country'
};
/** Means of transport of a route (W5). */
export const MODES = { sea: 'Ship', pipeline: 'Pipeline', rail: 'Rail', road: 'Road', inland_waterway: 'Inland waterway', air: 'Air', grid: 'Power line', mixed: 'Mixed' };

export const today = () => new Date().toISOString().slice(0, 10);

export function newProject(title = 'Untitled project') {
  const date = today();
  return {
    $schema: 'https://theworldsresources.org/data/schemas/project-1.schema.json',
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    meta: { title, language: 'en', license: 'CC-BY-4.0', created: date, modified: date },
    sources: [],
    nodes: [],
    edges: []
  };
}

/**
 * Take over a file: check that it is a project of a version we can read.
 * Returns { project } or { error }.
 */
export function readProject(data) {
  if (!data || typeof data !== 'object') return { error: 'The file is not a JSON object.' };
  if (data.format !== FORMAT) return { error: 'This is not a project file of The World\'s Resources (format "twr-project").' };
  const major = Number(String(data.formatVersion || '').split('.')[0]);
  if (major !== 1) return { error: `Project format version ${data.formatVersion} is not supported (this editor reads 1.x).` };
  return { project: { sources: [], nodes: [], edges: [], ...data, meta: { ...data.meta } } };
}

/** A new id from a name ("Port of Rotterdam" → "port-of-rotterdam", then -2, -3 …), unique in the project. */
export function uniqueId(project, name, fallback = 'node') {
  const base = String(name || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || fallback;
  const taken = new Set([...project.nodes, ...project.edges].map(x => x.id));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

const touch = (project) => ({ ...project, meta: { ...project.meta, modified: today() } });
const round = (v) => Math.round(v * 1e4) / 1e4;
export const roundCoord = ([lon, lat]) => [round(lon), round(lat)];

/** New place or waypoint at a coordinate. Returns { project, id }. */
export function addNode(project, coord, { kind = 'site', name = '', type = 'processing_hub' } = {}) {
  const isWaypoint = kind === 'waypoint';
  const label = isWaypoint ? '' : name || 'New place';
  const id = uniqueId(project, isWaypoint ? 'wp' : label, isWaypoint ? 'wp' : 'place');
  const node = isWaypoint
    ? { id, kind, coord: roundCoord(coord) }
    : { id, kind, type, name: label, coord: roundCoord(coord), claims: [{ confidence: 'estimated', sourceIds: [] }] };
  return { project: touch({ ...project, nodes: [...project.nodes, node] }), id };
}

/** Change fields of a node or an edge (patch: { field: value }; undefined removes a field). */
export function updateElement(project, id, patch) {
  const apply = (x) => {
    if (x.id !== id) return x;
    const next = { ...x, ...patch };
    for (const [k, v] of Object.entries(patch)) if (v === undefined) delete next[k];
    return next;
  };
  return touch({ ...project, nodes: project.nodes.map(apply), edges: project.edges.map(apply) });
}

export const moveNode = (project, id, coord) => updateElement(project, id, { coord: roundCoord(coord) });

/** New route from one place to another, through waypoints (ids) or free coordinates. Returns { project, id }. */
export function addEdge(project, from, to, { via = [], mode = 'road', goods = [] } = {}) {
  if (from === to) return { project, id: null };
  const id = uniqueId(project, `${from}-${to}`, 'route');
  const edge = { id, from, to, ...(via.length ? { via } : {}), mode, goods, claims: [{ confidence: 'estimated', sourceIds: [] }] };
  return { project: touch({ ...project, edges: [...project.edges, edge] }), id };
}

/** Remove story references to ids that no longer exist. */
function cleanStory(project, removed) {
  if (!project.story?.steps) return project;
  const keep = (list) => (list || []).filter(x => !removed.has(x));
  const steps = project.story.steps.map(step => {
    const next = { ...step };
    for (const key of ['reveal', 'hide', 'focus']) if (step[key]) next[key] = keep(step[key]);
    return next;
  });
  return { ...project, story: { ...project.story, steps } };
}

/**
 * Delete a node or an edge. A deleted place takes its routes with it; a deleted
 * waypoint is taken out of the routes that pass through it.
 */
export function deleteElement(project, id) {
  const node = project.nodes.find(n => n.id === id);
  const removed = new Set([id]);
  let edges = project.edges;
  if (node) {
    edges = edges.filter(e => {
      const drop = e.from === id || e.to === id;
      if (drop) removed.add(e.id);
      return !drop;
    }).map(e => {
      if (!(e.via || []).includes(id)) return e;
      const via = e.via.filter(v => v !== id);
      const next = { ...e, via };
      if (!via.length) delete next.via;
      return next;
    });
  } else {
    edges = edges.filter(e => e.id !== id);
  }
  return touch(cleanStory({ ...project, nodes: project.nodes.filter(n => n.id !== id), edges }, removed));
}

/** Coordinates of an edge: start, waypoints (resolved), end. */
export function edgeCoords(project, edge) {
  const byId = new Map(project.nodes.map(n => [n.id, n]));
  const at = (v) => (typeof v === 'string' ? byId.get(v)?.coord : v);
  return [at(edge.from), ...(edge.via || []).map(at), at(edge.to)].filter(Array.isArray);
}

/** Undo history of project snapshots (each change keeps the previous object). */
export class History {
  constructor(project, limit = 100) {
    this.past = [];
    this.future = [];
    this.present = project;
    this.limit = limit;
  }

  push(project) {
    if (project === this.present) return project;
    this.past.push(this.present);
    if (this.past.length > this.limit) this.past.shift();
    this.present = project;
    this.future = [];
    return project;
  }

  /** Replace the present without a new undo step (e.g. while dragging). */
  replace(project) {
    this.present = project;
    return project;
  }

  undo() {
    if (!this.past.length) return this.present;
    this.future.push(this.present);
    this.present = this.past.pop();
    return this.present;
  }

  redo() {
    if (!this.future.length) return this.present;
    this.past.push(this.present);
    this.present = this.future.pop();
    return this.present;
  }

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
}

/** File name for saving: the title as a slug plus .twr.json. */
export function fileName(project) {
  const slug = String(project.meta?.title || 'project').toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  return `${slug || 'project'}.twr.json`;
}

// ---------------------------------------------------------------- own goods and processes (C2.2)

export const STAGES = { raw: 'Raw material', intermediate: 'Intermediate product', final: 'Final product' };
/** Colours offered for new own goods (in turn). */
export const GOOD_COLORS = ['#f472b6', '#34d399', '#60a5fa', '#fbbf24', '#a78bfa', '#f87171', '#2dd4bf', '#fb923c'];

/** A new own good (id x-<label>). Returns { project, id }. */
export function addGood(project, { label = 'New good', stage = 'raw', unit = 't', parent, color } = {}) {
  const goods = project.goods || {};
  const base = `x-${uniqueId({ nodes: [], edges: [] }, label, 'good')}`;
  let id = base;
  for (let n = 2; goods[id]; n++) id = `${base}-${n}`;
  const good = { label, stage, unit, ...(parent ? { parent } : {}), color: color || GOOD_COLORS[Object.keys(goods).length % GOOD_COLORS.length] };
  return { project: touch({ ...project, goods: { ...goods, [id]: good } }), id };
}

/** Change fields of an own good (undefined removes a field). The id stays. */
export function updateGood(project, id, patch) {
  const good = { ...project.goods[id], ...patch };
  for (const [k, v] of Object.entries(patch)) if (v === undefined) delete good[k];
  return touch({ ...project, goods: { ...project.goods, [id]: good } });
}

/** Where a good is used: places, routes, processes and other goods (as parent). */
export function goodUsage(project, id) {
  const uses = [];
  for (const n of project.nodes) {
    if ((n.goods || []).includes(id)) uses.push(n.id);
    else if ([...(n.process?.inputs || []), ...(n.process?.outputs || [])].some(a => a.good === id)) uses.push(n.id);
  }
  for (const e of project.edges) if ((e.goods || []).includes(id)) uses.push(e.id);
  for (const [gid, g] of Object.entries(project.goods || {})) if (g.parent === id) uses.push(gid);
  return uses;
}

/** Delete an own good and every reference to it. */
export function deleteGood(project, id) {
  const goods = { ...(project.goods || {}) };
  delete goods[id];
  for (const [gid, g] of Object.entries(goods)) {
    if (g.parent === id) {
      const { parent, ...rest } = g;
      goods[gid] = rest;
    }
  }
  const strip = (list) => (list || []).filter(g => g !== id);
  const nodes = project.nodes.map(n => {
    if (!(n.goods || []).includes(id) && !n.process) return n;
    const next = { ...n };
    if (n.goods) next.goods = strip(n.goods);
    if (n.process) next.process = cleanProcess({ inputs: (n.process.inputs || []).filter(a => a.good !== id), outputs: (n.process.outputs || []).filter(a => a.good !== id) });
    if (!next.process) delete next.process;
    return next;
  });
  const edges = project.edges.map(e => ((e.goods || []).includes(id) ? { ...e, goods: strip(e.goods) } : e));
  const next = { ...project, nodes, edges, goods };
  if (!Object.keys(goods).length) delete next.goods;
  return touch(next);
}

/** Drop empty lists; null when nothing is left. */
function cleanProcess({ inputs = [], outputs = [] }) {
  const p = {};
  if (inputs.length) p.inputs = inputs;
  if (outputs.length) p.outputs = outputs;
  return Object.keys(p).length ? p : null;
}

/** Set what goes into and comes out of a place: { inputs: [{ good, qty, unit }], outputs: […] }. */
export function setProcess(project, nodeId, process) {
  return updateElement(project, nodeId, { process: cleanProcess(process) || undefined });
}

/** Colour of a good: own goods from the project, others from the catalogue (fallback). */
export function goodColor(project, id, catalogueColor) {
  return project.goods?.[id]?.color || catalogueColor(id);
}

/** Label of a good: own goods from the project, others from the catalogue. */
export function goodLabel(project, id, catalogueLabel) {
  return project.goods?.[id]?.label || catalogueLabel(id);
}

// ---------------------------------------------------------------- sources and evidence (C2.3)

/** Kinds of sources (project-1.schema.json). */
export const SOURCE_TYPES = { primary: 'Primary (operator, authority)', secondary: 'Secondary (press, study)', self_reported: 'Self-reported (company)', dataset: 'Dataset' };
/** How sure a claim is (W5): documented needs a source. */
export const CONFIDENCE = { documented: 'Documented (with a source)', plausible: 'Plausible', estimated: 'Estimated' };

/** A new source s1, s2 … Returns { project, id }. */
export function addSource(project, { title = 'New source', url, publisher, type = 'secondary' } = {}) {
  const taken = new Set(project.sources.map(s => s.id));
  let n = project.sources.length + 1;
  while (taken.has(`s${n}`)) n++;
  const id = `s${n}`;
  const source = { id, title, ...(url ? { url } : {}), ...(publisher ? { publisher } : {}), type, accessed: today() };
  return { project: touch({ ...project, sources: [...project.sources, source] }), id };
}

export function updateSource(project, id, patch) {
  const sources = project.sources.map(s => {
    if (s.id !== id) return s;
    const next = { ...s, ...patch };
    for (const [k, v] of Object.entries(patch)) if (v === undefined) delete next[k];
    return next;
  });
  return touch({ ...project, sources });
}

/** Elements and story steps that cite a source. */
export function sourceUsage(project, id) {
  const cites = (x) => (x.claims || []).some(c => (c.sourceIds || []).includes(id)) || (x.sourceIds || []).includes(id);
  return [...project.nodes, ...project.edges, ...(project.story?.steps || [])].filter(cites).map(x => x.id);
}

/** Delete a source and take it out of every claim; a "documented" claim left without sources becomes "plausible". */
export function deleteSource(project, id) {
  const fixClaims = (claims) => claims?.map(c => {
    if (!(c.sourceIds || []).includes(id)) return c;
    const sourceIds = c.sourceIds.filter(s => s !== id);
    return { ...c, sourceIds, ...(c.confidence === 'documented' && !sourceIds.length ? { confidence: 'plausible' } : {}) };
  });
  const fix = (x) => (x.claims ? { ...x, claims: fixClaims(x.claims) } : x);
  const steps = project.story?.steps?.map(s => (s.sourceIds ? { ...s, sourceIds: s.sourceIds.filter(x => x !== id) } : s));
  return touch({
    ...project,
    sources: project.sources.filter(s => s.id !== id),
    nodes: project.nodes.map(fix),
    edges: project.edges.map(fix),
    ...(steps ? { story: { ...project.story, steps } } : {})
  });
}

/**
 * Set the main claim of an element (that it exists, as drawn): the first claim
 * without "about". Other claims (about a quantity, a share …) stay.
 */
export function setMainClaim(project, id, { confidence, sourceIds, note }) {
  const el = [...project.nodes, ...project.edges].find(x => x.id === id);
  if (!el) return project;
  const claims = [...(el.claims || [])];
  const i = claims.findIndex(c => !c.about);
  const old = i >= 0 ? claims[i] : { confidence: 'estimated', sourceIds: [] };
  const next = { ...old, ...(confidence ? { confidence } : {}), ...(sourceIds ? { sourceIds } : {}) };
  if (note !== undefined) {
    if (note) next.note = note;
    else delete next.note;
  }
  if (i >= 0) claims[i] = next;
  else claims.unshift(next);
  return updateElement(project, id, { claims });
}

/** The main claim of an element (or an "estimated" one without sources). */
export const mainClaim = (el) => (el.claims || []).find(c => !c.about) || el.claims?.[0] || { confidence: 'estimated', sourceIds: [] };

/** Places and routes without any source in any claim (waypoints need none). */
export function unsupported(project) {
  return [...project.nodes.filter(n => n.kind !== 'waypoint'), ...project.edges]
    .filter(x => !(x.claims || []).some(c => (c.sourceIds || []).length));
}

// ---------------------------------------------------------------- story steps (C2.4)

/** Places and routes no step reveals yet (in drawing order). */
export function unrevealed(project) {
  const shown = new Set((project.story?.steps || []).flatMap(s => s.reveal || []));
  return [...project.nodes.filter(n => n.kind !== 'waypoint'), ...project.edges].map(x => x.id).filter(id => !shown.has(id));
}

/**
 * A new story step at the end: the current view as its camera, and everything
 * drawn since the last step (not revealed yet) appears in it. Returns { project, id }.
 */
export function addStep(project, { camera, title } = {}) {
  const steps = project.story?.steps || [];
  const taken = new Set(steps.map(s => s.id));
  let n = steps.length + 1;
  while (taken.has(`step-${n}`)) n++;
  const id = `step-${n}`;
  const step = {
    id,
    title: title || `Step ${steps.length + 1}`,
    text: '',
    ...(camera ? { camera } : {}),
    transition: steps.length ? 'fly' : 'cut',
    reveal: unrevealed(project)
  };
  return { project: touch({ ...project, story: { ...(project.story || {}), steps: [...steps, step] } }), id };
}

export function updateStep(project, id, patch) {
  const steps = (project.story?.steps || []).map(s => {
    if (s.id !== id) return s;
    const next = { ...s, ...patch };
    for (const [k, v] of Object.entries(patch)) if (v === undefined) delete next[k];
    return next;
  });
  return touch({ ...project, story: { ...project.story, steps } });
}

/** Move a step up (-1) or down (+1). */
export function moveStep(project, id, by) {
  const steps = [...(project.story?.steps || [])];
  const i = steps.findIndex(s => s.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= steps.length) return project;
  [steps[i], steps[j]] = [steps[j], steps[i]];
  return touch({ ...project, story: { ...project.story, steps } });
}

/** Delete a step; what it revealed moves to the next step (or becomes unrevealed for the last one). */
export function deleteStep(project, id) {
  const steps = [...(project.story?.steps || [])];
  const i = steps.findIndex(s => s.id === id);
  if (i < 0) return project;
  const [gone] = steps.splice(i, 1);
  if (steps[i] && gone.reveal?.length) steps[i] = { ...steps[i], reveal: [...gone.reveal, ...(steps[i].reveal || []).filter(x => !gone.reveal.includes(x))] };
  const next = { ...project };
  if (steps.length) next.story = { ...project.story, steps };
  else delete next.story;
  return touch(next);
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  newProject, readProject, addNode, addEdge, updateElement, moveNode, deleteElement,
  uniqueId, edgeCoords, History, fileName
} from '../src/modules/editor/project.js';
import { checkProject } from '../src/modules/projectCheck.js';

const goodIds = new Set(Object.keys(JSON.parse(fs.readFileSync('public/data/reference/goods.json', 'utf8')).goods));

test('a new project is a valid, empty project file', () => {
  const p = newProject('My chain');
  assert.equal(p.format, 'twr-project');
  assert.equal(p.meta.title, 'My chain');
  assert.deepEqual(checkProject(p, { goodIds }), []);
  assert.equal(fileName(p), 'my-chain.twr.json');
});

test('places, waypoints and routes can be added, changed and deleted', () => {
  let p = newProject();
  let a, b, w, r;
  ({ project: p, id: a } = addNode(p, [10.123456, 50.987654], { name: 'Mine A' }));
  ({ project: p, id: b } = addNode(p, [12, 52], { name: 'Mine A' }));
  ({ project: p, id: w } = addNode(p, [11, 51], { kind: 'waypoint' }));
  assert.deepEqual([a, b, w], ['mine-a', 'mine-a-2', 'wp']);
  assert.deepEqual(p.nodes[0].coord, [10.1235, 50.9877], 'coordinates rounded to 4 decimals');
  ({ project: p, id: r } = addEdge(p, a, b, { via: [w, [11.5, 51.5]], goods: ['lithium'] }));
  assert.deepEqual(edgeCoords(p, p.edges[0]), [[10.1235, 50.9877], [11, 51], [11.5, 51.5], [12, 52]]);
  assert.deepEqual(checkProject(p, { goodIds }), []);

  p = updateElement(p, a, { country: 'DE', text: undefined });
  assert.equal(p.nodes[0].country, 'DE');
  assert.equal('text' in p.nodes[0], false);
  p = moveNode(p, b, [13, 53]);
  assert.deepEqual(p.nodes[1].coord, [13, 53]);

  // Deleting a waypoint takes it out of the route; deleting a place takes its routes along
  p.story = { steps: [{ id: 's', title: 'S', reveal: [a, r] }] };
  let q = deleteElement(p, w);
  assert.deepEqual(q.edges[0].via, [[11.5, 51.5]]);
  q = deleteElement(q, a);
  assert.equal(q.edges.length, 0);
  assert.deepEqual(q.story.steps[0].reveal, [], 'the story forgets deleted elements');
  assert.deepEqual(checkProject(q, { goodIds }), []);
});

test('a route needs two different places', () => {
  let p = newProject();
  let a;
  ({ project: p, id: a } = addNode(p, [0, 0]));
  assert.equal(addEdge(p, a, a).id, null);
});

test('the checks find a route to a missing place and an unknown good', () => {
  const p = { ...newProject(), nodes: [{ id: 'a', kind: 'site', type: 'retail', name: 'A', coord: [0, 0], claims: [], goods: ['unobtainium'] }], edges: [{ id: 'e', from: 'a', to: 'b', mode: 'road', goods: [], claims: [] }] };
  const msgs = checkProject(p, { goodIds }).map(x => x.msg);
  assert.ok(msgs.some(m => m.includes('unknown good "unobtainium"')));
  assert.ok(msgs.some(m => m.includes('to "b" is not a node')));
});

test('undo and redo walk through the snapshots', () => {
  const h = new History(newProject());
  const first = h.present;
  const { project: second } = addNode(first, [1, 1]);
  h.push(second);
  assert.equal(h.undo(), first);
  assert.equal(h.redo(), second);
  h.undo();
  h.push(addNode(first, [2, 2]).project);
  assert.equal(h.canRedo, false, 'a new change drops the redo steps');
});

test('only project files of format version 1 are opened', () => {
  assert.ok(readProject(JSON.parse(fs.readFileSync('public/data/templates/project.example.twr.json', 'utf8'))).project);
  assert.match(readProject({ format: 'twr-project', formatVersion: '2.0.0' }).error, /not supported/);
  assert.match(readProject({ type: 'FeatureCollection' }).error, /not a project file/);
  assert.equal(uniqueId({ nodes: [], edges: [] }, 'Hafen Köln'), 'hafen-koln');
});

import { addGood, updateGood, deleteGood, goodUsage, setProcess } from '../src/modules/editor/project.js';

test('own goods: added with an x- id, used in a process and on routes, deleted everywhere', () => {
  let p = newProject();
  let beans, mass, a, b;
  ({ project: p, id: beans } = addGood(p, { label: 'Cocoa beans' }));
  ({ project: p, id: mass } = addGood(p, { label: 'Cocoa mass', stage: 'intermediate', parent: beans }));
  assert.deepEqual([beans, mass], ['x-cocoa-beans', 'x-cocoa-mass']);
  assert.notEqual(p.goods[beans].color, p.goods[mass].color, 'colours alternate');
  ({ project: p, id: a } = addNode(p, [0, 0], { name: 'Farm', type: 'extraction_site' }));
  ({ project: p, id: b } = addNode(p, [5, 5], { name: 'Grinder' }));
  p = updateElement(p, a, { goods: [beans] });
  p = setProcess(p, b, { inputs: [{ good: beans, qty: 1.25, unit: 't' }], outputs: [{ good: mass, qty: 1, unit: 't' }] });
  ({ project: p } = addEdge(p, a, b, { goods: [beans] }));
  assert.deepEqual(checkProject(p, { goodIds }), []);
  assert.deepEqual(goodUsage(p, beans).sort(), [a, b, 'farm-grinder', mass].sort());

  p = updateGood(p, beans, { label: 'Cacao', unit: undefined });
  assert.equal(p.goods[beans].label, 'Cacao');
  assert.equal('unit' in p.goods[beans], false);

  const q = deleteGood(p, beans);
  assert.equal(q.goods[beans], undefined);
  assert.equal(q.goods[mass].parent, undefined);
  assert.deepEqual(q.nodes[0].goods, []);
  assert.deepEqual(q.nodes[1].process, { outputs: [{ good: mass, qty: 1, unit: 't' }] });
  assert.deepEqual(q.edges[0].goods, []);
  assert.equal(setProcess(q, b, { inputs: [], outputs: [] }).nodes[1].process, undefined, 'an empty process is removed');
});

import { addSource, updateSource, deleteSource, sourceUsage, setMainClaim, mainClaim, unsupported } from '../src/modules/editor/project.js';

test('sources and the main claim of each element', () => {
  let p = newProject();
  let a, s1, s2;
  ({ project: p, id: a } = addNode(p, [0, 0], { name: 'Mine' }));
  assert.deepEqual(unsupported(p).map(x => x.id), [a], 'a new place has no source yet');
  ({ project: p, id: s1 } = addSource(p, { title: 'Operator report', url: 'https://example.org/r' }));
  ({ project: p, id: s2 } = addSource(p));
  assert.deepEqual([s1, s2], ['s1', 's2']);
  assert.match(p.sources[0].accessed, /^\d{4}-\d{2}-\d{2}$/);

  p = setMainClaim(p, a, { confidence: 'documented', sourceIds: [s1, s2], note: 'Annual report 2025' });
  assert.deepEqual(mainClaim(p.nodes[0]), { confidence: 'documented', sourceIds: [s1, s2], note: 'Annual report 2025' });
  assert.deepEqual(unsupported(p), []);
  assert.deepEqual(sourceUsage(p, s1), [a]);
  assert.deepEqual(checkProject(p, { goodIds }), []);

  p = updateSource(p, s2, { publisher: 'Agency', url: undefined });
  assert.equal(p.sources[1].publisher, 'Agency');

  // Without its last source, a documented claim falls back to plausible (a documented claim needs a source)
  p = deleteSource(deleteSource(p, s1), s2);
  assert.deepEqual(mainClaim(p.nodes[0]).sourceIds, []);
  assert.equal(mainClaim(p.nodes[0]).confidence, 'plausible');
  assert.deepEqual(checkProject(p, { goodIds }), []);

  // A claim about a quantity is not the main claim and stays untouched
  p = updateElement(p, a, { claims: [{ about: 'qty', confidence: 'estimated', sourceIds: [] }] });
  p = setMainClaim(p, a, { confidence: 'plausible' });
  assert.equal(p.nodes[0].claims.length, 2);
  assert.equal(p.nodes[0].claims[0].confidence, 'plausible');
});

import { addStep, updateStep, moveStep, deleteStep, unrevealed } from '../src/modules/editor/project.js';

test('story steps reveal what was drawn since the last step', () => {
  let p = newProject();
  let a, b, w, r;
  ({ project: p, id: a } = addNode(p, [0, 0], { name: 'A' }));
  ({ project: p, id: w } = addNode(p, [1, 1], { kind: 'waypoint' }));
  let s1, s2, s3;
  ({ project: p, id: s1 } = addStep(p, { camera: { bounds: [[0, 0], [1, 1]] } }));
  assert.deepEqual(p.story.steps[0].reveal, [a], 'waypoints are not revealed');
  assert.equal(p.story.steps[0].transition, 'cut');
  ({ project: p, id: b } = addNode(p, [2, 2], { name: 'B' }));
  ({ project: p, id: r } = addEdge(p, a, b, { via: [w] }));
  ({ project: p, id: s2 } = addStep(p));
  assert.deepEqual(p.story.steps[1].reveal, [b, r]);
  assert.equal(p.story.steps[1].transition, 'fly');
  ({ project: p, id: s3 } = addStep(p, { title: 'Whole chain' }));
  assert.deepEqual(p.story.steps[2].reveal, []);
  assert.deepEqual(unrevealed(p), []);
  assert.deepEqual(checkProject(p, { goodIds }), []);

  p = updateStep(p, s2, { text: 'Then B', durationMs: 3000 });
  assert.equal(p.story.steps[1].text, 'Then B');
  p = moveStep(p, s3, -1);
  assert.deepEqual(p.story.steps.map(s => s.id), [s1, s3, s2]);
  assert.equal(moveStep(p, s1, -1), p, 'the first step cannot move up');

  // Deleting a step hands its new elements to the next one
  p = deleteStep(p, s1);
  assert.deepEqual(p.story.steps[0].reveal, [a]);
  p = deleteStep(deleteStep(p, s3), s2);
  assert.equal(p.story, undefined);
  assert.deepEqual(unrevealed(p), [a, b, r]);
});

import { projectFromFeatures } from '../src/modules/editor/fromWebsite.js';
import { DATASETS } from '../src/modules/datasets.js';

test('website data becomes a valid project: every place, route and oil field of the map', () => {
  const features = DATASETS.flatMap(({ path }) => JSON.parse(fs.readFileSync(`public${path}`, 'utf8')).features);
  const byId = new Map(features.map(f => [f.properties.id, f]));
  const countryCodes = new Set(Object.keys(JSON.parse(fs.readFileSync('public/data/reference/countries.json', 'utf8')).countries));
  const p = projectFromFeatures(features, { byId: (id) => byId.get(id), title: 'Everything', version: '2026-12-01' });
  assert.deepEqual(checkProject(p, { goodIds, countryCodes }), []);
  const routes = features.filter(f => f.properties.from_node_id);
  assert.equal(p.edges.length, routes.length);
  assert.equal(p.nodes.length, features.length - routes.length);
  assert.ok(p.edges.every(e => (e.via || []).length <= 40));
  assert.ok(p.sources.length > 20 && p.sources.every(s => /^https?:\/\//.test(s.url)));
  const route = p.edges.find(e => e.id === 'route-transatlantic-lithium');
  assert.equal(route.mode, 'sea');
  assert.deepEqual(route.ref, { dataset: 'twr', id: 'route-transatlantic-lithium', version: '2026-12-01' });
  assert.equal(route.claims[0].confidence, 'documented');
});

test('a single route brings the places at both ends along', () => {
  const pt = (id, c) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { id, name: id, type: 'import_hub', resource: 'lithium' } });
  const route = { type: 'Feature', geometry: { type: 'LineString', coordinates: [[0, 0], [1, 1], [2, 2]] }, properties: { id: 'r', from_node_id: 'a', to_node_id: 'b', type: 'pipeline', resource: 'lithium', source: { name: 'X', url: 'https://example.org' } } };
  const ends = { a: pt('a', [0, 0]), b: pt('b', [2, 2]) };
  const p = projectFromFeatures([route], { byId: (id) => ends[id] });
  assert.deepEqual(p.nodes.map(n => [n.id, n.kind]), [['a', 'transfer'], ['b', 'transfer']]);
  assert.deepEqual(p.edges[0].via, [[1, 1]]);
  assert.equal(p.edges[0].mode, 'pipeline');
  assert.equal(p.nodes[0].claims[0].confidence, 'plausible', 'no link, no "documented"');
});

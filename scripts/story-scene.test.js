import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { projectScene, frameFeatures, sliceLine, sceneBounds, DIMMED } from '../src/modules/storyScene.js';
import { frameAt, stepStart, timeline } from '../src/modules/story.js';
import { STORIES, mapStory, mapStoryId, mapStoryHref } from '../src/modules/storyList.js';

const project = {
  meta: { title: 'Test', language: 'en' },
  sources: [{ id: 's', title: 'Source', url: 'https://example.org' }],
  nodes: [
    { id: 'a', kind: 'site', name: 'A', coord: [0, 0], goods: ['honey'] },
    { id: 'wp', kind: 'waypoint', name: 'Strait', coord: [5, 0] },
    { id: 'b', kind: 'site', name: 'B', coord: [10, 0], goods: ['honey', 'almonds'] }
  ],
  edges: [{ id: 'ab', from: 'a', to: 'b', via: ['wp', [7, 0]], goods: ['honey'], qty: { share: 0.25 } }],
  story: {
    steps: [
      { id: 'one', title: 'One', camera: { bounds: [[-1, -1], [11, 1]] }, reveal: ['a', 'b'], durationMs: 1000 },
      { id: 'two', title: 'Two', camera: { bounds: [[-1, -1], [11, 1]] }, reveal: ['ab'], focus: ['a', 'wp'], durationMs: 1000 }
    ]
  }
};
const colors = { honey: '#fbbf24', almonds: '#a3e635' };
const scene = projectScene(project, g => colors[g] || '#fff');

test('a project file becomes a scene: places, waypoints and routes through their waypoints', () => {
  assert.equal(scene.elements.get('a').color, '#fbbf24');
  assert.equal(scene.elements.get('b').hub, true, 'a place with several goods is a hub');
  assert.equal(scene.elements.get('wp').kind, 'waypoint');
  assert.deepEqual(scene.elements.get('ab').coords, [[0, 0], [5, 0], [7, 0], [10, 0]]);
  assert.deepEqual(scene.elements.get('ab').ends, ['a', 'b']);
  assert.equal(scene.sources.get('s').url, 'https://example.org');
});

test('sliceLine cuts a line at a share of its length', () => {
  const line = [[0, 0], [10, 0], [10, 10]];
  assert.deepEqual(sliceLine(line, 0.5), [[0, 0], [10, 0]]);
  assert.deepEqual(sliceLine(line, 0.25), [[0, 0], [5, 0]]);
  assert.deepEqual(sliceLine(line, 1), line);
  assert.equal(sliceLine(line, 0).length, 2, 'a line keeps two points');
});

test('a route grows during its transition, a focus dims the rest and shows the waypoint', () => {
  const start = frameFeatures(scene, frameAt(project.story, stepStart(project.story, 1) + 1));
  const grown = frameFeatures(scene, frameAt(project.story, timeline(project.story).total));
  const line = (fc) => fc.features.find(f => f.properties.id === 'ab');
  assert.equal(frameFeatures(scene, frameAt(project.story, stepStart(project.story, 1))).features.some(f => f.properties.id === 'ab'), false, 'not drawn before it starts');
  assert.equal(line(start).geometry.coordinates.length, 2);
  assert.deepEqual(line(grown).geometry.coordinates.at(-1), [10, 0]);
  // The route starts at the focused place A, so it stays bright; place B is dimmed
  assert.equal(line(grown).properties._opacity, 0.9);
  assert.equal(grown.features.find(f => f.properties.id === 'b').properties._opacity, DIMMED);
  const wp = grown.features.find(f => f.properties.id === 'wp');
  assert.equal(wp.properties.kind, 'waypoint');
  assert.equal(wp.properties.name, 'Strait');
  // Lines come first, so places are drawn on top
  assert.equal(grown.features[0].properties.kind, 'line');
});

test('scene bounds cover places and routes but not waypoints alone', () => {
  assert.deepEqual(sceneBounds(scene), [[0, 0], [10, 0]]);
});

test('every curated story file exists and is known on the map in each language', () => {
  for (const story of STORIES) {
    for (const [lang, file] of Object.entries(story.files)) {
      const id = mapStoryId(story.id, lang);
      const entry = mapStory(id);
      assert.equal(entry.file, file);
      assert.ok(fs.existsSync(`public${entry.path}`), `${entry.path} exists`);
      assert.match(mapStoryHref(story.id, lang, 2), new RegExp(`story=${id}&step=2$`));
      // Every id a step reveals or focuses is in the project file
      const p = JSON.parse(fs.readFileSync(`public${entry.path}`, 'utf8'));
      const s = projectScene(p);
      for (const step of p.story.steps) {
        for (const x of [...(step.reveal || []), ...(step.focus || [])]) assert.ok(s.elements.has(x), `${file}: ${x}`);
      }
    }
  }
  assert.equal(mapStory('unknown'), null);
});

import { tradeScene, countryId, arcId } from '../src/modules/tradeStory.js';
import { chainScene } from '../src/modules/chainStory.js';

test('the auto-story of the export view becomes a scene with countries and bundled arcs', () => {
  const profile = {
    meta: { country: 'CL', year: 2024 },
    totals: { exportUsd: 9e10 },
    top: { export: ['copper'] },
    exports: [{ good: 'copper', N: 0.5, G: 0.3, rank: 1, partners: [['CN', 5e9, 0.5], ['ZZ', 1e9, 0.1], ['US', 2e9, 0.2]] }]
  };
  const anchors = { CL: [-71, -33], CN: [116, 40], US: [-77, 39] };
  const scene = tradeScene(profile, { anchor: c => anchors[c], name: c => c, label: g => g, color: () => '#f97316' });
  assert.ok(scene.elements.has(countryId('CN')));
  assert.equal(scene.elements.has(countryId('ZZ')), false, 'rest of the world is not a country');
  const arc = scene.elements.get(arcId('copper', 'CL', 'CN'));
  assert.equal(arc.kind, 'line');
  assert.deepEqual(arc.coords[0], [-71, -33]);
  assert.equal(arc.ends, undefined, 'arcs light up only in their own step');
  for (const step of scene.story.steps) {
    assert.deepEqual(step.sourceIds, ['baci']);
    for (const id of step.reveal) assert.ok(scene.elements.has(id), id);
  }
  assert.equal(scene.meta.title, 'What CL exports');
});

test('a supply chain becomes a story from its sources to its end, then the whole chain', () => {
  const pt = (id, c, extra = {}) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { id, name: id.toUpperCase(), summary: `About ${id}`, ...extra } });
  const ln = (id, a, b, coords) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { id, name: id, from_node_id: a, to_node_id: b, source: { name: 'Operator', url: 'https://example.org/a' } } });
  const chain = {
    upstream: [[ln('r2', 'b', 'c', [[5, 0], [10, 0]])], [pt('b', [5, 0])], [ln('r1', 'a', 'b', [[0, 0], [5, 0]])], [pt('a', [0, 0])]],
    selected: pt('c', [10, 0]),
    downstream: []
  };
  const scene = chainScene(chain, { title: 'Test chain' });
  const steps = scene.story.steps;
  assert.deepEqual(steps.map(s => s.reveal), [['a', 'r1'], ['b', 'r2'], ['c'], []]);
  assert.equal(steps[0].title, 'A');
  assert.equal(steps[0].text, 'About a');
  assert.deepEqual(steps[0].sourceIds, ['https://example.org/a']);
  assert.equal(scene.sources.get('https://example.org/a').publisher, 'Operator');
  assert.equal(steps.at(-1).title, 'Test chain');
  assert.match(steps.at(-1).text, /3 places and 2 routes/);
});

import { zipBytes, crc32 } from '../src/modules/zip.js';
import { snapshotScene } from '../src/modules/storyScene.js';

test('crc32 and a stored ZIP archive', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const zip = zipBytes([{ name: 'a.txt', bytes: new TextEncoder().encode('hello') }], new Date(2026, 11, 1));
  const view = new DataView(zip.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50, 'local header');
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50, 'end of central directory');
  assert.equal(view.getUint16(zip.length - 22 + 10, true), 1, 'one file');
  assert.equal(new TextDecoder().decode(zip.slice(35, 40)), 'hello');
});

test('a snapshot is a one-step story that shows everything at once', () => {
  const elements = new Map([['p', { kind: 'node', coords: [1, 2], color: '#fff', name: 'P' }], ['o', { kind: 'area', coords: [[[0, 0], [1, 0], [1, 1], [0, 0]]], color: '#f59e0b' }]]);
  const scene = snapshotScene({ elements, camera: { bounds: [[0, 0], [2, 2]] }, title: 'View', credits: 'Data: X' });
  const fc = frameFeatures(scene, frameAt(scene.story, 3000));
  assert.deepEqual(fc.features.map(f => f.properties.kind), ['area', 'node']);
  assert.equal(fc.features[1].properties._opacity, 1);
  assert.equal(scene.credits, 'Data: X');
});

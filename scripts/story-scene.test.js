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

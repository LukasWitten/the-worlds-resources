import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt, timeline, stepIndexAt, stepStart, blendCamera, DEFAULT_STEP_MS } from '../src/modules/story.js';
import { parseMapHash, buildMapHash } from '../src/modules/mapState.js';

const story = {
  steps: [
    { id: 'a', title: 'A', camera: { bounds: [[0, 0], [10, 10]] }, reveal: ['x'], focus: ['x'], durationMs: 1000 },
    { id: 'b', title: 'B', camera: { bounds: [[10, 10], [20, 20]] }, transition: 'fly', reveal: ['y'], durationMs: 2000 },
    { id: 'c', title: 'C', camera: { center: [5, 5], zoom: 3 }, transition: 'cut', reveal: ['z'], hide: ['x'] }
  ]
};

test('timeline adds the step durations (default for missing ones)', () => {
  assert.deepEqual(timeline(story), { starts: [0, 1000, 3000], total: 3000 + DEFAULT_STEP_MS });
  assert.equal(stepIndexAt(story, 999), 0);
  assert.equal(stepIndexAt(story, 1000), 1);
  assert.equal(stepIndexAt(story, 1e9), 2);
  assert.equal(stepStart(story, 2), 3000);
});

test('earlier elements are fully visible, new ones grow during the transition', () => {
  const start = frameAt(story, 1000);
  assert.equal(start.stepIndex, 1);
  assert.equal(start.visible.get('x'), 1);
  assert.equal(start.visible.get('y'), 0);
  const later = frameAt(story, 2500);
  assert.equal(later.visible.get('y'), 1);
});

test('fly blends the camera, cut jumps, hidden elements fade out', () => {
  const mid = frameAt(story, 1400); // 20 % into step b, half of its transition
  assert.equal(mid.camera.bounds[0][0], 5);
  const cut = frameAt(story, 3000);
  assert.deepEqual(cut.camera, { center: [5, 5], zoom: 3 });
  assert.equal(cut.visible.get('x'), 1, 'x starts fading at the start of the step');
  const end = frameAt(story, 3000 + DEFAULT_STEP_MS);
  assert.equal(end.visible.has('x'), false);
  assert.equal(end.visible.get('z'), 1);
});

test('the same t always gives the same frame (no hidden state)', () => {
  assert.deepEqual(frameAt(story, 1700), frameAt(story, 1700));
});

test('blendCamera falls back to the target for different camera kinds', () => {
  assert.deepEqual(blendCamera({ center: [0, 0], zoom: 1 }, { bounds: [[0, 0], [1, 1]] }, 0.5), { bounds: [[0, 0], [1, 1]] });
});

test('story and step round-trip through the map URL', () => {
  const state = parseMapHash('#map?story=lebkuchen&step=3');
  assert.equal(state.story, 'lebkuchen');
  assert.equal(state.step, 3);
  assert.equal(buildMapHash(state), '#map?story=lebkuchen&step=3');
});

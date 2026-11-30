import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shiftedDash, dashPhase, featureBounds, ROUTE_STYLES, ROUTE_TYPES, DASH_STEPS } from '../src/modules/mapStyle.js';

const sum = (a) => a.reduce((s, x) => s + x, 0);
const close = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);

test('shifted dash keeps the pattern length and the dash length', () => {
  for (const phase of [0, 0.5, 1.9, 2, 3.2, 3.99, 4, -1]) {
    const d = shiftedDash([2, 2], phase);
    assert.equal(d.length, 4);
    assert.ok(Math.abs(sum(d) - 4) < 1e-9, `length at phase ${phase}`);
    assert.ok(Math.abs(d[0] + d[2] - 2) < 1e-9, `dash at phase ${phase}`);
    assert.ok(d.every(x => x >= 0));
  }
  assert.ok(close(shiftedDash([2, 2], 0), [2, 2, 0, 0]));
  assert.ok(close(shiftedDash([2, 2], 4), [2, 2, 0, 0]), 'a full period is the same picture');
});

test('the dash phase depends only on the time and repeats', () => {
  for (const type of ROUTE_TYPES) {
    const { dash, speed } = ROUTE_STYLES[type];
    const period = ((dash[0] + dash[1]) / speed) * 1000;
    assert.ok(Math.abs(dashPhase(type, 1234) - dashPhase(type, 1234 + period)) < 1e-6, type);
    assert.equal(dashPhase(type, 500), dashPhase(type, 500));
  }
});

test('feature bounds cover points, lines and polygons', () => {
  const features = [
    { geometry: { type: 'Point', coordinates: [10, 50] } },
    { geometry: { type: 'LineString', coordinates: [[-5, 40], [20, 55]] } },
    { geometry: { type: 'Polygon', coordinates: [[[0, -10], [1, -10], [1, -9], [0, -10]]] } }
  ];
  assert.deepEqual(featureBounds(features), [[-5, -10], [20, 55]]);
  assert.equal(featureBounds([]), null);
});

test('the dash phase takes only DASH_STEPS distinct values (MapLibre line atlas)', () => {
  for (const type of ROUTE_TYPES) {
    const seen = new Set();
    for (let t = 0; t < 60000; t += 7) seen.add(JSON.stringify(shiftedDash(ROUTE_STYLES[type].dash, dashPhase(type, t))));
    assert.ok(seen.size <= DASH_STEPS, `${type}: ${seen.size} patterns`);
  }
});

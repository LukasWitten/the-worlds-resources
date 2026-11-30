/**
 * Tests for src/modules/supplyChain.js: chains must list every place and
 * route once, also where two paths reach the same place in the same step.
 *
 * Usage: npm test
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataService } from '../src/modules/dataService.js';
import { supplyChain } from '../src/modules/supplyChain.js';
import { loadData } from '../src/lib/data.js';

const node = (id) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [0, 0] }, properties: { id } });
const route = (id, from, to) => ({
  type: 'Feature',
  geometry: { type: 'LineString', coordinates: [[0, 0], [1, 1]] },
  properties: { id, from_node_id: from, to_node_id: to }
});

/** Swap in a test graph and make supplyChain rebuild its adjacency lists. */
function useGraph(features) {
  dataService.datasets = new Map([['test', { type: 'FeatureCollection', features }]]);
  supplyChain.builtFrom = null;
}

const ids = (levels) => levels.flat().map(f => f.properties.id);
const assertUnique = (list) => assert.deepEqual(list, [...new Set(list)], `duplicates in ${list.join(', ')}`);

test('a place reached by two paths in the same step is listed once', () => {
  // origin → a → hub-a → x → refinery
  // origin → b → hub-b → y → refinery
  useGraph([
    node('origin'), node('hub-a'), node('hub-b'), node('refinery'),
    route('a', 'origin', 'hub-a'), route('b', 'origin', 'hub-b'),
    route('x', 'hub-a', 'refinery'), route('y', 'hub-b', 'refinery')
  ]);
  const chain = supplyChain.getChain('refinery');
  assert.deepEqual(chain.upstream.map(level => level.map(f => f.properties.id)), [
    ['x', 'y'], ['hub-a', 'hub-b'], ['a', 'b'], ['origin']
  ]);
  assert.equal(supplyChain.features(chain).length, 8);
});

test('the same holds downstream', () => {
  useGraph([
    node('origin'), node('hub-a'), node('hub-b'), node('refinery'),
    route('a', 'origin', 'hub-a'), route('b', 'origin', 'hub-b'),
    route('x', 'hub-a', 'refinery'), route('y', 'hub-b', 'refinery')
  ]);
  const chain = supplyChain.getChain('origin');
  assert.deepEqual(chain.downstream.at(-1).map(f => f.properties.id), ['refinery']);
  assertUnique(ids(chain.downstream));
});

test('no chain in the real data lists a feature twice', () => {
  dataService.datasets = new Map();
  supplyChain.builtFrom = null;
  const { dataService: data } = loadData();
  for (const f of data.getAllFeatures()) {
    const chain = supplyChain.getChain(f.properties.id);
    assertUnique(supplyChain.features(chain).map(x => x.properties.id));
  }
});

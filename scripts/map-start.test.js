import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMapHash, buildMapHash, DEFAULT_STATE } from '../src/modules/mapState.js';
import { normalizeChain, activeChoice } from '../src/modules/startBar.js';
import { START_CHAIN, SUPPLY_CHAINS, chainBySlug } from '../src/lib/featured.js';

// Two chains with known places; everything else is unknown to the chain view
const CHAINS = {
  'jet-fuel-frankfurt-airport': new Set(['oil-texas', 'port-rotterdam', 'refinery-rheinland']),
  'battery-materials-electric-cars': new Set(['mine-atacama', 'port-hamburg', 'processing-schwarzheide'])
};
const PLACES = new Set([...Object.values(CHAINS).flatMap(s => [...s]), 'mine-escondida']);
const deps = {
  chainIds: (slug) => CHAINS[slug] || new Set(),
  hasFeature: (id) => PLACES.has(id)
};
const normalize = (hash) => normalizeChain(parseMapHash(hash), deps);

test('the start chain is a curated chain', () => {
  assert.ok(chainBySlug(START_CHAIN));
  assert.equal(DEFAULT_STATE.view, 'chain');
  assert.equal(DEFAULT_STATE.chain, START_CHAIN);
});

test('a plain /map opens the start chain and stays plain', () => {
  const state = normalize('#map');
  assert.equal(state.view, 'chain');
  assert.equal(state.chain, START_CHAIN);
  assert.equal(buildMapHash(state), '#map');
});

test('another chain and the full map have their own links', () => {
  const battery = normalize('#map?chain=battery-materials-electric-cars');
  assert.equal(battery.chain, 'battery-materials-electric-cars');
  assert.equal(buildMapHash(battery), '#map?chain=battery-materials-electric-cars');

  const overview = normalize('#map?view=overview');
  assert.equal(overview.view, 'overview');
  assert.equal(overview.chain, null);
  assert.equal(buildMapHash(overview), '#map?view=overview');
});

test('an unknown chain falls back to the start chain', () => {
  assert.equal(normalize('#map?chain=nope').chain, START_CHAIN);
});

test('a place on the chain stays in the chain view', () => {
  const state = normalize('#map/port-rotterdam');
  assert.equal(state.view, 'chain');
  assert.equal(buildMapHash(state), '#map/port-rotterdam');
});

test('a place where another curated chain ends opens that chain', () => {
  const end = SUPPLY_CHAINS.find(c => c.slug === 'battery-materials-electric-cars').id;
  const state = normalize(`#map/${end}`);
  assert.equal(state.view, 'chain');
  assert.equal(state.chain, 'battery-materials-electric-cars');
});

test('a place outside every curated chain opens the full map (old links keep working)', () => {
  const state = normalize('#map/mine-escondida');
  assert.equal(state.view, 'overview');
  assert.equal(state.chain, null);
  assert.equal(state.feature, 'mine-escondida');
});

test('an unknown place keeps the start chain', () => {
  assert.equal(normalize('#map/does-not-exist').view, 'chain');
});

test('a country filter or other views leave the chain view', () => {
  assert.equal(normalize('#map?country=CL').view, 'overview');
  const good = normalize('#map?view=good&good=lithium');
  assert.equal(good.view, 'good');
  assert.equal(good.chain, null);
});

test('without data for the chain the full map is shown', () => {
  const state = normalizeChain(parseMapHash('#map'), { chainIds: () => new Set(), hasFeature: () => false });
  assert.equal(state.view, 'overview');
});

test('the start bar marks the matching choice', () => {
  assert.deepEqual(activeChoice(normalize('#map')), { chain: START_CHAIN });
  assert.deepEqual(activeChoice(normalize('#map?view=overview')), { overview: true });
  assert.deepEqual(activeChoice(normalize('#map?story=lebkuchen&step=2')), { story: 'lebkuchen' });
  // A chain played as a story keeps its chain marked
  assert.deepEqual(activeChoice(normalize(`#map?story=chain-${START_CHAIN}`)), { chain: START_CHAIN });
  assert.deepEqual(activeChoice(normalize('#map?view=good&good=lithium')), {});
});

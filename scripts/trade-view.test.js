import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arcLine, arcWidth } from '../src/modules/mapStyle.js';
import { exportStory, arcId, countryId } from '../src/modules/tradeStory.js';
import { netOpposite } from '../src/modules/trade.js';
import { frameAt, timeline } from '../src/modules/story.js';

test('an arc starts and ends at its countries and bends', () => {
  const line = arcLine([0, 0], [10, 0]);
  assert.deepEqual(line[0], [0, 0]);
  assert.deepEqual(line.at(-1), [10, 0]);
  assert.ok(line[16][1] > 0.5, 'bends off the straight line');
});

test('an arc stays on the flat map unless asked to wrap across the date line', () => {
  const flat = arcLine([170, 0], [-170, 0]);
  assert.equal(flat.at(-1)[0], -170);
  assert.ok(flat.every(([x]) => x >= -180 && x <= 180));
  const wrapped = arcLine([170, 0], [-170, 0], { wrap: true });
  assert.equal(wrapped.at(-1)[0], 190);
  assert.ok(wrapped.every(([x]) => x >= 170 && x <= 190));
});

test('arc width grows with the share', () => {
  assert.ok(arcWidth(0.5) > arcWidth(0.05));
  assert.equal(arcWidth(0), 1.5);
});

const profile = {
  meta: { country: 'CL', year: 2024 },
  totals: { exportUsd: 101e9 },
  top: { export: ['copper', 'lithium'] },
  exports: [
    { good: 'copper', N: 0.497, G: 0.228, rank: 1, partners: [['CN', 26e9, 0.53], ['US', 5.8e9, 0.12], ['ZZ', 2e9, 0.05], ['JP', 5.4e9, 0.11]] },
    { good: 'lithium', N: 0.06, G: 0.47, rank: 1, partners: [['CN', 4e9, 0.7], ['KR', 1e9, 0.2]] }
  ]
};
const anchors = { CL: [-71, -35], CN: [104, 35], US: [-98, 39], JP: [138, 36], KR: [127, 36] };
const names = { CL: 'Chile', CN: 'China', US: 'United States', JP: 'Japan', KR: 'South Korea' };
const ctx = { anchor: c => anchors[c], name: c => names[c], label: g => ({ copper: 'Copper', lithium: 'Lithium' })[g] };

test('the export story walks country → goods → buyers and skips the rest of the world', () => {
  const story = exportStory(profile, ctx);
  assert.deepEqual(story.steps.map(s => s.id), ['country', 'good-copper', 'buyer-copper-CN', 'buyer-copper-US', 'buyer-copper-JP', 'good-lithium', 'buyer-lithium-CN', 'buyer-lithium-KR']);
  assert.match(story.steps[1].text, /49\.7% of Chile's exports and 22\.8% of world exports, the largest exporter/);
  assert.deepEqual(story.steps[2].reveal, [countryId('CN'), arcId('copper', 'CL', 'CN')]);
});

test('the story plays with frameAt: arcs revealed earlier stay visible', () => {
  const story = exportStory(profile, ctx);
  const { starts } = timeline(story);
  const frame = frameAt(story, starts[4] + 3000);
  assert.equal(frame.visible.get(arcId('copper', 'CL', 'CN')), 1);
  assert.equal(frame.visible.get(arcId('copper', 'CL', 'JP')), 1);
  assert.ok(frame.camera.bounds);
});

test('bundled arcs start at the hub, end at their partners and share a trunk per direction', async () => {
  const { bundledArcs } = await import('../src/modules/mapStyle.js');
  const hub = [-71, -35];
  const ends = [[104, 35], [127, 36], [138, 36], [-98, 39], [-47, -15]];
  const lines = bundledArcs(hub, ends);
  assert.equal(lines.length, ends.length);
  lines.forEach((line, i) => {
    assert.deepEqual(line[0], hub);
    assert.deepEqual(line.at(-1).map(v => Math.round(v * 1e6) / 1e6), ends[i]);
  });
  // China, Korea and Japan lie in a similar direction: their arcs run together at first
  assert.deepEqual(lines[0][1], lines[1][1]);
  assert.deepEqual(lines[1][1], lines[2][1]);
  // The United States lie the other way: that arc leaves on its own
  assert.notDeepEqual(lines[3][1], lines[0][1]);
});

test('a single partner in its direction gets a plain curved arc', async () => {
  const { bundledArcs } = await import('../src/modules/mapStyle.js');
  const [line] = bundledArcs([0, 0], [[10, 0]]);
  assert.deepEqual(line[0], [0, 0]);
  assert.ok(line[20][1] > 0.3, 'bends off the straight line');
});

test('the import story walks country → imports → suppliers with arcs into the country', async () => {
  const { importStory } = await import('../src/modules/tradeStory.js');
  const de = {
    meta: { country: 'DE', year: 2024 },
    totals: { importUsd: 1.3e12 },
    top: { import: ['natural_gas'] },
    imports: [{ good: 'natural_gas', N: 0.018, G: 0.063, rank: 6, partners: [['NO', 12e9, 0.5], ['ZZ', 1e9, 0.04], ['NL', 6e9, 0.25]] }]
  };
  const where = { DE: [10, 51], NO: [8, 61], NL: [5, 52] };
  const names2 = { DE: 'Germany', NO: 'Norway', NL: 'Netherlands' };
  const story = importStory(de, { anchor: c => where[c], name: c => names2[c], label: () => 'Natural gas' });
  assert.deepEqual(story.steps.map(s => s.id), ['country', 'good-natural_gas', 'supplier-natural_gas-NO', 'supplier-natural_gas-NL']);
  assert.match(story.steps[0].text, /imported goods worth \$1300 billion/);
  assert.match(story.steps[2].text, /Norway supplied 50% of it/);
  assert.deepEqual(story.steps[2].reveal, [countryId('NO'), arcId('natural_gas', 'NO', 'DE')]);
});

test('netOpposite flags a good that runs the other way on balance, ignoring noise', () => {
  assert.equal(netOpposite({ netUsd: -2.6e9 }, 'export'), 2.6e9);
  assert.equal(netOpposite({ netUsd: -2.6e9 }, 'import'), 0);
  assert.equal(netOpposite({ netUsd: 5e9 }, 'import'), 5e9);
  assert.equal(netOpposite({ netUsd: -5e5 }, 'export'), 0, 'below $1 million');
  assert.equal(netOpposite({}, 'export'), 0, 'older data without netUsd');
});

test('the story says when a lead export is imported more on balance', () => {
  const de = {
    meta: { country: 'DE', year: 2024 },
    totals: { exportUsd: 1.5e12 },
    top: { export: ['electricity'] },
    exports: [{ good: 'electricity', N: 0.003, G: 0.073, rank: 2, netUsd: -2.62e9, partners: [['AT', 0.9e9, 0.2]] }]
  };
  const story = exportStory(de, {
    anchor: c => ({ DE: [10, 51], AT: [14, 47] })[c],
    name: c => ({ DE: 'Germany', AT: 'Austria' })[c],
    label: () => 'Electricity'
  });
  assert.match(story.steps[1].text, /On balance it imports more: \$2\.6 billion net in 2024\./);
  assert.doesNotMatch(exportStory(profile, ctx).steps[1].text, /On balance/);
});

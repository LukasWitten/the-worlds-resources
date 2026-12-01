import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tradeMarkerItems, placeMarkerItems, announcement } from '../src/modules/markerList.js';
import { usd } from '../src/modules/tradeView.js';

const world = {
  CL: { export: [{ good: 'copper', valueUsd: 50.2e9, score: 0.3, leader: true, netUsd: 50.2e9 }], import: [{ good: 'crude_oil', valueUsd: 4.6e9, score: 0.01, leader: false, netUsd: -4.6e9 }] },
  DE: { export: [{ good: 'electricity', valueUsd: 9.1e9, score: 0.02, leader: false, netUsd: -2.6e9 }], import: [{ good: 'natural_gas', valueUsd: 24e9, score: 0.06, leader: false, netUsd: -23.9e9 }] },
  AU: { export: [{ good: 'iron_ore', valueUsd: 80e9, score: 0.5, leader: true, netUsd: 80e9 }], import: [] },
  XX: { export: [{ good: 'copper', valueUsd: 99e9, score: 0.1, leader: false, netUsd: 0 }], import: [] }
};
const names = { CL: 'Chile', DE: 'Germany', AU: 'Australia' };
const labels = { copper: 'Copper', electricity: 'Electricity', iron_ore: 'Iron ore', crude_oil: 'Crude oil', natural_gas: 'Natural gas' };
const ctx = {
  year: 2024,
  source: 'CEPII BACI',
  anchor: c => (names[c] ? [0, 0] : null),
  name: c => names[c] || c,
  label: g => labels[g] || g,
  money: usd
};

test('export list: one entry per country marker, largest lead-export value first', () => {
  const items = tradeMarkerItems(world, { ...ctx, direction: 'export' });
  assert.deepEqual(items.map(i => i.code), ['AU', 'CL', 'DE'], 'XX has no map anchor, so no marker and no entry');
  assert.equal(items[0].value, '$80 bn exports');
  assert.equal(items[0].detail, 'Lead export: Iron ore');
  assert.equal(items[0].year, 2024);
  assert.equal(items[0].source, 'CEPII BACI');
  assert.equal(items[0].id, 'country:AU');
});

test('export list names global leaders and net importers of their lead export', () => {
  const items = tradeMarkerItems(world, { ...ctx, direction: 'export' });
  const chile = items.find(i => i.code === 'CL');
  const germany = items.find(i => i.code === 'DE');
  assert.deepEqual(chile.notes, ['Global leader in copper exports']);
  assert.deepEqual(germany.notes, ['Net importer: imports exceed exports by $2.6 bn in 2024']);
});

test('import list: countries without a lead import have no marker', () => {
  const items = tradeMarkerItems(world, { ...ctx, direction: 'import' });
  assert.deepEqual(items.map(i => i.code), ['DE', 'CL']);
  assert.equal(items[0].value, '$24 bn imports');
  assert.deepEqual(items[0].notes, [], 'a net importer is not noted in the import view');
});

test('a lead good without trade in the latest year says so instead of showing $0', () => {
  const items = tradeMarkerItems({ YE: { export: [{ good: 'crude_oil', valueUsd: 0, score: 0.01, leader: false, netUsd: 0 }] }, CL: world.CL },
    { ...ctx, direction: 'export', rankingYears: [2022, 2023, 2024], anchor: () => [0, 0] });
  assert.deepEqual(items.map(i => i.code), ['CL', 'YE']);
  assert.equal(items[1].value, 'No exports recorded in 2024');
  assert.deepEqual(items[1].notes, ['Lead export by the 2022–2024 average']);
});

test('the selected country is marked', () => {
  const items = tradeMarkerItems(world, { ...ctx, direction: 'export', selected: 'CL' });
  assert.deepEqual(items.filter(i => i.selected).map(i => i.code), ['CL']);
});

test('every marker in the real world.json has a value', () => {
  const index = JSON.parse(fs.readFileSync('public/data/trade/index.json', 'utf8'));
  const data = JSON.parse(fs.readFileSync(`public/data/trade/${index.latest}/world.json`, 'utf8'));
  for (const direction of ['export', 'import']) {
    const items = tradeMarkerItems(data.countries, { ...ctx, direction, anchor: () => [0, 0], name: c => c });
    assert.ok(items.length > 100);
    assert.ok(items.every(i => Number.isInteger(i.valueUsd)), `${direction}: all values present`);
    for (let i = 1; i < items.length; i++) assert.ok(items[i - 1].valueUsd >= items[i].valueUsd, 'sorted by value');
  }
});

const place = (id, props, type = 'Point') => ({ type: 'Feature', geometry: { type, coordinates: [] }, properties: { id, ...props } });
const features = [
  place('mine-b', { name: 'Mine B', type: 'extraction_site', resource: 'copper', country: 'PE', capacity: 'approx. 400,000 t', source: { name: 'USGS MCS 2026', year: 2026 } }),
  place('mine-a', { name: 'Mine A', type: 'extraction_site', resource: 'copper', country: 'CL' }),
  place('field-small', { name: 'Small field', type: 'oil_field', resource: 'crude_oil', country: 'KW', reserves_billion_bbl: 20, source: { name: 'EIA', year: '2018–2025' } }, 'Polygon'),
  place('field-big', { name: 'Big field', type: 'oil_field', resource: 'crude_oil', country: 'SA', reserves_billion_bbl: 48 }, 'Polygon'),
  place('pipe', { name: 'Pipeline', type: 'pipeline', resource: 'crude_oil' }, 'LineString')
];
const placeCtx = { label: g => labels[g] || g, countryName: c => ({ PE: 'Peru', CL: 'Chile', KW: 'Kuwait', SA: 'Saudi Arabia' })[c] || c };

test('place list: points and oil fields, no routes; fields by reserves, then by country', () => {
  const items = placeMarkerItems(features, placeCtx);
  assert.deepEqual(items.map(i => i.id), ['field-big', 'field-small', 'mine-a', 'mine-b']);
  assert.equal(items[0].value, '48 bn barrels of reserves');
});

test('a place keeps the figure, year and source recorded with it', () => {
  const mine = placeMarkerItems(features, placeCtx).find(i => i.id === 'mine-b');
  assert.equal(mine.value, 'approx. 400,000 t');
  assert.equal(mine.year, 2026);
  assert.equal(mine.source, 'USGS MCS 2026');
  assert.equal(mine.detail, 'Extraction site · Copper · Peru');
  const bare = placeMarkerItems(features, placeCtx).find(i => i.id === 'mine-a');
  assert.equal(bare.value, '');
  assert.equal(bare.source, '');
});

test('the announcement names the selection, its figure with year and its notes', () => {
  const chile = tradeMarkerItems(world, { ...ctx, direction: 'export' }).find(i => i.code === 'CL');
  assert.equal(announcement(chile), 'Chile selected. Lead export: Copper. $50 bn exports, 2024. Global leader in copper exports. Details are in the panel.');
  assert.equal(announcement(null), '');
});

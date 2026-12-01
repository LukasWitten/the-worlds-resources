import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { supplyMix, hubRatio, COMPARABLE, isComparable } from '../src/modules/supply.js';
import { productionTable, PRODUCTION_FILES } from '../src/modules/production.js';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const profile = (cc) => read(`public/data/trade/2024/by-country/${cc}.json`);
const row = (p, dir, good) => p[dir].find(r => r.good === good) || null;
const prodOf = (good, cc) => {
  for (const { file } of PRODUCTION_FILES) {
    const table = read(`public${file}`).goods[good];
    if (!table) continue;
    const t = productionTable(table, 2024);
    const r = t.rows.find(x => x.code === cc);
    return r ? { qty: r.qty, unit: t.unit } : null;
  }
  return null;
};

test('supply mix: production plus imports, imports split by value share', () => {
  const m = supplyMix({
    good: 'iron_ore', country: 'XX',
    production: { qty: 10, unit: 'kt' },
    imports: { qty: 30000, partners: [['AU', 6, 0.6], ['BR', 4, 0.4]] },
    exports: { qty: 5000 }
  });
  assert.equal(m.supply, 40000);
  assert.equal(m.domestic, 0.25);
  assert.deepEqual(m.mix.map(x => [x.code, x.share]), [['AU', 0.45], ['BR', 0.3]]);
  assert.equal(m.reliance, 25000 / 35000);
});

test('goods that count different things, or a table in an unexpected unit, give no mix', () => {
  assert.equal(isComparable('copper'), false);
  assert.equal(isComparable('coal'), false);
  assert.equal(supplyMix({ good: 'copper', production: { qty: 1, unit: 'kt' }, imports: { qty: 1, partners: [] } }), null);
  assert.equal(supplyMix({ good: 'iron_ore', production: { qty: 1, unit: 't' }, imports: { qty: 1, partners: [] } }), null);
});

test('every comparable good has a production table in the expected unit', () => {
  for (const [good, rule] of Object.entries(COMPARABLE)) {
    const table = PRODUCTION_FILES.map(({ file }) => read(`public${file}`).goods[good]).find(Boolean);
    assert.ok(table, good);
    assert.equal(table.unit, rule.unit, good);
  }
});

test('Germany relies on imports for almost all of its natural gas and crude oil', () => {
  const de = profile('DE');
  for (const good of ['natural_gas', 'crude_oil']) {
    const m = supplyMix({ good, country: 'DE', production: prodOf(good, 'DE'), imports: row(de, 'imports', good), exports: row(de, 'exports', good) });
    assert.ok(m.reliance > 0.85 && m.reliance < 1, `${good}: ${m.reliance}`);
    assert.ok(m.domestic > 0 && m.domestic < 0.15, `${good}: ${m.domestic}`);
    assert.equal(m.mix[0].code, good === 'natural_gas' ? 'NO' : 'US');
  }
});

test('the Netherlands are a trading hub for crude oil, Norway is not', () => {
  const nl = profile('NL');
  const m = supplyMix({ good: 'crude_oil', country: 'NL', production: prodOf('crude_oil', 'NL'), imports: row(nl, 'imports', 'crude_oil'), exports: row(nl, 'exports', 'crude_oil') });
  assert.ok(hubRatio({ ...m, exportsUsd: row(nl, 'exports', 'crude_oil').valueUsd }) > 4);
  const no = profile('NO');
  const n = supplyMix({ good: 'crude_oil', country: 'NO', production: prodOf('crude_oil', 'NO'), imports: row(no, 'imports', 'crude_oil'), exports: row(no, 'exports', 'crude_oil') });
  assert.equal(hubRatio({ ...n, exportsUsd: row(no, 'exports', 'crude_oil').valueUsd }), null);
  assert.equal(n.reliance, 0, 'a net exporter relies on no imports');
});

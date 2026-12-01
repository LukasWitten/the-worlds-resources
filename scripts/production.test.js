import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { productionTable, tableYears, amount, PRODUCTION_FILES } from '../src/modules/production.js';

const read = (f) => JSON.parse(fs.readFileSync(`public${f}`, 'utf8'));

test('production tables: years, ranks and shares, ZZ left out', () => {
  const table = { columns: ['country', 'mine2024', 'mine2025'], rows: [['CL', 50, 60], ['AU', 80, 70], ['ZZ', 10, 10], ['XX', 0, 0]], world: { mine2024: 140, mine2025: 140 }, unit: 't', basis: 'content' };
  assert.deepEqual(tableYears(table), [2024, 2025]);
  const t = productionTable(table, 2024);
  assert.equal(t.year, 2024);
  assert.deepEqual(t.rows.map(r => [r.code, r.rank]), [['AU', 1], ['CL', 2]]);
  assert.equal(t.rows[1].share, 50 / 140);
  assert.equal(productionTable(table, 1999).year, 2025, 'a missing year falls back to the latest');
});

test('the real files have a table with a 2024 column for every good they list', () => {
  for (const { file } of PRODUCTION_FILES) {
    const data = read(file);
    for (const [good, table] of Object.entries(data.goods)) {
      const t = productionTable(table, 2024);
      assert.equal(t.year, 2024, `${file} ${good}`);
      assert.ok(t.rows.length > 0, `${file} ${good}`);
    }
  }
});

test('amounts are written in the table unit', () => {
  assert.equal(amount(28.7, 'kb/d'), '29 thousand b/d');
  assert.equal(amount(1790, 'kb/d'), '1.79 million b/d');
  assert.equal(amount(4.128, 'bcm'), '4.1 billion m³');
  assert.equal(amount(91941, 'kt'), '92 million t');
});

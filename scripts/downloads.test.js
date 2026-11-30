import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv, toJson } from '../src/lib/downloads.js';

const download = {
  title: 'Test page',
  page: 'https://www.theworldsresources.org/test',
  citation: 'Cite me.',
  sources: [{ id: 'x', name: 'Source', license: 'Etalab-2.0', text: 'Publisher, Source, version 1 (Etalab-2.0).\nSecond line' }],
  tables: {
    trade: {
      label: 'Trade',
      description: 'values in US dollars',
      columns: [{ key: 'name', label: 'name' }, { key: 'value', label: 'value' }, { key: 'note', label: 'note' }],
      rows: [{ name: 'Côte d\'Ivoire, Rep.', value: 0.1 + 0.2, note: 'say "hi"' }, { name: 'B', value: null }]
    }
  }
};

test('CSV starts with licence and source comments, then header and escaped rows', () => {
  const lines = toCsv(download, 'trade').trimEnd().split('\n');
  assert.ok(lines[0].startsWith('# Test page'));
  assert.ok(lines.some(l => l.startsWith('# License: CC BY 4.0')));
  assert.ok(lines.some(l => l === '# Source: Publisher, Source, version 1 (Etalab-2.0). Second line'), 'line breaks in comments are flattened');
  const header = lines.findIndex(l => !l.startsWith('#'));
  assert.equal(lines[header], 'name,value,note');
  assert.equal(lines[header + 1], '"Côte d\'Ivoire, Rep.",0.3,"say ""hi"""');
  assert.equal(lines[header + 2], 'B,,');
});

test('JSON carries licence, citation and sources without the display text', () => {
  const json = JSON.parse(toJson(download));
  assert.equal(json.license.name, 'CC BY 4.0');
  assert.equal(json.citation, 'Cite me.');
  assert.deepEqual(Object.keys(json.sources[0]).sort(), ['id', 'license', 'name']);
  assert.equal(json.tables.trade.rows.length, 2);
});

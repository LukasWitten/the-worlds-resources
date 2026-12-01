import { test } from 'node:test';
import assert from 'node:assert/strict';
import { citation } from '../src/lib/cite.js';

test('text citation names author, year, title, URL, data and license', () => {
  const c = citation({ title: 'Germany: resource imports and exports (2024)', path: '/countries/germany', data: 'CEPII BACI 2024', year: 2026 });
  assert.equal(c.text, "The World's Resources contributors (2026). Germany: resource imports and exports (2024). The World's Resources. https://www.theworldsresources.org/countries/germany (data: CEPII BACI 2024; CC BY 4.0).");
});

test('BibTeX has a stable key and escapes special characters', () => {
  const c = citation({ title: 'Oil & gas: 50% {test}', path: '/routes/a-b-crude-oil', data: 'X_Y', year: 2026 });
  assert.match(c.bibtex, /^@misc\{twr-routes-a-b-crude-oil,/);
  assert.match(c.bibtex, /title {8}= \{Oil \\& gas: 50\\% test\},/);
  assert.match(c.bibtex, /note {9}= \{Data: X\\_Y\. License: CC BY 4\.0\}/);
  assert.ok(c.bibtex.endsWith('\n}'));
});

test('a source label replaces "data"', () => {
  const c = citation({ title: 'T', path: '/infrastructure/x', data: 'Operator, 2024', dataLabel: 'source', year: 2026 });
  assert.match(c.text, /\(source: Operator, 2024; CC BY 4\.0\)\.$/);
  assert.match(c.bibtex, /note {9}= \{Source: Operator, 2024\./);
});

test('a named author without data (insights)', () => {
  const c = citation({ title: 'An article', path: '/insights/an-article', author: 'Jane Doe', year: 2026 });
  assert.equal(c.text, "Jane Doe (2026). An article. The World's Resources. https://www.theworldsresources.org/insights/an-article (CC BY 4.0).");
  assert.match(c.bibtex, /author {7}= \{Jane Doe\},/);
  assert.match(c.bibtex, /note {9}= \{License: CC BY 4\.0\}/);
});

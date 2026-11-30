import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrap, ogSvg } from '../src/lib/ogImage.js';

test('wrap keeps short titles on one line', () => {
  assert.deepEqual(wrap('Germany: imports and exports', 34, 2), ['Germany: imports and exports']);
});

test('wrap breaks at words and cuts with an ellipsis after the last line', () => {
  const lines = wrap('Port of Rotterdam – Europoort Crude Terminals and the long pipeline to Cologne', 34, 2);
  assert.equal(lines.length, 2);
  assert.ok(lines.every(l => l.length <= 36));
  assert.ok(lines[1].endsWith('…'));
});

test('the preview SVG escapes the title and keeps the map inside', () => {
  const svg = ogSvg({ title: 'Oil & gas <test>', kicker: 'Resource', mapSvg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600"><rect id="map" width="1000" height="600"/></svg>' });
  assert.match(svg, /Oil &amp; gas &lt;test&gt;/);
  assert.match(svg, /<rect id="map"/);
  assert.equal((svg.match(/<svg/g) || []).length, 1, 'the map body is inlined without its own <svg>');
});

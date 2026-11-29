/**
 * Compact world outlines for the static map images of the website
 * (src/lib/staticMap.js). Built from Natural Earth admin 0 countries 1:50m
 * (public domain), see lib.js for the download.
 *
 *   npm run data:world   → src/data/world.json
 *
 * Coordinates are rounded to 0.01° (about 1 km) and simplified with
 * Douglas–Peucker; tiny islands are dropped. The file is committed, so the site
 * builds without data-raw/.
 */

import fs from 'node:fs';
import path from 'node:path';
import { RAW_DIR, readDbf, readShpPolygons, requireFile } from './lib.js';

const SHP = path.join(RAW_DIR, 'naturalearth', 'ne_50m_admin_0_countries.shp');
const OUT = 'src/data/world.json';
const EPSILON = 0.01; // degrees
const MIN_AREA = 0.005; // square degrees; smaller rings are left out

requireFile(SHP, 'Download Natural Earth admin 0 countries (1:50m), see scripts/pipeline/lib.js.');

const round = (n) => Math.round(n * 100) / 100;

function simplify(points, epsilon) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a], [bx, by] = points[b];
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1e-12;
    let max = 0, index = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      const d = Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
      if (d > max) { max = d; index = i; }
    }
    if (max > epsilon && index > 0) {
      keep[index] = 1;
      stack.push([a, index], [index, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** A closed ring starts and ends at the same point: simplify its two halves separately. */
function simplifyRing(ring, epsilon) {
  const mid = Math.floor(ring.length / 2);
  return [...simplify(ring.slice(0, mid + 1), epsilon), ...simplify(ring.slice(mid), epsilon).slice(1)];
}

const area = (ring) => Math.abs(ring.reduce((s, [x1, y1], i) => {
  const [x2, y2] = ring[(i + 1) % ring.length];
  return s + x1 * y2 - x2 * y1;
}, 0) / 2);

const shapes = readShpPolygons(SHP);
const records = readDbf(SHP.replace(/\.shp$/, '.dbf'));
const countries = [];
let points = 0;
shapes.forEach((rings, i) => {
  const iso2 = records[i]?.ISO_A2_EH;
  if (!iso2 || iso2 === 'AQ') return;
  const out = rings
    .filter(ring => area(ring) >= MIN_AREA)
    .map(ring => simplifyRing(ring, EPSILON).map(([x, y]) => [round(x), round(y)]))
    .filter(ring => ring.length >= 4);
  if (!out.length) return;
  points += out.reduce((s, r) => s + r.length, 0);
  countries.push({ iso2: iso2 === '-99' ? null : iso2, rings: out });
});

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({
  source: 'Natural Earth, Admin 0 – Countries, 1:50m (public domain), simplified',
  countries
}));
console.log(`${countries.length} countries, ${points} points → ${OUT} (${Math.round(fs.statSync(OUT).size / 1024)} kB)`);

/**
 * Pure drawing helpers of the map page (no MapLibre import, so they run in tests):
 * look of each route type, the flowing-dash pattern at a time t, and the
 * bounds of a set of features.
 */

/** Line look per route type: width (px), dash pattern (in line widths) and flow speed (line widths per second). */
export const ROUTE_STYLES = {
  pipeline: { width: 4, dash: [2, 2], speed: 11 },
  shipping_route: { width: 3, dash: [2, 3.33], speed: 11 },
  rail_corridor: { width: 3.5, dash: [1.14, 1.71], speed: 16 },
  road_corridor: { width: 3, dash: [0.67, 2], speed: 17 },
  power_line: { width: 3.5, dash: [3.43, 1.14], speed: 29 }
};
export const ROUTE_TYPES = Object.keys(ROUTE_STYLES);

/**
 * Dash pattern of `dash` ([dash, gap]) shifted by `phase` (0 ≤ phase < dash + gap),
 * as a MapLibre dasharray. Pure, so the same t always gives the same picture.
 */
export function shiftedDash([a, b], phase) {
  const p = ((phase % (a + b)) + (a + b)) % (a + b);
  return p < a ? [a - p, b, p, 0] : [0, b - (p - a), a, p - a];
}

/**
 * Steps per dash period. MapLibre keeps every distinct dash pattern in a texture
 * atlas of limited size, so the phase snaps to a few steps instead of taking
 * endless new values (5 route types × 16 steps = 80 patterns).
 */
export const DASH_STEPS = 16;

/** Phase of a route type's dashes at time t (ms): the dashes move from the start of the route to its end. */
export function dashPhase(type, t) {
  const { dash, speed } = ROUTE_STYLES[type];
  const length = dash[0] + dash[1];
  const raw = (length - ((speed * t) / 1000) % length) % length;
  return ((Math.floor((raw / length) * DASH_STEPS) % DASH_STEPS) / DASH_STEPS) * length;
}

/** [[west, south], [east, north]] of a set of GeoJSON features, or null. */
export function featureBounds(features) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const visit = (c) => {
    if (typeof c[0] === 'number') {
      w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]);
    } else c.forEach(visit);
  };
  for (const f of features || []) if (f?.geometry?.coordinates) visit(f.geometry.coordinates);
  return Number.isFinite(w) ? [[w, s], [e, n]] : null;
}

/**
 * A curved trade arc from a to b ([lon, lat]) as a list of points: a quadratic
 * curve bending to the left of the direction of travel, so arcs in both
 * directions between two countries do not overlap. By default the arc stays
 * on the flat world map (−180…180°), so a country and all its partners fit
 * into one view; wrap: true takes the short way across the date line instead.
 */
export function arcLine(a, b, { bend = 0.18, points = 32, wrap = false } = {}) {
  const [x1, y1] = a;
  let [x2, y2] = b;
  if (wrap && x2 - x1 > 180) x2 -= 360;
  else if (wrap && x1 - x2 > 180) x2 += 360;
  const dx = x2 - x1, dy = y2 - y1;
  // Control point: the middle of the chord, shifted perpendicular to it
  const cx = (x1 + x2) / 2 - dy * bend;
  const cy = (y1 + y2) / 2 + dx * bend;
  const line = [];
  for (let i = 0; i <= points; i++) {
    const t = i / points;
    const u = 1 - t;
    const y = u * u * y1 + 2 * u * t * cy + t * t * y2;
    line.push([u * u * x1 + 2 * u * t * cx + t * t * x2, Math.max(-85, Math.min(85, y))]);
  }
  return line;
}

/** Arc width in px for a share (0–1) of the country's trade in the good. */
export const arcWidth = (share) => 1.5 + 9 * Math.sqrt(Math.max(0, share));

/**
 * Trade arcs that leave (or reach) one hub country, lightly bundled at the hub
 * (EP item 14a): partners in a similar direction share a short trunk before
 * their arcs fan out, so ten arcs from Chile leave as two or three strands
 * instead of ten. No general edge bundling: only the part near the hub is shared.
 *
 * hub:  [lon, lat] of the selected country
 * ends: [[lon, lat], …] of its partners
 * Returns one line per end, each from the hub to its end (the import view
 * reverses them). Pure, so the same input always gives the same picture.
 */
export function bundledArcs(hub, ends, { maxGap = 35, maxSpread = 70, trunk = 0.28, maxTrunk = 22, bend = 0.18, points = 40 } = {}) {
  const [hx, hy] = hub;
  const deg = 180 / Math.PI;
  const items = ends.map(([x, y], i) => {
    const dx = x - hx, dy = y - hy;
    return { i, x, y, d: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) * deg };
  });
  const lines = new Array(ends.length);

  // Partners at the hub itself (or right next to it) get a plain arc
  const far = items.filter(it => it.d > 1e-6);
  for (const it of items) if (it.d <= 1e-6) lines[it.i] = [hub, [it.x, it.y]];

  // Group by direction: sort by angle, start a new group at gaps wider than maxGap
  // or when a group would spread over more than maxSpread degrees
  const sorted = [...far].sort((a, b) => a.angle - b.angle);
  let groups = [];
  for (const it of sorted) {
    const g = groups.at(-1);
    if (g && it.angle - g.at(-1).angle <= maxGap && it.angle - g[0].angle <= maxSpread) g.push(it);
    else groups.push([it]);
  }
  // Angles wrap around at ±180°: join the last and first group if they are close
  if (groups.length > 1) {
    const first = groups[0], last = groups.at(-1);
    if (first[0].angle + 360 - last.at(-1).angle <= maxGap && first.at(-1).angle + 360 - last[0].angle <= maxSpread) {
      groups = [[...last, ...first], ...groups.slice(1, -1)];
    }
  }

  for (const group of groups) {
    // Shared direction (mean of the unit vectors) and trunk length (a share of the nearest partner's distance)
    let ux = 0, uy = 0;
    for (const it of group) { ux += (it.x - hx) / it.d; uy += (it.y - hy) / it.d; }
    const norm = Math.hypot(ux, uy) || 1;
    ux /= norm; uy /= norm;
    const L = Math.min(maxTrunk, trunk * Math.min(...group.map(it => it.d)));
    const shared = group.length > 1;
    // Junction: the arcs of a group run together up to here
    const jx = hx + ux * L * (shared ? 0.55 : 0), jy = hy + uy * L * (shared ? 0.55 : 0);
    for (const it of group) {
      const dx = it.x - hx, dy = it.y - hy;
      // Same bend as arcLine (to the left of the direction of travel), applied near the end
      const cx = (hx + it.x) / 2 - dy * bend, cy = (hy + it.y) / 2 + dx * bend;
      const p1 = [jx + ux * L, jy + uy * L];
      const p2 = [it.x + (cx - it.x) * 0.6, it.y + (cy - it.y) * 0.6];
      const line = shared ? [[hx, hy]] : [];
      for (let k = 0; k <= points; k++) {
        const t = k / points, u = 1 - t;
        const x = u * u * u * jx + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * it.x;
        const y = u * u * u * jy + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * it.y;
        line.push([x, Math.max(-85, Math.min(85, y))]);
      }
      lines[it.i] = line;
    }
  }
  return lines;
}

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

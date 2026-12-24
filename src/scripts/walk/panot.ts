/*
  Panot de flor, the flower-patterned cement tile of Barcelona and Badalona pavements.
  The pattern follows Path of Leash Resistance 2 (world/shaders/panot_paving.gdshader):
  a ring in the middle and four petal rings on the diagonals, each petal clipped where it
  would cross the middle ring's hollow. Pure math so it can be tested without a canvas.

  Coordinates are tile-local, u and v in [0, 1) across one tile.
*/

export const PANOT = {
  centerRadius: 0.135,
  petalOffset: 0.168,
  petalRadius: 0.162,
  ringWidth: 0.044,
  /** Half-width of the joint between tiles, as a fraction of the tile. */
  joint: 0.012,
} as const;

const ring = (x: number, y: number, cx: number, cy: number, r: number) =>
  Math.abs(Math.hypot(x - cx, y - cy) - r);

/** Distance (in tile units) from the nearest groove centerline; 0 on a groove. */
export function panotGrooveDistance(u: number, v: number): number {
  const x = u - 0.5, y = v - 0.5;
  const { centerRadius, petalOffset: o, petalRadius } = PANOT;
  let d = ring(x, y, 0, 0, centerRadius);
  // The petals stop at the middle ring: inside its hollow only the middle ring shows.
  if (Math.hypot(x, y) > centerRadius) {
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      d = Math.min(d, ring(x, y, sx * o, sy * o, petalRadius));
    }
  }
  return d;
}

/**
 * Surface height at a point of the tile, 0..1: 1 on the raised face, low in the grooves
 * and lowest in the joints. `aa` is the antialiasing width in tile units (about a pixel).
 */
export function panotHeight(u: number, v: number, aa = 0.004): number {
  const half = PANOT.ringWidth / 2;
  const d = panotGrooveDistance(u, v);
  const groove = 1 - smooth(half - aa, half + aa, d);
  const edge = Math.min(u, v, 1 - u, 1 - v);
  const joint = 1 - smooth(PANOT.joint - aa, PANOT.joint + aa, edge);
  return Math.min(1 - 0.55 * groove, 1 - 0.85 * joint);
}

function smooth(e0: number, e1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

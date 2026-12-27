/*
  The rise at the port end of the promenade, after Santtu's street views and the ICGC aerial. On the beach
  side is a small flat square, with a row of trees and long benches and a branch of the boardwalk along its
  edge. Behind it broad low steps climb toward the port. On the hotel's side the ground is a plain slope up
  toward the sea, under trees, and the steps taper out into it. The town's flag flies at the top. World
  coordinates, and free of three.js so node --test can read it.
*/
export type Pt = readonly [number, number];

/** Everything raised or paved here: from the promenade's edge out over the beach, the sea and the boat yard. Convex. */
export const RISE: readonly Pt[] = [[330, -20], [357.7, -20], [357.7, -45.6], [343, -45], [333.4, -43.4], [330, -33.4]];
/** The steps climb toward +x: where they start, how many there are, how deep and how high each is. */
export const STEPS = { x0: 342, n: 13, deep: 1.05, high: 0.165 } as const;
export const RISE_H = STEPS.n * STEPS.high;
/** The slope climbs toward the sea, from `z0` to the top at `z1`. */
export const SLOPE = { z0: -20.4, z1: -41.4 } as const;
/** The boardwalk's branch along the beach side of the small square. */
export const RISE_DECK = { x0: 330.05, x1: 332.7, z0: -33, z1: -20.2 } as const;

export function inRise(x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = RISE.length - 1; i < RISE.length; j = i++) {
    const [ax, az] = RISE[i], [bx, bz] = RISE[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
/** How high the slope is at `z`, and where it is `h` high. */
export const slopeAt = (z: number): number => Math.max(0, Math.min(RISE_H, (RISE_H * (SLOPE.z0 - z)) / (SLOPE.z0 - SLOPE.z1)));
export const slopeZ = (h: number): number => SLOPE.z0 - (h / RISE_H) * (SLOPE.z0 - SLOPE.z1);
/** Where step `k` (1 to n) starts. */
export const stepX = (k: number): number => STEPS.x0 + (k - 1) * STEPS.deep;
/** How high the ground is there above the square: the slope, cut down on the beach side to a line through the middle of the steps. */
export const riseHeight = (x: number, z: number): number => Math.max(0, Math.min(slopeAt(z), STEPS.high * ((x - STEPS.x0) / STEPS.deep + 0.5)));

/** The part of `poly` where `f` is not negative. */
export function clip(poly: readonly Pt[], f: (x: number, z: number) => number): Pt[] {
  return poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length], u = f(...p), v = f(...q), out: Pt[] = u >= 0 ? [p] : [];
    if (u * v < 0) { const t = u / (u - v); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    return out;
  });
}
/** The flag and the lamp mast at the top. */
export const RISE_FLAG: Pt = [354.4, -43.9];
export const RISE_MAST: Pt = [356.2, -42.2];
/** The trees, where the aerial has them: a row on the small square, the rest over the slope. */
export const RISE_TREES: readonly Pt[] = [
  [337.4, -21.6], [340.4, -23.8], [339.2, -27], [340.6, -30.6], [339.6, -36.4],
  [347.2, -22.2], [350.6, -25.4], [353.9, -23], [354.6, -29.4], [352.2, -32.4], [356.1, -26.4], [355.6, -36], [356.3, -32.8],
];
/** The long benches (x, z, turn). */
export const RISE_BENCHES: readonly (readonly [number, number, number])[] = [
  [337.3, -24.6, Math.PI / 2], [337, -29, Math.PI / 2], [337.3, -33.4, Math.PI / 2], [340.2, -33.7, Math.PI / 2], [337.6, -40, Math.PI / 2],
  [352.4, -27.6, 0.2], [354.2, -39.2, 0.2],
];
export const RISE_BENCH = { len: 2.6, deep: 0.56 } as const;
/** The railing round the top, from the white wall over the rocks to the yard's corner. */
export const RISE_RAIL: readonly Pt[] = [[351.2, -45.1], [357.45, -45.35], [357.45, -26]];
/** The white wall at the sea end of the steps. */
export const RISE_WALL: readonly Pt[] = [[342.6, -44.75], [351.2, -45.1]];
/** Low bushes in the sand beside the boardwalk's branch. */
export const RISE_BUSHES: readonly Pt[] = [[328.9, -22.4], [327.6, -23.6], [329.1, -24.6], [327.9, -25.9], [329.2, -26.9], [329, -29.6], [329.2, -32.2], [328.4, -34], [330, -35.6]];

/*
  The rise at the port end of the promenade, after Santtu's street views and the ICGC aerial. On the beach
  side is a small flat square, with a row of trees and long benches and a branch of the boardwalk along its
  edge. Behind it broad low steps climb toward the port. On the hotel's side the ground is a plain slope up
  toward the sea, under trees, and the steps taper out into it. The town's flag flies at the top. World
  coordinates, and free of three.js so node --test can read it.
*/
export type Pt = readonly [number, number];

/** Everything raised or paved here: from the promenade's edge out over the beach, the sea and the boat yard. Convex. */
export const RISE: readonly Pt[] = [[410, -20], [437.7, -20], [437.7, -45.6], [423, -45], [413.4, -43.4], [410, -33.4]];
/** The steps climb toward +x: where they start, how many there are, how deep and how high each is. */
export const STEPS = { x0: 422, n: 13, deep: 1.05, high: 0.165 } as const;
export const RISE_H = STEPS.n * STEPS.high;
/** The slope climbs toward the sea, from `z0` to the top at `z1`. */
export const SLOPE = { z0: -20.4, z1: -41.4 } as const;
/** The boardwalk's branch along the beach side of the small square. */
export const RISE_DECK = { x0: 410.05, x1: 412.7, z0: -33, z1: -20.2 } as const;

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
export const RISE_FLAG: Pt = [434.4, -43.9];
export const RISE_MAST: Pt = [436.2, -42.2];
/** The trees, where the aerial has them: a row on the small square, the rest over the slope. */
export const RISE_TREES: readonly Pt[] = [
  [417.4, -21.6], [420.4, -23.8], [419.2, -27], [420.6, -30.6], [419.6, -36.4],
  [427.2, -22.2], [430.6, -25.4], [433.9, -23], [434.6, -29.4], [432.2, -32.4], [436.1, -26.4], [435.6, -36], [436.3, -32.8],
];
/** The long benches (x, z, turn), all facing the sea: on the small square, and on the plain slope clear of the steps. */
export const RISE_BENCHES: readonly (readonly [number, number, number])[] = [
  [415.2, -24.8, 0.16], [415.4, -29.4, 0.16], [415.6, -34, 0.16], [419.4, -33.6, 0.16], [416.9, -39.6, 0.16],
  [432.4, -27.6, 0.16], [433.7, -34.2, 0.16],
];
export const RISE_BENCH = { len: 2.6, deep: 0.56 } as const;
/** The railing round the top, from the white wall over the rocks to the yard's corner. */
export const RISE_RAIL: readonly Pt[] = [[431.2, -45.1], [437.45, -45.35], [437.45, -26]];
/** The white wall at the sea end, above the drop to the rocks and the water. */
export const RISE_WALL: readonly Pt[] = [[413.7, -43.25], [423, -44.8], [431.2, -45.1]];
/** The spit of rocks that ends the beach, from the small square's corner straight out to sea: its middle line from `a` to `b`, half as wide as `w` says at each end. Beyond it, up to the boat yard's rocks, is open water. */
export const SPIT = { a: [410.6, -36.8], b: [407.8, -75], w: [1.7, 4.3] } as const;
/** Where the sand stops, under the spit. */
export const SAND_END = 413.5;
/** The middle of the spit at `z`, and half its width there. */
export const spitAt = (z: number): { x: number; w: number } => { const t = (SPIT.a[1] - z) / (SPIT.a[1] - SPIT.b[1]); return { x: SPIT.a[0] + (SPIT.b[0] - SPIT.a[0]) * t, w: SPIT.w[0] + (SPIT.w[1] - SPIT.w[0]) * Math.sqrt(Math.max(0, Math.min(1, t))) }; };
/** How far toward the beach the small square reaches at `z`. */
export const riseEdge = (z: number): number => (z > -33.4 ? 410 : z > -43.4 ? 410 + ((-33.4 - z) / 10) * 3.4 : 413.4);
/** Low bushes in the sand beside the boardwalk's branch. */
export const RISE_BUSHES: readonly Pt[] = [[408.9, -22.4], [407.6, -23.6], [409.1, -24.6], [407.9, -25.9], [409.2, -26.9], [409, -29.6], [409.2, -32.2], [408.4, -34], [410, -35.6]];

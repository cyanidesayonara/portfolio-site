/*
  Between Pep Ventura and Carrer de Ponent, after the ICGC map and aerial: Carrer del General Weyler and
  Carrer de Cervantes run inland from La Rambla to the avenue through low terraces and are crossed by
  Indústria, Progrés and Alfons XII. By the tracks stand brick flats round a yard that opens toward the sea, a
  school court and a fenced plot; up from Indústria lies Plaça del Cotonifici, a row of trees down one side and
  tall flats along the other. Carrer de Ponent closes it toward Gorg.
  World coordinates, and free of Three.js so node --test can read them. The layout data's zones `cot…` match
  these (a test checks).
*/
interface Rect { x0: number; x1: number; z0: number; z1: number }
type Spot = readonly [number, number];

/** All of it, from Pep Ventura's last houses to Carrer de Ponent; its long streets run on to the avenue. */
export const COT = { x0: 341.5, x1: 432, z0: 34, z1: 217 } as const;
/** Where the Rambla ends inland (walkers come up the streets from here). */
const MOUTH = 33.6;

/** The streets, houses to houses. */
export const COT_STREETS = {
  weyler: { x0: 341.5, x1: 348.5, z0: 34, z1: 217 },
  cervantes: { x0: 373.8, x1: 380.8, z0: 34, z1: 217 },
  industria: { x0: 341.5, x1: 421.5, z0: 60, z1: 66 },
  progres: { x0: 341.5, x1: 421.5, z0: 104, z1: 110 },
  alfons: { x0: 341.5, x1: 421.5, z0: 150, z1: 156 },
} as const satisfies Record<string, Rect>;
/** Carrer de Ponent, from La Rambla up to the avenue. Its far pavement is in Gorg's, Rambla del Gorg's and Palau i Parc's bounds; it is open to them outside `walls`. */
export const PONENT_WALK = { x0: 421.5, x1: 434, z0: 34, z1: 219, walls: [106, 196] } as const;
/** Plaça del Cotonifici. */
export const COT_SQUARE = { x0: 393.5, x1: 411, z0: 66, z1: 104 } as const;
/** The yard between the brick flats, open toward La Rambla. */
export const BRICK_YARD = { x0: 357.5, x1: 364.8, z0: 34, z1: 52 } as const;
/** The way from La Rambla to the square, and the school's court beside it. */
export const COT_PASSAGE = { x0: 393.5, x1: 399.5, z0: 34, z1: 60 } as const;
export const SCHOOL_COURT = { x0: 399.5, x1: 409, z0: 34, z1: 47 } as const;
/** Empty ground inside a building fence, all weeds. */
export const DRY_PLOT = { x0: 409, x1: 421.5, z0: 34, z1: 60 } as const;

/** The square's floor: bands of red and pale paving across it, as in the aerial. */
export const COT_BANDS: readonly (Rect & { red: boolean })[] = [
  { x0: 397.6, x1: 409.4, z0: 74, z1: 84, red: true }, { x0: 397.6, x1: 409.4, z0: 84, z1: 89, red: false }, { x0: 397.6, x1: 409.4, z0: 89, z1: 99, red: true },
];
/** The row down the terraces' side, and a few on their own out in the square. */
export const COT_TREES: readonly Spot[] = [
  ...Array.from({ length: 8 }, (_, i) => [395.6, 68.8 + i * 4.7] as const),
  [403.2, 77.2], [404.6, 86.5], [402.8, 95.4],
];
/** Benches (x, z, turn): under the row, looking over the square, and two back to back with the tall flats. */
export const COT_BENCHES: readonly (readonly [number, number, number])[] = [
  [396.9, 71.2, -Math.PI / 2], [396.9, 80.6, -Math.PI / 2], [396.9, 90, -Math.PI / 2], [396.9, 99.4, -Math.PI / 2],
  [410.2, 75, Math.PI / 2], [410.2, 94, Math.PI / 2],
  [358.3, 42, -Math.PI / 2], [364, 47, Math.PI / 2],
];
export const YARD_TREES: readonly Spot[] = [[361.2, 39], [361.2, 47.6]];
/** Street trees on Progrés and Alfons XII, against the houses on the sunny side. */
export const COT_STREET_TREES: readonly Spot[] = [354, 366, 386.6, 399, 414].flatMap((x) => [[x, 109.3], [x, 155.3]] as const);
/** Carrer de Ponent's rows of plane trees, one on each pavement by the curb, and its lamps between those on the town's side. */
export const PONENT_TREES: readonly Spot[] = [
  ...[40, 54, 72, 90, 98, 118, 126, 142, 162, 170, 184].map((z) => [PONENT_WALK.x0 + 2.3, z] as const),
  ...[35, 56, 67, 78, 89, 100, 116, 127, 138, 147, 162, 173, 184].map((z) => [PONENT_WALK.x0 + 9.9, z] as const),
];
/** La Rambla between the lane by the tracks and the houses: two staggered rows of trees with benches between, and lamps by the lane. */
export const COT_STRIP_TREES: readonly Spot[] = Array.from({ length: 10 }, (_, i) => [[346 + i * 8, 24], [350 + i * 8, 29.8]] as const).flat().filter(([x]) => x < 420);
export const COT_STRIP_BENCHES: readonly number[] = [350, 366, 382, 398, 414];
export const COT_STRIP_LAMPS: readonly Spot[] = [356, 372, 388, 404, 418].map((x) => [x, 22.4] as const);

export const COT_LAMPS: readonly Spot[] = [
  [PONENT_WALK.x0 + 2.4, 48], [PONENT_WALK.x0 + 2.4, 84], [PONENT_WALK.x0 + 2.4, 130], [PONENT_WALK.x0 + 2.4, 176],
  [348, 48], [342, 84], [348, 130], [342, 180], [374.3, 52], [380.3, 90], [374.3, 124], [380.3, 176],
  [394.1, 48], [408.2, 67.6], [410.3, 85], [398.4, 102.8], [361.2, 51.2],
];

/** Walks for the townspeople. */
export const COT_PATHS: [number, number][][] = [
  [[396.5, 36], [396.5, 59], [396.5, 62], [400.4, 68], [400.4, 90], [400, 102.4], [400, 105.4], [380.2, 105.4], [380.2, 100], [380.2, 67], [380.2, 61], [396.5, 61], [396.5, 36]],
  [[342.3, 36], [342.3, 58], [342.3, 112], [342.3, 148], [342.3, 212], [342.3, 148], [342.3, 112], [342.3, 58], [342.3, 36]],
  [[374.4, 36], [374.4, 58], [374.4, 102], [374.4, 148], [374.4, 212], [374.4, 148], [374.4, 102], [374.4, 58], [374.4, 36]],
  [[422.5, 36], [422.5, 58], [422.5, 100], [422.5, 148], [422.5, 214], [422.5, 148], [422.5, 100], [422.5, 58], [422.5, 36]],
  [[432.4, 40], [432.4, 98], [432.4, 150], [432.4, 214], [432.4, 150], [432.4, 98], [432.4, 40]],
  [[420.6, 104.8], [402, 104.8], [350, 104.8], [402, 104.8], [420.6, 104.8]],
  [[344, 27], [372, 27], [404, 27], [419.6, 27], [404, 27], [372, 27], [344, 27]],
];

const M = 0.4, S = COT_STREETS, P = PONENT_WALK;
/** Where a walker's middle may be: each shape less a margin at its walls, run on into the next at its open sides. */
const OPEN: readonly Rect[] = [
  ...[S.weyler, S.cervantes].map((s) => ({ x0: s.x0 + M, x1: s.x1 - M, z0: MOUTH, z1: 219 })),
  { x0: P.x0 + M, x1: P.x1 - M, z0: MOUTH, z1: P.z1 },
  // On into Pep Ventura at one end and Carrer de Ponent at the other.
  ...[S.industria, S.progres, S.alfons].map((s) => ({ x0: s.x0 - 1, x1: s.x1 + 1, z0: s.z0 + M, z1: s.z1 - M })),
  { x0: COT_SQUARE.x0 + M, x1: COT_SQUARE.x1 - M, z0: COT_SQUARE.z0 - 1, z1: COT_SQUARE.z1 + 1 },
  { x0: BRICK_YARD.x0 + M, x1: BRICK_YARD.x1 - M, z0: MOUTH, z1: BRICK_YARD.z1 - M },
  { x0: COT_PASSAGE.x0 + M, x1: COT_PASSAGE.x1 - M, z0: MOUTH, z1: COT_PASSAGE.z1 + 1 },
  { x0: COT_PASSAGE.x1 - 1, x1: SCHOOL_COURT.x1 - M, z0: MOUTH, z1: SCHOOL_COURT.z1 - M },
];

/** Is (x, z) in this part of town, Carrer de Ponent and its far pavement included? */
export const inCotonifici = (x: number, z: number): boolean => z > MOUTH && (x > COT.x0 && x <= P.x0 ? z < 218 : x > P.x0 && x < P.x1 && z < P.z1);

/** Keep a walker in the streets and squares: the nearest open spot. */
export function clampCotonifici(x: number, z: number): { x: number; z: number } {
  let best = { x, z }, d = Infinity;
  for (const o of OPEN) {
    const cx = Math.max(o.x0, Math.min(o.x1, x)), cz = Math.max(o.z0, Math.min(o.z1, z)), e = (cx - x) ** 2 + (cz - z) ** 2;
    if (e < d) { d = e; best = { x: cx, z: cz }; }
  }
  // Past the shopfronts on the Rambla: straight back out of the wall, not round the corner into a street.
  if (z < MOUTH + 1 && Math.abs(best.x - x) > z - MOUTH) return { x, z: MOUTH };
  return best;
}

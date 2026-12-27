/*
  El Progrés, the low old quarter between La Fàbrica and Pep Ventura, after the ICGC aerial and
  OpenStreetMap: Carrer de la Conquista, Carrer de Sagunt and a third street run inland
  from the tracks and are crossed by Indústria, Progrés, Guifré, Alfons XII and Francesc Macià. By
  the tracks lies Plaça d'Ernest Lluch, sand under trees; up from La Llauna lies Plaça del Gas, two
  rows of trees and a pair of ball courts. Alfons XII and Francesc Macià are the ways from Plaça de
  Pompeu Fabra to Pep Ventura.
  World coordinates, and free of Three.js so node --test can read them. The layout data's zones
  `gas…` match these (a test checks).
*/
interface Rect { x0: number; x1: number; z0: number; z1: number }

/** All of it that can be walked, from the Rambla's houses to the far side of Carrer de Francesc Macià. */
export const GAS = { x0: 176, x1: 276, z0: 33.5, z1: 196 } as const;
/** Where the Rambla ends inland (walkers come up the streets from here). */
const MOUTH = 33.6;

/** The streets, houses to houses. */
export const GAS_STREETS = {
  conquista: { x0: 196, x1: 203, z0: 33.5, z1: 196 },
  sagunt: { x0: 212.5, x1: 219.5, z0: 33.5, z1: 196 },
  third: { x0: 253, x1: 260, z0: 33.5, z1: 196 },
  industria: { x0: 176, x1: 276, z0: 60, z1: 66 },
  progres: { x0: 176, x1: 276, z0: 104, z1: 110 },
  guifre: { x0: 176, x1: 276, z0: 123, z1: 129 },
  alfons: { x0: 176, x1: 276, z0: 150, z1: 156 },
  macia: { x0: 176, x1: 276, z0: 187, z1: 196 },
} as const satisfies Record<string, Rect>;
export const LLUCH = { x0: 176, x1: 196, z0: 33.5, z1: 60 } as const;
export const GAS_SQUARE = { x0: 219.5, x1: 240, z0: 66, z1: 104 } as const;

/** The roadways in them: one lane, and on the streets that run inland a row of parked cars beside it. */
export const GAS_ROADS: readonly (Rect & { along: 'x' | 'z' })[] = [
  ...[199.5, 216, 256.5].map((x) => ({ x0: x - 2.3, x1: x + 2.3, z0: 29.2, z1: 193, along: 'z' as const })),
  { x0: 197.2, x1: 258.8, z0: 29.2, z1: 32.4, along: 'x' },
  { x0: 197.2, x1: 258.8, z0: 61.4, z1: 64.6, along: 'x' },
  { x0: 197.2, x1: 258.8, z0: 105.4, z1: 108.6, along: 'x' },
  { x0: 197.2, x1: 258.8, z0: 124.4, z1: 127.6, along: 'x' },
  { x0: 197.2, x1: 258.8, z0: 151.4, z1: 154.6, along: 'x' },
  { x0: 197.2, x1: 258.8, z0: 189.6, z1: 193, along: 'x' },
];
/** Cars parked along the three streets, on the side away from the sun: middle, and paint. */
export const GAS_CARS: readonly { x: number; z: number; paint: number }[] = [
  ...[41, 46.4, 71, 76.6, 88, 115.4, 135, 140.6, 162, 173.6].map((z, i) => ({ x: 201, z, paint: i * 3 })),
  ...[39.4, 50, 55.4, 72.4, 83.6, 95, 116, 134.6, 145.2, 160.4, 166, 180].map((z, i) => ({ x: 214.4, z, paint: i * 5 + 1 })),
  ...[43.4, 54, 73.4, 79, 96.4, 117, 136, 141.4, 164, 169.6, 175.2].map((z, i) => ({ x: 254.9, z, paint: i * 3 + 2 })),
];

/** Sand under the trees: Plaça d'Ernest Lluch, and the length of Plaça del Gas toward La Llauna. */
export const LLUCH_SAND = { x0: 178.2, x1: 194.6, z0: 36, z1: 57.6 } as const;
export const GAS_SAND = { x0: 221, x1: 238.4, z0: 68, z1: 86.6 } as const;
export const LLUCH_TREES: readonly (readonly [number, number])[] = [
  [180.6, 38.6], [186.2, 39.4], [192, 38.4], [181, 44.6], [191.8, 45], [180.4, 50.6], [186.6, 51.4], [192.2, 51], [183, 55.6], [189.6, 55.4],
];
/** Two rows down the sand of Plaça del Gas, with an open walk between them. */
export const GAS_TREES: readonly (readonly [number, number])[] = [
  ...[70.6, 76.8, 83].flatMap((z) => [[224.2, z], [235.2, z]] as const),
];
/** The two courts side by side at the far end, one hoop each way. */
export const GAS_COURTS = { x0: 221, x1: 238.4, z0: 91, z1: 102.6 } as const;
/** The low glazed hut between the sand and the courts. */
export const GAS_HUT = { x0: 221, x1: 226.4, z0: 87.4, z1: 90 } as const;
/** Street trees: along Progrés and Alfons XII, against the houses on the sunny side. */
export const GAS_STREET_TREES: readonly (readonly [number, number])[] = [207.6, 227, 233.6, 246.4].flatMap((x) => [[x, 109.3], [x, 155.3]] as const);
/** The new stretch of the Rambla, z 14.3..33.5: its trees and benches (level.ts has the lamps on either side). */
export const STRIP_TREES: readonly (readonly [number, number])[] = [179, 187, 195, 203.4, 211.4, 219.4, 227.4, 235.4, 243.4, 261, 269].flatMap((x) => (Math.abs(x - 254) < 6 ? [] : [[x, 17], [x + 3.4, 25.4]] as const));
export const STRIP_LAMPS: readonly (readonly [number, number])[] = [[183, 15.6], [207.4, 15.6], [231.4, 15.6], [247.6, 15.6], [265, 15.6]];

export const GAS_LAMPS: readonly (readonly [number, number])[] = [
  [178, 35], [194.8, 58.8], [221, 67.2], [239, 67.2], [220.3, 88.4], [239.2, 90.4],
  [196.6, 85], [219, 98.4], [253.5, 87], [196.6, 118], [219, 141], [253.5, 128.4], [196.6, 168], [219, 172], [253.5, 184],
];

/** Walks for the townspeople. */
export const GAS_PATHS: [number, number][][] = [
  [[196.7, 36], [196.7, 62.8], [220.2, 62.8], [220.2, 89], [220.2, 103.6], [241, 104.7], [219, 104.7], [219, 126], [219, 104.7], [220.2, 89], [220.2, 62.8], [196.7, 62.8], [196.7, 36]],
  [[229.7, 67.6], [229.7, 86], [229.7, 67.6], [239, 65.3], [253.5, 65.3], [253.5, 103], [253.5, 65.3], [239, 65.3], [229.7, 67.6]],
  [[187, 35], [189.6, 41.6], [186, 47.5], [184.6, 58], [186, 47.5], [189.6, 41.6], [187, 35]],
  [[180, 150.7], [212, 150.7], [252, 150.7], [274, 150.7], [252, 150.7], [212, 150.7], [180, 150.7]],
  [[180, 194.6], [228, 194.6], [274, 194.6], [228, 194.6], [180, 194.6]],
  [[180, 21], [214, 21.6], [247, 22.8], [276, 24], [306, 24.4], [276, 24], [247, 22.8], [214, 21.6], [180, 21]],
];

const M = 0.4, S = GAS_STREETS;
/** Where a walker's middle may be: each shape less a margin at its walls, run on into the next at its open sides. */
const OPEN: readonly Rect[] = [
  ...[S.conquista, S.sagunt, S.third].map((s) => ({ x0: s.x0 + M, x1: s.x1 - M, z0: MOUTH, z1: S.macia.z1 - M })),
  // Closed by La Fàbrica's houses at one end; at the other, three run on into Pep Ventura.
  { x0: GAS.x0 + M, x1: GAS.x1 + 2, z0: S.industria.z0 + M, z1: S.industria.z1 - M },
  { x0: GAS.x0 + M, x1: GAS.x1 + 2, z0: S.progres.z0 + M, z1: S.progres.z1 - M },
  { x0: GAS.x0 + M, x1: GAS.x1 - M, z0: S.guifre.z0 + M, z1: S.guifre.z1 - M },
  { x0: GAS.x0 - 1, x1: GAS.x1 + 2, z0: S.alfons.z0 + M, z1: S.alfons.z1 - M },
  { x0: GAS.x0 - 1, x1: GAS.x1 + 2, z0: S.macia.z0 + M, z1: S.macia.z1 - M },
  { x0: LLUCH.x0 + M, x1: LLUCH.x1 + 1, z0: MOUTH, z1: LLUCH.z1 + 1 },
  // The pavement in front of La Llauna, which stands back from the Rambla.
  { x0: S.sagunt.x1 - 1, x1: S.third.x0 + 1, z0: MOUTH, z1: 35.1 },
  { x0: GAS_SQUARE.x0 - 1, x1: GAS_SQUARE.x1 - M, z0: GAS_SQUARE.z0 - 1, z1: GAS_SQUARE.z1 + 1 },
];

/** Is (x, z) in, or a step past the end of, this part of town? */
export const inGas = (x: number, z: number) => z > MOUTH && z < GAS.z1 + 1 && x > GAS.x0
  && x < GAS.x1 + ([S.industria, S.progres, S.alfons, S.macia].some((s) => z > s.z0 && z < s.z1) ? 1.2 : 0);

/** Keep a walker in the streets and squares: the nearest open spot. */
export function clampGas(x: number, z: number): { x: number; z: number } {
  let best = { x, z }, d = Infinity;
  for (const o of OPEN) {
    const cx = Math.max(o.x0, Math.min(o.x1, x)), cz = Math.max(o.z0, Math.min(o.z1, z)), e = (cx - x) ** 2 + (cz - z) ** 2;
    if (e < d) { d = e; best = { x: cx, z: cz }; }
  }
  // Past the shopfronts on the Rambla: straight back out of the wall, not round the corner into a street.
  if (z < MOUTH + 1 && Math.abs(best.x - x) > z - MOUTH) return { x, z: MOUTH };
  return best;
}

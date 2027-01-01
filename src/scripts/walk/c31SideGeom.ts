/*
  The town between the old inland edge of the walk and the C-31, after the ICGC map and aerial, from Avinguda
  del President Companys to Carrer de Ponent: the school and the old houses behind Dalt de la Vila, the top of
  Avinguda d'en Martí Pujol with its two towers, the empty field at Coll i Pujol, the Rambla de Sant Joan
  slanting up to Plaça del Baró de Maldà, Plaça del Mag Li-Chang between its brick flats, the round church of
  Sant Pau, Plaça de Badalona with its ball court, and Plaça de Joan Miró. One street runs along the motorway
  past all of it (c31Geom.ts).
  World coordinates, and free of Three.js so node --test can read them. Roadways: townRoadsGeom.ts; houses and
  paving: the layout data. The builder: c31Side.ts.
*/
import { BRIDGES, C31, SIDE, SIDE_X0, besideC31, deckOf } from './c31Geom.ts';

interface Rect { x0: number; x1: number; z0: number; z1: number }
type Spot = readonly [number, number];
/** x, z, turn. One at turn 0 looks inland, one at a quarter turn toward Barcelona. */
type Bench = readonly [number, number, number];

/** Where the walk used to end: the houses along the avenue have their backs here. */
export const SIDE_Z0 = 256;
/** The districts, from Montgat's side on; each also holds its stretch of the motorway. */
export const SIDE_AREAS = {
  santfelip: { x0: SIDE_X0, x1: 39, z0: SIDE_Z0, z1: 376 },
  collipujoldalt: { x0: 39, x1: 176, z0: SIDE_Z0, z1: 407 },
  barodemalda: { x0: 176, x1: 250, z0: SIDE_Z0, z1: 407 },
  lichang: { x0: 250, x1: 309, z0: SIDE_Z0, z1: 407 },
  placabadalona: { x0: 309, x1: 394, z0: SIDE_Z0, z1: 407 },
} as const satisfies Record<string, Rect>;
export type SideArea = keyof typeof SIDE_AREAS;
/** z of the houses' fronts on the street along the motorway. */
export const frontZ = (x: number): number => besideC31(x, SIDE.front);

// ---- Streets ---------------------------------------------------------------------------------
/** The streets that run inland, houses to houses. They go on from the avenue's side streets. */
export const SIDE_STREETS = {
  pujol: { x0: 39.4, x1: 54 }, oriol: { x0: 77, x1: 83 }, santJoan: { x0: 111, x1: 125 }, collPujol: { x0: 146, x1: 153 }, batlloria: { x0: 163.5, x1: 169.5 },
  conquista: { x0: 196, x1: 203 }, sagunt: { x0: 212.5, x1: 219.5 }, servet: { x0: 253, x1: 260 }, saragossa: { x0: 290, x1: 297 }, canigo: { x0: 309, x1: 317 },
  weyler: { x0: 341.5, x1: 348.5 }, cervantes: { x0: 373.8, x1: 380.8 },
} as const;
/** Those of them that come through the houses on the avenue: here one walks out of the old map. */
export const MOUTHS: readonly (readonly [number, number])[] = (['pujol', 'oriol', 'santJoan', 'conquista', 'sagunt', 'servet', 'canigo', 'weyler', 'cervantes'] as const).map((k) => [SIDE_STREETS[k].x0, SIDE_STREETS[k].x1]);
/** Carrer de Sant Gonçal, which is Carrer de Font i Escolà from the Rambla de Sant Joan on. */
export const CROSS_STREET = { x0: 54, x1: 380.8, z0: 280, z1: 286 } as const;
/** Carrer de la Camèlia, behind the car park. */
export const CAMELIA = { x0: 169.5, x1: 212, z0: 312, z1: 318 } as const;

// ---- Behind the hill ---------------------------------------------------------------------------
/** The school's yard: its ball court and, across a low step, the smaller children's part. The railings have a gate. */
export const SCHOOL = { x0: -55, x1: -15, z0: 257, z1: 267 } as const;
export const SCHOOL_YARDS: readonly Rect[] = [{ x0: -55, x1: -35, z0: 267, z1: 281 }, { x0: -35, x1: -15, z0: 267, z1: 286 }];
export const SCHOOL_GATE = { x0: -39.4, x1: -36.4, z: 281 } as const;
export const SCHOOL_COURT31: Rect = { x0: -53.4, x1: -43.4, z0: 268.6, z1: 279.8 };
export const SCHOOL_SAND: Rect = { x0: -30.6, x1: -19.4, z0: 272, z1: 282 };
export const SCHOOL_PLAY = { tower: { x: -27, z: 277 }, rider: { x: -21.6, z: 277 } } as const;
/** Cars left along the quiet end of the street: how far along, on the motorway's side. */
export const QUIET_CARS: readonly number[] = [-96, -90.2, -78, -66.4, -60.6, -37, -25, -19.2, -7.4, 10, 21.6];

// ---- Coll i Pujol ------------------------------------------------------------------------------
/** The field nobody has built on, up to the pavement of the street by the motorway, and what is left of a house on its corner. */
export const FIELD = { x0: 91, x1: 145, z0: 287.6 } as const;
export const fieldEnd = (x: number): number => frontZ(x) - 0.6;
export const RUINS: readonly (Rect & { h: number })[] = [
  { x0: 134, x1: 142, z0: 313, z1: 313.5, h: 1.5 }, { x0: 134, x1: 134.5, z0: 313.5, z1: 317.6, h: 0.9 }, { x0: 141.5, x1: 142, z0: 313.5, z1: 320, h: 1.9 }, { x0: 137, x1: 141.5, z0: 319.5, z1: 320, h: 0.6 },
];

// ---- The Rambla de Sant Joan, the car park and Plaça del Baró de Maldà ---------------------------
/** The middle of the Rambla at a given z: it slants toward Barcelona on its way up from Carrer de la Conquista. */
export const SANT_JOAN = { z0: 286, z1: 337, half: 7.9 } as const;
export const santJoanX = (z: number): number => 203 + (z - 286) * 0.5294;
export const CAR_PARK31: Rect = { x0: 171, x1: 194, z0: 288, z1: 311 };
/** Cars in it: x, z, turn, paint. */
export const PARK_CARS: readonly (readonly [number, number, number, number])[] = [
  [173.4, 291.4, 1.57, 3], [176.5, 291.1, 1.6, 8], [182.4, 291.5, -1.55, 1], [188.2, 291.2, 1.58, 11], [174.8, 307.4, -1.57, 6], [180.6, 307.7, 1.53, 14], [183.7, 307.3, -1.6, 2], [191.6, 307.6, 1.57, 9],
];
/** The half ring of steps one can sit on at the inland end of Plaça del Baró de Maldà: open toward the sea. */
export const MALDA_SEAT = { x: 206.4, z: 328, r: 4.6, tiers: 2, tread: 0.75, rise: 0.42 } as const;
export const MALDA_FOUNTAIN: Spot = [214.6, 330.4];

// ---- Plaça del Mag Li-Chang ------------------------------------------------------------------------
export const LICHANG: Rect = { x0: 267, x1: 283, z0: 286, z1: 337 };
export const LICHANG_LAWNS: readonly Rect[] = [{ x0: 268.4, x1: 272.8, z0: 303, z1: 325 }, { x0: 277.2, x1: 281.6, z0: 303, z1: 325 }];
/** The pale half round at its inland end, and the two long benches across its near one. */
export const LICHANG_STAGE = { x: 275, z: 333, r: 5.4 } as const;
export const LICHANG_SEATS: readonly Rect[] = [{ x0: 268.4, x1: 273, z0: 300, z1: 300.7 }, { x0: 277, x1: 281.6, z0: 300, z1: 300.7 }];

// ---- Sant Pau, Plaça de Badalona, Plaça de Joan Miró ---------------------------------------------------
export const SANT_PAU_CHURCH = { x: 330, z: 267.6, r: 8, h: 7.4 } as const;
export const BADALONA: Rect = { x0: 317, x1: 341.5, z0: 300, z1: 337 };
export const BADALONA_COURT: Rect = { x0: 325, x1: 338, z0: 306, z1: 331 };
/** Steps to sit on: each row is a tread `deep`, one `rise` higher than the one before it, from `z0` inland or from `x0` toward Barcelona. */
export const GRADES: readonly (Rect & { rows: number; rise: number; along: 'x' | 'z' })[] = [
  { x0: 350, x1: 359.6, z0: 331, z1: 334.6, rows: 3, rise: 0.42, along: 'x' }, { x0: 390.7, x1: 394, z0: 309, z1: 331, rows: 3, rise: 0.42, along: 'z' },
];
/** The green beside Carrer del General Weyler, below the steps. */
export const WEYLER_GREEN: Rect = { x0: 350, x1: 359.6, z0: 304.4, z1: 326 };
export const MIRO: Rect = { x0: 380.8, x1: 394, z0: 302, z1: 337 };

// ---- On the pavements ------------------------------------------------------------------------------------
const every = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step + 1e-6) + 1 }, (_, i) => from + i * step);
const offBridges = (pad: number) => (x: number) => BRIDGES.every((b) => Math.abs(x - b.x) > b.half + pad);
const beside = (xs: readonly number[], off: number): Spot[] => xs.map((x) => [x, besideC31(x, off)] as const);
/** The trees on the motorway's verge, and the lamps along the street's curb there. */
export const VERGE_TREES: readonly Spot[] = beside(every(-120, 426, 10.5).filter(offBridges(2.2)), -8.9);
export const VERGE_LAMPS: readonly Spot[] = beside(every(-114, 462, 24).filter(offBridges(1.5)), -12.45);
export const SIDE_TREES: readonly Spot[] = [
  // The school.
  [-32.6, 270], [-17.4, 270], [-32.6, 283.6], [-17.4, 283.6],
  // The top of Martí Pujol, and round its towers.
  ...[262, 273.5, 296].flatMap((z): Spot[] => [[41, z], [52.4, z]]), [87, 291], [87, 300], [87, 309], [59, 304.6], [66, 306],
  ...[260, 268, 276].flatMap((z): Spot[] => [[113.2, z], [122.8, z]]),
  // The Rambla de Sant Joan, in two rows, and Plaça del Baró de Maldà.
  ...every(290, 332, 7).flatMap((z): Spot[] => [[santJoanX(z) - 5.4, z], [santJoanX(z) + 5.4, z]]), [198, 320.6], [198, 333.8], [205.4, 320.2],
  // Plaça de Sant Pau and Plaça de Badalona.
  [319.6, 259], [319.4, 277.6], [340, 277.6], ...[303, 311, 319, 327, 335].map((z): Spot => [319.4, z]), [384, 306], [384, 318], [384, 330],
];
export const SIDE_PINES: readonly (readonly [number, number, number])[] = [
  [270.6, 308, 7.2], [279.4, 313, 7.8], [270.6, 320, 7.6], [353, 309, 7.4], [356.4, 320, 7.9], [98, 312, 6.8], [128, 296, 7.4],
];
export const SIDE_BENCHES: readonly Bench[] = [
  [-33.8, 275, Math.PI / 2], [-33.8, 279.6, Math.PI / 2],
  [85, 295.4, -Math.PI / 2], [85, 304.6, -Math.PI / 2], [62.4, 303.4, 0],
  ...[293.5, 307.5, 321.5].flatMap((z): Bench[] => [[santJoanX(z) - 4.9, z, Math.PI / 2], [santJoanX(z) + 4.9, z, -Math.PI / 2]]),
  [198.2, 325, Math.PI / 2], [198.2, 330, Math.PI / 2],
  [272, 290, 0], [278, 290, 0], [321, 307, Math.PI / 2], [321, 315, Math.PI / 2], [321, 323, Math.PI / 2], [339.6, 262, -Math.PI / 2],
  [385.6, 312, Math.PI / 2], [385.6, 324, Math.PI / 2],
  // Under the trees by the motorway, looking back at the houses.
  ...every(208, 424, 27).filter(offBridges(2)).map((x): Bench => [x, besideC31(x, -10.3), Math.PI]),
];
export const SIDE_LAMPS: readonly Spot[] = [
  [-44.5, 283.2], [40.2, 267.6], [53.3, 285], [40.2, 290], [70, 290.8], [88.6, 295], [112, 264], [124, 272], [100, 286.8], [132, 286.8], [147.45, 292], [147.45, 309], [164.2, 300], [170.2, 320],
  [197, 262], [213.3, 262], [195.4, 300], ...[300.6, 314.6, 328.6].map((z): Spot => [santJoanX(z) + 6.6, z]), [206.6, 322.6], [253.6, 268], [253.6, 292], [253.6, 312], [269, 288], [281, 288], [267.6, 301.8], [268, 328], [282, 328],
  [296.2, 300], [290.8, 318], [310.9, 268], [316.2, 292], [310.9, 312], [322, 279], [339.4, 258], [323.4, 304.6], [323.4, 332.6], [342.3, 292], [348, 314], [347.7, 268], [374.4, 270], [374.4, 294], [374.4, 316], [386.4, 304], [386.4, 334.6],
];
export const SIDE_BINS: readonly Spot[] = [[85.2, 300], [209.4, 319.6], [273.6, 289.4], [321.2, 311], [387, 315], [-35.9, 283.4]];
/** Posts where cars must not go: into the quiet end of the street, and up the Rambla. */
export const SIDE_POSTS: readonly Spot[] = [...[-17.9, -16, -14.1].map((o): Spot => [-108, besideC31(-108, o)]), ...[197.6, 200, 202.4, 205, 207.4].map((x): Spot => [x, 287])];
/** Street name plates on the corners: where, which way, what. */
export const SIDE_PLATES: readonly { x: number; z: number; ry: number; name: string }[] = [
  { x: 39.4, z: 260.2, ry: Math.PI / 2, name: 'Avinguda d\'en Martí Pujol' }, { x: 54, z: 276.1, ry: -Math.PI / 2, name: 'Carrer de Sant Gonçal' }, { x: 153, z: 288.8, ry: -Math.PI / 2, name: 'Carrer de Coll i Pujol' },
  { x: 203, z: 277.3, ry: -Math.PI / 2, name: 'Carrer de la Conquista' }, { x: 220, z: 288.6, ry: -Math.PI / 2, name: 'Rambla de Sant Joan' }, { x: 260, z: 259.8, ry: -Math.PI / 2, name: 'Carrer de Miquel Servet' },
  { x: 183.5, z: 318, ry: Math.PI, name: 'Carrer de la Camèlia' }, { x: 267, z: 288.4, ry: Math.PI / 2, name: 'Plaça del Mag Li-Chang' }, { x: 297, z: 289.95, ry: -Math.PI / 2, name: 'Carrer de Saragossa' },
  { x: 309, z: 289.7, ry: Math.PI / 2, name: 'Carrer del Canigó' }, { x: 341.5, z: 289.9, ry: Math.PI / 2, name: 'Carrer del General Weyler' }, { x: 373.8, z: 259, ry: Math.PI / 2, name: 'Carrer de Cervantes' },
  { x: 325.2, z: 300, ry: 0, name: 'Plaça de Badalona' }, { x: 384, z: 302, ry: 0, name: 'Plaça de Joan Miró' },
];

/** Walks for the townspeople. */
const along = (a: number, b: number, off: number, step = 24): [number, number][] => { const n = Math.max(1, Math.round(Math.abs(b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return [x, besideC31(x, off)]; }); };
const back = (l: [number, number][]): [number, number][] => [...l, ...l.slice(1, -1).reverse()];
export const C31_SIDE_PATHS: [number, number][][] = [
  back([[-120.6, 252], [-120.6, 262], ...along(-112, 38, -20.3)]), back(along(-108, 60, -11.5)), back(along(52, 196, -20.3)), back(along(80, 250, -11.5)), back(along(236, 340, -20.2)), back(along(262, 430, -11.5)),
  back([[42.4, 240], [42.4, 256], [42.4, 284], [42.4, 303]]), back([[80, 242], [80, 283], [92.8, 289], [89.4, 302], [89.2, 314]]), back([[118, 242], [118, 283], [120, 300], [112, 318]]),
  back([[146.6, 288], [146.6, 300], [146.6, 326]]), back([[199.5, 242], [199.5, 283], [201.2, 287], [209, 297.5], [224, 326], [229, 335]]), back([[216, 242], [216, 283], [240, 283.9], [252, 284]]),
  back([[259.4, 242], [259.4, 280], [259.4, 300], [259.4, 334]]), back([[275, 288], [275, 299], [275, 314], [275, 327], [268.2, 334.6]]), back([[293.5, 288], [293.5, 311], [293.5, 334]]),
  back([[309.7, 242], [309.7, 280], [309.7, 300], [309.7, 334]]), [[320, 262], [320, 270], [321.6, 277.6], [330, 278.6], [338, 276.6], [339.6, 268], [336, 258.6], [324, 258.4]],
  back([[322.5, 302], [322.5, 318], [322.5, 334.4]]), back([[344, 242], [344, 280], [344, 300], [344, 336], [344, 348.6], [345, 359]]), back([[380, 242], [380, 280], [380.1, 303.4], [382.6, 309], [387.6, 309], [388, 320], [387.6, 334]]),
  back([[172.4, 315], [190, 315], [207, 315], [209.6, 318.6]]), back([[-50.4, 295.4], [-49.5, 305]]),
];

// ---- Where one can walk ------------------------------------------------------------------------------------
const M = 0.4;
/** As far toward Barcelona: the street behind the park by the Palau. Beyond its roadway one only walks. */
export const SIDE_END = 547.5;
const WALK_BRIDGES = BRIDGES.filter((b) => b.walk).map((b) => ({ x0: b.x - b.half + M, x1: b.x + b.half - M, z1: deckOf(b).z1 + 0.6 }));
const bridgeAt = (x: number, pad = 0) => WALK_BRIDGES.find((b) => x > b.x0 - pad && x < b.x1 + pad);
/** The furthest inland anybody gets at `x`: the railing on the trench's lip. */
const lip = (x: number) => besideC31(x, SIDE.walk);
/** Inland of the old edge of the walk, as far as the motorway. Houses, fences and walls in here have solids of their own. */
export const inC31Side = (x: number, z: number): boolean => x > SIDE_X0 + 0.3 && (x <= 432 ? z > 254.6 || (z > 239.4 && x > 39.4 && x < 421.4) : z > 337.2);
/** Keep a walker there, and on the two bridges. */
export function clampC31Side(x: number, z: number): { x: number; z: number } {
  const over = z > lip(x) + 0.01;
  const b = over ? bridgeAt(x, 1) : undefined;
  if (b) return { x: Math.max(b.x0, Math.min(b.x1, x)), z: Math.min(b.z1, z) };
  const cx = Math.max(SIDE_X0 + M + 0.3, Math.min(SIDE_END, x));
  return { x: cx, z: Math.min(lip(cx), z) };
}
/** Half the trench with its railing, for whoever needs to keep clear of it. */
export const TRENCH_PAD = C31.half + 0.4;

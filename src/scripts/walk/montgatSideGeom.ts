/*
  The Montgat side, after the ICGC map and aerial: what lies between Carrer de Prim and Parc de Can
  Solei. Seaward of Carrer de Sant Bru, from Prim toward Montgat: Carrer de Torrebadal, the brick houses
  of Can Mercader round their own square, Carrer del Triomf, Carrer de Joan Peiró with Plaça de Casagemes
  (casagemesGeom.ts) and Plaça Carme Guasch, and Carrer de Martí i Julià at the edge of the map. Inland of
  it, beside the park: Carrer de la Seu d'Urgell, Plaça de les Gavines before the old cemetery, the law
  courts, and Avinguda del President Companys below Dalt de la Vila.
  World coordinates, and free of Three.js so node --test can read them. Roadways: townRoadsGeom.ts; houses
  and paving: the layout data. The builder: montgatSide.ts.
*/
import type { Rect } from './civicKit';

type Spot = readonly [number, number];
type Bench = readonly [number, number, number];

/** Seaward of Carrer de Sant Bru: Casagemes, and Can Mercader between Carrer del Triomf and Carrer de Torrebadal. */
export const CASAGEMES = { x0: -312, x1: -258, z0: 34, z1: 172 } as const;
export const CAN_MERCADER = { x0: -258, x1: -204, z0: 34, z1: 172 } as const;
/** Inland of it: Carrer de Sant Bru from the park on, and what is behind it up to the C-31's verge. */
export const GAVINES = { x0: -218, x1: -110, z0: 172, z1: 256 } as const;
/** Carrer de Rivero, from Carrer de Prim through the houses to Carrer del Triomf. */
export const RIVERO = { x0: -258, x1: -170, z0: 77, z1: 83 } as const;

// ---- Plaça Carme Guasch ------------------------------------------------------------------
export const GUASCH = { x0: -312, x1: -278, z0: 86, z1: 108 } as const;
export const GUASCH_SAND: Rect = { x0: -307, x1: -283, z0: 89.4, z1: 104.6 };
export const GUASCH_TREES: readonly Spot[] = [[-304.6, 91.6], [-295, 91.2], [-285.6, 91.6], [-304.6, 102.4], [-295, 102.8], [-285.6, 102.4]];
export const GUASCH_PLAY = { tower: { x: -299.6, z: 97 }, swings: { x: -290.6, z: 97 }, rider: { x: -294.9, z: 97.2 } } as const;
export const GUASCH_FOUNTAIN: Spot = [-281.2, 97];
/** The sports hall between the two squares. */
export const PAVELLO = { x0: -312, x1: -281, z0: 66, z1: 86 } as const;

// ---- Can Mercader ------------------------------------------------------------------------
/** The square between the houses, paved in terracotta, with a way in on each short side. */
export const MERCADER_FLOOR: readonly Rect[] = [{ x0: -242, x1: -224, z0: 94, z1: 128 }, { x0: -237, x1: -229, z0: 83, z1: 94 }, { x0: -236, x1: -230, z0: 128, z1: 138 }];
export const MERCADER_TREES: readonly Spot[] = [[-238.6, 99.6], [-227.4, 99.6], [-238.6, 122], [-227.4, 122]];
export const MERCADER_PLANTER = { x: -233, z: 111, len: 6, wid: 2.6 } as const;
/** The green by Carrer de Sant Bru, and the ball court on it. */
export const MERCADER_LAWN: Rect = { x0: -230, x1: -218, z0: 142, z1: 166 };
export const MERCADER_COURT: Rect = { x0: -248, x1: -233, z0: 143, z1: 165 };
export const MERCADER_PINES: readonly (readonly [number, number, number])[] = [[-226.6, 146, 7.4], [-221.4, 152.6, 7.9], [-226.4, 160.2, 7.6]];
export const TORREBADAL_TREES: readonly Spot[] = [43, 57, 70, 91, 104, 117, 130, 143, 156].map((z) => [-206.3, z] as const);

// ---- Behind Carrer de Sant Bru -------------------------------------------------------------
/** Cementiri del Sant Crist, inside its wall, and its gate on Plaça de les Gavines. */
export const CEMETERY = { x0: -203, x1: -155, z0: 221, z1: 253.4, gate: -179, half: 2.1, wall: 2.9 } as const;
export const CYPRESSES: readonly Spot[] = [
  ...[225.4, 230.6, 235.8, 241].flatMap((z): Spot[] => [[-182.6, z], [-175.4, z]]), ...[-199.6, -193.4, -187.6, -170.4, -164.6, -158.4].map((x): Spot => [x, 223.6]),
];
/** Rows of niches: the long one at the back and one along each side. */
export const NICHES: readonly Rect[] = [{ x0: -198, x1: -160, z0: 249.4, z1: 252.4 }, { x0: -202, x1: -199.4, z0: 228, z1: 246 }, { x0: -158.6, x1: -156, z0: 228, z1: 246 }];
/** Plane trees on Plaça de les Gavines and the little square beside the cemetery, and along the two streets that lead inland. */
export const GAVINES_TREES: readonly Spot[] = [
  [-201, 217], [-192, 217], [-166, 217], [-157, 217], [-148.6, 226], [-148.6, 236], [-148.6, 246],
  ...[188.6, 196.4, 204.2, 222, 231, 240, 249].map((z): Spot => [-216.4, z]), ...[189, 197.5, 206, 219, 229, 239, 249].map((z): Spot => [-113.6, z]),
  ...[225, 235, 245].map((z): Spot => [-206, z]), ...[226, 235.5, 245].map((z): Spot => [-123.4, z]),
];

// ---- On the pavements ----------------------------------------------------------------------
/** Benches: x, z, turn. One at turn 0 looks inland, one at a quarter turn toward Barcelona. */
export const CASAGEMES_BENCHES: readonly Bench[] = [[-300, 88.2, 0], [-290.4, 88.2, 0], [-300, 105.8, Math.PI], [-290.4, 105.8, Math.PI]];
export const MERCADER_BENCHES: readonly Bench[] = [[-241.2, 106.4, Math.PI / 2], [-241.2, 115.6, Math.PI / 2], [-224.8, 106.4, -Math.PI / 2], [-224.8, 115.6, -Math.PI / 2], [-230.6, 149, -Math.PI / 2], [-230.6, 158, -Math.PI / 2], [-206.2, 63.4, -Math.PI / 2], [-206.2, 110.4, -Math.PI / 2]];
export const GAVINES_BENCHES: readonly Bench[] = [[-196.4, 219.2, Math.PI], [-161.6, 219.2, Math.PI], [-148.4, 231, -Math.PI / 2], [-148.4, 241, -Math.PI / 2], [-113.4, 193.2, -Math.PI / 2], [-113.4, 224, -Math.PI / 2], [-113.4, 244, -Math.PI / 2]];
export const CASAGEMES_LAMPS: readonly Spot[] = [[-277.4, 38.4], [-270.6, 70], [-309.6, 88.2], [-281.2, 88.2], [-309.6, 105.8], [-281.2, 105.8], [-270.6, 122], [-277.4, 141], [-270.6, 160]];
export const MERCADER_LAMPS: readonly Spot[] = [
  [-250.6, 44], [-257.4, 66], [-250.6, 98], [-257.4, 124], [-250.6, 148], [-206.1, 50], [-206.1, 97.4], [-206.1, 136.6], [-206.1, 163], [-240.8, 126.6], [-225.2, 96], [-230.5, 140.6], [-230.5, 167.2],
];
export const GAVINES_LAMPS: readonly Spot[] = [[-196, 181.4], [-176, 181.4], [-148, 181.4], [-132, 181.4], [-216.6, 192.4], [-216.6, 227], [-169.4, 194], [-185.4, 219.4], [-172.6, 219.4], [-152.8, 231], [-113.4, 202], [-113.4, 234]];
/** Tiled street name plates on the corners: where, which way, what. */
export const PLATES: readonly { x: number; z: number; ry: number; name: string }[] = [
  { x: -216, z: 50.6, ry: Math.PI / 2, name: 'Carrer de Torrebadal' }, { x: -216, z: 84.6, ry: Math.PI / 2, name: 'Carrer de Torrebadal' },
  { x: -250, z: 50.6, ry: -Math.PI / 2, name: 'Carrer del Triomf' }, { x: -270, z: 50.6, ry: -Math.PI / 2, name: 'Carrer de Joan Peiró' },
];
/** Posts that keep cars out of the streets one only walks in. */
export const POSTS: readonly Spot[] = [-255.6, -254, -252.4].flatMap((x): Spot[] => [[x, 34.6], [x, 76]]).concat([-276, -274, -272].flatMap((x): Spot[] => [[x, 34.6], [x, 171.4]]), [-214.6, -213.1, -211.3, -209.8].map((x): Spot => [x, 76]));

/** Walks for the townspeople. */
export const MONTGAT_SIDE_PATHS: [number, number][][] = [
  [[-275.2, 36], [-275.2, 60], [-275.2, 97], [-275.2, 170], [-275.2, 97], [-275.2, 60]],
  [[-256.6, 36], [-256.6, 80], [-256.6, 168], [-256.6, 80]],
  [[-274, 55], [-254, 55], [-233, 55], [-211, 55], [-233, 55], [-254, 55]],
  [[-208, 36], [-208, 80], [-208, 168], [-208, 80]],
  [[-233, 84], [-233, 97], [-236, 110], [-233, 125], [-233, 139], [-231.9, 153], [-231.9, 170], [-231.9, 153], [-233, 139], [-230, 125], [-229.6, 110], [-233, 97]],
  [[-310.6, 87], [-296, 86.8], [-279.6, 87], [-279.6, 107], [-296, 107.2], [-310.6, 107]],
  [[-206, 173], [-168, 173], [-130, 173], [-112.4, 173], [-130, 173], [-168, 173]],
  [[-210.6, 215], [-211.4, 232], [-211.4, 251.6], [-211.4, 232]],
  [[-209.3, 184], [-209.3, 205], [-208, 214.2], [-179, 214.4], [-153, 214.4], [-130, 214], [-119, 214.4], [-118, 232], [-118, 252], [-118, 232], [-119, 214.4], [-130, 214], [-153, 214.4], [-179, 214.4], [-208, 214.2], [-209.3, 205]],
];

// ---- Where one can walk --------------------------------------------------------------------
const M = 0.4;
/** Seaward of Carrer de Sant Bru and past the houses along Carrer de Prim. Houses and walls in here have solids of their own. */
export const inMontgatSide = (x: number, z: number): boolean => z > 33.6 && z <= CAN_MERCADER.z1 - M && (x < CAN_MERCADER.x1 || inRivero(x, z));
/** In the mouth of Carrer de Rivero, the only way through those houses. */
export const inRivero = (x: number, z: number): boolean => x >= CAN_MERCADER.x1 && x < RIVERO.x1 && z > RIVERO.z0 + M && z < RIVERO.z1 - M;
/** Keep a walker there: only Carrer de Rivero leads out toward Carrer de Prim. */
export function clampMontgatSide(x: number, z: number): { x: number; z: number } {
  return { x: z > RIVERO.z0 + M && z < RIVERO.z1 - M ? x : Math.min(CAN_MERCADER.x1 - M, x), z };
}
/** Plaça Carme Guasch lies open to Carrer de Martí i Julià. */
export const openToEdge = (z: number): boolean => z > GUASCH.z0 + M && z < GUASCH.z1 - M;

// ---- La Rambla and the promenade in front -----------------------------------------------------
/** What lines them from the old end of the walk (x -204) to Carrer de Martí i Julià. */
const every = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
/** Where a street comes out on La Rambla, and nothing stands in front of it. */
const MOUTHS = [[-278, -270], [-258, -250], [-216, -204]] as const;
/** La Rambla's two rows of date palms. */
export const FRONT_PALMS: readonly Spot[] = [
  ...every(-308, -220, 8).filter((x) => !MOUTHS.some(([a, b]) => x > a - 1 && x < b + 1)).map((x): Spot => [x, 31]), ...every(-304, -200, 8).map((x): Spot => [x, 16.6]),
];
export const FRONT_LAMPS: readonly Spot[] = every(-300, -204, 16).map((x) => [x, 15.4] as const);
/** Benches in pairs between the palms, their backs to the railway. */
export const FRONT_BENCHES: readonly Spot[] = [-292, -276, -260, -244, -228, -212].flatMap((x): Spot[] => [[x - 1.6, 15.8], [x + 1.6, 15.8]]);
export const FRONT_TERRACES: readonly Spot[] = [[-296, 21], [-290, 21], [-293, 26.5], [-238, 21], [-232, 21], [-235, 26.5]];
/** A way sign by the mouth of Carrer del Triomf. */
export const FRONT_SIGN: Spot = [-248.6, 32.2];
/** The promenade: palms along the railway, masts, concrete benches, and tamarisks in the strip before the sand. */
export const PROM_PALMS: readonly Spot[] = every(-306, -210, 12).map((x) => [x, 3] as const);
export const PROM_LAMPS: readonly Spot[] = every(-300, -204, 24).map((x) => [x, -1.5] as const);
/** Ways down to the sand (`ramps` in the layout data). */
export const FRONT_RAMPS = [-248, -280] as const;
export const PROM_BENCHES: readonly number[] = every(-300, -204, 12).filter((x) => FRONT_RAMPS.every((r) => Math.abs(x - r) > 4.5));
export const PROM_TAMARISKS: readonly Spot[] = [[-214.6, -17.4], [-220.4, -14], [-233, -17.6], [-257.4, -17.4], [-262.6, -14.2], [-270, -17.6], [-290, -17.4], [-296.4, -14]];
/** Parasols on the sand. */
export const BEACH_PARASOLS: readonly Spot[] = [[-212, -29], [-225.4, -33.4], [-238, -28.4], [-262, -31], [-271.6, -34.6], [-292, -29.6]];
/** Walks along them. */
export const FRONT_PATHS: [number, number][][] = [
  [[-206, 24], [-250, 23.6], [-284, 23.8], [-309, 24.2], [-284, 23.8], [-250, 23.6]],
  [[-206, 29], [-250, 28.8], [-309, 29], [-250, 28.8]],
  [[-204, -5.6], [-250, -5.4], [-309, -5.6], [-250, -5.4]],
];
/** The park's railings along Carrer de la Seu d'Urgell, in two stretches with the way in between them. */
export const PARK_FENCE: readonly (readonly [number, number])[] = [[182.3, 210.6], [217.4, 253.6]];

/*
  The town's roadways, and what drives where on them. The streets between Avinguda d'en Martí Pujol and
  Pep Ventura are one-way, one lane each: Guifré and Indústria run toward Barcelona (+x); Progrés, Alfons
  XII and Francesc Macià run back; Conquista runs down to La Rambla, where one street leads back along the front of the houses to the avenue; the others that cross them run
  inland. Carrer de Ponent, both ways, is where they end on the Barcelona side; Carrer de la Indústria
  leads on from it over the canal in Gorg (Santtu's note). They all come out on Plaça de Pompeu Fabra's ring or on the avenue. Beyond it Avinguda d'Alfons XIII goes by the Palau
  from Carrer de Ponent, and Carrer de Josep Maria de Sagarra leads up to it. Carrer de
  Francesc Layret runs on past the town hall to Carrer de Sant Pau, up it to Carrer de Sant Bru, along that
  to Carrer de Martí i Julià and out of town by the coast road, so every street a car can drive into leads on
  somewhere.
  World coordinates, and free of three.js so node --test can read them.
*/
import { ALFONS, AVENUE_HALF, AVENUE_X1, AVENUE_Z, CROSSINGS, STREET_HALF, offsetLine, roundWay, smoothLine, type ArmId, type Pt } from './avenueGeom.ts';
import { HARBOR_ROAD, HARBOR_ZEBRA, MARINA_GROUND_Y, PORT_STREET, TURNAROUND, harborStepY } from './marinaGeom.ts';
import { COAST_BACK, COAST_HALF, COAST_OUT, COAST_WORLD, COAST_ZEBRA } from './coastGeom.ts';
import { COAST_ROUND, FAR_HAZE, LINK_DOWN, LINK_UP, LOOP, FAR_ZEBRA, MARISTANY_Z, ROUND_BACK, farLane, linkLift } from './farCoastGeom.ts';
import { AVENUE_DZ, MARINA_DX, RONDA_DX } from './marinaOffset.ts';
import { POMPEU_ZEBRAS, RING, RING_HALF, SPURS } from './pompeuGeom.ts';
import { LANE_UP, PUJOL_DOWN, PUJOL_ROAD, PUJOL_UP, PUJOL_ZEBRAS, SIDE_LANE } from './pujolGeom.ts';
import { C31, C31_LINE, inTrench, sideLane } from './c31Geom.ts';
import { MOUTHS } from './c31SideGeom.ts';
import { openToEdge } from './montgatSideGeom.ts';
import { BEACH_ZEBRA, SEA_DOWN, SEA_LANE, SEA_ROAD, SEA_UP, roadDrop } from './seaRoadGeom.ts';
import { VILA_ROAD } from './vilaGeom.ts';

export interface Rect { x0: number; x1: number; z0: number; z1: number }
/** A straight roadway. `row` is the side a row of parked cars takes up; `cars` where along it they stand. */
export interface Road extends Rect { along: 'x' | 'z'; row?: 1 | -1; cars?: readonly number[] }

const down = (x: number, z0: number, z1: number, half: number, row?: 1 | -1, cars?: readonly number[]): Road => ({ x0: x - half, x1: x + half, z0, z1, along: 'z', row, cars });
const cross = (z: number, x0: number, x1: number, half = 1.6): Road => ({ x0, x1, z0: z - half, z1: z + half, along: 'x' });
const A0 = AVENUE_Z - AVENUE_HALF, A1 = AVENUE_Z + AVENUE_HALF;

/** The street between La Rambla and the houses on its Barcelona side, and the line La Rambla's palms stand in beside it. */
export const FRONT_STREET = { z: 30.8, x0: SIDE_LANE.x0, palms: 27.6 } as const;
/** The zebras over it. */
export const FRONT_ZEBRAS: readonly number[] = [59.4, 118, 186];
/** Carrer de Ponent, between Pep Ventura and Gorg: a lane each way, from the avenue down to the lane along the tracks. */
export const PONENT = { x: 427.6, half: STREET_HALF } as const;
/** The lane on the inland side of Pont Vermell's stairs (Santtu's note), from Carrer de la República Argentina to Carrer de Ponent. */
export const TRACK_LANE = { z: 18.85, half: 1.55 } as const;
/** Carrer de la Indústria from Carrer de Ponent over the canal to the bridge over the tracks (farCoastGeom.ts). */
export const CANAL_STREET = { z: 44.4, half: STREET_HALF, end: 652 } as const;
/** Carrer de Josep Maria de Sagarra, one way from the avenue up to Avinguda d'Alfons XIII. */
export const SAGARRA = { x: 530, half: 1.6 } as const;
const BRU_Z = 177;
/** More zebras: over Avinguda d'Alfons XIII to the Palau and the park, over the lane by the stairs, over Carrer de Ponent where La Rambla crosses it, and on Carrer de la Indústria by the canal. */
export const STREET_ZEBRAS: readonly { x: number; z: number; half: number; along: 'x' | 'z' }[] = [
  { x: 320.2, z: TRACK_LANE.z, half: TRACK_LANE.half, along: 'x' }, { x: 338.6, z: TRACK_LANE.z, half: TRACK_LANE.half, along: 'x' },
  { x: 457, z: ALFONS.z, half: ALFONS.half, along: 'x' }, { x: 516, z: ALFONS.z, half: ALFONS.half, along: 'x' },
  { x: PONENT.x, z: 27, half: PONENT.half, along: 'z' },
  // Over Carrer de Sant Bru: to the park, before it from Carrer de Joan Peiró and Carrer de Torrebadal, and by Carrer de Prim.
  ...[-274, -224, -172.5].map((x) => ({ x, z: BRU_Z, half: 3, along: 'x' as const })),
  // Over the street along the motorway: by the Rambla de Sant Joan, Plaça del Mag Li-Chang and the bridge.
  ...[236, 275, 351.4].map((x) => ({ x, z: 343, half: STREET_HALF, along: 'x' as const })),
  { x: 469, z: CANAL_STREET.z, half: CANAL_STREET.half, along: 'x' }, { x: 514, z: CANAL_STREET.z, half: CANAL_STREET.half, along: 'x' },
];
/** The middle of Carrer del General Weyler, and the lane beside the parked cars on Carrer de Cervantes. */
const WEYLER = 345, CERV = 376.3;
/** Between Avinguda d'en Martí Pujol and Carrer de Ponent. */
export const CENTER_ROADS: readonly Road[] = [
  down(118, 124.4, 160, 2.3, 1, [133, 139.4, 146]),
  down(148, 105.4, 160, 1.6),
  down(199.5, 29.2, A0, 2.3, 1, [41, 46.4, 71, 76.6, 88, 115.4, 135, 140.6, 162, 173.6, 203, 209]),
  down(216, 29.2, A0, 2.3, -1, [39.4, 50, 55.4, 72.4, 83.6, 95, 116, 134.6, 145.2, 160.4, 166, 180, 201.6]),
  down(256.5, 29.2, A0, 2.3, -1, [43.4, 54, 73.4, 79, 96.4, 117, 136, 141.4, 164, 169.6, 175.2, 202, 208.6]),
  // Carrer de la República Argentina, down to the tracks.
  down(313, TRACK_LANE.z - TRACK_LANE.half, 154.6, 1.6),
  down(PONENT.x, TRACK_LANE.z - TRACK_LANE.half, A0, PONENT.half),
  cross(TRACK_LANE.z, 311.4, PONENT.x + PONENT.half, TRACK_LANE.half),
  cross(CANAL_STREET.z, PONENT.x - PONENT.half, CANAL_STREET.end, CANAL_STREET.half),
  // In front of the houses along La Rambla, from Avinguda d'en Martí Pujol on.
  cross(FRONT_STREET.z, FRONT_STREET.x0, 258.8),
  cross(63, 197.2, PONENT.x + PONENT.half),
  cross(107, 146.4, PONENT.x + PONENT.half),
  cross(126, 56.6, 258.8),
  cross(153, 146.4, PONENT.x + PONENT.half),
  cross(191.3, 176, 258.8, 1.7),
  // Carrer del General Weyler and Carrer de Cervantes, inland from Carrer de la Indústria.
  down(WEYLER, 61.4, A0, 1.6),
  down(377.3, 61.4, A0, 2.3, 1, [71, 76.6, 88.4, 94, 118, 134, 139.4, 164, 169.6, 182, 202, 208]),
];
/** Montgat side: Carrer de Martí i Julià at the edge of town, and Carrer de Sant Bru from it past Parc de Can Solei to Avinguda del President Companys. */
export const EDGE_ROAD = { x: -324, half: 3 } as const, BRU_ROAD = { z: BRU_Z, half: 3 } as const;
/** The streets that run inland there, past Carrer de Prim: Triomf, Torrebadal and, behind Sant Bru, la Seu d'Urgell. Then the ones across: Rivero, and Margarida Xirgu. */
export const TRIOMF = -254, TORREBADAL = -211.8, SEU = -213, RIVERO_Z = 80, XIRGU_Z = 209.5;
export const MONTGAT_ROADS: readonly Road[] = [
  down(-166, 78.4, 180, 1.6), down(-122, 78.4, 180, 1.6),
  // Carrer de Prim and Carrer de Sant Pau go on inland of Carrer de Sant Bru, where Sant Pau is called Avinguda del President Companys. Past Margarida Xirgu one only walks.
  down(-166, 180, 208.4, 2.3, -1, [186, 191.6, 202.4]), down(-122, 180, XIRGU_Z + 1.6, 2.3, 1, [187, 198.4]),
  cross(RIVERO_Z, TRIOMF - 1.6, -120.4),
  down(TRIOMF, 78.4, 174.5, 1.6), down(TORREBADAL, 78.4, 174.5, 2.3, -1, [88.4, 94, 111.2, 122.4, 128, 145.6, 156.8, 162.4]),
  down(SEU, 180, XIRGU_Z + 1.6, 2.3, 1, [187.4, 193, 200]),
  cross(XIRGU_Z, SEU - 2.3, -119.7),
  // Francesc Layret, from the end of its setts by the Museu.
  cross(158.2, -120.6, -45.6, 1.9),
  down(EDGE_ROAD.x, 30.5, 180, EDGE_ROAD.half),
  cross(BRU_ROAD.z, EDGE_ROAD.x - EDGE_ROAD.half, -119.7, BRU_ROAD.half),
];
/** Inland of the avenue: Carrer de Ponent and Sagarra up to Avinguda d'Alfons XIII, and that one from Ponent into the haze. */
export const INLAND_ROADS: readonly Road[] = [
  down(PONENT.x, A1, ALFONS.z + ALFONS.half, PONENT.half),
  down(SAGARRA.x, A1, ALFONS.z + ALFONS.half, SAGARRA.half),
  cross(ALFONS.z, PONENT.x - PONENT.half, AVENUE_X1, ALFONS.half),
];
/** The street along the motorway (c31Geom.ts) where it runs straight, and Carrer de Sant Gonçal, one way from Carrer de Coll i Pujol to Carrer del Canigó. */
export const SIDE_Z = 343, GONCAL_Z = 283;
/** Avinguda d'en Martí Pujol inland of Avinguda d'Alfons XIII, and the lanes up and down it. */
export const PUJOL_TOP = { x: 46.5, half: STREET_HALF, up: 46.5 - STREET_HALF / 2, down: 46.5 + STREET_HALF / 2 } as const;
/** From the avenue and from Carrer de Sant Gonçal up to the curb of the street along the motorway: Martí Pujol, Coll i Pujol, Miquel Servet, Canigó and Cervantes. */
export const C31_ROADS: readonly Road[] = [
  down(PUJOL_TOP.x, A1, 309, PUJOL_TOP.half),
  down(149.5, GONCAL_Z - 1.6, 334.2, 1.6),
  down(256.5, A1, SIDE_Z - STREET_HALF, 2.3, -1, [262, 267.6, 273.2, 292, 297.6, 308.8, 314.4, 331]),
  down(313, A1, SIDE_Z - STREET_HALF, 1.6),
  down(377.3, A1, SIDE_Z - STREET_HALF, 2.3, 1, [260, 265.6, 276.8, 292, 303.2, 308.8, 325.6]),
  cross(GONCAL_Z, 147.9, 314.6),
];
export const TOWN_ROADS: readonly Road[] = [...CENTER_ROADS, ...MONTGAT_ROADS, ...INLAND_ROADS, ...C31_ROADS];
/** Where the avenue's inland curb is open for them. */
export const AVENUE_BACK_MOUTHS: readonly (readonly [number, number])[] = [...INLAND_ROADS, ...C31_ROADS].filter((r) => r.along === 'z' && r.z0 === A1).map((r) => [r.x0, r.x1] as const);
/** Parked cars along them: middle, turn and paint. */
export const ROAD_CARS: readonly { x: number; z: number; ry: number; paint: number }[] = TOWN_ROADS.flatMap((r, k) => (r.cars ?? []).map((z, i) => (
  { x: (r.x0 + r.x1) / 2 + r.row! * 1.5, z, ry: r.row! > 0 ? Math.PI / 2 : -Math.PI / 2, paint: i * (3 + (k % 3)) + k }
)));

/** Carrer d'Eduard Maristany from the car park by the beach to the port, and the harbor's street: over the quay, down its ramp and along the water. */
export const HARBOR_ROADS: readonly Rect[] = [
  { x0: 86, x1: MARINA_DX + PORT_STREET.x0, z0: PORT_STREET.z0, z1: PORT_STREET.z1 },
  { x0: MARINA_DX + PORT_STREET.x0, x1: MARINA_DX + PORT_STREET.x1, z0: PORT_STREET.z0, z1: PORT_STREET.z1 },
  { x0: MARINA_DX + HARBOR_ROAD.x0, x1: MARINA_DX + HARBOR_ROAD.x1, z0: HARBOR_ROAD.z0, z1: PORT_STREET.z0 },
];
export const HARBOR_END = { x: MARINA_DX + TURNAROUND.x, z: TURNAROUND.z, r: TURNAROUND.r, out: TURNAROUND.out } as const;
/** How far below the ground a roadway is at (x, z): under the tracks, down at the harbor, on the motorway (whose bridges cross it square), or, less than nothing, up on the bridge past the port. `dz` is the way whoever asks drives. */
export const trafficDrop = (x: number, z: number, dz = 1): number => (Math.abs(dz) < 0.5 && inTrench(x, z) ? C31.drop : x > 625 ? -linkLift(x, z, dz) : x > 460 && x < 473 && z < -26 ? MARINA_GROUND_Y - harborStepY(x - MARINA_DX, z) : roadDrop(x, z));

/** Is (x, z) on one of these roadways, `pad` meters round it included? */
export const onTownRoad = (x: number, z: number, pad = 0): boolean => TOWN_ROADS.some((r) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad);

/** The zebras over the avenue west of the roundabout, and where its seaward curb is open. */
export const AVENUE_ZEBRAS: readonly (Rect & { along: 'x' })[] = [[58, 62], [176, 180], [221.5, 225.5], [262, 266], [317.5, 321.5]].map(([x0, x1]) => ({ x0, x1, z0: 220, z1: 236, along: 'x' as const }));
export const AVENUE_MOUTHS: readonly (readonly [number, number])[] = [
  [39, 54], [169 - STREET_HALF - 0.1, 169 + STREET_HALF + 0.1],
  ...CENTER_ROADS.filter((r) => r.z1 >= A0 - 0.1).map((r) => [r.x0, r.x1] as const),
];

// ---- Where one can walk ------------------------------------------------------------------
const M = 0.4;
/** El Raval's streets, and the avenue from Avinguda d'en Martí Pujol to the Palau with the mouths of the streets that come out on it. */
const OPEN: readonly Rect[] = [
  { x0: 113 + M, x1: 123 - M, z0: 102, z1: 150 }, { x0: 145 + M, x1: 151 - M, z0: 104 + M, z1: 150 },
  { x0: 61, x1: 177, z0: 123 + M, z1: 129 - M }, { x0: 113 + M, x1: 177, z0: 104 + M, z1: 110 - M },
  { x0: 39 + M, x1: 434, z0: 217 + M, z1: 239 - M },
  // Carrer de Ponent, on inland.
  { x0: 421.5 + M, x1: 434, z0: 236, z1: 242 },
  // Mouth of Carrer de Sant Josep i de Rosés off Avinguda d'en Martí Pujol.
  { x0: 38.6, x1: 42, z0: 228.9, z1: 237.1 },
  // On inland, toward the motorway (c31SideGeom.ts).
  ...MOUTHS.map(([x0, x1]) => ({ x0: x0 + M, x1: x1 - M, z0: 236, z1: 242 })),
  ...[[39, 54], [77, 83], [111, 125], [162, 176], [196, 203], [212.5, 219.5], [253, 260], [309, 317], [341.5, 348.5], [373.8, 380.8], [421.5, 432]].map(([x0, x1]) => ({ x0: x0 + M, x1: x1 - M, z0: 215, z1: 220 })),
];
export const inTownStreets = (x: number, z: number): boolean => (z > 103.2 && z < 149.2 && x > 69.8 && x < 176.2) || (z > 217 && z < 240 && x > 39 && x < 432.6);
/** Keep a walker in those streets: the nearest open spot. */
export function clampTownStreets(x: number, z: number): { x: number; z: number } {
  let best = { x, z }, d = Infinity;
  for (const o of OPEN) {
    const cx = Math.max(o.x0, Math.min(o.x1, x)), cz = Math.max(o.z0, Math.min(o.z1, z)), e = (cx - x) ** 2 + (cz - z) ** 2;
    if (e < d) { d = e; best = { x: cx, z: cz }; }
  }
  return best;
}
/** Carrer de Martí i Julià, the street at the edge of town, from the coast road to Carrer de Sant Bru: houses on one side, a wide pavement under trees on the other. */
export const EDGE_STREET = { x0: -331, x1: -312, z0: 34, z1: 172 } as const;
/** Where it opens out at the end of La Rambla, as far as anybody can walk along the coast road. */
export const EDGE_END = { x0: -336, x1: -312, z0: 14, z1: 37 } as const;
export const inEdgeStreet = (x: number, z: number): boolean => x < EDGE_STREET.x1 + 0.4 && z > 13 && z < EDGE_STREET.z1 - 0.4;
export function clampEdgeStreet(x: number, z: number): { x: number; z: number } {
  const S = EDGE_STREET, E = EDGE_END;
  if (z < E.z1 - M) return { x: Math.max(E.x0 + M, z > S.z0 - M && x > S.x1 - 1 ? Math.min(S.x1 - M, x) : x), z: Math.max(E.z0 + M, x > S.x1 ? Math.min(S.z0 - M, z) : z) };
  return { x: Math.max(S.x0 + M, openToEdge(z) ? x : Math.min(S.x1 - M, x)), z };
}
/** Carrer de Francesc Layret's own stretch between the houses, from the Museu to Carrer de Sant Pau. */
export const LAYRET_WEST = { x0: -118, x1: -65, z0: 155.2, z1: 161.2 } as const;
export const inLayretWest = (x: number, z: number): boolean => x > LAYRET_WEST.x0 - 0.2 && x < LAYRET_WEST.x1 && z > LAYRET_WEST.z0 - 0.6 && z < LAYRET_WEST.z1 + 0.6;

// ---- Lanes -------------------------------------------------------------------------------
/** The ring round Plaça de Pompeu Fabra, on the square's side of the parked cars. */
const ROUND = offsetLine(RING, -0.8);
const nearest = (l: readonly Pt[], p: Pt) => { let k = 0, b = Infinity; l.forEach(([x, z], i) => { const d = Math.hypot(x - p[0], z - p[1]); if (d < b) { b = d; k = i; } }); return k; };
/** Round the ring from about `a` to about `b`, without the rounding at either end being touched. */
const ring = (a: Pt, b: Pt): Pt[] => { const i = nearest(ROUND, a), j = nearest(ROUND, b); return i <= j ? ROUND.slice(i, j + 1) : [...ROUND.slice(i, -1), ...ROUND.slice(0, j + 1)]; };
/** Straight runs between corners, the corners rounded. */
const way = (pts: readonly Pt[], round = 2.5): Pt[] => smoothLine(pts, round);
/** Through the roundabout by the Palau. */
const round = (from: ArmId, i: number, to: ArmId, o: number): Pt[] => roundWay(from, i, to, o).map(([x, z]) => [x + RONDA_DX, z + AVENUE_DZ] as Pt);

/** Lanes of the avenue: the two toward Montgat and the two toward Barcelona. */
const W1 = AVENUE_Z - 4.8, W0 = AVENUE_Z - 1.6, E0 = AVENUE_Z + 1.6, E1 = AVENUE_Z + 4.8;
/** The lanes beside the parked cars. */
const CONQ = 198.5, SAG = 217, THIRD = 257.5, RAV = 117;
/** Carrer de Ponent's lanes, inland and toward the sea, and Carrer de la Indústria's over the canal, toward Barcelona and back. */
const PON_UP = PONENT.x - STREET_HALF / 2, PON_DOWN = PONENT.x + STREET_HALF / 2, CAN_OUT = CANAL_STREET.z + STREET_HALF / 2, CAN_IN = CANAL_STREET.z - STREET_HALF / 2;
/** Avinguda d'Alfons XIII's lanes, in from Barcelona and out. */
const ALF_IN = ALFONS.z - ALFONS.half / 2, ALF_OUT = ALFONS.z + ALFONS.half / 2;
/** Halfway along Carrer de la Creu, and the spot on the ring's lane nearest to `p`. */
const CREU: Pt = [100, 163.8], onRing = (p: Pt): Pt => ROUND[nearest(ROUND, p)];
/** Down Avinguda d'en Martí Pujol from the ring, and up to it. */
const CORNER: Pt = [62, 164.4];
const toGuifre: readonly Pt[] = [...PUJOL_DOWN.slice(0, 2), [53.05, 126]];
/** Down the avenue, by the underpass to the beach, and back up to the ring. */
const beach: readonly Pt[] = [...way([[60, 164.4], [53.05, 164.4], [53.05, 140]], 2.6), ...way([[53.05, 139], [53.05, 100], ...SEA_LANE, ...PUJOL_UP], 1.5)];
/** On along Carrer d'Eduard Maristany to the harbor, round its turnaround, and out along the coast; and all the way back. Beside Pont Vermell's stairs there is one lane for both directions. */
const [coastOut, coastBack] = ((): Pt[][] => {
  const E = 1.95, W = -0.725, H = HARBOR_END, down = 470.05, back = 467.95, turn: Pt[] = [];
  for (let a = 0; a <= 250; a += 25) turn.push([H.x + Math.cos((a * Math.PI) / 180) * H.r, H.z - Math.sin((a * Math.PI) / 180) * H.r]);
  const there = way([[90, E], [306, E], [312, -0.35], [342, -0.35], [348, E], [437, E], [441, 2.6], [445, E], [down, E], [down, H.z + 5], ...turn], 1.8);
  const on = way([turn[turn.length - 1], [back, H.z + 6.4], [back, 1], ...COAST_OUT.filter(([x]) => x > 473 && x < 500)], 1.8);
  const home = way([[510, MARISTANY_Z - 1.2], ...COAST_BACK.filter(([x]) => x > 471 && x < 500), [466, W], [445, W], [441, -1.35], [437, W], [348, W], [342, -0.35], [312, -0.35], [306, W], [88, W]], 1.8);
  return [
    [...way([[60, 164.4], [53.05, 164.4], [53.05, 140]], 2.6), ...way([[53.05, 139], [53.05, 100], ...SEA_DOWN], 1.5), ...there, ...on, ...farLane(true, 510, FAR_HAZE)],
    [...farLane(false, FAR_HAZE, 510), ...home, ...way([...SEA_UP, ...PUJOL_UP], 1.5)],
  ];
})();
/** Between Carrer de Ponent and the coast by the bridge: out toward Barcelona or to the port's roundabout, and in from either. The corners at Carrer d'Eduard Maristany are rounded. */
const OUT_LANE = MARISTANY_Z + 1.2, IN_LANE = MARISTANY_Z - 1.2, COVE_UP = LOOP.x1 - STREET_HALF / 2, COVE_DOWN = LOOP.x1 + STREET_HALF / 2;
const downLink: readonly Pt[] = LINK_DOWN.filter(([x, z]) => !(x > LOOP.x1 - 3 && z > -16 && z < 0)), upLink: readonly Pt[] = LINK_UP.filter(([x, z]) => !(x > LOOP.x1 - 3 && z > -16 && z < 0));
const linkOut: readonly Pt[] = [...downLink, ...way([[COVE_UP, -16], [COVE_UP, OUT_LANE], [692, OUT_LANE], [FAR_HAZE, OUT_LANE]], 2.2)];
const linkIn: readonly Pt[] = [...way([[FAR_HAZE, IN_LANE], [692, IN_LANE], [COVE_DOWN, IN_LANE], [COVE_DOWN, -16]], 2.2), ...upLink];
const linkRound: readonly Pt[] = [...downLink, ...way([[COVE_UP, -16], [COVE_UP, IN_LANE], [600, IN_LANE], ...ROUND_BACK, [600, OUT_LANE], [COVE_DOWN, OUT_LANE], [COVE_DOWN, -16]], 1.6), ...upLink];
const spurDown: readonly Pt[] = offsetLine(SPURS[4].line, STREET_HALF / 2), spurUp: readonly Pt[] = [...offsetLine(SPURS[4].line, -STREET_HALF / 2)].reverse();
/** The avenue toward Montgat, down to the ring and on along its inland side. */
const toClave: readonly Pt[] = [[51.1, 214], [51.1, 196.6], [60, 196.4]];
/** By Layret and Sant Pau out of town, past the edge of the haze. */
const HAZE = -438;
const outWest: Pt[] = [...way([CORNER, [47.2, 164.4], [42.6, 158.6], [34, 158.6], [22, 158.7]], 3), ...VILA_ROAD.slice(3), ...way([[-46.5, 158.2], [-122, 158.2], [-122, 178.5], [EDGE_ROAD.x - 1.5, 178.5], [EDGE_ROAD.x - 1.5, 24], [HAZE, 24]], 3.4)];
/** The lanes of the street along the motorway where it runs straight, and where it does not: toward Montgat, or with `to` 1 toward Barcelona. */
const SIDE_M = SIDE_Z - STREET_HALF / 2, SIDE_B = SIDE_Z + STREET_HALF / 2;
const sideAt = (x: number, to = 0): number => { const l = sideLane(to ? 'barcelona' : 'montgat', x - 1, x + 1); return l[l.length >> 1][1]; };
/** One lane of the motorway, `off` meters from its middle. */
const motorway = (off: number): Pt[] => offsetLine(C31_LINE, off).filter((_, i) => i % 4 === 0);
const upAvenue: Pt[] = way([CORNER, [41.9, 164.4], [41.9, E1], [70, E1]], 2.6);

export interface Circuit {
  id: string;
  /** How fast they like to drive, if not as in town. */
  speed?: number;
  /** A closed way, in stretches: between two of them a car is out in the haze, and comes back somewhere else. */
  legs: readonly (readonly Pt[])[];
  cars: number;
  /** How many of the cars are delivery vans. */
  vans?: number;
  buses?: number;
}
/** One way out of several that follow each other, small steps between them smoothed out. */
const join = (...parts: (readonly Pt[])[]): Pt[] => smoothLine(parts.flat().filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.05), 1.2);
/** The same, for a way that ends where it starts: on a straight stretch, so its ends meet cleanly. */
const loop = (...parts: (readonly Pt[])[]): Pt[] => join(...parts, [parts[0][0]]);

export const CIRCUITS: readonly Circuit[] = [
  // Through town: in from Barcelona along the avenue, round the square, past the town hall and out by the coast road.
  { id: 'through', cars: 3, vans: 1, buses: 2, legs: [join(round('barcelona', 1, 'montgat', 1).filter(([x]) => x > 300), way([[300, W1], [170.45, W1], [170.45, 214]]), spurDown.filter(([, z]) => z < 214 && z > 194), ring([158.4, 186.6], CORNER), outWest)] },
  // Round the square, down to the beach by the underpass and up again.
  { id: 'beach', cars: 4, legs: [loop(ring(CREU, CORNER), beach, ring([51.9, 171], CREU))] },
  // Down to the beach, along the sea to the harbor, and on along the coast into the haze; then back the same way.
  { id: 'port', cars: 4, vans: 1, legs: [join(ring(CREU, CORNER), coastOut), join(coastBack, ring([51.9, 171], CREU), [onRing(CREU)])] },
  // The same, but on along the avenue and back round the island by the Palau.
  { id: 'avenue', cars: 3, vans: 1, legs: [loop(
    ring([51.9, 171], [160, 196.4]), way([[161, 196.4], [164.2, 197.6], ...spurUp.filter(([, z]) => z > 200 && z < 215), [167.55, 218], [167.55, E0], [180, E0]], 1.6), [[320, E0]],
    round('montgat', 0, 'montgat', 0).filter(([x]) => x > 321), way([[320, W0], [51.1, W0], ...toClave], 2.8), ring([61, 196.4], CORNER),
    beach,
  )] },
  { id: 'raval', cars: 2, legs: [loop(way([...toGuifre, [RAV, 126], [RAV, 165.7], onRing([110, 164.6])]), ring([109.4, 164.5], CORNER))] },
  { id: 'progres', cars: 3, vans: 1, legs: [loop(way([...toGuifre, [THIRD, 126], [THIRD, W1], [51.1, W1], ...toClave], 2.6), ring([61, 196.4], CORNER))] },
  { id: 'tracks', cars: 2, legs: [loop(way([[230, W1], [CONQ, W1], [CONQ, 30.8], [SAG, 30.8], [SAG, 190], [SAG, W1 - 5]]), way([[SAG, W1 - 5], [SAG, W1], [CONQ, W1], [CONQ, 30.8], [THIRD, 30.8], [THIRD, W1], [230, W1]]))] },
  // Down to La Rambla, along in front of the houses, and up the lane beside the cut.
  { id: 'front', cars: 3, legs: [loop(way([...toGuifre, [CONQ, 126], [CONQ, FRONT_STREET.z], [53.1, FRONT_STREET.z], ...LANE_UP], 2.4), PUJOL_UP.slice(1), ring([51.9, 171], CORNER))] },
  { id: 'argentina', cars: 1, legs: [loop(way([[250, 63], [313, 63], [313, 153], [CONQ, 153], [CONQ, 63], [250, 63]]))] },
  { id: 'gas', cars: 2, legs: [loop(way([...toGuifre, [CONQ, 126], [CONQ, 63], [PON_UP, 63], [PON_UP, 107], [148, 107], [148, 170.3], onRing([140, 169])]), ring([139.4, 169], CORNER))] },
  { id: 'alfons', cars: 2, legs: [loop(way([...toGuifre, [CONQ, 126], [CONQ, 63], [PON_UP, 63], [PON_UP, 153], [148, 153], [148, 170.3], onRing([140, 169])]), ring([139.4, 169], CORNER))] },
  // Up Carrer de Cervantes to the avenue and down Carrer del General Weyler.
  { id: 'cervantes', cars: 2, legs: [loop(way([[360, 63], [CERV, 63], [CERV, W1], [WEYLER, W1], [WEYLER, 63], [360, 63]]))] },
  // Down past Pont Vermell to the lane by the tracks, and up Carrer de Ponent.
  { id: 'vermell', cars: 2, legs: [loop(way([[250, 63], [313, 63], [313, TRACK_LANE.z], [PON_UP, TRACK_LANE.z], [PON_UP, 107], [CONQ, 107], [CONQ, 63], [250, 63]]))] },
  // In from Barcelona along the avenue, down Carrer de Ponent, over the canal and the bridge, and out along the coast; the other way round; and to the port's roundabout and back.
  { id: 'ponent', cars: 3, legs: [join(round('barcelona', 1, 'montgat', 1).filter(([x]) => x > 436), way([[436, W1], [PON_DOWN, W1], [PON_DOWN, CAN_OUT], [640, CAN_OUT]]), linkOut)] },
  { id: 'canal', cars: 3, vans: 1, legs: [join(linkIn, way([[640, CAN_IN], [PON_UP, CAN_IN], [PON_UP, W1], [CONQ, W1], [CONQ, 63], [PON_DOWN, 63], [PON_DOWN, CAN_OUT], [640, CAN_OUT]]), linkOut)] },
  { id: 'pont', cars: 3, legs: [loop(way([[550, CAN_OUT], [640, CAN_OUT]]), linkRound, way([[640, CAN_IN], [PON_UP, CAN_IN], [PON_UP, W1], [CONQ, W1], [CONQ, 63], [PON_DOWN, 63], [PON_DOWN, CAN_OUT], [550, CAN_OUT]]))] },
  // In along Avinguda d'Alfons XIII, down Carrer de Ponent over the avenue and out by the bridge; the other way round; and round the houses by the Palau.
  { id: 'claris', cars: 2, legs: [
    join(way([[AVENUE_X1, ALF_IN], [PON_DOWN, ALF_IN], [PON_DOWN, CAN_OUT], [640, CAN_OUT]]), linkOut),
    join(linkIn, way([[640, CAN_IN], [PON_UP, CAN_IN], [PON_UP, ALF_OUT], [AVENUE_X1, ALF_OUT]])),
  ] },
  { id: 'sagarra', cars: 2, legs: [loop(
    way([[500, ALF_IN], [PON_DOWN, ALF_IN], [PON_DOWN, E1], [440, E1]]), round('montgat', 1, 'barcelona', 1).filter(([x]) => x > 440 && x < 520),
    way([[520, AVENUE_Z + 5.3], [SAGARRA.x, AVENUE_Z + 5.3], [SAGARRA.x, ALF_IN], [500, ALF_IN]]),
  )] },
  { id: 'macia', cars: 2, legs: [loop(way([...toGuifre, [THIRD, 126], [THIRD, 191.3], [163.4, 191.3], onRing([158, 186])], 2.4), ring([157.6, 185], CORNER))] },
  { id: 'montgat', cars: 2, legs: [way([[HAZE, 27], [EDGE_ROAD.x + 1.5, 27], [EDGE_ROAD.x + 1.5, 175.5], [-166, 175.5], [-166, 80], [-122, 80], [-122, 178.5], [EDGE_ROAD.x - 1.5, 178.5], [EDGE_ROAD.x - 1.5, 24], [HAZE, 24]], 2.6)] },
  // Down Carrer de Prim, along Rivero and up Triomf or Torrebadal; and round the streets behind Carrer de Sant Bru.
  { id: 'triomf', cars: 1, legs: [loop(way([[-200, 80], [TRIOMF, 80], [TRIOMF, 175.5], [-166, 175.5], [-166, 80], [-200, 80]], 2.6))] },
  { id: 'torrebadal', cars: 1, legs: [loop(way([[-190, 80], [TORREBADAL + 1, 80], [TORREBADAL + 1, 175.5], [-166, 175.5], [-166, 80], [-190, 80]], 2.6))] },
  { id: 'gavines', cars: 2, legs: [loop(way([[-190, 175.5], [-122, 175.5], [-122, 181], [-123, 186], [-123, XIRGU_Z], [SEU - 1, XIRGU_Z], [SEU - 1, 175.5], [-190, 175.5]], 2.4))] },
  { id: 'xirgu', cars: 1, legs: [loop(way([[-190, 175.5], [-166, 175.5], [-166, 181], [-165, 186], [-165, XIRGU_Z], [SEU - 1, XIRGU_Z], [SEU - 1, 175.5], [-190, 175.5]], 2.4))] },
  { id: 'prim', cars: 1, legs: [loop(way([[-140, 80], [-122, 80], [-122, 178.5], [-166, 178.5], [-166, 80], [-140, 80]], 2.6))] },
  // Up to the motorway, along it toward Montgat and down again, by three pairs of streets.
  { id: 'osca', cars: 2, legs: [loop(way([[300, E1], [CERV, E1], [CERV, SIDE_M], [THIRD, SIDE_M], [THIRD, E1], [300, E1]]))] },
  { id: 'gassol', cars: 3, legs: [loop(way([[200, E1], [313, E1], [313, SIDE_M], [300, SIDE_M]]), sideLane('montgat', 299.5, 52), way([[51, sideAt(51)], [PUJOL_TOP.down, sideAt(PUJOL_TOP.down)], [PUJOL_TOP.down, E1], [200, E1]]))] },
  { id: 'goncal', cars: 2, legs: [loop(way([[200, GONCAL_Z], [313, GONCAL_Z], [313, SIDE_M], [300, SIDE_M]]), sideLane('montgat', 299.5, 153), way([[152, sideAt(152)], [149.5, sideAt(149.5)], [149.5, GONCAL_Z], [200, GONCAL_Z]], 2))] },
  // From Màgica along it and down to the avenue, and out to Barcelona; and back the other way.
  { id: 'ventura', cars: 3, legs: [
    join(round('magica', 0, 'barcelona', 1).filter(([, z]) => z > 350.5), way([[476 + 1.45, 350], [476 + 1.45, SIDE_M], [470, SIDE_M]]), sideLane('montgat', 469.5, 52), way([[51, sideAt(51)], [PUJOL_TOP.down, sideAt(PUJOL_TOP.down)], [PUJOL_TOP.down, E1], [299, E1]]), round('montgat', 1, 'barcelona', 1).filter(([x]) => x > 300)),
    join(round('barcelona', 0, 'montgat', 0).filter(([x]) => x > 300), way([[299, W0], [56, W0], [PUJOL_TOP.up, 236], [PUJOL_TOP.up, sideAt(PUJOL_TOP.up, 1)], [51, sideAt(51, 1)]], 3.4), sideLane('barcelona', 52, 469.5), way([[470, SIDE_B], [476 - 1.45, SIDE_B], [476 - 1.45, 350]]), round('sea', 0, 'magica', 0).filter(([, z]) => z > 350.5)),
  ] },
  // The motorway itself, from portal to portal: two lanes each way, on the right.
  ...[0, 1].map((i): Circuit => ({ id: `c31-${i}`, cars: i ? 4 : 3, buses: i ? 0 : 1, speed: i ? 19 : 15.5, legs: [motorway(C31.lanes[i ? 2 : 3]), [...motorway(C31.lanes[i ? 1 : 0])].reverse()] })),
  // By the Palau: up from the sea, up to Màgica and out toward Barcelona, from one haze into the next.
  { id: 'palau', cars: 3, legs: [round('sea', 0, 'magica', 0), round('magica', 0, 'barcelona', 1), roundWay('barcelona', 1, 'sea', 0).map(([x, z]) => [x + RONDA_DX, z + AVENUE_DZ] as Pt)] },
  { id: 'magica', cars: 3, legs: [
    round('barcelona', 0, 'magica', 0),
    join(round('magica', 0, 'montgat', 0).filter(([x]) => x > 300), way([[299, W0], [51.1, W0], ...toClave], 2.8), ring([61, 196.4], CORNER), upAvenue, [[299, E1]], round('montgat', 1, 'magica', 0).filter(([x]) => x > 300)),
  ] },
  { id: 'bus', cars: 0, buses: 2, legs: [join(round('barcelona', 0, 'montgat', 0).filter(([x]) => x > 300), way([[299, W0], [51.1, W0], ...toClave], 2.8), ring([61, 196.4], CORNER), upAvenue, [[299, E1]], round('montgat', 1, 'barcelona', 1).filter(([x]) => x > 300))] },
];

// ---- Zebras ------------------------------------------------------------------------------
/** Every zebra the traffic stops at: `along` is the way it drives there, `pad` how near the curb somebody has to be. */
export const ZEBRAS: readonly (Rect & { along: 'x' | 'z'; pad: number })[] = [
  ...POMPEU_ZEBRAS.map((c) => (c.along === 'x' ? { x0: c.x - 1.6, x1: c.x + 1.6, z0: c.z - RING_HALF, z1: c.z + RING_HALF } : { x0: c.x - RING_HALF, x1: c.x + RING_HALF, z0: c.z - 1.6, z1: c.z + 1.6 })).map((r, i) => ({ ...r, along: POMPEU_ZEBRAS[i].along, pad: 0.9 })),
  ...PUJOL_ZEBRAS.map((z) => ({ x0: PUJOL_ROAD.x - PUJOL_ROAD.half, x1: PUJOL_ROAD.x + PUJOL_ROAD.half, z0: z - 1.6, z1: z + 1.6, along: 'z' as const, pad: 0.9 })),
  { x0: BEACH_ZEBRA.x - 1.6, x1: BEACH_ZEBRA.x + 1.6, z0: BEACH_ZEBRA.z - SEA_ROAD.half, z1: BEACH_ZEBRA.z + SEA_ROAD.half, along: 'x', pad: 0.9 },
  { x0: 434.6, x1: 436.6, z0: PORT_STREET.z0, z1: PORT_STREET.z1, along: 'x', pad: 0.9 },
  { x0: MARINA_DX + COAST_ZEBRA.x - COAST_ZEBRA.half, x1: MARINA_DX + COAST_ZEBRA.x + COAST_ZEBRA.half, z0: COAST_WORLD[COAST_WORLD.length - 1][1] - COAST_HALF, z1: COAST_WORLD[COAST_WORLD.length - 1][1] + COAST_HALF, along: 'x', pad: 0.9 },
  // Along the pavement over the street that comes up from the cove.
  { x0: LOOP.x1 - STREET_HALF, x1: LOOP.x1 + STREET_HALF, z0: FAR_ZEBRA - 1.2, z1: FAR_ZEBRA + 1.2, along: 'z', pad: 0.9 },
  { x0: MARINA_DX + HARBOR_ROAD.x0, x1: MARINA_DX + HARBOR_ROAD.x1, z0: HARBOR_ZEBRA.z - 1.2, z1: HARBOR_ZEBRA.z + 1.2, along: 'z', pad: 0.9 },
  ...CROSSINGS.map((c) => ({ x0: c.x0 + RONDA_DX, x1: c.x1 + RONDA_DX, z0: c.z0 + AVENUE_DZ, z1: c.z1 + AVENUE_DZ, along: c.along, pad: 1.1 })),
  ...AVENUE_ZEBRAS.map((c) => ({ ...c, pad: 0.9 })),
  ...STREET_ZEBRAS.map((c) => (c.along === 'x' ? { x0: c.x - 1.4, x1: c.x + 1.4, z0: c.z - c.half, z1: c.z + c.half } : { x0: c.x - c.half, x1: c.x + c.half, z0: c.z - 1.4, z1: c.z + 1.4 })).map((r, i) => ({ ...r, along: STREET_ZEBRAS[i].along, pad: 0.7 })),
  ...FRONT_ZEBRAS.map((x) => ({ x0: x - 1.4, x1: x + 1.4, z0: FRONT_STREET.z - 1.6, z1: FRONT_STREET.z + 1.6, along: 'x' as const, pad: 0.7 })),
];

// ---- Junctions ---------------------------------------------------------------------------
/** Where ways meet or cross. A car goes in when nobody whose way crosses its own is there, and there is room to come out. */
const GRID = [CONQ + 0.4, SAG - 0.1, THIRD - 0.3].flatMap((x, i) => [63, 107, 126, 153, 191.3].flatMap((z) => ((i === 0 && z === 63) || (i === 2 && z === 191.3) ? [] : [{ x0: x - 3.4, x1: x + 3.3, z0: z - 4, z1: z + 4 }])));
export const JUNCTIONS: readonly Rect[] = [
  // The square's corners, and the streets that come out on its ring.
  { x0: 39.5, x1: 58.5, z0: 158.8, z1: 169 }, { x0: 48.5, x1: 58, z0: 191.5, z1: 201.5 }, { x0: 155, x1: 167.5, z0: 183.5, z1: 203.5 },
  { x0: 110.5, x1: 121, z0: 160.5, z1: 169 }, { x0: 141.5, x1: 152, z0: 164.5, z1: 173.5 },
  { x0: 145.4, x1: 150.8, z0: 121.8, z1: 130.2 }, { x0: 145.4, x1: 151.4, z0: 148.8, z1: 157.2 },
  // The avenue, as far as the roundabout and the street up from the sea.
  { x0: 48.5, x1: 58, z0: 216.5, z1: 228 }, { x0: 162.5, x1: 176, z0: 213.4, z1: 231.5 }, { x0: 212.8, x1: 221.4, z0: 216.5, z1: 226 }, { x0: 253.2, x1: 262, z0: 216.5, z1: 226 },
  { x0: 460.4, x1: 492, z0: 214.6, z1: 243.4 }, { x0: 505.4, x1: 516, z0: 216.6, z1: 226.6 },
  // Avinguda d'Alfons XIII at Carrer de Ponent, Carrer de Pau Claris and Sagarra.
  { x0: 423, x1: 433, z0: 278, z1: 287.4 }, { x0: 471.4, x1: 480.6, z0: 277.8, z1: 288.2 }, { x0: 526.4, x1: 533, z0: 278.4, z1: 287.4 },
  ...GRID,
  ...[WEYLER, CERV].flatMap((x) => [63, 107, 153].map((z) => ({ x0: x - 3.4, x1: x + 3.4, z0: z - 4, z1: z + 4 })).concat({ x0: x - 4.4, x1: x + 4.4, z0: 216.5, z1: 226 })),
  // Carrer de la República Argentina at Carrer de la Indústria, and Carrer de Ponent's corners.
  { x0: 309.8, x1: 316.2, z0: 59.4, z1: 66 },
  ...[63, 107, 153].map((z) => ({ x0: 423.4, x1: 431.6, z0: z - 4.4, z1: z + 4.4 })), { x0: 423.4, x1: 433, z0: 39, z1: 50 }, { x0: 422.4, x1: 433, z0: 216.4, z1: 239 },
  // The port's roundabout, and where the street from the bridge comes out.
  { x0: COAST_ROUND.x - 8.4, x1: COAST_ROUND.x + 8.4, z0: COAST_ROUND.z - 7, z1: COAST_ROUND.z + 7 }, { x0: LOOP.x1 - 6.5, x1: LOOP.x1 + 6.5, z0: MARISTANY_Z - 5, z1: MARISTANY_Z + 3 },
  // Up by the motorway: Martí Pujol's top at both ends, Coll i Pujol, Sant Gonçal, Servet, Canigó and Cervantes, and Carrer de Pau Claris.
  { x0: 39.6, x1: 47.2, z0: 228.2, z1: 241 }, { x0: 42, x1: 56, z0: 305.5, z1: 318.5 }, { x0: 146, x1: 155.6, z0: 334, z1: 343.4 }, { x0: 146, x1: 154.5, z0: 279.6, z1: 288 },
  ...[THIRD, 313].map((x) => ({ x0: x - 4.6, x1: x + 4.6, z0: 279.4, z1: 287 })), ...[THIRD, 313, CERV].flatMap((x) => [{ x0: x - 4.6, x1: x + 5, z0: 336, z1: 346.6 }, { x0: x - 4, x1: x + 5, z0: 228, z1: 239 }]),
  { x0: 468.6, x1: 481, z0: 336, z1: 350 },
  // Montgat side.
  { x0: -330, x1: -318.5, z0: 21, z1: 32.5 }, { x0: -329, x1: -317, z0: 171, z1: 181 }, { x0: -171, x1: -160.4, z0: 171.5, z1: 182.4 },
  { x0: -258.6, x1: -248.6, z0: 171.5, z1: 181 }, { x0: -219, x1: -205.4, z0: 171.5, z1: 182.4 }, { x0: -128, x1: -116.8, z0: 171.5, z1: 182.4 }, { x0: -169, x1: -161, z0: 205, z1: 212 }, { x0: -124.6, x1: -116.6, z0: 153.4, z1: 163.4 },
  // Where the lane beside the cut comes back to the avenue.
  { x0: 44, x1: 57.2, z0: 86, z1: 104 },
  // Where the two directions come close: the turn in the car park by the beach, and two bends.
  { x0: 83, x1: 99.5, z0: -11, z1: 3.6 }, { x0: 303, x1: 351, z0: -2, z1: 3.2 }, { x0: 460, x1: 472, z0: -94, z1: -79 }, { x0: 463, x1: 476.5, z0: -4.6, z1: 4 }, { x0: 473.4, x1: 483.4, z0: 366, z1: 377.6 }, { x0: 507, x1: 517, z0: 110, z1: 121 },
  // Nobody's way crosses here: the game shuts it while the bottles roll down Carrer de Sant Pau (`SANT_PAU`).
  { x0: -128, x1: -118, z0: 77, z1: 84 },
];
/** The stretch of Carrer de Sant Pau that cars drive up, and the junction that shuts it. */
export const SANT_PAU = { street: { x0: -126, x1: -118, z0: 76, z1: 128 }, gate: JUNCTIONS.length - 1 } as const;

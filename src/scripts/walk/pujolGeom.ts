/*
  Avinguda d'en Martí Pujol after walking videos, the ICGC aerial and OpenStreetMap: from Plaça de
  Pompeu Fabra straight down to the railway, between two rows of planes. Halfway its two lanes drop
  into an open cut on the Montgat side (-x) and run on under the street's lower end to the beach (seaRoadGeom.ts); a narrow lane
  with a long row of scooters and the broad pavement go on beside it at street level (+x).
  World coordinates only, so node --test can read them.
*/
export type Pt = readonly [number, number];

/** From wall to wall, and from La Rambla to Carrer de Francesc Layret. */
export const PUJOL = { x0: 41, x1: 62, z0: 34, z1: 155 } as const;
/** The roadway above the cut: its middle, half its width, and how much of each side is for parking. */
export const PUJOL_ROAD = { x: 51.5, half: 5.2, bay: 2.1 } as const;
/**
 * The cut: its inner walls, where it leaves street level, where it goes under, and how deep it is there;
 * two lanes, each `half` wide, and a raised walk on their Barcelona side. seaRoadGeom.ts takes it on from `z0`.
 */
export const CUT = { x0: 44.4, x1: 51.3, z1: 90, z0: 56, depth: 3.6, wall: 0.25, half: 2.85, walk: 1.2 } as const;
/** The lane beside the cut: from the wall to the curb, and where the street along La Rambla comes into it. */
export const SIDE_LANE = { x0: CUT.x1 + CUT.wall, x1: PUJOL_ROAD.x + PUJOL_ROAD.half, z0: 32.4 } as const;
/** Where the houses on the Barcelona side leave a street open: Carrer de Guifré, on through El Raval (townRoadsGeom.ts). */
export const SIDE_STREETS: readonly { z0: number; z1: number }[] = [{ z0: 123, z1: 129 }];

/** How far below the street the road in the cut lies. */
export function cutDrop(z: number): number {
  const t = Math.min(1, Math.max(0, (CUT.z1 - z) / (CUT.z1 - CUT.z0))), r = 0.18, k = 2 * r * (1 - r);
  return CUT.depth * (t < r ? (t * t) / k : t > 1 - r ? 1 - ((1 - t) ** 2) / k : (t - r / 2) / (1 - r));
}
/** Is (x, z) over the open cut? */
export const inCut = (x: number, z: number, pad = 0) => x > CUT.x0 - pad && x < CUT.x1 + pad && z > CUT.z0 - pad && z < CUT.z1 + pad;

/** The edge of the asphalt at street level, all the way round. */
export const PUJOL_ASPHALT: readonly Pt[] = [
  [PUJOL_ROAD.x - PUJOL_ROAD.half, 158.4], [PUJOL_ROAD.x - PUJOL_ROAD.half, 98], [CUT.x0, CUT.z1], [SIDE_LANE.x0, CUT.z1], [SIDE_LANE.x0, SIDE_LANE.z0],
  [SIDE_LANE.x1, SIDE_LANE.z0], [SIDE_LANE.x1, 158.4],
];
/** Is (x, z) on asphalt at street level, `pad` meters round it included? */
export function onPujolRoad(x: number, z: number, pad = 0): boolean {
  if (z < SIDE_LANE.z0 - pad || z > 158.4 || x > SIDE_LANE.x1 + pad) return false;
  if (z < CUT.z1) return x > SIDE_LANE.x0 - pad;
  const edge = z > 98 ? PUJOL_ROAD.x - PUJOL_ROAD.half : CUT.x0 + ((z - CUT.z1) / (98 - CUT.z1)) * (PUJOL_ROAD.x - PUJOL_ROAD.half - CUT.x0);
  return x > edge - pad;
}

/** Zebras: where along the avenue. */
export const PUJOL_ZEBRAS: readonly number[] = [156.4, 132, 99.6];

/** Up the lane beside the cut, clear of the scooters, and into the way up. */
export const LANE_UP: readonly Pt[] = [[53.1, 60], [53.1, 90.5], [49.95, 101.5]];
/** What the traffic drives: down to the cut on the right, and back up from it (seaRoadGeom.ts has the way between). */
export const PUJOL_DOWN: readonly Pt[] = [[58, 164.4], [53.05, 164.4], [53.05, 100]];
export const PUJOL_UP: readonly Pt[] = [[49.95, 100], [49.95, 159], [51.9, 170]];

// ---- What stands on the pavements --------------------------------------------------------
export const PUJOL_PLANES: readonly Pt[] = [
  [45.1, 145.6], [45.1, 138], [45.1, 124.6], [45.1, 117], [45.1, 109.4],
  [57.9, 146.4], [57.9, 134.8], [57.9, 120.6], [57.9, 112.4], [57.9, 97],
];
/** Thin young trees on stakes, along the lower end. */
export const PUJOL_YOUNG: readonly Pt[] = [[57.8, 82.6], [57.8, 75], [57.8, 67.4], [57.8, 59.8]];
/** Tall masts: x, z, and which way the long arm reaches (over the road). */
export const PUJOL_MASTS: readonly (readonly [number, number, 1 | -1])[] = [
  [45.3, 128], [45.3, 103.4], [57.5, 143.4], [57.5, 116], [57.5, 93.2], [57.5, 71.2], [57.5, 52], [41.7, 80.4], [41.7, 62],
].map(([x, z]) => [x, z, x > 50 ? -1 : 1] as const);
export const MAST = { h: 7.4, arm: 1.9 } as const;
/** Bus shelters, open toward the road: x and z of the middle. */
export const SHELTERS: readonly Pt[] = [[58.4, 108.4], [44.3, 113.2]];
export const SHELTER = { len: 3.8, deep: 1.3 } as const;
/** The blue kiosk with the white barrel roof. */
export const PUJOL_KIOSK = { x: 58.1, z: 149.2, half: 0.75 } as const;
/** Cars at the curb: x, z, turn, paint. */
export const PUJOL_PARKED: readonly (readonly [number, number, number, number])[] = [
  ...[149, 143.4, 126.4, 120.8, 108.6].map((z, i) => [47.4, z, -Math.PI / 2, i * 3 + 1] as const),
  ...[146.6, 119.8].map((z, i) => [55.6, z, Math.PI / 2, i * 2 + 2] as const),
];
/** Benches: x, z, turn. */
export const PUJOL_BENCHES: readonly (readonly [number, number, number])[] = [[45, 141.8, Math.PI / 2], [45, 120.8, Math.PI / 2], [58, 117.2, -Math.PI / 2], [57.9, 78.8, -Math.PI / 2], [57.9, 63.6, -Math.PI / 2]];
/** Café tables outside the glass café, and outside the bars at the lower end. */
export const PUJOL_TABLES: readonly Pt[] = [[58, 140.2], [58, 137.6], [58.2, 48.8], [58.2, 46]];
export const PUJOL_BINS: readonly Pt[] = [[58, 130.2], [57.4, 103.6], [45.2, 134.6], [57.5, 90.8]];
/** Traffic lights by the zebras. */
export const PUJOL_SIGNALS: readonly Pt[] = [[57.3, 134], [45.7, 130.2], [57.3, 101.6], [45.7, 98.4]];
export const PUJOL_WAY_SIGN = { x: 57.4, z: 106 } as const;

/** Where Millie may go, houses aside: the avenue and the start of its side street (clampRoad in seaRoadGeom.ts minds the cut). */
export const inPujol = (x: number, z: number): boolean => z > PUJOL.z0 && z <= 155.4 && x > 40.6 && x < 70.4;
export function clampPujol(x: number, z: number): { x: number; z: number } {
  if (x > PUJOL.x1) {
    if (SIDE_STREETS.some((s) => z > s.z0 && z < s.z1)) return { x, z };
    // In a house's wall: out by the nearest side.
    const out = x - PUJOL.x1, up = 155.4 - z, down = z - PUJOL.z0;
    return out < Math.min(up, down) ? { x: PUJOL.x1, z } : { x, z: up < down ? 155.41 : PUJOL.z0 };
  }
  return { x, z };
}

/** The walkers' rounds: down both pavements, and across at the zebras. */
export const PUJOL_PATHS: [number, number][][] = [
  [[60.4, 152], [60.4, 131], [60.2, 110], [60.4, 91], [60.2, 70], [60.2, 40], [59, 30]],
  [[42.8, 152], [42.8, 118], [42.8, 99.6], [42.9, 80], [42.9, 60], [43.4, 48], [43, 30]],
  [[42.6, 132], [60.4, 132]],
  [[42.6, 99.6], [60.4, 99.6]],
  [[20, 53], [38, 53], [46, 49], [54, 47], [60.4, 48]],
];

/** The long row of scooters beside the cut, noses to the curb, with a gap here and there. */
export const PUJOL_SCOOTERS: readonly number[] = Array.from({ length: 54 }, (_, i) => 41.4 + i * 0.86).filter((_, i) => i % 13 !== 6 && i % 13 !== 7 && i % 9 !== 4);
/** Recycling containers at the curb. */
export const PUJOL_CONTAINERS: readonly number[] = [112.2, 113.9, 115.6, 117.3];


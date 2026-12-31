/*
  Pure world-coordinate geometry for Dalt de la Vila's eastern hillside extension:
  - Plaça de la Ciutat Romana (level pedestrian civic square at CIUTAT_Y = 6.2)
  - Carrer de Sant Josep i de Rosés (hillside residential street climbing from Avinguda d'en
    Martí Pujol up alongside Plaça de la Ciutat Romana)
  - Carrer de Sant Felip i de Rosés (cobbled old-town lane linking Plaça de la Ciutat Romana
    up to Plaça de l'Església, completing a full loop with zero dead ends)

  Free of Three.js so node --test can verify floor continuity, clamp handoffs and clearances.
*/
import { BASE_Y, TOP_Y } from './hillOffset.ts';

export interface Rect { x0: number; x1: number; z0: number; z1: number }
export type Pt = readonly [number, number];

/** Level elevation of Plaça de la Ciutat Romana and the upper stretch of Carrer de Sant Josep i de Rosés. */
export const CIUTAT_Y = 6.2;

/** Cobbled old-town lane from Plaça de l'Església (x -38, TOP_Y) down to Plaça de la Ciutat Romana (x -20, CIUTAT_Y). */
export const SANT_FELIP: Rect = { x0: -38, x1: -20, z0: 224.5, z1: 232.5 };

/** Level pedestrian civic square in Dalt de la Vila. */
export const CIUTAT_SQUARE: Rect = { x0: -20, x1: 6, z0: 210, z1: 228.5 };

/** Carrer de Sant Josep i de Rosés, running from Plaça de la Ciutat Romana down to Avinguda d'en Martí Pujol. */
export const SANT_JOSEP_ROSES: Rect = { x0: -20, x1: 39.4, z0: 228.5, z1: 237.5 };

/** Asphalt carriageway along Carrer de Sant Josep i de Rosés (between 2 m panot sidewalks). */
export const ROSES_ROAD = { x0: -19.2, x1: 39.4, z0: 230.5, z1: 235.5, slopeX0: 6, slopeX1: 39.0 } as const;

/** Zebra crossings over Carrer de Sant Josep i de Rosés (by the avenue and by the square). */
export const ROSES_ZEBRAS: readonly { x0: number; x1: number }[] = [
  { x0: 3.2, x1: 5.4 },
  { x0: 36.2, x1: 38.4 },
];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Continuous height along Carrer de Sant Josep i de Rosés (level along the square, sloping to BASE_Y at Martí Pujol). */
export function rosesFloorX(x: number): number {
  if (x <= ROSES_ROAD.slopeX0) return CIUTAT_Y;
  if (x >= ROSES_ROAD.slopeX1) return BASE_Y;
  const t = (x - ROSES_ROAD.slopeX0) / (ROSES_ROAD.slopeX1 - ROSES_ROAD.slopeX0);
  return CIUTAT_Y + t * (BASE_Y - CIUTAT_Y);
}

/** Pitch angle (radians around +z) matching the downhill slope of Carrer de Sant Josep i de Rosés. */
export const ROSES_SLOPE_RAD = Math.atan2(BASE_Y - CIUTAT_Y, ROSES_ROAD.slopeX1 - ROSES_ROAD.slopeX0);

/** Continuous height along Carrer de Sant Felip i de Rosés (TOP_Y at x -38 down to CIUTAT_Y at x -20). */
export function santFelipFloorX(x: number): number {
  const t = clamp((x - SANT_FELIP.x0) / (SANT_FELIP.x1 - SANT_FELIP.x0), 0, 1);
  return TOP_Y + t * (CIUTAT_Y - TOP_Y);
}

/** Ground height anywhere inside the Sant Felip / Plaça de la Ciutat Romana / Sant Josep i de Rosés corridor. */
export function ciutatRomanaFloor(x: number, z: number): number | null {
  if (x >= SANT_FELIP.x0 - 0.5 && x <= SANT_FELIP.x1 && z >= SANT_FELIP.z0 - 0.2 && z <= SANT_FELIP.z1 + 0.2) {
    return santFelipFloorX(x);
  }
  if (x >= CIUTAT_SQUARE.x0 - 0.2 && x <= CIUTAT_SQUARE.x1 + 0.2 && z >= CIUTAT_SQUARE.z0 - 0.2 && z <= CIUTAT_SQUARE.z1 + 0.2) {
    return CIUTAT_Y;
  }
  if (x >= SANT_JOSEP_ROSES.x0 - 0.2 && x <= SANT_JOSEP_ROSES.x1 + 0.6 && z >= SANT_JOSEP_ROSES.z0 - 0.2 && z <= SANT_JOSEP_ROSES.z1 + 0.2) {
    return rosesFloorX(x);
  }
  return null;
}

const M = 0.4;
/** Walkable rectangles covering the lane, square and street with clean handoffs at x -38 and x 39.4. */
export const CIUTAT_WALK: readonly Rect[] = [
  { x0: SANT_FELIP.x0 - M, x1: SANT_FELIP.x1 + M, z0: SANT_FELIP.z0 + M, z1: SANT_FELIP.z1 - M },
  { x0: CIUTAT_SQUARE.x0 + M, x1: CIUTAT_SQUARE.x1 - M, z0: CIUTAT_SQUARE.z0 + M, z1: CIUTAT_SQUARE.z1 + 0.7 },
  { x0: SANT_JOSEP_ROSES.x0 + M, x1: SANT_JOSEP_ROSES.x1 + 0.2, z0: SANT_JOSEP_ROSES.z0 + M, z1: SANT_JOSEP_ROSES.z1 - M },
];

/** Whether (x, z) is inside the Sant Felip / Plaça de la Ciutat Romana / Sant Josep i de Rosés walkable corridor. */
export function inCiutatRomana(x: number, z: number): boolean {
  if (x > SANT_FELIP.x0 - 0.1 && x <= SANT_FELIP.x1 && z > SANT_FELIP.z0 - 0.3 && z < SANT_FELIP.z1 + 0.3) return true;
  if (x > CIUTAT_SQUARE.x0 - 0.2 && x <= CIUTAT_SQUARE.x1 + 0.2 && z > CIUTAT_SQUARE.z0 - 0.2 && z <= SANT_JOSEP_ROSES.z1 + 0.3) return true;
  if (x > CIUTAT_SQUARE.x1 && x <= SANT_JOSEP_ROSES.x1 && z > SANT_JOSEP_ROSES.z0 - 0.3 && z < SANT_JOSEP_ROSES.z1 + 0.3) return true;
  return false;
}

/** Keep a walker inside the lane, square and street: nearest open spot across the three rects. */
export function clampCiutatRomana(x: number, z: number): { x: number; z: number } {
  let best = { x, z }, d = Infinity;
  for (const r of CIUTAT_WALK) {
    const cx = clamp(x, r.x0, r.x1), cz = clamp(z, r.z0, r.z1);
    const e = (cx - x) ** 2 + (cz - z) ** 2;
    if (e < d) { d = e; best = { x: cx, z: cz }; }
  }
  return best;
}

// ---- Plaza and street furnishings (world coordinates) ------------------------------------

/** Six shade trees framing the perimeter of Plaça de la Ciutat Romana, keeping the middle open. */
export const CIUTAT_TREES: readonly Pt[] = [
  [-16.4, 213.2], [-7.0, 213.2], [2.4, 213.2],
  [-16.4, 224.8], [-7.0, 224.8], [2.4, 224.8],
];

/** Six benches tucked along the shaded tree perimeter of Plaça de la Ciutat Romana: [x, z, heading]. */
export const CIUTAT_BENCHES: readonly (readonly [number, number, number])[] = [
  [-11.7, 213.2, 0], [-2.3, 213.2, 0],
  [-11.7, 224.8, Math.PI], [-2.3, 224.8, Math.PI],
  [-18.2, 219.0, Math.PI / 2], [4.2, 219.0, -Math.PI / 2],
];

/** Drinking fountain on the west side of Plaça de la Ciutat Romana. */
export const CIUTAT_DRINK = { x: -17.8, z: 222.4 } as const;

/** Low limestone civic stele marking Plaça de la Ciutat Romana. */
export const CIUTAT_STELE = { x: -17.8, z: 215.8 } as const;

/** Neighborhood spring riders in the quiet east corner of the square. */
export const CIUTAT_RIDERS: readonly Pt[] = [[1.4, 217.2], [1.4, 220.6]];

/** Low stone bollards separating Plaça de la Ciutat Romana from Carrer de Sant Josep i de Rosés. */
export const CIUTAT_BOLLARDS: readonly number[] = [-16.0, -12.0, -8.0, -4.0, 0.0, 4.0];

/** Street trees along the north panot sidewalk of Carrer de Sant Josep i de Rosés. */
export const ROSES_TREES: readonly Pt[] = [
  [-14.5, 236.4], [-3.5, 236.4], [9.5, 236.4], [18.5, 236.4], [27.5, 236.4], [34.8, 236.4],
];

/** Bus stop post on Carrer de Sant Josep i de Rosés beside Plaça de la Ciutat Romana. */
export const ROSES_BUS_POST = { x: 1.4, z: 236.4 } as const;

/** Cars parked along the north curb of Carrer de Sant Josep i de Rosés: x and paint index. */
export const ROSES_PARKED: readonly { x: number; z: number; paint: number }[] = [
  { x: -9.0, z: 234.4, paint: 2 },
  { x: 13.8, z: 234.4, paint: 5 },
  { x: 23.0, z: 234.4, paint: 1 },
  { x: 31.2, z: 234.4, paint: 4 },
];

/** Street lamps illuminating the lane, square and Carrer de Sant Josep i de Rosés (world coords). */
export const CIUTAT_LAMPS: readonly Pt[] = [
  [-18.6, 211.4], [4.6, 211.4], [-18.6, 227.2], [4.6, 227.2],
  [14.0, 230.25], [24.0, 230.25], [33.5, 230.25],
  [19.0, 235.75], [31.5, 235.75],
  [-26.5, 225.2], [-33.5, 231.8],
];

/** Stepped building foundation skirts along the slope of Carrer de Sant Josep i de Rosés and south of the square. */
export const CIUTAT_PLINTHS: readonly { x0: number; x1: number; z0: number; z1: number; yTop: number }[] = [
  // Beneath Plaça de la Ciutat Romana's south buildings (z 198..210) and west retaining drop.
  { x0: -20.2, x1: 6.2, z0: 198.0, z1: 210.2, yTop: CIUTAT_Y },
  // Beneath the north-terrace buildings along Plaça de la Ciutat Romana (z 237.5..254).
  { x0: -20.2, x1: 6.0, z0: 237.4, z1: 254.0, yTop: CIUTAT_Y },
  // Stepped hillside plinths beneath the north and south blocks along the sloped street.
  { x0: 6.0, x1: 14.25, z0: 237.4, z1: 254.0, yTop: 4.68 },
  { x0: 14.25, x1: 22.5, z0: 237.4, z1: 254.0, yTop: 3.16 },
  { x0: 22.5, x1: 30.75, z0: 237.4, z1: 254.0, yTop: 1.64 },
  { x0: 6.0, x1: 14.25, z0: 210.0, z1: 228.6, yTop: 4.68 },
  { x0: 14.25, x1: 22.5, z0: 214.0, z1: 228.6, yTop: 3.16 },
  { x0: 22.5, x1: 30.75, z0: 214.0, z1: 228.6, yTop: 1.64 },
];

/** Pedestrian walking loops linking Avinguda d'en Martí Pujol, Carrer de Sant Josep i de Rosés, Plaça de la Ciutat Romana and Plaça de l'Església. */
export const CIUTAT_PED_PATHS: [number, number][][] = [
  [[38.0, 229.45], [-4.7, 229.45], [-4.7, 221.2], [-14.0, 221.2], [-14.0, 229.45], [38.0, 229.45]],
  [[-4.7, 219.0], [-14.0, 219.0], [-14.0, 227.2], [-29.0, 228.5], [-42.0, 228.5], [-42.0, 225.2], [-29.0, 228.5], [-14.0, 227.2], [-14.0, 219.0], [-4.7, 219.0]],
];

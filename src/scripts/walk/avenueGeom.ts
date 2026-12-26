/*
  Avinguda d'Alfons XIII, the four-lane street before the Palau d'Esports, with its roundabout and
  crossing. Free of three.js so tests and the traffic (rondaLogic.ts) can use it. `x` and `z` of the
  roundabout and the crossing are in Ronda's local frame like rondaGeom.ts; AVENUE_Z is the world's.
*/
/** The middle of the street in the world, and how far each curb is from it. */
export const AVENUE_Z = 228, AVENUE_HALF = 7.4;
/** Between the houses on either side, toward Montgat. */
export const AVENUE_WIDTH = 22;
/** World x where the street starts behind Dalt de la Vila, and where it goes into the haze past Sant Adrià. */
export const AVENUE_X0 = 48, AVENUE_X1 = 520;

/** The street in the local frame. */
export const ROAD = { x0: -220, x1: -104, z: 140, z0: 140 - AVENUE_HALF, z1: 140 + AVENUE_HALF } as const;
/** `r` out to the curb, `island` to the planted middle, `walk` to the edge of the pavement round it. */
export const ROUNDABOUT = { x: -158, z: 140, r: 12.4, island: 5.4, walk: 13.8 } as const;
/** The zebra crossing (x) and the pavement before it on both sides (z). */
export const CROSSING = { x0: -187, x1: -179, z0: 132, z1: 148 } as const;

export interface Lane { dir: 1 | -1; off: number; ring: number }
/** Two lanes each way, keeping right: how far each is from the middle, along the street and round the island. */
export const LANES: readonly Lane[] = [
  { dir: -1, off: -4.8, ring: -10.5 }, { dir: -1, off: -1.6, ring: -7.5 },
  { dir: 1, off: 1.6, ring: 7.5 }, { dir: 1, off: 4.8, ring: 10.5 },
];
/** z of a lane at `x`: straight along the street, and round the island. */
export function laneZ(l: Lane, x: number): number {
  const t = Math.min(1, Math.abs(x - ROUNDABOUT.x) / 14);
  return ROAD.z + l.off + (l.ring - l.off) * Math.cos((t * Math.PI) / 2) ** 2;
}
/** Is (x, z) on the roadway? */
export const onRoad = (x: number, z: number) =>
  (z > ROAD.z0 && z < ROAD.z1) || Math.hypot(x - ROUNDABOUT.x, z - ROUNDABOUT.z) < ROUNDABOUT.r;

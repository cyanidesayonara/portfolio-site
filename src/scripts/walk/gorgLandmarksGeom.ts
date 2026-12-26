/*
  Pure coordinates and layout constants for Gorg Canal, TRAM T5/T6 corridor,
  and Rambla del Gorg (gorg.ts and gorgNord.ts). Kept free of Three.js so
  node --test can check bounds and pedestrian clearances directly.
*/

import { GORG_CANAL, GORG_TRAM } from './gorgGeom.ts';
import { GN_SQUARE, GN_STREET } from './gorgNordGeom.ts';

/** Floating timber mooring pontoons beside the canal's three rowboats (local Gorg coords). */
export const GORG_PONTOONS: readonly { x: number; z: number; side: 1 | -1 }[] = [
  { x: GORG_CANAL.x0 + 0.55, z: 38.0, side: 1 },
  { x: GORG_CANAL.x1 - 0.55, z: 50.0, side: -1 },
  { x: GORG_CANAL.x0 + 0.55, z: 80.0, side: 1 },
];

/** Cast-iron mooring bollards along both canal quay edges (sits along the rail line). */
export const GORG_BOLLARD_ZS: readonly number[] = [17.0, 32.0, 44.0, 56.0, 74.0, 88.0];

/** Red-and-white lifebuoy rescue posts clipped inside the canal parapet on both banks. */
export const GORG_LIFEBUOYS: readonly { x: number; z: number; side: 1 | -1 }[] = [
  { x: GORG_CANAL.x0 - 0.14, z: 46.0, side: -1 },
  { x: GORG_CANAL.x1 + 0.14, z: 34.0, side: 1 },
  { x: GORG_CANAL.x1 + 0.14, z: 76.0, side: 1 },
];

/**
 * Flush pedestrian crossing across the grass tramway corridor (aligns with gorg.ts
 * pedestrian path crossing at local x = -138, just east of the parked tram).
 */
export const GORG_TRAM_CROSSING = {
  x0: -140.0,
  x1: -136.0,
  z0: 35.3,
  z1: 38.7,
} as const;

/** TRAM T5/T6 Parada Canal transit totem west of the shelter (local Gorg coords). */
export const GORG_TRAM_TOTEM = { x: -153.8, z: 33.8 } as const;

/** Gorg paved trees that stand outside raised lawns (local Gorg coords). */
export const GORG_PAVED_TREES: readonly [number, number][] = [
  [-156, 48],
  [-156, 76],
  [-184, 94],
];

/** Gorg Metro L2/L10 + TRAM interchange civic totem in Rambla del Gorg square (world coords). */
export const GORG_NORD_TOTEM = { x: 294.2, z: 155.8 } as const;

/** Twin architectural shade pergolas over the side benches in Gorg Metro square (world coords). */
export const GORG_NORD_PERGOLAS: readonly { x0: number; x1: number; z0: number; z1: number }[] = [
  { x0: 288.6, x1: 291.4, z0: 162.0, z1: 178.0 },
  { x0: 324.6, x1: 327.4, z0: 162.0, z1: 178.0 },
];

/** All 24 paved plane trees in Rambla del Gorg and Gorg Metro square (world coords). */
export const GORG_NORD_TREES: readonly [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let z = 112; z <= 148; z += 6) {
    out.push([GN_STREET.x0 + 4, z], [GN_STREET.x1 - 4, z]);
  }
  for (let z = GN_SQUARE.z0 + 5; z <= GN_SQUARE.z1 - 4; z += 7) {
    out.push([GN_SQUARE.x0 + 2.5, z], [GN_SQUARE.x1 - 2.5, z]);
  }
  return out;
})();

/** Helper verifying the tram crossing sits cleanly within the tramway track span. */
export const GORG_TRAM_TRACK_SPAN = {
  x0: GORG_TRAM.trackX0,
  x1: GORG_TRAM.trackX1,
  z: GORG_TRAM.z,
} as const;

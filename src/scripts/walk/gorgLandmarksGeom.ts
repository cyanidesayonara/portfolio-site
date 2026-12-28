/*
  Pure coordinates and layout constants for Gorg Canal
  and Rambla del Gorg (gorg.ts and gorgNord.ts). Kept free of Three.js so
  node --test can check bounds and pedestrian clearances directly.
*/

import { GORG_CANAL } from './gorgGeom.ts';
import { GN_SQUARE, GN_STREET } from './gorgNordGeom.ts';

/** Floating timber mooring pontoons beside the canal's three rowboats (local Gorg coords). */
export const GORG_PONTOONS: readonly { x: number; z: number; side: 1 | -1 }[] = [
  { x: GORG_CANAL.x0 + 0.55, z: 30.0, side: 1 },
  { x: GORG_CANAL.x1 - 0.55, z: 58.0, side: -1 },
  { x: GORG_CANAL.x0 + 0.55, z: 80.0, side: 1 },
];

/** Cast-iron mooring bollards along both canal quay edges (sits along the rail line). */
export const GORG_BOLLARD_ZS: readonly number[] = [17.0, 26.0, 35.0, 56.0, 74.0, 88.0];

/** Red-and-white lifebuoy rescue posts clipped inside the canal parapet on both banks. */
export const GORG_LIFEBUOYS: readonly { x: number; z: number; side: 1 | -1 }[] = [
  { x: GORG_CANAL.x0 - 0.14, z: 54.0, side: -1 },
  { x: GORG_CANAL.x1 + 0.14, z: 34.0, side: 1 },
  { x: GORG_CANAL.x1 + 0.14, z: 76.0, side: 1 },
];

/** Gorg paved trees that stand outside raised lawns (local Gorg coords). */
export const GORG_PAVED_TREES: readonly [number, number][] = [
  [-156, 52.4],
  [-156, 76],
  [-184, 94],
];

/** Gorg Metro L2/L10 + TRAM interchange civic totem in Rambla del Gorg square (world coords). */
export const GORG_NORD_TOTEM = { x: 394.2, z: 155.8 } as const;

/** The shade pergola over the side benches in Gorg Metro square (world coords). */
export const GORG_NORD_PERGOLAS: readonly { x0: number; x1: number; z0: number; z1: number }[] = [
  { x0: 388.6, x1: 391.4, z0: 162.0, z1: 178.0 },
];

/** The paved plane trees in Rambla del Gorg and Gorg Metro square (world coords). */
export const GORG_NORD_TREES: readonly [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let z = 112; z <= 148; z += 6) {
    out.push([GN_STREET.x0 + 4, z], [416, z]);
  }
  for (let z = GN_SQUARE.z0 + 5; z <= GN_SQUARE.z1 - 4; z += 7) {
    out.push([GN_SQUARE.x0 + 2.5, z]);
  }
  out.push([424.6, 158], [424.6, 172]);
  return out;
})();

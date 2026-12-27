/*
  Pure floor, surface, and area predicates for Phase 7 (Canal i Galeria / Gorg).
  Kept free of Three.js imports so node --test can exercise geometry math directly.
*/

export const GORG_GROUND_Y = 0.12;
export const GORG_WATER_Y = -1.6;

export const GORG_CANAL = {
  x0: -178,
  x1: -162,
  z0: 14,
  z1: 96,
  /** Carrer de la Indústria's bridge, pavements and parapets included (its roadway: townRoadsGeom.ts `CANAL_STREET`). */
  bridge: { z0: 39.2, z1: 49.8 },
} as const;

/** The safety clamp's reach for Canal i Galeria: entered between `enterZ0..enterZ1` beyond the Rambla's seam. */
export const GORG_CLAMP = { x0: -220, x1: -104.4, z0: 14.3, z1: 106.0, enterZ0: 14, enterZ1: 106 } as const;

export const GORG_PIPICA = {
  x0: -156,
  x1: -142,
  z0: 21,
  z1: 31,
  gateZ0: 24.8,
  gateZ1: 27.2,
} as const;

export const GORG_COURT = {
  x0: -146,
  x1: -124,
  z0: 54,
  z1: 74,
  hoopX: -126.2,
  hoopZ: 64.0,
} as const;

/**
 * Kept free for the T4, which is to be built on along the railway to Badalona (Santtu, 2026-12-27):
 * a flat strip of grass, open where people cross it. Put nothing on it until the line is there.
 */
export const GORG_T4 = { z0: 34.6, z1: 38.4, runs: [[-157, -140.2], [-135.8, -104.8]] } as const;

export const GORG_GALLERY = {
  x0: -218,
  x1: -188,
  z0: 50.4,
  z1: 87,
} as const;

export const inGorgPipica = (x: number, z: number): boolean =>
  x > GORG_PIPICA.x0 && x < GORG_PIPICA.x1 && z > GORG_PIPICA.z0 && z < GORG_PIPICA.z1;

export const onGorgBridge = (x: number, z: number): boolean =>
  x >= GORG_CANAL.x0 && x <= GORG_CANAL.x1 && z >= GORG_CANAL.bridge.z0 && z <= GORG_CANAL.bridge.z1;

export function inGorgCanalWater(x: number, z: number): boolean {
  return (
    x > GORG_CANAL.x0
    && x < GORG_CANAL.x1
    && z >= GORG_CANAL.z0
    && z <= GORG_CANAL.z1
    && !onGorgBridge(x, z)
  );
}

export const inGorgCourt = (x: number, z: number): boolean =>
  x >= GORG_COURT.x0 && x <= GORG_COURT.x1 && z >= GORG_COURT.z0 && z <= GORG_COURT.z1;

export function gorgFloor(x: number, z: number): number {
  if (inGorgCanalWater(x, z)) return GORG_WATER_Y - 1.2;
  return GORG_GROUND_Y;
}

export function gorgSurface(x: number, z: number): 'paving' | 'sand' | 'water' {
  if (inGorgPipica(x, z)) return 'sand';
  if (inGorgCanalWater(x, z)) return 'water';
  return 'paving';
}

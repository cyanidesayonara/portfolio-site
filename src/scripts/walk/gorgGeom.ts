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
  bridgeS: { z0: 20, z1: 28 },
  bridgeN: { z0: 62, z1: 70 },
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
 * The tramway along z = 37 on the canal's east bank. Parada Canal is the western terminus: the
 * line ends at a buffer stop just east of the canal promenade and never crosses the water. The
 * east end runs on under the district fence toward the Barcelona side.
 * `x0..x1` is the range of the tram's center, `halfLen` its half-length (nose to center), and
 * `trackX0..trackX1` the drawn grass corridor.
 */
export const GORG_TRAM = {
  z: 37.0,
  x0: -148,
  x1: -114,
  stopX: -148,
  stopZ: 34.0,
  halfLen: 8.9,
  bufferX: -157.4,
  trackX0: -158,
  trackX1: -104,
} as const;

export const GORG_GALLERY = {
  x0: -218,
  x1: -188,
  z0: 44,
  z1: 86,
} as const;

export const GORG_PAVELLO = {
  x0: -154,
  x1: -120,
  z0: 78,
  z1: 98,
} as const;

export const inGorgPipica = (x: number, z: number): boolean =>
  x > GORG_PIPICA.x0 && x < GORG_PIPICA.x1 && z > GORG_PIPICA.z0 && z < GORG_PIPICA.z1;

export function onGorgBridge(x: number, z: number): 'S' | 'N' | null {
  if (x < GORG_CANAL.x0 || x > GORG_CANAL.x1) return null;
  if (z >= GORG_CANAL.bridgeS.z0 && z <= GORG_CANAL.bridgeS.z1) return 'S';
  if (z >= GORG_CANAL.bridgeN.z0 && z <= GORG_CANAL.bridgeN.z1) return 'N';
  return null;
}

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

export function gorgSurface(x: number, z: number): 'paving' | 'sand' | 'deck' | 'water' {
  if (inGorgPipica(x, z)) return 'sand';
  if (onGorgBridge(x, z)) return 'deck';
  if (inGorgCanalWater(x, z)) return 'water';
  return 'paving';
}

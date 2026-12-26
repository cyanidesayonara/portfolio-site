/*
  Pure floor, surface, and area predicates for Phase 8 (Ronda / Parc).
  Kept free of Three.js imports so node --test can exercise geometry math directly.
*/

import { CROSSING, ROUNDABOUT } from './avenueGeom.ts';
import { palauStep } from './palauGeom.ts';

export const RONDA_GROUND_Y = 0.12;
/** The safety clamp's reach for Palau i Parc: entered between `enterZ0..enterZ1` beyond the Rambla's seam. */
export const RONDA_CLAMP = { x0: -220, x1: -104.5, z0: 106.2, z1: 194.2, enterZ0: 106, enterZ1: 196 } as const;

/** On the paved approach, seaward of the avenue. */
export const RONDA_PIPICA = {
  x0: -217,
  x1: -203,
  z0: 113,
  z1: 127,
  gateZ0: 117.5,
  gateZ1: 120.5,
} as const;

/** Concrete skate ramp pad in the park (inland of the avenue). */
export const RONDA_SKATE = {
  x0: -168,
  x1: -148,
  z0: 158,
  z1: 174,
  rampX: -158,
  rampZ: 166,
} as const;

export const inRondaPipica = (x: number, z: number): boolean =>
  x > RONDA_PIPICA.x0 && x < RONDA_PIPICA.x1 && z > RONDA_PIPICA.z0 && z < RONDA_PIPICA.z1;

export const inRondaSkate = (x: number, z: number): boolean =>
  x >= RONDA_SKATE.x0 && x <= RONDA_SKATE.x1 && z >= RONDA_SKATE.z0 && z <= RONDA_SKATE.z1;

/** On the zebra crossing, curb to curb. */
export const onRondaCrossing = (x: number, z: number): boolean =>
  x >= CROSSING.x0 && x <= CROSSING.x1 && z >= CROSSING.z0 && z <= CROSSING.z1;

/** Park lawn inland of the avenue (excludes the skate pad). */
export function inRondaPark(x: number, z: number): boolean {
  if (z < 148 || z > 192) return false;
  if (x < -220 || x > -110) return false;
  if (inRondaSkate(x, z) || Math.hypot(x - ROUNDABOUT.x, z - ROUNDABOUT.z) < ROUNDABOUT.r) return false;
  return true;
}

export function rondaFloor(x: number, z: number): number {
  return RONDA_GROUND_Y + palauStep(x, z);
}

export function rondaSurface(x: number, z: number): 'paving' | 'sand' {
  if (inRondaPipica(x, z)) return 'sand';
  // Park lawn uses paving friction (same as hillside grass pads).
  return 'paving';
}

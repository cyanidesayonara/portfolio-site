/*
  Pure floor and area predicates for Phase 8 (Ronda / Parc), in the park's local frame.
  Kept free of Three.js imports so node --test can exercise geometry math directly.
*/

import { onStreet } from './avenueGeom.ts';
import { AVENUE_DZ, RONDA_DZ } from './marinaOffset.ts';
import { palauStep } from './palauGeom.ts';

export const RONDA_GROUND_Y = 0.12;
/** Add this to a z in the park's frame to get it in the avenue's. */
export const TO_AVENUE = RONDA_DZ - AVENUE_DZ;

/** Concrete skate ramp pad in the park. */
export const RONDA_SKATE = {
  x0: -168,
  x1: -148,
  z0: 158,
  z1: 174,
  rampX: -158,
  rampZ: 166,
} as const;

export const inRondaSkate = (x: number, z: number): boolean =>
  x >= RONDA_SKATE.x0 && x <= RONDA_SKATE.x1 && z >= RONDA_SKATE.z0 && z <= RONDA_SKATE.z1;

/** Park lawn (excludes the skate pad and the street to Màgica). */
export function inRondaPark(x: number, z: number): boolean {
  if (z < 148 || z > 192) return false;
  if (x < -220 || x > -110) return false;
  if (inRondaSkate(x, z) || onStreet(x, z + TO_AVENUE)) return false;
  return true;
}

export function rondaFloor(x: number, z: number): number {
  return RONDA_GROUND_Y + palauStep(x, z);
}

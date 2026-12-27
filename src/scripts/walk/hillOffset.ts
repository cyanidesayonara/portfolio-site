/*
  Where Dalt de la Vila sits along the coast. The hill district, its runtime and its
  boss and chase logic are written in the hill's own local frame (the church on x 0);
  the world position is that frame shifted by HILL_DX along x. Moving the old town
  toward its real place northeast of Carrer del Mar (the map re-orientation, step 2)
  only changes this number.

  Kept free of Three.js imports so node --test can use it.
*/

import type { StairDef } from './terrain';

/** World x = hill-local x + HILL_DX. */
export const HILL_DX = -62;

const X_KEYS = new Set(['x', 'x0', 'x1', 'minX', 'maxX', 'armX1']);

/**
 * A deep copy of `v` with every x shifted by `dx`: numeric fields named x, x0, x1, minX,
 * maxX or armX1, and two-number arrays, which are read as [x, z] points.
 */
const Z_KEYS = new Set(['z', 'z0', 'z1', 'minZ', 'maxZ', 'gateZ0', 'gateZ1', 'rampZ', 'rampZ1']);

/**
 * Like shiftX, and every z shifted by `dz` too: numeric fields named z, z0, z1, minZ, maxZ,
 * gateZ0, gateZ1, rampZ or rampZ1, and the second number of each [x, z] point.
 */
export function shiftXZ<T>(v: T, dx: number, dz: number): T {
  if (Array.isArray(v)) {
    if (v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') return [v[0] + dx, v[1] + dz] as T;
    return v.map((e) => shiftXZ(e, dx, dz)) as T;
  }
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, e] of Object.entries(v as Record<string, unknown>)) {
      out[k] = typeof e === 'number' ? (X_KEYS.has(k) ? e + dx : Z_KEYS.has(k) ? e + dz : e) : shiftXZ(e, dx, dz);
    }
    return out as T;
  }
  return v;
}

export function shiftX<T>(v: T, dx: number): T {
  if (Array.isArray(v)) {
    if (v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') return [v[0] + dx, v[1]] as T;
    return v.map((e) => shiftX(e, dx)) as T;
  }
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, e] of Object.entries(v as Record<string, unknown>)) {
      out[k] = typeof e === 'number' ? (X_KEYS.has(k) ? e + dx : e) : shiftX(e, dx);
    }
    return out as T;
  }
  return v;
}

/** Dalt de la Vila's three levels. */
export const BASE_Y = 0.12, MID_Y = 5.2, TOP_Y = 10.5;
/** Its two stone stairways, in its own frame: from the street to the middle terrace, and on up to the church. */
export const HILL_STAIRS: readonly [StairDef, StairDef] = [
  { x0: 12, x1: 16, z0: 178, z1: 196, y0: BASE_Y, y1: MID_Y, steps: 24, stepColor: 0xd8cdb8, wallColor: 0xbfb39d, wallHeight: 0.9 },
  { x0: -4.5, x1: 4.5, z0: 204, z1: 218, y0: MID_Y, y1: TOP_Y, steps: 26, stepColor: 0xdcd2be, wallColor: 0xc2b6a0, wallHeight: 0.95 },
];

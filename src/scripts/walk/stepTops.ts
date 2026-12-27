/*
  The tops of the steps, as they are drawn. Millie and her human walk a smooth slope through every
  staircase (level.floor), and the steps stand up out of it by up to a whole riser; whatever lies on
  the stairs, like the rope, needs the steps themselves. Free of Three.js so tests can use it.
*/
import { UNDERPASSES, UNDERPASS_FLOOR } from './underpassGeom.ts';
import { PATI_BRIDGE, PATI_GROUND_Y, PATI_PROFILE, PATI_STAIRS } from './patiDeVelaGeom.ts';
import { PALAU, PALAU_STEPS, palauStep } from './palauGeom.ts';
import { RONDA_DX, RONDA_DZ } from './marinaOffset.ts';
import { HILL_DX, HILL_STAIRS } from './hillOffset.ts';

export interface Flight {
  x0: number; x1: number; z0: number; z1: number;
  along: 'x' | 'z';
  /** Where it starts and ends along that axis, and the heights there: low end first. */
  from: number; to: number; y0: number; y1: number;
  /** How many steps, or 0 for a plain slope. */
  n: number;
  /** A step's top over the slope at its lower edge, in risers, and anything on top of that (m). */
  rise: number; lift: number;
}

const GROUND = PATI_GROUND_Y;
const FLIGHTS: Flight[] = [];
for (const u of UNDERPASSES) {
  for (const [top, foot, half] of [[u.rambla0, u.rambla1, u.half], [u.sea1, u.sea0, u.seaHalf]] as const) {
    // Carrer del Mar's stairs are the town's own (level.ts), the others come from underpass.ts.
    const mar = u.id === 'mar', ramp = mar ? 1.6 : half >= 2 ? 1.2 : 0, edge = u.x + half - ramp;
    const base = { z0: Math.min(top, foot), z1: Math.max(top, foot), along: 'z', from: foot, to: top, y0: UNDERPASS_FLOOR, y1: GROUND } as const;
    FLIGHTS.push({ ...base, x0: u.x - half, x1: edge, n: 14, rise: 0.5, lift: mar ? 0.025 : 0 });
    if (ramp) FLIGHTS.push({ ...base, x0: edge, x1: u.x + half, n: 0, rise: 0, lift: mar ? 0.055 : 0.006 });
  }
}
{
  const mid = (PATI_BRIDGE.x0 + PATI_BRIDGE.x1) / 2;
  for (const s of PATI_STAIRS) for (let k = 0; k + 1 < PATI_PROFILE.length; k++) {
    const [d0, h0] = PATI_PROFILE[k], [d1, h1] = PATI_PROFILE[k + 1];
    if (h1 <= h0) continue;
    const from = mid - s.up * d0, to = mid - s.up * d1;
    FLIGHTS.push({ x0: Math.min(from, to), x1: Math.max(from, to), z0: s.z0, z1: s.z1, along: 'x', from, to, y0: GROUND + h0, y1: GROUND + h1, n: 14, rise: 0.5, lift: 0.05 });
  }
}
for (const s of HILL_STAIRS) FLIGHTS.push({ x0: s.x0 + HILL_DX, x1: s.x1 + HILL_DX, z0: s.z0, z1: s.z1, along: 'z', from: s.z0, to: s.z1, y0: s.y0, y1: s.y1, n: s.steps, rise: 1, lift: 0 });

export const STEP_FLIGHTS: readonly Flight[] = FLIGHTS;

/** What is drawn at (x, z), where the walkers' floor is at `floor`: the top of a step on a staircase, or that same floor. */
export function stepTop(x: number, z: number, floor: number): number {
  const px = x - RONDA_DX, pz = z - RONDA_DZ;
  if (Math.abs(px - PALAU.x) < 12 && Math.abs(pz - PALAU.z) < 24) {
    const up = palauStep(px, pz), S = PALAU_STEPS;
    return up > 0 ? floor - up + (S.h * Math.min(S.n, Math.floor((up / S.h) * S.n) + 1)) / S.n : floor;
  }
  for (const f of FLIGHTS) {
    if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
    const t = Math.min(1, Math.max(0, ((f.along === 'x' ? x : z) - f.from) / (f.to - f.from)));
    const top = f.y0 + (f.y1 - f.y0) * (f.n ? (Math.min(f.n - 1, Math.floor(t * f.n)) + f.rise) / f.n : t) + f.lift;
    // Someone under a staircase, or on a street over it, is not on it.
    if (Math.abs(top - floor) < 0.4) return Math.max(top, floor);
  }
  return floor;
}

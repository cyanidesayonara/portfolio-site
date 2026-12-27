/*
  The underpasses below the railway, from the Rambla to the beach side. Free of Three.js imports so
  tests can use it. All stand where the real town has one, moved to the nearest clear gap between the
  Rambla's palms: Carrer del Mar's (x 0), the one with the sea-life mural (x 254, which comes up
  between the seafront's apartment blocks), and three on the way to Montgat.
*/
import { BEACH_BAY, RAMBLA_HOLE } from './seaRoadGeom.ts';

export interface Underpass {
  id: string; x: number;
  /** Half the width of the tunnel and of the Rambla's steps, and of the seaward steps. */
  half: number; seaHalf: number;
  /** The Rambla's steps go down from `rambla0` to `rambla1`, the seaward ones up from `sea0` to `sea1`. */
  rambla0: number; rambla1: number; sea0: number; sea1: number;
  /** A street crosses over it as well as the tracks. */
  road?: boolean;
  /** Rust-orange walls on the steps, steel handrails, and dark slats along the tunnel. */
  rust?: boolean;
}
export const UNDERPASS_FLOOR = -2.7;
export const UNDERPASSES: readonly Underpass[] = [
  { id: 'mar', x: 0, half: 3, seaHalf: 3, rambla0: 22, rambla1: 14, sea0: 4, sea1: -4 },
  { id: 'sealife', x: 254, half: 2.6, seaHalf: 1.5, rambla0: 22, rambla1: 14, sea0: -4, sea1: -11.6, road: true },
  ...[-92, -116, -148].map((x, i) => ({ id: `montgat${i + 1}`, x, half: 2, seaHalf: 2, rambla0: 22, rambla1: 14, sea0: 4, sea1: -4, rust: i === 0 })),
];
/** Below this, someone at an underpass is down in it and not on the ground above. */
export const UNDER_Y = -0.7;

const halfAt = (u: Underpass, z: number) => (z < u.sea0 ? u.seaHalf : u.half);
/** The underpass whose steps or tunnel are at (x, z). */
export const underpassAt = (x: number, z: number) =>
  UNDERPASSES.find((u) => z < u.rambla0 && z > u.sea1 && Math.abs(x - u.x) <= halfAt(u, z));

/** The underpass someone at (x, z) with their feet at `y` is in, on its steps or in its tunnel. */
export const inUnderpass = (x: number, z: number, y: number) => (y < UNDER_Y ? underpassAt(x, z) : undefined);

/** The floor of the underpass at (x, z), or undefined where there is none, or where `y` is on the ground above. */
export function underpassFloor(x: number, z: number, y: number, ground: number): number | undefined {
  const u = underpassAt(x, z);
  if (!u) return undefined;
  if (z > u.rambla1) return ground + ((u.rambla0 - z) / (u.rambla0 - u.rambla1)) * (UNDERPASS_FLOOR - ground);
  if (z < u.sea0) return UNDERPASS_FLOOR + ((u.sea0 - z) / (u.sea0 - u.sea1)) * (ground - UNDERPASS_FLOOR);
  return u.id !== 'mar' && y > UNDER_Y ? undefined : UNDERPASS_FLOOR;
}

/** The stretches of x0..x1 that stay paved between z0 and z1: everything but the open steps, and the road down to the beach (seaRoad.ts paves round that). */
export function pavedSpans(x0: number, x1: number, z0: number, z1: number): [number, number][] {
  const out: [number, number][] = [];
  let at = x0;
  const road = [BEACH_BAY, RAMBLA_HOLE].filter((h) => z1 > h.z0 && z0 < h.z1).map((h) => [h.x0, h.x1]);
  const holes = UNDERPASSES.filter((u) => (z1 > u.rambla1 && z0 < u.rambla0) || (z1 > u.sea1 && z0 < u.sea0))
    .map((u) => { const h = z1 > u.rambla1 ? u.half : u.seaHalf; return [u.x - h, u.x + h]; }).concat(road).sort((a, b) => a[0] - b[0]);
  for (const [a, b] of holes) { if (a > at && a < x1) out.push([at, a]); at = Math.max(at, b); }
  if (at < x1) out.push([at, x1]);
  return out;
}

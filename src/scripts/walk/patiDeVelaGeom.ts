/*
  Walkable shapes for Plaça del Pati de Vela on the seafront strip (Santtu's walk-through note):
  the square where the unmarked block between Pizzeria Vesuvi and Tapes i Més stood, a grassy
  incline rising toward its back wall, and a small red footbridge over the railway to the Rambla,
  with a stair on each side running along the tracks. Pure numbers, no Three.js, so node --test
  can check the heights.
*/

/** Promenade, street and Rambla level (level.ts GROUND_Y). */
export const PATI_GROUND_Y = 0.12;
/** The square, between the pizzeria's block (to x 211) and Tapes i Més (from x 230). */
export const PATI = { x0: 211, x1: 230, z0: -10, z1: -4 };
/** The grassy incline: level with the square at its front, LAWN.rise higher at the back wall. */
export const PATI_LAWN = { x0: 211.6, x1: 216.2, z0: -9.6, z1: -4.45, rise: 1.0 };
/** The bronze statue on its tall plinth, in front of the stair. */
export const PATI_STATUE = { x: 222.4, z: -8.0, plinth: 3.2 };
/** The footbridge deck (with a landing at each end), high enough to clear the catenary at 5.8. */
export const PATI_BRIDGE = { x0: 228.2, x1: 229.8, z0: -5.9, z1: 16.2, y: PATI_GROUND_Y + 6.6 };
/** The two stairs, each rising toward +x up to the deck: on the square, and on the Rambla. */
export const PATI_STAIRS = [
  { x0: 216.6, x1: 228.2, z0: -5.9, z1: -4.3 },
  { x0: 216.6, x1: 228.2, z0: 14.6, z1: 16.2 },
] as const;
/** Where the bridge crosses the fences and tracks (their colliders are lowered here). */
export const PATI_CROSSING = { x0: 228.0, x1: 230.0 };

const inRect = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) =>
  x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

export const stairY = (s: (typeof PATI_STAIRS)[number], x: number) =>
  PATI_GROUND_Y + Math.max(0, Math.min(1, (x - s.x0) / (s.x1 - s.x0))) * (PATI_BRIDGE.y - PATI_GROUND_Y);

export const lawnY = (z: number) =>
  PATI_GROUND_Y + Math.max(0, Math.min(1, (z - PATI_LAWN.z0) / (PATI_LAWN.z1 - PATI_LAWN.z0))) * PATI_LAWN.rise;

/**
 * The floor here for someone at height y, or null where Plaça del Pati de Vela adds nothing.
 * The deck and the stairs only carry someone already near their height, so walkers under the
 * bridge (on the footpath, the street or the Rambla) stay on the ground.
 */
export function patiFloor(x: number, z: number, y: number): number | null {
  if (inRect(PATI_BRIDGE, x, z) && y > PATI_BRIDGE.y - 0.9) return PATI_BRIDGE.y;
  for (const s of PATI_STAIRS) {
    if (!inRect(s, x, z)) continue;
    const sy = stairY(s, x);
    if (y > sy - 0.9) return sy;
  }
  if (inRect(PATI_LAWN, x, z)) return lawnY(z);
  return null;
}

/** True on the bridge deck or a stair (at their height), for the deck footstep sound. */
export function onPatiSteel(x: number, z: number, y: number): boolean {
  if (inRect(PATI_BRIDGE, x, z) && y > PATI_BRIDGE.y - 0.9) return true;
  return PATI_STAIRS.some((s) => inRect(s, x, z) && y > stairY(s, x) - 0.9 && stairY(s, x) > PATI_GROUND_Y + 0.3);
}

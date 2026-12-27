/*
  Pure coordinates for the Palau i Parc details (rondaLandmarks.ts), in the district's local
  frame like rondaGeom.ts. Free of Three.js so node --test can check that the park's paths meet
  what they lead to and that nothing stands in the scooter lanes or the quests' way.
*/
import type { Rect } from './civicKit';

/** Compacted-earth paths over the lawn, along the lines people walk (RONDA_LOCAL.pedPaths). */
export const RONDA_PATHS: readonly Rect[] = [
  // In from the two crossings, to the skate pad, and on from behind the ramp.
  { x0: -198, x1: -192, z0: 148.2, z1: 152.6 },
  { x0: -147.5, x1: -143.5, z0: 148.2, z1: 152.6 },
  { x0: -167, x1: -163, z0: 155.6, z1: 158 },
  { x0: -167, x1: -163, z0: 174, z1: 185.7 },
  // Across the park behind the hedges, from the foot of the Palau's steps.
  { x0: -212, x1: -181.4, z0: 152.6, z1: 155.6 },
  { x0: -170.6, x1: -116, z0: 152.6, z1: 155.6 },
  // East side, and the way back past the playground.
  { x0: -143.9, x1: -140.9, z0: 155.6, z1: 182.9 },
  { x0: -170.6, x1: -134.2, z0: 182.9, z1: 185.7 },
];

/** Two steps of concrete seating along the skate pad's east side, facing it. */
export const RONDA_BLEACHER: Rect = { x0: -147.6, x1: -145.5, z0: 161, z1: 169 };
/** Shade over the picnic table beside the petanca court. */
export const RONDA_PERGOLA: Rect = { x0: -130, x1: -126, z0: 160.2, z1: 163.8 };
export const RONDA_PLAYGROUND: Rect = { x0: -134, x1: -118, z0: 174, z1: 184 };
export const RONDA_SIGN = { x: -159.6, z: 113 } as const;
export const RONDA_HOOPS = { x: -147, z: 158.6, n: 4 } as const;
/** Planters on the wide paved approach to the avenue. */
export const RONDA_APPROACH_PLANTERS: readonly [number, number][] = [[-184, 121.5], [-167, 124.5], [-134, 125.5], [-124, 125.5]];
/** The approach's paved trees, for granite curbs. */
export const RONDA_PAVED_TREES: readonly [number, number][] = [[-128, 118], [-188, 116.5], [-130, 129.5]];
/** Petanca balls left on the gravel; the first is the little wooden jack. */
export const RONDA_BOULES: readonly [number, number][] = [[-118.1, 163.2], [-118.4, 162.8], [-118.9, 163.5], [-117.7, 163.9], [-119.8, 162.4], [-119.3, 164.2]];

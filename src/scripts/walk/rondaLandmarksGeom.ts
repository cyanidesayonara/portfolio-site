/*
  Pure coordinates for the Ronda i Parc details (rondaLandmarks.ts), in the district's local
  frame like rondaGeom.ts. Free of Three.js so node --test can check that the park's paths meet
  what they lead to and that nothing stands in the scooter lanes or the quests' way.
*/
import type { Rect } from './civicKit';
import { RONDA_BRIDGE, RONDA_TRENCH } from './rondaGeom.ts';

/** Compacted-earth paths over the lawn, along the lines people walk (RONDA_LOCAL.pedPaths). */
export const RONDA_PATHS: readonly Rect[] = [
  // From the footbridge to the skate pad, and on from behind the ramp.
  { x0: -167, x1: -163, z0: 148.2, z1: 158 },
  { x0: -167, x1: -163, z0: 174, z1: 185.7 },
  // Across the park behind the hedges.
  { x0: -193, x1: -116, z0: 152.6, z1: 155.6 },
  // West side, with a spur to the pipicà's gate.
  { x0: -176.6, x1: -173.6, z0: 155.6, z1: 185.7 },
  { x0: -186, x1: -176.6, z0: 172.4, z1: 175.6 },
  // East side, and the way back past the playground.
  { x0: -143.9, x1: -140.9, z0: 155.6, z1: 182.9 },
  { x0: -176.6, x1: -134.2, z0: 182.9, z1: 185.7 },
];

/** Planters and benches along the footbridge's parapets: z of each, clear of the scooter lanes. */
export const RONDA_BRIDGE_PLANTERS = [134.7, 140, 145.3] as const;
export const RONDA_BRIDGE_BENCHES = [137.35, 142.65] as const;
export const RONDA_PLANTER = { len: 2.4, wid: 0.9 } as const;
/** x of the planters' and benches' middle on each side. */
export const RONDA_BRIDGE_SIDES = [RONDA_BRIDGE.x0 + 0.8, RONDA_BRIDGE.x1 - 0.8] as const;

/** Sign gantries over the sunken road, each side of the footbridge; `toward` is the way its towns lie. */
export const RONDA_GANTRIES = [
  { x: -199, toward: -1, signs: [['Montgat', 'Mataró'], ['Parc', 'Sortida']] },
  { x: -131, toward: 1, signs: [['Barcelona', 'Sant Adrià'], ['Port', 'Sortida']] },
] as const;
/** Lowest edge of a gantry's beam over the road, for the buses below. */
export const RONDA_GANTRY_CLEARANCE = 4.7;
export const RONDA_WALL_LIGHTS: readonly number[] = Array.from({ length: 10 }, (_, i) => RONDA_TRENCH.x0 + 8 + i * 10.4)
  .filter((x) => x < RONDA_BRIDGE.x0 - 2 || x > RONDA_BRIDGE.x1 + 2);

/** Two steps of concrete seating along the skate pad's east side, facing it. */
export const RONDA_BLEACHER: Rect = { x0: -147.6, x1: -145.5, z0: 161, z1: 169 };
/** Shade over the picnic table beside the petanca court. */
export const RONDA_PERGOLA: Rect = { x0: -208, x1: -204, z0: 158.2, z1: 161.8 };
export const RONDA_PLAYGROUND: Rect = { x0: -134, x1: -118, z0: 174, z1: 184 };
export const RONDA_SIGN = { x: -159.6, z: 113 } as const;
export const RONDA_HOOPS = { x: -147, z: 158.6, n: 4 } as const;
/** Planters on the wide paved approach south of the trench. */
export const RONDA_APPROACH_PLANTERS: readonly [number, number][] = [[-196, 125.5], [-186, 125.5], [-142, 125.5], [-132, 125.5]];
/** The approach's paved trees, for granite curbs. */
export const RONDA_PAVED_TREES: readonly [number, number][] = [[-128, 118], [-190, 118], [-210, 122]];
/** Petanca balls left on the gravel; the first is the little wooden jack. */
export const RONDA_BOULES: readonly [number, number][] = [[-212.6, 166.2], [-212.9, 165.8], [-213.4, 166.5], [-212.2, 166.9], [-214.3, 165.4], [-213.8, 167.2]];

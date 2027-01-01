/*
  Pure coordinates for the Montgat end of the promenade (montgatLandmarks.ts), in world
  coordinates. The real beach there, Platja de la Barca Maria, is the town's northernmost. A rock
  revetment protects its promenade, bared by storms and mostly buried in the 2025 aerial photo, so
  only the last stretch shows here.
*/
import type { Rect } from './civicKit';

/** Rocks along the foot of the sea wall, between the last two beach ramps (x -184 and -152). */
export const MONTGAT_RIPRAP: readonly Rect[] = [
  { x0: -180.5, x1: -158.5, z0: -22.6, z1: -20.4 },
];
/** How high the rocks may stand: under the coping, so the sea stays in view. */
export const MONTGAT_RIPRAP_TOP = 0.3;
/** Lifebuoy posts at the head of each ramp. */
export const MONTGAT_LIFEBUOYS: readonly [number, number][] = [[-186.4, -19.2], [-154.4, -19.2], [-122.4, -19.2]];
export const MONTGAT_SIGN = { x: -188.6, z: -12.4 } as const;

// ---- The wood strip toward Montgat (Platja de la Barca Maria, x -204..-92) ----

/** Stone separator curb spans along z = -16 between the concrete walk and timber boardwalk (skipping gym & ping-pong). */
export const MONTGAT_WOOD_CURB_SPANS: readonly (readonly [number, number])[] = [
  [-312, -176.2],
  [-159.8, -143.8],
  [-140.2, -131.8],
  [-128.2, -92],
];

/** Wide backless slatted-timber sea-watching benches along the seaward edge of the wood strip. */
export const MONTGAT_DECK_BENCHES: readonly (readonly [number, number])[] = [
  [-190.5, -18.9],
  [-145.5, -18.9],
  [-135.5, -18.9],
  [-104.0, -18.9],
];

/** Low timber post-and-rope coastal overlook rail above the storm-rock revetment. */
export const MONTGAT_ROPE_RAIL = { x0: -179.5, x1: -160.5, z: -19.65 } as const;

/** Coastal Mediterranean umbrella stone pines at the Montgat end of the wood strip: [x, z, height]. */
export const MONTGAT_PINES: readonly (readonly [number, number, number])[] = [
  [-200.5, -17.4, 7.2],
  [-196.2, -13.2, 6.8],
  [-200.8, -5.2, 7.6],
];

/** Coastal timber shade pergola with wave-watching bench at the Montgat border. */
export const MONTGAT_WEST_PERGOLA: Rect = { x0: -201.0, x1: -196.0, z0: -10.8, z1: -7.8 };

/** Timber-framed coastal sand and rosemary dune planters tucked along the wood strip. */
export const MONTGAT_DUNE_PLANTERS: readonly (readonly [number, number])[] = [
  [-193.5, -17.8],
  [-179.0, -17.4],
  [-138.8, -17.8],
  [-116.5, -17.6],
  [-95.0, -17.6],
];

/** Existing Montgat tamarisks that receive flush weathered-timber boardwalk tree-pit surrounds. */
export const MONTGAT_TAMARISK_PITS: readonly (readonly [number, number])[] = [
  [-192, -15],
  [-157, -17.5],
  [-147.4, -17.6],
  [-107, -16.5],
  [-102, -13.8],
  [-98, -17.6],
];

/** Existing Montgat beach showers that receive slatted-timber wind-break L-screens on their west/landward side. */
export const MONTGAT_SHOWER_SCREENS: readonly (readonly [number, number])[] = [
  [-155.4, -22.2],
  [-123.4, -22.2],
];

/** Strolling pedestrian loop along the Montgat promenade (clear of pergolas, benches, sign and wood strip). */
export const MONTGAT_PED_PATH: [number, number][] = [
  [-190, -8.5], [-150, -8.5], [-110, -8.5], [-92, -8.5],
];

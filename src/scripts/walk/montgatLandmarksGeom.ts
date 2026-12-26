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

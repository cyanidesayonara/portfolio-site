/*
  Plaça de la Vila, the inland half of the plaza district, after walking videos: where its posts,
  benches, orange trees and bollards stand, and the road of setts in front of the town hall. The
  middle is left open, as in town: only the edges are furnished. World coordinates and no
  three.js, so node --test can read them.
*/
import { smoothLine, type Pt } from './avenueGeom.ts';
import { ASPHALT_X, LAYRET_LANES, LAYRET_Z } from './layretGeom.ts';

/** Tall round posts with two floodlights on top and theater bills pasted round them. */
export const MASTS: readonly Pt[] = [[-5.5, 133.5], [4, 134.5], [-9.5, 146], [9, 146]];
export const MAST_R = 0.2, MAST_H = 9.2;
/** The row of black benches between the bank's front, where people walk, and the open middle. */
export const VILA_BENCHES: readonly { x: number; z: number; facing: '+x' | '-x' }[] = [
  { x: 13, z: 139.4, facing: '-x' }, { x: 13, z: 141.9, facing: '+x' }, { x: 13, z: 144.4, facing: '-x' }, { x: 13, z: 146.9, facing: '+x' }, { x: 13, z: 149.4, facing: '-x' },
  // Under the oranges, where the old men sit.
  { x: -18.9, z: 105.8, facing: '+x' }, { x: -18.9, z: 109.8, facing: '+x' },
];
/** Black drums at the ends of the row. */
export const VILA_BINS: readonly Pt[] = [[13, 137.6], [13, 151.2], [-18.9, 107.8]];
/** The orange trees in front of the white arcade. */
export const VILA_ORANGES: readonly Pt[] = [[-15.9, 112.6], [-15.9, 117.4], [-15.9, 121.6]];

/** The road: out of Carrer de Francesc Layret (layretGeom.ts) and past the town hall, as far as the walking street at the Museu. */
export const VILA_ROAD_HALF = 1.9;
export const VILA_ROAD: readonly Pt[] = smoothLine([[ASPHALT_X, LAYRET_Z], [3, LAYRET_Z], [-9, 158.2], [-45.6, 158.2]], 3);
/** The middle of the road at x. */
export const vilaRoadZ = (x: number): number => {
  const i = VILA_ROAD.findIndex(([a]) => a <= x);
  if (i <= 0) return VILA_ROAD[i < 0 ? VILA_ROAD.length - 1 : 0][1];
  const [a, b] = [VILA_ROAD[i - 1], VILA_ROAD[i]];
  return a[1] + ((b[1] - a[1]) * (a[0] - x)) / (a[0] - b[0]);
};
/** Square black posts along both its edges, away from the mouths of the side streets, and three across its end. */
export const VILA_BOLLARDS: readonly Pt[] = (() => {
  const out: Pt[] = [], round = (v: number) => Math.round(v * 100) / 100;
  for (let x = 14.4; x > -45; x -= 2.6) for (const s of [-1, 1]) {
    if (s > 0 && LAYRET_LANES.some((l) => x > l.x0 && x < l.x1)) continue;
    out.push([round(x), round(vilaRoadZ(x) + s * (VILA_ROAD_HALF + 0.28))]);
  }
  out.push([-46, 156.6], [-46, 158.3], [-46, 160]);
  return out;
})();
export const VILA_SIGNAL: Pt = [-12.6, 155.8];

/** The sausage bar on the corner of Carrer del Mar: its front is the wall z 101, from x0 to the corner at x1. */
export const SAUSAGE_BAR = { x0: -13.2, x1: -3.5, z: 101 } as const;
/** The glass rail in front of it. */
export const BAR_RAIL = { x0: -11.4, x1: -6.9, z: 102.25 } as const;
/** How far the arcade's upper floors stand out over its pavement, and where its pillars are. */
export const ARCADE_OUT = 1.4, ARCADE_PILLAR = { out: 1.2, half: 0.15, step: 4 } as const;

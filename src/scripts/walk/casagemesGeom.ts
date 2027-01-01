/*
  Pure geometry for the little square in Casagemes, on Carrer de Joan Peiró: half round, its flat side on
  the street and its curve toward Montgat (from the ICGC aerial photo). The houses in the layout data
  leave this gap between them (a test checks). Free of Three.js so node --test can use it.

  The constants below are in the square's own frame: x along the flat side, z out toward the curve.
  `cgWorld()` puts them on the map.
*/
export const CG_AT = { x: -278.3, z: 55 } as const;
export const cgWorld = (x: number, z: number) => ({ x: CG_AT.x - z, z: CG_AT.z + x });
/** The whole opening between the houses, in world coordinates. */
export const CG_SQUARE = { x0: -298, x1: -278, z0: 44, z1: 66 } as const;
/** Red brick paving: half an ellipse from the street out toward the houses. */
export const CG_ROUND = { a: 9.9, b: 16.6 } as const;
export const CG_FOUNTAIN = { x: -0.6, z: 8.6, r: 2.5 } as const;
/** Trees along the curve, [x, z, kind]. */
export const CG_TREES: readonly [number, number, 'plane' | 'palm'][] = [
  [-8.2, 5.6, 'plane'], [-6, 11.5, 'plane'], [3.6, 13.4, 'palm'], [6.7, 9.4, 'plane'], [8.4, 3.8, 'plane'], [-4.6, 2.8, 'palm'],
];
export const CG_BENCHES: readonly [number, number, number][] = [[-2.6, 14.4, 0], [0.8, 14.8, 0], [0.4, 1.4, Math.PI]];
export const CG_PLAY = { slide: { x: 4.4, z: 4.0 }, rider: { x: 2.4, z: 6.0 } } as const;
export const CG_LAMPS: readonly [number, number][] = [[-9.6, 1.0], [9.6, 1.0]];

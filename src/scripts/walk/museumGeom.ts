/*
  Where the Museu stands: a quarter of a drum on the corner of Carrer Major and the climb to Dalt de la
  Vila, at the foot of the hill, as in town. Free of Three.js imports so tests can use it.
*/

/** The middle of the drum's circle (the lot's back corner) and its radius. The front faces -x and -z. */
export const MUSEUM = { x: -45.5, z: 173, r: 11.5 } as const;

/** The drum's plan as boxes [x0, x1, z0], each running back to the lot's rear, for the collider. */
export const MUSEUM_STEPS: readonly [number, number, number][] = [-11.5, -10.8, -9.8, -8.6, -7, -4.8, 0].slice(0, -1).map((a, i, all) => {
  const b = all[i + 1] ?? 0;
  return [MUSEUM.x + a, MUSEUM.x + b, MUSEUM.z - Math.sqrt(MUSEUM.r ** 2 - ((a + b) / 2) ** 2)];
});

/** The post under the point of the entrance canopy: on the diagonal, this far from the middle. */
export const CANOPY_TIP = 14.2;
export const MUSEUM_POST = { x: MUSEUM.x - 13.5 * Math.SQRT1_2, z: MUSEUM.z - 13.5 * Math.SQRT1_2 } as const;

/*
  Pure coordinates and layout constants for Badalona's inland town-center landmarks in plaza.ts:
  - Baetulo Roman archaeological dig (x -40..-20, z 161..173): Estany del Jardí de Quint Licini
    pool, Roman Baths hypocaust pilae, geometric opus tessellatum mosaic, fluted columns,
    terracotta amphorae, cantilevered viewing walkway and glass-and-steel weather canopy.
  - Plaça de Pompeu Fabra (x 14..48, z 161..200): twin slatted-timber & steel civic shade
    pergolas over the side benches, flush dark-granite dry-deck water-jet ring, playground
    perimeter curb, Metro L2 bike hoops and civic city-map totem.
  - Pale-granite tree curbs for both Plaça del Mercat and Plaça de Pompeu Fabra.
*/

/** Baetulo Roman excavation pit bounds (matches plaza.ts). */
export const BAETULO_PIT = { x0: -40, x1: -20, z0: 161, z1: 173 } as const;

/** Estany del Jardí de Quint Licini (1st c. AD Roman garden pool) inside the east courtyard. */
export const BAETULO_POOL = { x0: -28.6, x1: -23.4, z0: 164.0, z1: 167.0 } as const;

/** Roman Baths hypocaust (stacked brick pilae) inside the northwest room. */
export const BAETULO_HYPOCAUST = { x0: -36.8, x1: -31.8, z0: 168.1, z1: 170.2 } as const;

/** Twin modern slatted-timber & dark-steel civic shade pergolas framing Plaça de Pompeu Fabra. */
export const POMPEU_PERGOLAS: readonly { x0: number; x1: number; z0: number; z1: number }[] = [
  { x0: 17.8, x1: 20.6, z0: 180.0, z1: 192.0 },
  { x0: 41.4, x1: 44.2, z0: 180.0, z1: 192.0 },
];

/** Flush dark-granite dry-deck water-jet plaza ring in Plaça de Pompeu Fabra's open forecourt. */
export const POMPEU_SPLASH_PAD = { x: 29.0, z: 173.2, r: 2.3 } as const;

/** Stainless bicycle hoops and civic Badalona city-map totem near the Metro L2 stairwell. */
export const POMPEU_EXTRAS = {
  bikeHoops: [30.2, 31.15, 32.1, 33.05] as readonly number[],
  bikeHoopZ: 168.0,
  mapTotem: { x: 24.4, z: 168.0 },
  playground: { x0: 25.0, x1: 33.0, z0: 186.0, z1: 194.0 },
} as const;

/** All plane trees in Plaça de Pompeu Fabra (mirrors plaza.ts placement). */
export const POMPEU_TREE_SPOTS: readonly [number, number][] = [
  [16.5, 176], [45.5, 176],
  [16.5, 182], [45.5, 182],
  [16.5, 188], [45.5, 188],
  [16.5, 194], [45.5, 194],
  [21, 197.5], [28, 197.5],
];

/*
  Pure coordinates and layout constants for Badalona's inland town-center landmarks in plaza.ts:
  - Baetulo Roman archaeological dig (x -40..-20, z 161..173): Estany del Jardí de Quint Licini
    pool, Roman Baths hypocaust pilae, geometric opus tessellatum mosaic, fluted columns,
    terracotta amphorae, cantilevered viewing walkway and glass-and-steel weather canopy.
  Plaça de Pompeu Fabra's are in pompeuGeom.ts.
*/

/** Baetulo Roman excavation pit bounds (matches plaza.ts). */
export const BAETULO_PIT = { x0: -40, x1: -20, z0: 161, z1: 173 } as const;

/** Estany del Jardí de Quint Licini (1st c. AD Roman garden pool) inside the east courtyard. */
export const BAETULO_POOL = { x0: -28.6, x1: -23.4, z0: 164.0, z1: 167.0 } as const;

/** Roman Baths hypocaust (stacked brick pilae) inside the northwest room. */
export const BAETULO_HYPOCAUST = { x0: -36.8, x1: -31.8, z0: 168.1, z1: 170.2 } as const;

/*
  Pure geometry for Pep Ventura (the `progres` district; roadmap Phase C): Carrer de la República
  Argentina runs inland from the Rambla through the blocks to Plaça dels Països Catalans, the
  square with the Pep Ventura metro entrance, on the same inland line as the other stations.
  Free of Three.js so node --test can exercise it. The layout data's zones `pepVenturaStreet`
  and `pepVenturaSquare` match these (a test checks).
*/
import { clampStreetSquare, inStreetSquare } from './squareClamp.ts';

/** The street from the Rambla (z 34) up to the square. */
export const PV_STREET = { x0: 209, x1: 217, z0: 34, z1: 156 } as const;
/** Plaça dels Països Catalans. */
export const PV_SQUARE = { x0: 198, x1: 228, z0: 156, z1: 186 } as const;
/** The bare half of the square (it stops short of the metro stairs), and the garden half. */
export const PV_COURT = { x0: 198, x1: 210.6, z0: 165, z1: 186 } as const;
export const PV_GARDEN = { x0: 217.8, x1: 228, z0: 156, z1: 186 } as const;
/** The hoop, which throws toward -z, and the round bed. */
export const PV_HOOP = { x: 206.8, z: 184.6 } as const;
export const PV_BED = { x: 214.6, z: 177.2, r: 2.7 } as const;
/** Where the Rambla ends inland (walkers come up the street from here). */
const STREET = { ...PV_STREET, z0: 33.6 };

/** Is (x, z) in the walkable street or square (with the clamp margin)? */
export const inPepVentura = (x: number, z: number) => inStreetSquare(x, z, STREET, PV_SQUARE);

/** Keep a walker in the street or the square: up the street, then anywhere in the square. */
export const clampPepVentura = (x: number, z: number) => clampStreetSquare(x, z, STREET, PV_SQUARE);

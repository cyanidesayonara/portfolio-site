/*
  Pure geometry for Rambla del Gorg (district `gorgnord`, roadmap Phase C): the band north of
  Canal i Galeria that Ronda i Parc freed when it moved inland. A tree-lined rambla runs from
  the gap in Gorg's north fence to the Gorg metro square, on the same inland line as the
  other stations, and on to Ronda i Parc. Free of Three.js so node --test can exercise it.
  The layout data's zones `gorgRambla`, `gorgSquare` and `gorgLink` match these (a test checks).
*/
import { clampStreetSquare, inStreetSquare } from './squareClamp.ts';

/** From Gorg's north fence gap (world z 106) up to the square. */
export const GN_STREET = { x0: 296, x1: 320, z0: 106, z1: 152 } as const;
/** The Gorg metro square. */
export const GN_SQUARE = { x0: 284, x1: 332, z0: 152, z1: 190 } as const;
/** On from the square to Ronda i Parc (which starts at z 196). */
export const GN_LINK = { x0: 296, x1: 320, z0: 190, z1: 196 } as const;

export const inGorgNord = (x: number, z: number) => inStreetSquare(x, z, GN_STREET, GN_SQUARE, GN_LINK);
export const clampGorgNord = (x: number, z: number) => clampStreetSquare(x, z, GN_STREET, GN_SQUARE, GN_LINK);

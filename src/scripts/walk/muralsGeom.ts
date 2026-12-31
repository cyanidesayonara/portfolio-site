/*
  Where the big murals are (murals.ts), in world coordinates, without three.js so tests can load it.
  Each stands at or beside the spot where the town has a mural of its own.
*/
import type { Face } from './layout';

export type MuralId = 'fishermen' | 'pier' | 'bands' | 'rings';
export interface WallMural {
  id: MuralId;
  /** The district that builds it, and the wall: its side, and where that side is (z for +z/-z, x for +x/-x). */
  district: string; face: Face; at: number;
  /** Along the wall, and up it. */
  s0: number; s1: number; y0: number; y1: number;
}
export const WALL_MURALS: readonly WallMural[] = [
  // Dalt de la Vila, by the corner of Carrer de Sant Sebastià and Carrer de Barcelona.
  { id: 'fishermen', district: 'hill', face: '+z', at: 212, s0: -31, s1: -21, y0: 9.1, y1: 13.5 },
  // Pep Ventura: on the widened stretch of Carrer d'Alfons XII. The real one is a street farther inland.
  { id: 'pier', district: 'progres', face: '-z', at: 162, s0: 277.4, s1: 297, y0: 0.8, y1: 5.8 },
  // Plaça del Gas has two; it is the square that the chimney stands on here.
  { id: 'bands', district: 'fabrica', face: '-x', at: 172, s0: 59.4, s1: 81.4, y0: 0.25, y1: 3.85 },
  { id: 'rings', district: 'fabrica', face: '-x', at: 172, s0: 83.2, s1: 95.2, y0: 0.25, y1: 3.85 },
];
/** Millie's mural (streetArt.ts), on the house across the lane from the market hall (plaza.ts). */
export const MILLIE_WALL = { face: '-z' as Face, at: 134, s0: 20.8, s1: 29.6, y0: 0.6, y1: 7.2 };
/** Whether something `half` wide at `s` on a wall, between two heights, would sit on a mural. */
export const underMural = (face: Face, at: number, s: number, half: number, y0: number, y1: number) =>
  [MILLIE_WALL, ...WALL_MURALS].some((m) => m.face === face && Math.abs(m.at - at) < 0.1 && s + half > m.s0 && s - half < m.s1 && y1 > m.y0 && y0 < m.y1);

/** The kite house at the Montgat end of the promenade, and its garden wall toward Montgat. */
export const KITE_HOUSE = { x0: -166, x1: -159.4, z0: -1.8, z1: 3.4, eaves: 3.5, ridge: 5.6 } as const;
/** Lengths of garden wall, each with its own height: their front is `KITE_WALL_Z`. */
export const KITE_WALLS = [
  { x0: -171.6, x1: -166, h: 2.45 }, { x0: -177.6, x1: -171.6, h: 2.6 }, { x0: -182.8, x1: -177.6, h: 2.4 }, { x0: -188.6, x1: -182.8, h: 2.5 },
] as const;
export const KITE_WALL_Z = -0.7, KITE_WALL_D = 0.24;

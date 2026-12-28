/*
  Carrer d'Eduard Maristany past the port, where it follows the railway: over the canal, which runs under it
  as it does under the tracks, and on along the coast into the haze. Boat shops and the harbor office stand
  between it and the tracks. In the marina's local frame; no three.js, so node --test can use it.
*/
import { offsetLine, type Pt } from './avenueGeom.ts';
import { PORT_STREET } from './marinaGeom.ts';
import { MARINA_DX } from './marinaOffset.ts';

/** The middle of the roadway: from the port's street it swings out from the tracks, to leave room for the shops. */
const FROM = { x: -183, z: (PORT_STREET.z0 + PORT_STREET.z1) / 2 }, TO = { x: -161, z: -6.3 }, FAR_X = 578;
export const COAST_HALF = 2.3;
export const COAST_LINE: readonly Pt[] = [
  ...Array.from({ length: 23 }, (_, i): Pt => { const t = i / 22, s = t * t * (3 - 2 * t); return [FROM.x + (TO.x - FROM.x) * t, FROM.z + (TO.z - FROM.z) * s]; }),
  [-104, TO.z], [FAR_X, TO.z],
];
/** The same in world coordinates, and its two lanes the way they are driven: toward Barcelona, and back. */
export const COAST_WORLD: readonly Pt[] = COAST_LINE.map(([x, z]) => [x + MARINA_DX, z]);
export const COAST_OUT: readonly Pt[] = offsetLine(COAST_WORLD, 1.2);
export const COAST_BACK: readonly Pt[] = offsetLine([...COAST_WORLD].reverse(), 1.2);
/** The zebra from the shops to the quay. */
export const COAST_ZEBRA = { x: -141.4, half: 1.3 } as const;

/** The fronts of the row between the street and the tracks, and its back. */
export const ROW_Z = { front: -1.4, back: 3.4 } as const;
/** The harbor office's place in it. */
export const CAPITANIA = { x0: -139.6, x1: -118 } as const;
export type Stock = 'kayaks' | 'tanks' | 'sails' | 'bait';
export interface CoastShop { name: string; sub: string; color: string; x0: number; x1: number; door: number; stock: Stock }
/** One low white row with a terracotta band, like the real one (made-up names). `door` is the bay with the door, counted from x0; their goods stand before bay 0. */
export const COAST_SHOPS: readonly CoastShop[] = [
  { name: 'Caiacs Tomba-tomba', sub: 'Lloguer · Escola', color: '#c8503a', x0: -161.8, x1: -152.6, door: 2, stock: 'kayaks' },
  { name: 'Busseig Sense Aire', sub: 'Ampolles · Neoprens', color: '#1d5f86', x0: -152.6, x1: -143.6, door: 2, stock: 'tanks' },
  { name: 'Veles Esparracades', sub: 'Veles · Cordes · Lones', color: '#2f5a3a', x0: -117.4, x1: -111, door: 2, stock: 'sails' },
  { name: 'Hams i Mentides', sub: 'Pesca · Esquer viu', color: '#8a5a2a', x0: -111, x1: -104.7, door: 1, stock: 'bait' },
];
/** How high the row is, and the stairs up to the walk on its roof, at the hotel's end. */
export const SHOP_H = 4.1;
export const SHOP_STAIRS = { x0: -166, z1: 0.3 } as const;
/** Yellow and black bump across the roadway. */
export const COAST_BUMP = -157;

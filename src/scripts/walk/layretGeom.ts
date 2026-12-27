/*
  Carrer de Francesc Layret, the street from Plaça de la Vila to Plaça de Pompeu Fabra, after
  walking videos: setts between rows of square posts by the square, then asphalt with green posts,
  hanging lamps, and a green kiosk on the corner of the avenue. Its houses are in the layout data
  (plaza district). World coordinates and no three.js, so node --test can read them.
*/
import { type Pt } from './avenueGeom.ts';

/** The houses' fronts on either side, and where the street starts (the square) and ends (the avenue). */
export const LAYRET = { x0: -12, x1: 39, z0: 155, z1: 163 } as const;
/** The middle of the roadway, and where the setts (part of `VILA_ROAD`) give way to asphalt. */
export const LAYRET_Z = 159, LAYRET_HALF = 1.9, ASPHALT_X = 16.4;
export const LAYRET_ASPHALT: readonly Pt[] = [[38.5, LAYRET_Z], [30, LAYRET_Z], [23, LAYRET_Z], [ASPHALT_X, LAYRET_Z]];
/** Two short side streets on the inland side: from x0 to x1, closed by the houses behind. */
export const LAYRET_LANES: readonly { x0: number; x1: number }[] = [{ x0: -3, x1: 0.4 }, { x0: 16, x1: 18.4 }];
/** The wood-fronted shop's round corner, over the second of them. */
export const WOOD_CORNER = { x: 19.15, z: 163.75, r: 1.15 } as const;

/** White zebra by the lettered shop, and the rainbow one at the avenue. */
export const LAYRET_ZEBRA = { x: 19.6, w: 2.8 } as const, RAINBOW = { x: 36.4, w: 2.8 } as const;
/** Green posts with white bands along the sea side's curb. */
export const GREEN_POSTS: readonly Pt[] = Array.from({ length: 8 }, (_, i) => [22.2 + i * 1.6, LAYRET_Z - LAYRET_HALF - 0.22] as Pt);
/** Tall posts with one hanging lamp on a level arm: x, z, and which way the arm points (1 is inland). */
export const LAYRET_LAMPS: readonly (readonly [number, number, 1 | -1])[] = [[-9.4, 161.5, -1], [9.6, 161.35, -1], [15.2, 156.6, 1], [26.6, 161.35, -1], [35.2, 156.55, 1]];
export const LAYRET_LAMP_H = 6.4, LAYRET_LAMP_ARM = 1.7;
/** The green kiosk with its pyramid roof, and the direction signs across the road from it. */
export const LAYRET_KIOSK = { x: 37.3, z: 164.7, half: 1.15 } as const;
export const LAYRET_SIGNS: Pt = [39.6, 156.5];
/** The bus stop's screen on its post, and the van at the curb. */
export const BUS_POST: Pt = [33.9, 156.5];
export const LAYRET_VAN = { x: 30.2, z: 160 } as const;
/** The two traffic lights at the first side street. */
export const LAYRET_SIGNALS: readonly Pt[] = [[-3.4, 161.55], [16.6, 156.65]];
/** The florist's pots along the wall. */
export const FLORIST_POTS: readonly Pt[] = [[27.45, 155.45], [28.1, 155.42], [29.95, 155.45]];

/** People walking along the inland pavement, and along the sea side's. */
export const LAYRET_PATHS: readonly (readonly Pt[])[] = [
  [[-10.6, 162.2], [-4, 162.25], [8, 162.25], [22, 162.2], [34.6, 162]],
];

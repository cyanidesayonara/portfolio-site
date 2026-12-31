/*
  Pure coordinates for the Palau i Parc details (rondaLandmarks.ts), in the district's local
  frame like rondaGeom.ts. Free of Three.js so node --test can check that the park's paths meet
  what they lead to and that nothing stands in the scooter lanes or the quests' way.
*/
import type { Rect } from './civicKit';

/** Compacted-earth paths over the lawn, along the lines people walk (RONDA_LOCAL.pedPaths). */
export const RONDA_PATHS: readonly Rect[] = [
  // In from the two crossings, to the skate pad, and on from behind the ramp.
  { x0: -198, x1: -192, z0: 148.2, z1: 152.6 },
  { x0: -138, x1: -134, z0: 148.2, z1: 152.6 },
  { x0: -167, x1: -163, z0: 155.6, z1: 158 },
  { x0: -167, x1: -163, z0: 174, z1: 185.7 },
  // Across the park behind the hedges, from the foot of the Palau's steps.
  { x0: -212, x1: -181.4, z0: 152.6, z1: 155.6 },
  { x0: -170.6, x1: -116, z0: 152.6, z1: 155.6 },
  // East side, and the way back past the playground.
  { x0: -143.9, x1: -140.9, z0: 155.6, z1: 182.9 },
  { x0: -170.6, x1: -134.2, z0: 182.9, z1: 185.7 },
];

/** Two steps of concrete seating along the skate pad's east side, facing it. */
export const RONDA_BLEACHER: Rect = { x0: -147.6, x1: -145.5, z0: 161, z1: 169 };
/** Shade over the picnic table beside the petanca court. */
export const RONDA_PERGOLA: Rect = { x0: -130, x1: -126, z0: 160.2, z1: 163.8 };
export const RONDA_PLAYGROUND: Rect = { x0: -134, x1: -118, z0: 174, z1: 184 };
export const RONDA_SIGN = { x: -159.6, z: 113 } as const;
export const RONDA_HOOPS = { x: -147, z: 158.6, n: 4 } as const;
/** Planters on the wide paved approach to the avenue. */
export const RONDA_APPROACH_PLANTERS: readonly [number, number][] = [[-184, 121.5], [-167, 124.5], [-134, 125.5], [-124, 125.5]];
/** The approach's paved trees, for granite curbs. */
export const RONDA_PAVED_TREES: readonly [number, number][] = [[-128, 118], [-188, 116.5], [-130, 129.5]];
/** Petanca balls left on the gravel; the first is the little wooden jack. */
export const RONDA_BOULES: readonly [number, number][] = [[-118.1, 163.2], [-118.4, 162.8], [-118.9, 163.5], [-117.7, 163.9], [-119.8, 162.4], [-119.3, 164.2]];

// ---- Plaça del President Tarradellas (pine-grove civic square opposite Palau Municipal d'Esports) ----

/** Compacted-earth (sauló) pine-grove terraces flanking Carrer d'Antoni Bori on the Palau approach. */
export const TARRADELLAS_PADS: readonly Rect[] = [
  { x0: -199.5, x1: -175.0, z0: 109.6, z1: 123.8 },
  { x0: -137.5, x1: -108.0, z0: 110.2, z1: 128.4 },
];

/** Umbrella stone pines shading both sides of Plaça del President Tarradellas: [x, z, height]. */
export const TARRADELLAS_PINES: readonly (readonly [number, number, number])[] = [
  // West pine grove directly opposite Palau Municipal d'Esports (clear of pipicà, crossing and scooter lanes).
  [-198.0, 114.2, 7.6],
  [-191.5, 111.8, 8.1],
  [-181.0, 111.5, 7.5],
  [-176.8, 117.2, 7.8],
  [-179.0, 120.2, 7.2],
  // East pine grove opposite the Gorg tram stop.
  [-135.5, 113.5, 7.5],
  [-125.0, 112.2, 8.0],
  [-113.5, 112.5, 7.6],
  [-110.5, 120.5, 7.9],
  [-114.0, 127.8, 7.3],
  [-121.5, 121.5, 7.7],
];

/** Index into TARRADELLAS_PINES that carries a circular limestone ring seat, and the seat radius. */
export const TARRADELLAS_SEAT_PINE = 1;
export const TARRADELLAS_SEAT_R = 1.45;
/** Stone chess/domino table with four stools tucked under the west pines. */
export const TARRADELLAS_TABLE = { x: -186.5, z: 111.5 } as const;
/** Cast-iron drinking fountain at the sunny south edge of the west pine grove. */
export const TARRADELLAS_FOUNTAIN = { x: -174.6, z: 112.0 } as const;
/** Slatted-timber shade pergola in the east pine grove. */
export const TARRADELLAS_PERGOLA: Rect = { x0: -118.2, x1: -112.2, z0: 116.2, z1: 119.4 };
/** Benches under the west pines and east pergola: [x, z, heading]. */
export const TARRADELLAS_BENCHES: readonly (readonly [number, number, number])[] = [
  [-179.0, 114.2, Math.PI],
  [-195.2, 111.2, 0],
  [-115.2, 117.0, 0],
  [-115.2, 118.6, Math.PI],
];
/** Timber picnic tables under the east pine canopy. */
export const TARRADELLAS_PICNIC_TABLES: readonly [number, number][] = [[-132.5, 121.5], [-117.5, 124.8]];
/** Low stone-bordered Mediterranean rosemary and lavender planters framing the east pine grove. */
export const TARRADELLAS_PLANTERS: readonly [number, number][] = [[-136.0, 119.0], [-108.6, 116.5]];
/** Bicycle hoops beside the east crossing toward the Gorg tram stop. */
export const TARRADELLAS_HOOPS = { x: -137.5, z: 129.5, n: 4 } as const;

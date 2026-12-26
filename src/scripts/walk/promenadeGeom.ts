/*
  Pure coordinates and layout constants for the Badalona seafront promenade polish
  (ICGC 2025 aerial ortho):
  - Red-and-white sports court beside Fàbrica del Mono
  - Plaça de l'Anís del Mono compacted-sand square with scattered Mediterranean trees
  - Loose organic row of darker round coastal trees and small palms along the port-side boardwalk
  - Slope-following timber beach duckboards (passarel·les) running out from the concrete ramps
*/

export type PromTreeKind = 'tree' | 'palm';

export interface PromTree {
  readonly x: number;
  readonly z: number;
  readonly kind: PromTreeKind;
}

/** The red-and-white sports court beside Fàbrica del Mono (aerial photo). */
export const PROM_COURT = { x0: 129, x1: 137, z0: -9.6, z1: -4.4 } as const;

/** Compacted-sand square between Fàbrica del Mono (x1 = 162) and the pier blocks (x0 = 174). */
export const ANIS_SQUARE = { x0: 162.6, x1: 173.4, z0: -9.8, z1: -4.2 } as const;

/** Scattered trees inside Plaça de l'Anís del Mono, leaving open lanes to Eduard Maristany. */
export const ANIS_SQUARE_TREES: readonly PromTree[] = [
  { x: 164.6, z: -7.9, kind: 'tree' },
  { x: 168.4, z: -5.8, kind: 'palm' },
  { x: 171.2, z: -8.3, kind: 'tree' },
  { x: 171.8, z: -5.3, kind: 'tree' },
];

/** Bench inside Plaça de l'Anís del Mono facing the sea (-z). */
export const ANIS_SQUARE_BENCH = { x: 165.4, z: -4.7 } as const;

/**
 * Loose, organically staggered row of coastal trees and small palms along the seaward edge
 * of the port-side boardwalk (x 102..234), clear of ramps, spot masts, benches, the
 * Pont del Petroli apron (x 169..183) and the central strolling lane (z -15.5..-12.2).
 */
export const PROM_BOARDWALK_TREES: readonly PromTree[] = [
  { x: 103.5, z: -17.6, kind: 'tree' },
  { x: 107.2, z: -18.3, kind: 'palm' },
  { x: 116.2, z: -17.3, kind: 'tree' },
  { x: 124.2, z: -18.2, kind: 'tree' },
  { x: 127.8, z: -17.4, kind: 'palm' },
  { x: 140.4, z: -17.9, kind: 'tree' },
  { x: 148.6, z: -17.3, kind: 'palm' },
  { x: 151.8, z: -18.3, kind: 'tree' },
  { x: 161.2, z: -17.6, kind: 'tree' },
  { x: 183.4, z: -17.8, kind: 'tree' },
  { x: 195.4, z: -17.4, kind: 'tree' },
  { x: 199.4, z: -18.3, kind: 'palm' },
  { x: 208.6, z: -17.5, kind: 'tree' },
  { x: 220.4, z: -18.1, kind: 'tree' },
  { x: 224.0, z: -17.3, kind: 'palm' },
  { x: 232.2, z: -18.0, kind: 'tree' },
];

/**
 * Beach ramps that extend onto the dry sand via slatted timber walkways (passarel·les).
 * Skips the ramp at x -184 (its own walkway), the ramp at x 64 (above the beach pipicà), and x 240.
 */
export const DUCKBOARD_RAMPS: readonly number[] = [
  -152, -120, -64, -40, -23, 6, 21, 34, 46, 112, 136, 188, 214,
];

export const DUCKBOARD_Z0 = -23.4;
export const DUCKBOARD_Z1 = -33.0;
export const DUCKBOARD_WIDTH = 1.6;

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
export const PROM_COURT = { x0: 169, x1: 181, z0: -9.4, z1: -4.2 } as const;
/** The road loops round it and back: a leg down each side from Carrer d'Eduard Maristany and one along the promenade. */
export const COURT_LOOP = { x0: 164.4, x1: 185.6, z0: -12.6, z1: -1.8, width: 3 } as const;
/** The bus waits at the end of its line in the leg toward the station. */
export const COURT_BUS = { x: 165.9, z: -6.4 } as const;

/** Compacted-sand square between Fàbrica del Mono (x1 = 212) and the apartment blocks past the pier (x0 = 232). */
export const ANIS_SQUARE = { x0: 212.6, x1: 230.4, z0: -9.8, z1: -4.2 } as const;

/** Scattered trees inside Plaça de l'Anís del Mono, leaving open lanes to Eduard Maristany. */
export const ANIS_SQUARE_TREES: readonly PromTree[] = [
  { x: 214.6, z: -7.9, kind: 'tree' },
  { x: 218.4, z: -5.8, kind: 'palm' },
  { x: 221.2, z: -8.3, kind: 'tree' },
  { x: 221.8, z: -5.3, kind: 'tree' },
  { x: 225.4, z: -6.6, kind: 'palm' },
  { x: 228.6, z: -8.2, kind: 'tree' },
  { x: 228.2, z: -5.3, kind: 'palm' },
];

/** Bench inside Plaça de l'Anís del Mono facing the sea (-z). */
export const ANIS_SQUARE_BENCH = { x: 215.4, z: -4.7 } as const;

/**
 * Loose, organically staggered row of coastal trees and small palms along the seaward edge
 * of the port-side boardwalk (x 102..334), clear of ramps, spot masts, benches, the
 * Pont del Petroli apron (x 219..233) and the central strolling lane (z -15.5..-12.2).
 */
export const PROM_BOARDWALK_TREES: readonly PromTree[] = [
  { x: 103.5, z: -17.6, kind: 'tree' },
  { x: 107.2, z: -18.3, kind: 'palm' },
  { x: 116.2, z: -17.3, kind: 'tree' },
  { x: 124.2, z: -18.2, kind: 'tree' },
  { x: 127.8, z: -17.4, kind: 'palm' },
  { x: 140.4, z: -17.9, kind: 'tree' },
  { x: 147.6, z: -17.3, kind: 'palm' },
  { x: 151.4, z: -18.3, kind: 'tree' },
  { x: 163.8, z: -17.6, kind: 'tree' },
  { x: 172.4, z: -17.4, kind: 'tree' },
  { x: 175.8, z: -18.3, kind: 'palm' },
  { x: 188.2, z: -17.8, kind: 'tree' },
  { x: 195.2, z: -17.4, kind: 'palm' },
  { x: 200.8, z: -18.2, kind: 'tree' },
  { x: 211.8, z: -17.5, kind: 'tree' },
  { x: 234.8, z: -18.1, kind: 'tree' },
  { x: 247.6, z: -17.3, kind: 'palm' },
  { x: 256.8, z: -17.6, kind: 'tree' },
  { x: 272.2, z: -18.2, kind: 'tree' },
  { x: 281.6, z: -17.4, kind: 'palm' },
  { x: 294.4, z: -17.6, kind: 'tree' },
  { x: 304.2, z: -18.1, kind: 'tree' },
  { x: 308.6, z: -17.5, kind: 'palm' },
  { x: 320.4, z: -18.1, kind: 'tree' },
  { x: 328.4, z: -17.3, kind: 'palm' },
  { x: 332.2, z: -18.0, kind: 'tree' },
  { x: 344.8, z: -17.5, kind: 'palm' },
  { x: 353.6, z: -18.1, kind: 'tree' },
  { x: 368.6, z: -17.6, kind: 'tree' },
  { x: 377.2, z: -18.2, kind: 'palm' },
  { x: 392.8, z: -17.5, kind: 'tree' },
  { x: 401.6, z: -18.0, kind: 'tree' },
  { x: 411.2, z: -17.4, kind: 'palm' },
];

/**
 * Beach ramps that extend onto the dry sand via slatted timber walkways (passarel·les).
 * Skips the ramp at x -184 (its own walkway), and x 420.
 */
export const DUCKBOARD_RAMPS: readonly number[] = [
  -152, -120, -67.5, -46, -20.5, 6, 16.5, 38.5, 48, 64, 112, 136, 160, 184, 208, 240, 264, 288, 314, 340, 364, 388,
];

export const DUCKBOARD_Z0 = -23.4;
export const DUCKBOARD_Z1 = -33.0;
export const DUCKBOARD_WIDTH = 1.6;

/** The white tent beach bar: its middle, half the side of its square wooden deck, how thick the deck is, and how far out the tent's posts stand. */
export const BEACH_BAR = { x: -6, z: -31, half: 3.5, deck: 0.12, post: 3.2 } as const;
/** On the deck, whose top is ground to walk on. The edge itself counts, or its sides would pass for a wall. */
export const onBeachBarDeck = (x: number, z: number): boolean =>
  Math.abs(x - BEACH_BAR.x) < BEACH_BAR.half + 0.01 && Math.abs(z - BEACH_BAR.z) < BEACH_BAR.half + 0.01;

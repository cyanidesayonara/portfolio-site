/*
  Pure coordinates for Badalona's civic town-center upgrades:
  - Plaça del Mercat / Plaça de la Vila gateway civic totem, Mercat Maignon forecourt
    bollards + olive-tree urns, and flush radial stone medallion around the central fountain.
  - Plaça dels Països Catalans / Pep Ventura (pepVentura.ts): baked granite tree curbs,
    concrete playground perimeter curb, slatted-timber civic pergolas over the side benches,
    and Metro L2 Pep Ventura civic city-map totem.
*/

/** Centre / Plaça de la Vila civic wayfinding totem at the south entrance to Plaça del Mercat. */
export const MERCAT_CIVIC_TOTEM = { x: -14.2, z: 102.2 } as const;

/** Modernist cast-iron bollards flanking the Mercat Maignon entrance portal. */
export const MERCAT_FORECOURT_BOLLARDS: readonly [number, number][] = [
  [19.2, 112.8],
  [19.2, 113.9],
  [19.2, 118.1],
  [19.2, 119.2],
];

/** Flush limestone medallion border framing the Plaça del Mercat central fountain at (0, 114). */
export const MERCAT_FOUNTAIN_RING = { x: 0, z: 114, r: 3.55 } as const;

/** Playground perimeter bounds in Plaça dels Països Catalans (matches pepVentura.ts). */
export const PV_PLAYGROUND = { x0: 200.5, x1: 207.5, z0: 158.5, z1: 164.5 } as const;

/** Civic Pl. Països Catalans / Metro L2 Pep Ventura totem centered cleanly at the south entry. */
export const PV_CIVIC_TOTEM = { x: 213.0, z: 157.4 } as const;

/** Flat white shelters over the benches on the bare side of Plaça dels Països Catalans. */
export const PV_PERGOLAS: readonly { x0: number; x1: number; z0: number; z1: number }[] = [
  // Along the houses beside the bare half, either side of the shared bikes.
  { x0: 198.7, x1: 201.2, z0: 165.6, z1: 169.2 },
  { x0: 198.7, x1: 201.2, z0: 175.2, z1: 178.8 },
];

/** Paved trees in the garden half of Plaça dels Països Catalans, clear of Mercat Torner's front. */
export const PV_TREE_CURB_SPOTS: readonly [number, number][] = [
  [219.4, 158.2], [219.4, 163], [222.2, 157.4], [226.3, 177.6],
];

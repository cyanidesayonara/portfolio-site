/*
  Pure coordinates for Badalona's civic town-center upgrades:
  - Plaça del Mercat / Plaça de la Vila gateway civic totem, Mercat Maignon forecourt
    bollards + olive-tree urns, and flush radial stone medallion around the central fountain.
  - Plaça dels Països Catalans / Pep Ventura (pepVentura.ts): baked granite tree curbs,
    concrete playground perimeter curb, slatted-timber civic pergolas over the side benches,
    and Metro L2 Pep Ventura civic city-map totem.
*/

import { PV_SQUARE } from './pepVenturaGeom.ts';

/** Centre / Plaça de la Vila civic wayfinding totem at the south entrance to Plaça del Mercat. */
export const MERCAT_CIVIC_TOTEM = { x: -14.2, z: 102.2 } as const;

/** Modernist cast-iron bollards flanking the Mercat Maignon entrance portal. */
export const MERCAT_FORECOURT_BOLLARDS: readonly [number, number][] = [
  [-3.2, 138.2],
  [-2.1, 138.2],
  [2.1, 138.2],
  [3.2, 138.2],
];

/** Flush limestone medallion border framing the Plaça del Mercat central fountain at (0, 114). */
export const MERCAT_FOUNTAIN_RING = { x: 0, z: 114, r: 3.55 } as const;

/** Playground perimeter bounds in Plaça dels Països Catalans (matches pepVentura.ts). */
export const PV_PLAYGROUND = { x0: 200.5, x1: 207.5, z0: 158.5, z1: 164.5 } as const;

/** Civic Pl. Països Catalans / Metro L2 Pep Ventura totem centered cleanly at the south entry. */
export const PV_CIVIC_TOTEM = { x: 213.0, z: 157.4 } as const;

/** Slatted-timber & dark-steel civic shade pergolas over Plaça dels Països Catalans benches. */
export const PV_PERGOLAS: readonly { x0: number; x1: number; z0: number; z1: number }[] = [
  // East full pergola over benches at (223, 166) and (223, 176), clear of ped path at x 221.
  { x0: 222.0, x1: 224.4, z0: 164.4, z1: 177.6 },
  // Twin compact west pergolas bracketing the AmbiGos bike station at (202.7, 171.2).
  { x0: 201.6, x1: 204.0, z0: 164.6, z1: 167.4 },
  { x0: 201.6, x1: 204.0, z0: 174.6, z1: 177.4 },
];

/**
 * Ten paved plane trees in Plaça dels Països Catalans that sit outside the red playground pad
 * (skips [200.5, 160] which sits on the playground corner).
 */
export const PV_TREE_CURB_SPOTS: readonly [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let z = PV_SQUARE.z0 + 4; z <= PV_SQUARE.z1 - 4; z += 6) {
    if (z !== 160) out.push([PV_SQUARE.x0 + 2.5, z]);
    out.push([PV_SQUARE.x1 - 2.5, z]);
  }
  for (let x = PV_SQUARE.x0 + 8; x <= PV_SQUARE.x1 - 8; x += 7) {
    out.push([x, PV_SQUARE.z1 - 2.5]);
  }
  return out;
})();

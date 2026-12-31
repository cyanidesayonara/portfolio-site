/*
  Pure local-frame coordinates for Dalt de la Vila (hill.ts) architectural and
  landscape upgrades. Kept free of Three.js so node --test can verify clearances
  from hill.ts stairs, paths, church, Torre Vella and the generic home door.
*/

/** Dry-stone Mediterranean terrace walls (marges de pedra seca) on the unwalkable grass slopes. */
export const HILL_STONE_TERRACES: readonly { x0: number; x1: number; z: number; h: number }[] = [
  // Lower west slope (x -22..-4.5, z 178..196; clear of cypresses at [-14, 184] and [-10, 190]).
  { x0: -20.6, x1: -5.2, z: 181.2, h: 0.65 },
  { x0: -20.6, x1: -5.2, z: 186.8, h: 0.7 },
  { x0: -20.6, x1: -5.2, z: 192.4, h: 0.68 },
  // Lower east slope (x 4.5..11.5, z 178..196; clear of cypress at [8, 185]).
  { x0: 5.0, x1: 11.2, z: 181.2, h: 0.65 },
  { x0: 5.0, x1: 11.2, z: 188.2, h: 0.7 },
  { x0: 5.0, x1: 11.2, z: 192.8, h: 0.65 },
  // Upper slopes flanking stairsTop and rampTop (clear of cypresses [-18, 211], [9, 210], [18, 213]).
  { x0: -21.5, x1: -13.2, z: 208.2, h: 0.68 },
  { x0: 5.6, x1: 15.2, z: 213.4, h: 0.68 },
];

/** Mirador seafront overlook furniture along the hilltop balustrade (TOP_Y, local coords). */
export const HILL_MIRADOR_EXTRAS = {
  plaque: { x: 14.0, z: 218.55 },
  telescope: { x: 7.2, z: 218.55 },
} as const;

/** Roman lapidary display plinth along the middle terrace's north wall (MID_Y, local coords). */
export const HILL_MUSEU_LAPIDARY = { x: 10.8, z: 203.1 } as const;

/** Historic stone wellhead (Pou de la Vila) on the quiet east corner of the church square (TOP_Y). */
export const HILL_WELLHEAD = { x: 20.6, z: 229.6 } as const;

/** Old-town heritage notice board west of the church portal (TOP_Y, far from the generic home door). */
export const HILL_PARISH_BOARD = { x: -14.2, z: 231.2 } as const;

/** Paved plane trees in Dalt de la Vila (mirrors hill.ts HL.trees). */
export const HILL_TREE_SPOTS: readonly [number, number][] = [
  [-19, 175.5],
  [8, 175.5],
  [-21, 224],
  [21, 224],
  [-21, 233],
  [21, 233],
];

/** Restes del teatre romà (1st-century BC Baetulo curved & radial stone ruins) on the lower-east grass slope. */
export const HILL_ROMAN_THEATER = {
  cx: 24.0,
  cz: 193.2,
  rOuter: 5.4,
  rInner: 3.1,
  a0: Math.PI * 1.08,
  a1: Math.PI * 1.88,
} as const;

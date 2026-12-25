/*
  Pure geometry constants for Hotel Marinada, the pale coastal esplanade, the yellow small-palm
  square, the roundabout behind the hotel, and the dry-docked hulls in the gray boat yard.
  Kept free of Three.js imports so node --test can verify clearances directly.
*/

/** Footprint and key elevations of Hotel Marinada (world coordinates, sitting on GROUND_Y). */
export const HOTEL_BOUNDS = {
  x0: 249.4,
  x1: 257.8,
  z0: -11.2,
  z1: -3.0,
  podiumH: 8.6,
  gapH: 10.6,
  towerTop: 30.8,
  crownTop: 32.5,
} as const;

/** Where the wooden boardwalk ends and opens into the pale coastal esplanade before the hotel and port. */
export const ESPLANADE_X0 = 235;

/** Darker round coastal trees on the big pale open square (world coordinates). */
export const COASTAL_TREES: readonly (readonly [number, number])[] = [
  [236.6, -15.4], [237.4, -18.6],
  [242.8, -18.8], [243.4, -15.6],
  [245.8, -17.4], [246.2, -14.8],
  [248.2, -18.8], [248.6, -16.0],
];

/** Seaward half of the yellow square's small-palm grid in front of Hotel Marinada (world coordinates). */
export const HOTEL_PALM_XS = [251.0, 253.7, 256.4] as const;
export const HOTEL_PALM_ZS = [-18.4, -15.8, -13.2] as const;

/** Small roundabout behind Hotel Marinada's harbor corner (marina-local coordinates). */
export const PORT_ROUNDABOUT = {
  x: -211.0,
  z: 0.6,
  islandR: 1.05,
  x0: -214.0,
  x1: -206.8,
  z0: -2.4,
  z1: 3.55,
} as const;

/** Dry-docked boat hulls on timber cradles along the seaward boat yard edge (marina-local coordinates). */
export const BOAT_YARD_HULLS: readonly { x: number; z: number; halfW: number; halfD: number; stripe: number }[] = [
  { x: -196.0, z: -24.2, halfW: 2.15, halfD: 0.88, stripe: 0x2a5aa8 },
  { x: -187.5, z: -24.2, halfW: 2.15, halfD: 0.88, stripe: 0xc83e32 },
];

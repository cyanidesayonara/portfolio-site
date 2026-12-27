/*
  Pure coordinates and layout constants for Badalona's seafront swimming & sailing club
  (Club Natació del Mar, parodying Club Natació Badalona per AGENTS.md rule 6), the
  Patí de Vela beach boat yard & wooden launch slipway, the Eduard Maristany pedestrian-zone
  transition bollards, and Estació / La Rambla forecourt details (ICGC 2025 aerial ortho).
*/

/**
 * Club Natació del Mar, between the ramps at x 16.5 and x 38.5: a white hall right by the garden round the
 * road to the beach, and its pool on the Montgat side, as in the aerial. The dog beach is on the sand behind it.
 */
export const SWIM_CLUB = {
  x0: 18.4,
  x1: 36.6,
  z0: -19.4,
  z1: -12.0,
  hallX0: 27.4,
  height: 4.4,
  pool: { x0: 19.2, x1: 26.6, z0: -18.2, z1: -13.2 },
} as const;

/** Three tall palms between the beach garden and the boat yard (ICGC aerial). */
export const CLUB_PALMS: readonly { x: number; z: number; h: number }[] = [
  { x: 88.4, z: -18.2, h: 10.6 },
  { x: 92.6, z: -17.8, h: 11.4 },
  { x: 97.4, z: -18.3, h: 10.2 },
];

/** Wooden boat-launch slipway running from the sea wall down the dry sand toward the surf. */
export const BOAT_SLIPWAY = {
  x0: 93.8,
  x1: 96.4,
  z0: -22.2,
  z1: -39.5,
} as const;

export interface BeachBoatSpec {
  readonly x: number;
  readonly z: number;
  readonly ry: number;
  readonly kind: 'pati' | 'kayak';
  readonly accent: number;
}

/**
 * Catalan patins de vela (twin-hull beach catamarans) and colorful sea kayaks resting on the
 * dry sand by the car park (x 83..107, z -34..-24), clear of
 * the x 112 ramp/duckboard and the shoreline walking lane (z -54).
 */
export const BEACH_BOATS: readonly BeachBoatSpec[] = [
  // West row, as far as the launch slipway
  { x: 83.4, z: -26.8, ry: 0.06, kind: 'pati', accent: 0x2a5aa8 },
  { x: 87.0, z: -27.2, ry: -0.05, kind: 'pati', accent: 0xc83a32 },
  { x: 90.6, z: -26.6, ry: 0.04, kind: 'pati', accent: 0xe8a33d },
  { x: 84.8, z: -32.4, ry: 0.14, kind: 'kayak', accent: 0x1fc9b7 },
  { x: 88.6, z: -32.8, ry: -0.1, kind: 'kayak', accent: 0xffb020 },
  // East row (between the launch slipway x 96.4 and the x 112 ramp)
  { x: 99.6, z: -26.6, ry: -0.04, kind: 'pati', accent: 0x2f6b4f },
  { x: 103.2, z: -27.0, ry: 0.05, kind: 'pati', accent: 0x2a5aa8 },
  { x: 106.8, z: -26.8, ry: -0.08, kind: 'pati', accent: 0xe5487a },
  { x: 100.8, z: -32.6, ry: -0.12, kind: 'kayak', accent: 0xe5487a },
  { x: 104.8, z: -32.2, ry: 0.08, kind: 'kayak', accent: 0x3d73c7 },
];

/** Pedestrian-zone bollards on Carrer d'Eduard Maristany, past the car park where the traffic turns round. */
export const MARISTANY_WEST_BOLLARDS: readonly { x: number; z: number }[] = [
  { x: 118.4, z: -1.1 },
  { x: 118.4, z: 0.6 },
  { x: 118.4, z: 2.3 },
];

/**
 * The forecourt of Estació de Badalona: the Rodalies R1 totem, bicycle hoops by the railing over the
 * road to the beach, the gate to the platforms beside the station, brick-red patches and two planters.
 */
export const ESTACIO_EXTRAS = {
  totem: { x: 56.3, z: 17.6 },
  hoops: { x: 52.8, z: [16.4, 17.4, 18.4, 19.4] as readonly number[] },
  gate: { x0: 53, x1: 57.4, z: 14.6 },
  brick: [[57, 61], [63.4, 68.6], [71, 75]] as readonly (readonly [number, number])[],
  brickZ: [20.6, 24.2] as readonly [number, number],
  planters: [{ x: 62.2, z: 25.6 }, { x: 69.8, z: 25.6 }] as readonly { x: number; z: number }[],
} as const;

export function onBoatSlipway(x: number, z: number): boolean {
  return x >= BOAT_SLIPWAY.x0 && x <= BOAT_SLIPWAY.x1 && z <= BOAT_SLIPWAY.z0 && z >= BOAT_SLIPWAY.z1;
}

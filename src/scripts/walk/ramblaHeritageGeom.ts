/*
  Pure coordinates and layout constants for Badalona's La Rambla heritage landmarks and
  terrace pergolas (Ajuntament de Badalona / Generalitat heritage card 54534 / ICGC 2025 aerial):
  - Monument a Roca i Pi (1894, Joan Baptista Pons i Traval & Torquat Tasso) on La Rambla
  - Nens saltant (Josep Campeny): two bronze boys at leapfrog on a bracket of rusty steel by the railway
  - Four north-row date palms filling the bare west Rambla stretch between Prim and Sant Pau
  - Four white metal-and-canvas Catalan Rambla café shade pergolas with low side planters
*/

/** Monument a Roca i Pi (1894) in the central-west stretch of La Rambla (x -46, z 26.2). */
export const ROCA_I_PI = {
  x: -46.0,
  z: 26.2,
  /** Square granite flowerbed curb half-width (2.4 x 2.4 m total). */
  curbHalf: 1.2,
  /** Two cast-iron & wood benches facing inward toward the monument. */
  benches: [
    { x: -50.2, z: 26.2, ry: Math.PI / 2 },
    { x: -41.8, z: 26.2, ry: -Math.PI / 2 },
  ] as readonly { x: number; z: number; ry: number }[],
} as const;

/** Nens saltant: between two palms of the seaward row, on the Montgat side of the monument as in town. */
export const LEAPFROG = { x: -84.5, z: 16.2, plateY: 2.5 } as const;

/** Four north-row date palms filling the bare stretch between Carrer de Prim (-167) and Sant Pau (-123). */
export const WEST_RAMBLA_PALMS: readonly { x: number; z: number; h: number }[] = [
  { x: -156, z: 31, h: 11.4 },
  { x: -148, z: 31, h: 12.6 },
  { x: -140, z: 31, h: 11.0 },
  { x: -132, z: 31, h: 12.2 },
];

export interface RamblaPergolaSpec {
  readonly x: number;
  readonly z: number;
  readonly accent: number;
}

/**
 * Crisp white metal-and-canvas Badalona Rambla café shade pergolas tucked in the z 21.4
 * terrace band (clear of the z 18.9 south ped lane and z 23.9 middle ped lane).
 */
export const RAMBLA_PERGOLAS: readonly RamblaPergolaSpec[] = [
  { x: -154, z: 21.4, accent: 0x2a5aa8 },
  { x: -146, z: 21.4, accent: 0x2f6b4f },
  { x: -84, z: 21.4, accent: 0xb5700a },
  { x: -76, z: 21.4, accent: 0x8a2f2c },
];

export const PERGOLA_SIZE = { w: 3.8, d: 2.3, h: 2.65 } as const;

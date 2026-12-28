/*
  Pure geometry for Pep Ventura (the `progres` district; roadmap Phase C): Carrer de la República
  Argentina runs inland from the Rambla through the blocks to Plaça dels Països Catalans, the
  square with the Pep Ventura metro entrance. Two short streets lead off it toward Montgat: Carrer
  d'Alfons XII, which widens into Plaça Nova before Mercat Torner, and Plaça de Pep Ventura at the
  inland end, with Casa Agustí and Casa Antoni Lleal.
  Free of Three.js so node --test can exercise it. The layout data's zones `pepVenturaStreet`,
  `pepVenturaSquare`, `pepVenturaNova` and `pepVenturaPlaca` match these (a test checks).
*/

/** The street from the Rambla (z 34) up to the square. */
export const PV_STREET = { x0: 309, x1: 317, z0: 34, z1: 156 } as const;
/** Plaça dels Països Catalans. */
export const PV_SQUARE = { x0: 298, x1: 328, z0: 156, z1: 196 } as const;
/** Carrer d'Alfons XII and Plaça Nova, before Mercat Torner. */
export const PV_NOVA = { x0: 277, x1: 309, z0: 150, z1: 162 } as const;
/** Plaça de Pep Ventura, off the square's inland end. */
export const PV_PLACA = { x0: 276, x1: 298, z0: 186, z1: 196 } as const;
/** The narrow gaps to the houses of El Progrés, beside the market hall and the old stone house. */
export const PV_GAPS = [{ x0: 276, x1: 277, z0: 126, z1: 150 }, { x0: 276, x1: 278, z0: 196, z1: 206 }] as const;
/** Carrer de la Indústria and Carrer del Progrés, from El Progrés (placaGasGeom.ts) to Carrer de la República Argentina. */
export const PV_CROSS = [{ x0: 276, x1: 309, z0: 60, z1: 66 }, { x0: 276, x1: 309, z0: 104, z1: 110 }] as const;
/** Carrer de la República Argentina from the square on to the avenue. */
export const PV_NORD = { x0: 309, x1: 317, z0: 196, z1: 219 } as const;
/** Carrer de Ponent, from La Rambla up to the avenue. Its far pavement is in Gorg's, Rambla del Gorg's and Palau i Parc's bounds; it is open to them outside `walls`. */
export const PV_PONENT = { x0: 341.5, x1: 354, z0: 34, z1: 219, walls: [106, 196] } as const;
/** Carrer de la Indústria, Carrer del Progrés and Carrer d'Alfons XII, on from Carrer de la República Argentina to Carrer de Ponent. */
export const PV_EAST = [{ x0: 317, x1: 341.5, z0: 60, z1: 66 }, { x0: 317, x1: 341.5, z0: 104, z1: 110 }, { x0: 317, x1: 341.5, z0: 150, z1: 156 }] as const;
/** The bare half of the square, and the garden half. */
export const PV_COURT = { x0: 298, x1: 310.6, z0: 165, z1: 186 } as const;
export const PV_GARDEN = { x0: 317.8, x1: 328, z0: 156, z1: 186 } as const;
/** The hoop, which throws toward -z, and the round bed. */
export const PV_HOOP = { x: 306.8, z: 184.6 } as const;
export const PV_BED = { x: 314.6, z: 177.2, r: 2.7 } as const;

const M = 0.4;
/** Where the Rambla ends inland (walkers come up the street from here). */
const MOUTH = 33.6;
/** Where a walker's middle may be: each shape less a margin at its walls, run on into the next at its open sides. */
const OPEN = [
  { x0: PV_STREET.x0 + M, x1: PV_STREET.x1 - M, z0: MOUTH, z1: PV_SQUARE.z0 + 1 },
  { x0: PV_SQUARE.x0 + M, x1: PV_SQUARE.x1 - M, z0: PV_SQUARE.z0 + M, z1: PV_SQUARE.z1 - M },
  { x0: PV_NOVA.x0 - 1, x1: PV_NOVA.x1 + 1, z0: PV_NOVA.z0 + M, z1: PV_NOVA.z1 - M },
  { x0: PV_PLACA.x0 - 1, x1: PV_PLACA.x1 + 1, z0: PV_PLACA.z0 + M, z1: PV_PLACA.z1 - M },
  ...PV_CROSS.map((c) => ({ x0: c.x0 - 1, x1: c.x1 + 1, z0: c.z0 + M, z1: c.z1 - M })),
  { x0: PV_NORD.x0 + M, x1: PV_NORD.x1 - M, z0: PV_NORD.z0 - 1, z1: PV_NORD.z1 },
  ...PV_EAST.map((c) => ({ x0: c.x0 - 1, x1: c.x1 + 1, z0: c.z0 + M, z1: c.z1 - M })),
  // Alfons XII along the open side of the square.
  { x0: PV_STREET.x0 + M, x1: PV_SQUARE.x1 - M, z0: PV_EAST[2].z0 + M, z1: PV_SQUARE.z0 + 1 },
  { x0: PV_PONENT.x0 + M, x1: PV_PONENT.x1 - M, z0: MOUTH, z1: PV_PONENT.z1 },
] as const;
const SHAPES = [{ ...PV_STREET, z0: MOUTH }, PV_SQUARE, PV_NOVA, PV_PLACA, ...PV_CROSS, PV_NORD, ...PV_EAST, { x0: PV_PONENT.x0, x1: PV_PONENT.x1, z0: MOUTH, z1: PV_PONENT.z1 }] as const;

/** Is (x, z) in the walkable streets or square (with the clamp margin)? */
export const inPepVentura = (x: number, z: number) =>
  z > MOUTH && SHAPES.some((s) => x > s.x0 - M && x < s.x1 + M && z > s.z0 - M && z < s.z1 + M);

/** Keep a walker in the streets or the square: the nearest open spot. */
export function clampPepVentura(x: number, z: number): { x: number; z: number } {
  const mouth = x > (PV_STREET.x1 + PV_PONENT.x0) / 2 ? PV_PONENT : PV_STREET, sx = Math.max(mouth.x0 + M, Math.min(mouth.x1 - M, x));
  // Past the wall beside the street's mouth: back out of it, not round the corner into the street.
  if (z < MOUTH + 1 && Math.abs(sx - x) > z - MOUTH) return { x, z: MOUTH };
  let best = { x, z }, d = Infinity;
  for (const o of OPEN) {
    const cx = Math.max(o.x0, Math.min(o.x1, x)), cz = Math.max(o.z0, Math.min(o.z1, z)), e = (cx - x) ** 2 + (cz - z) ** 2;
    if (e < d) { d = e; best = { x: cx, z: cz }; }
  }
  return best;
}

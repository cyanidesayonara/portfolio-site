/*
  Plaça de Pompeu Fabra after the aerial, the town's map outlines, photos and a video walk: a long garden
  with a street on every side. Along the coast it runs from Avinguda d'en Martí Pujol, with its
  double row of planes (-x), to the Rambla de Sant Joan, which cuts its far end off at a slant (+x).
  Carrer de la Creu passes on the sea side and Carrer d'Anselm Clavé inland. A path crosses it by
  the metro. Toward Montgat of that lies a terrace of sand over the pit with the timber ship; toward
  Barcelona a terrace held up by a long skylight of mirror glass, with the play area, a basketball
  court in a two-floor cage of steel and climbers, and past it the yellow canopy and the lawn of
  Plaça de l'Alcalde Xifré.
  World coordinates only, so node --test can read them.
*/
import { offsetLine, smoothLine, type Pt } from './avenueGeom.ts';
export type { Pt };

/** Everything that belongs to the square and its streets. */
export const POMPEU_BOUNDS = { x0: 39, x1: 176, z0: 161, z1: 202 } as const;

// ---- Streets -----------------------------------------------------------------------------
/** The middle of the one-way ring round the square, the way its traffic runs, and half its width. */
export const RING_HALF = 2.5;
export const RING: readonly Pt[] = (() => {
  // Started halfway along Carrer de la Creu, where it is straight, so the ends meet cleanly.
  const l = smoothLine([[91, 163.6], [51.1, 163.6], [51.1, 197.2], [164.4, 197.2], [150.4, 170], [135, 168], [109, 163.6], [91, 163.6]], 3);
  return l;
})();
/** The other roadways: where the ring's streets come in from, and half their widths. */
export const SPURS: readonly { line: readonly Pt[]; half: number }[] = [
  { line: smoothLine([[41.9, 226], [41.9, 163.6], [51, 163.6]], 2.4), half: 1.5 },
  { line: smoothLine([[51.1, 194], [51.1, 226]], 0), half: 2.5 },
  // The way in from Carrer de Francesc Layret (layretGeom.ts).
  { line: smoothLine([[38.3, 160.1], [42.4, 160.1], [46.4, 163.6], [51, 163.6]], 2.4), half: 2.5 },
  // Down into Avinguda d'en Martí Pujol (pujolGeom.ts).
  { line: smoothLine([[51.5, 163.6], [51.5, 158.3]], 0), half: 5.2 },
  { line: smoothLine([[169, 221], [169, 208], [161.4, 191.4]], 4), half: 2.9 },
  // Two streets up from El Raval, and Carrer de Francesc Macià out of El Progrés (townRoadsGeom.ts).
  { line: smoothLine([[118, 159], [118, 165]], 0), half: 2.3 }, { line: smoothLine([[148, 159], [148, 169]], 0), half: 1.6 },
  { line: smoothLine([[176.6, 191.3], [164, 191.3], [159.6, 187.8]], 3), half: 1.7 },
];
const near = (l: readonly Pt[], x: number, z: number, d: number) => l.some(([a, b]) => Math.abs(a - x) < d && Math.abs(b - z) < d && Math.hypot(a - x, b - z) < d);
/** Is (x, z) on a roadway, `pad` meters round it included? */
export const onPompeuRoad = (x: number, z: number, pad = 0): boolean => near(RING, x, z, RING_HALF + pad) || SPURS.some((s) => near(s.line, x, z, s.half + pad));
/** Zebra crossings over the ring: middle, and the axis the traffic runs on there. */
export const POMPEU_ZEBRAS: readonly { x: number; z: number; along: 'x' | 'z' }[] = [
  { x: 83, z: 163.6, along: 'x' }, { x: 87, z: 197.2, along: 'x' }, { x: 51.1, z: 180.5, along: 'z' }, { x: 130.5, z: 197.2, along: 'x' },
];
/** Cars at the curb, on the right of the traffic: where along the ring, and their paint. */
export const PARKED: readonly { x: number; z: number; ry: number; paint: number }[] = (() => {
  const l = offsetLine(RING, 1.42), out: { x: number; z: number; ry: number; paint: number }[] = [];
  const at = (want: readonly number[], z0: number, z1: number, ry: number, paint: number) => want.forEach((x, i) => {
    const p = l.filter(([, z]) => z > z0 && z < z1).reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
    out.push({ x: p[0], z: p[1], ry, paint: paint + i * 3 });
  });
  at([59.5, 64.6, 70.8, 92, 97.2, 103.4], 160, 163, Math.PI, 0);
  at([60, 65.2, 75.4, 96, 101.2, 111.4, 116.6, 139, 144.2], 198, 200, 0, 1);
  return out;
})();
/** Where Millie can go: streets, the square and the pavements. */
export const POMPEU_WALK: readonly { x0: number; x1: number; z0: number; z1: number }[] = [
  // Carrer de Francesc Layret runs on out of this part of town, past the line `inPompeu` draws.
  { x0: 38.6, x1: 51, z0: 155.4, z1: 167.2 },
  { x0: 39.4, x1: 175.6, z0: 155.4, z1: 201.6 }, { x0: 39.4, x1: 53.6, z0: 200, z1: 225 }, { x0: 162.4, x1: 175.6, z0: 200, z1: 219 },
  // The street on the sea side of the pavement, and the gap between the houses inland.
  { x0: 70.4, x1: 175.6, z0: 149.4, z1: 160 }, { x0: 111.4, x1: 124.6, z0: 200, z1: 219 }, { x0: 77.4, x1: 82.6, z0: 200, z1: 219 },
  // Down into El Raval.
  { x0: 113.4, x1: 122.6, z0: 147, z1: 160 }, { x0: 145.4, x1: 150.6, z0: 147, z1: 160 },
  // On into El Progrés (placaGasGeom.ts): Carrer d'Alfons XII and Carrer de Francesc Macià.
  { x0: 170, x1: 177.5, z0: 150.4, z1: 155.6 }, { x0: 170, x1: 177.5, z0: 187.4, z1: 195.6 },
];
/** Is (x, z) in, or a step outside, this part of town? (Carrer Major's own stretch below z 155 is not.) */
export const inPompeu = (x: number, z: number): boolean => x > 39 && x < 177.4 && z > (x > 61.6 ? 149 : 155.4) && z < 227;
export function clampPompeu(x: number, z: number): { x: number; z: number } {
  let best = { x, z }, d = Infinity;
  for (const r of POMPEU_WALK) {
    const cx = Math.max(r.x0, Math.min(r.x1, x)), cz = Math.max(r.z0, Math.min(r.z1, z)), e = Math.hypot(cx - x, cz - z);
    if (e < d) { d = e; best = { x: cx, z: cz }; }
  }
  return best;
}

// ---- Heights -----------------------------------------------------------------------------
const sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The sand terrace's low wall over the ship's pit, from the crossing round to the avenue. */
export const WEST_WALL: readonly Pt[] = [[80.4, 181.9], [61, 181.9], [61, 171], [54, 171]];
/** The long glass skylight of the car park under the square, from the crossing to the Barcelona end: its sea side. */
export const WHITE_WALL = { a: [91.4, 181.5], b: [131, 173.5] } as const;
const [AX, AZ] = WHITE_WALL.a, [BX, BZ] = WHITE_WALL.b;
/** How thick it is, and how high its cap stands over the upper ground. */
export const WHITE_WALL_W = 0.9, WHITE_WALL_TOP = 0.95;
export const WHITE_WALL_LEN = Math.hypot(BX - AX, BZ - AZ);
/** A point `t` of the way along the skylight and `off` meters inland of it. */
export const alongWall = (t: number, off = 0): Pt => [AX + (BX - AX) * t - ((BZ - AZ) / WHITE_WALL_LEN) * off, AZ + (BZ - AZ) * t + ((BX - AX) / WHITE_WALL_LEN) * off];
export const WEST_H = 0.8, EAST_H = 1.35;
/** The two terraces' slopes, wherever they are asked about; `terrace` says where they apply. */
export const westSlope = (x: number, z: number) => WEST_H * sm(52.9, 57.8, x) * sm(80.6, 72.5, x) * sm(194.2, 190.6, z);
export const eastSlope = (x: number, z: number) => EAST_H * sm(91.4, 99, x) * sm(131.4, 124.6, x) * sm(194.5, 189.9, z);
export const inWest = (x: number, z: number) => x > 52.8 && x < 80.8 && z < 194.4 && (z >= 181.9 || (x <= 61 && z >= 171));
export const inEast = (x: number, z: number) => x > AX && x < BX + 0.4 && z < 194.5 && z >= AZ + ((x - AX) * (BZ - AZ)) / (BX - AX);
export const terrace = (x: number, z: number): number => (inWest(x, z) ? westSlope(x, z) : inEast(x, z) ? eastSlope(x, z) : 0);

// ---- The ship's pit ----------------------------------------------------------------------
/*
  The ship and what stands round her are laid out in a frame of their own (bow toward -x), turned
  about to face Barcelona: `fromPit` gives the world's x and z.
*/
export const PIT = { x: 90, z: 357 } as const;
export const fromPit = (x: number, z: number): Pt => [PIT.x - x, PIT.z - z];
export const POMPEU_PIT: readonly Pt[] = [[61.3, 171], [73.6, 171], [75.4, 172.6], [75.4, 179.8], [73.6, 181.6], [61.3, 181.6]];
export const SHIP = { x0: 16.6, x1: 23, cz: 179.7, half: 1.5, deck: 1.05 } as const;
/** The rope bridge off one side, and the slide off the stern: both can be walked. */
export const SHIP_BRIDGE = { x0: 20.3, x1: 21.8, z0: SHIP.cz + SHIP.half, z1: SHIP.cz + SHIP.half + 3.9 } as const;
export const SHIP_SLIDE = { x0: SHIP.x1, x1: SHIP.x1 + 2.9, z0: SHIP.cz - 0.7, z1: SHIP.cz + 0.7 } as const;
export const SHIP_NET = { x0: 17.1, x1: 19.3, z0: 176.4, z1: SHIP.cz - 1.3 } as const;
export const POMPEU_FRAME = { x: 25.4, z: 183.3, w: 2.6, d: 1.3 } as const;
export const POMPEU_HUT = { x: 17.3, z: 184.1, w: 1.7, d: 1.6 } as const;

/** Half the ship's width at x (pit frame): round in the bow, straight from amidships. */
export function shipHalf(x: number): number {
  const t = Math.min(1, Math.max(0, (x - SHIP.x0) / (SHIP.x1 - SHIP.x0)) / 0.55);
  return 0.06 + (SHIP.half - 0.06) * Math.sin((t * Math.PI) / 2) ** 0.85;
}
/** How high her deck, bridge or slide stands at (x, z) in the pit's frame. */
function shipRise(x: number, z: number): number {
  if (x >= SHIP.x0 && x <= SHIP.x1 && Math.abs(z - SHIP.cz) <= shipHalf(x)) return SHIP.deck;
  const B = SHIP_BRIDGE, S = SHIP_SLIDE;
  if (x >= B.x0 && x <= B.x1 && z >= SHIP.cz && z <= B.z1) return SHIP.deck * Math.min(1, (B.z1 - z) / (B.z1 - B.z0));
  if (z >= S.z0 && z <= S.z1 && x >= S.x0 && x <= S.x1) return SHIP.deck * ((S.x1 - x) / (S.x1 - S.x0));
  return 0;
}
/** Is (x, z) on the ship, her bridge or her slide? */
export const onShip = (x: number, z: number): boolean => shipRise(...(fromPit(x, z) as [number, number])) > 0;
/** Which step (x, z) is on, from the sand down, or -1; and how high each stands. */
export const sandStep = (x: number, z: number): number => (z < SAND_STEPS.z0 || z > SAND_STEPS.z1 || x < SAND_STEPS.x[0] ? -1 : SAND_STEPS.x.findIndex((to, i) => i > 0 && x < to) - 1);
export const sandStepTop = (i: number): number => westSlope(SAND_STEPS.x[i], 184) + 0.03;
/** How high the ground stands over the paving: the terraces, the steps, the ship and the walkway. */
export const pompeuRise = (x: number, z: number): number => shipRise(...(fromPit(x, z) as [number, number])) || galleryRise(x, z) || (sandStep(x, z) >= 0 ? sandStepTop(sandStep(x, z)) : terrace(x, z));

/** Small round colliders along her sides, open where the bridge and the slide leave: x, z in the pit's frame. */
export const SHIP_RAIL: readonly Pt[] = (() => {
  const out: Pt[] = [], { x0, x1, cz, half } = SHIP, B = SHIP_BRIDGE, S = SHIP_SLIDE;
  for (const s of [-1, 1]) {
    let lx: number = x0, lz: number = cz;
    if (s < 0) out.push([x0, cz]);
    for (let x = x0; x <= x1 + 1e-6; x += 0.02) {
      const z = cz + s * shipHalf(x);
      if (Math.hypot(x - lx, z - lz) < 0.24) continue;
      lx = x; lz = z;
      if (s > 0 && x > B.x0 && x < B.x1) continue;
      out.push([x, z]);
    }
  }
  for (let z = cz - half; z <= cz + half + 1e-6; z += 0.2) if (z < S.z0 || z > S.z1) out.push([x1, z]);
  // The bridge's ropes and the slide's sides.
  for (let z = B.z0; z <= B.z1 + 0.01; z += 0.24) out.push([B.x0 - 0.08, z], [B.x1 + 0.08, z]);
  for (let x = S.x0; x <= S.x1 + 0.01; x += 0.24) out.push([x, S.z0 - 0.08], [x, S.z1 + 0.08]);
  return out;
})();

// ---- Ground: corners of each patch -------------------------------------------------------
/** A strip `w` wide along a line. */
const band = (l: readonly Pt[], w: number): Pt[] => [...offsetLine(l, w / 2), ...offsetLine(l, -w / 2).reverse()];
/** The sand terrace, and the play area under the big trees behind the skylight. */
export const WEST_SAND: readonly Pt[] = [[54.8, 173.2], [60.7, 173.2], [60.7, 182.2], [72.8, 182.2], [72.8, 187], [54.8, 187]];
export const EAST_SAND: readonly Pt[] = [[92.6, 184.9], [106, 182.1], [106, 191.2], [92.6, 191.2]];
/** Pale paving: across the square by the metro, round the ship's pit, and along the skylight. */
export const CROSSING_LINE: readonly Pt[] = [[82.8, 166.1], [86.8, 194.7]];
export const PALE_FLAT: readonly (readonly Pt[])[] = [
  band(CROSSING_LINE, 3.2),
  band(smoothLine([[53.6, 169.4], [74, 169.4], [84.4, 175.4]], 3, 1), 2),
  // The wide walk on the wall's sea side.
  [alongWall(-0.02, 0), alongWall(-0.02, -2.6), alongWall(1.02, -2.6), alongWall(1.02, 0)],
];
export const PALE_EAST: readonly (readonly Pt[])[] = [
  [alongWall(0, 0.8), alongWall(1, 0.8), alongWall(1, 3), alongWall(0, 3)],
  // Up from Carrer d'Anselm Clavé to the wall, and out past the court's gate.
  [[108.5, 180.7], [111.2, 180.2], [111.2, 194.5], [108.5, 194.5]],
  [[125.7, 177.2], [131.4, 176], [131.4, 194.5], [125.7, 194.5]],
];
/** A little round of paving with benches on the sand terrace's inland side. */
export const PALE_WEST: readonly (readonly Pt[])[] = [[[56, 187.2], [65, 187.2], [65, 191], [56, 191]], [[52.8, 176], [54.7, 176], [54.7, 181], [52.8, 181]]];
/** Lawns and planted beds on the level, each inside a stone curb. */
export const POMPEU_LAWN_H = 0.1;
export const POMPEU_BEDS: readonly { p: readonly Pt[]; kind: 'lawn' | 'mulch' }[] = [
  { p: [[56, 166.9], [79.6, 166.9], [79.6, 168.1], [56, 168.1]], kind: 'mulch' },
  { p: [[76.8, 173.4], [80.6, 175.4], [81.6, 181.6], [76.8, 181.6]], kind: 'mulch' },
  { p: [[87, 171], [92, 171], [92, 178.4], [88.2, 179.4]], kind: 'lawn' },
  { p: [[94, 168.6], [107.4, 168.6], [107.4, 175.2], [94, 178]], kind: 'lawn' },
  { p: [[109.8, 168.8], [117.6, 169.7], [117.6, 173.2], [109.8, 174.8]], kind: 'mulch' },
  { p: [[135.4, 184.4], [150.6, 182.4], [156.2, 192.6], [135.4, 192.6]], kind: 'lawn' },
  { p: [[156.6, 163], [172.4, 163], [172.4, 189], [168.6, 189]], kind: 'lawn' },
];
/** The rectangle of red gravel in the lawn seaward of the skylight, with a row of benches. */
export const POMPEU_GRAVEL: readonly Pt[] = [[97.8, 173.1], [103.4, 173.1], [103.4, 175.3], [97.8, 176.4]];
/** The basketball court, and the planted strip round its tall steel cage (thickness `hedge`) with the way in on the +x side. */
export const POMPEU_COURT = { x0: 113, x1: 124.2, z0: 182.1, z1: 189.7, hedge: 1.8, gate: [184.6, 187.2] } as const;
/**
  The steel walkway round three sides of the court, one floor up, with a flight of stairs at its open
  end: `w` wide, from the cage's inner posts out, `up` over the court.
*/
export const GALLERY = { w: 1.5, up: 2.3, stair: 5.2, in: 0.3 } as const;
const GX0 = POMPEU_COURT.x0 - GALLERY.in, GX1 = POMPEU_COURT.x1 + GALLERY.in, GZ0 = POMPEU_COURT.z0 - GALLERY.in, GZ1 = POMPEU_COURT.z1 + GALLERY.in;
/** The cage's inner rectangle; the walkway's outer edge lies `GALLERY.w` beyond it on every side but +x. */
export const CAGE = { x0: GX0, x1: GX1, z0: GZ0, z1: GZ1 } as const;
/** How high the walkway or its stairs stand at (x, z), over the paving; 0 off them. */
export function galleryRise(x: number, z: number): number {
  const { w, up, stair } = GALLERY, top = EAST_H + up;
  if (x < GX0 - w || x > GX1 || z < GZ0 - w || z > GZ1 + w) return 0;
  if (z >= GZ1) return EAST_H + up * Math.min(1, (GX1 - x) / stair);
  return x <= GX0 || z <= GZ0 ? top : 0;
}

// ---- Trees, lamps, furniture -------------------------------------------------------------
/** The avenue's double row of planes, down both sides of its middle walk. */
export const AVENUE_PLANES: readonly Pt[] = Array.from({ length: 16 }, (_, i) => [i % 2 ? 47.5 : 44.4, 169.4 + i * 3.4] as Pt);
export const POMPEU_PLANES: readonly Pt[] = [
  // Toward Montgat: the beds along Carrer de la Creu, the crossing, and the terrace's inland side.
  [59, 167.5], [71.5, 167.5], [78.6, 178.8], [68.6, 189.4], [77.4, 189.2], [72.8, 192.4], [56.2, 184.4],
  // Beside the metro and seaward of the skylight.
  [89.6, 174.6], [97.4, 171.6], [104.6, 173], [113.4, 171.4], [123.6, 170.4],
  // The big trees over the play area, and round the court.
  [94.6, 189], [100, 190.6], [105.2, 183.9], [129.2, 191.6],
  // The Barcelona end: Plaça de l'Alcalde Xifré, and the far side of the Rambla de Sant Joan.
  [138.6, 190], [145.4, 185.4], [151.6, 189.8], [159.8, 166.2], [164.4, 172.6], [169.6, 168], [170, 181.6],
  // The broad pavement on the sea side.
  [74, 156.8], [90, 156.8], [98, 156.8], [106, 156.8],
];
/** Planes that stand in paving, in a stone curb of their own. */
export const POMPEU_PAVED_TREES: readonly Pt[] = [[123.6, 170.4], [129.2, 191.6], [74, 156.8], [90, 156.8], [98, 156.8], [106, 156.8]];
/** Which of the trees flower yellow (tipuanas), and which stand as weeping pepper trees instead. */
export const POMPEU_YELLOW: readonly Pt[] = [[105.2, 183.9], [97.4, 171.6], [123.6, 170.4], [113.4, 171.4], [138.6, 190], [145.4, 185.4], [164.4, 172.6], [77.4, 189.2], [59, 167.5], [129.2, 191.6]];
export const POMPEU_PEPPERS: readonly Pt[] = [[89.6, 174.6], [100, 190.6], [151.6, 189.8]];
/** Round shrubs: x, z, radius and kind. */
export const POMPEU_SHRUBS: readonly (readonly [number, number, number, 'green' | 'silver' | 'copper'])[] = [
  [88.6, 172.2, 0.6, 'silver'], [91, 176.4, 0.5, 'copper'], [95.3, 174, 0.6, 'silver'], [96.2, 176.6, 0.5, 'copper'], [106.4, 174.2, 0.6, 'green'], [104.8, 176, 0.5, 'silver'],
  [137, 191.8, 0.6, 'copper'], [142, 185, 0.7, 'silver'], [148.2, 184.4, 0.7, 'copper'], [154, 191.6, 0.7, 'silver'], [147.6, 191.6, 0.6, 'green'], [136.4, 186.6, 0.6, 'silver'],
  [161.4, 164.6, 0.7, 'silver'], [164.8, 164.2, 0.7, 'copper'], [171.4, 171.2, 0.7, 'silver'], [171.3, 177, 0.7, 'copper'], [169.8, 187.2, 0.6, 'green'],
  [53.9, 191.8, 0.6, 'copper'], [66.4, 188.4, 0.5, 'silver'], [75.2, 187.8, 0.6, 'copper'], [74.6, 191.4, 0.5, 'silver'], [93.4, 180.2, 0.4, 'silver'], [107.3, 180.4, 0.45, 'copper'],
];
/** The steel drums over the station's air shafts. */
export const POMPEU_VENTS: readonly Pt[] = [[90.4, 178], [79.4, 190.4]];
/** Broad concrete steps to sit on, up from the crossing to the sand: x of each riser, over z0..z1. */
export const SAND_STEPS = { x: [72.8, 74.7, 76.4, 78.1, 80.3], z0: 182.35, z1: 186.9 } as const;
/** Tall thin palms: x, z, height. */
export const POMPEU_PALMS: readonly (readonly [number, number, number])[] = [
  [65.2, 167.5, 10], [78.4, 175.4, 11.5], [63.6, 192.2, 12], [101, 169.8, 10.6], [94.8, 175.6, 12.5], [115.8, 172.2, 10.4], [141, 187.2, 13], [167.2, 185.6, 11], [132.9, 189.4, 11.6], [133, 191.8, 12.4], [134.4, 190.8, 11],
];
/** Tall dark posts that bend over at the top: x, z and which way the arm reaches. */
export const POMPEU_LAMPS: readonly (readonly [number, number, number])[] = [
  [81.4, 170.6, 0.4], [89.4, 185.4, 1.2], [76.2, 172.4, 2.2], [62.4, 170.6, 1.6], [55, 187.8, 0.2], [79.6, 188, 2.6],
  [69, 170.6, 1.4], [57, 193.6, 0.6], [68, 193.6, 1.1], [91.4, 193.4, 2], [93.2, 170, 0.6], [108.4, 169.4, 2], [117.8, 169.2, 1.2], [109.7, 193.8, 1.4], [141.8, 172.8, 1.2], [157.6, 175, 0.4],
  [108, 177, 1.4], [108, 187.6, 0.1], [121, 174.4, 1.5], [132.6, 172, 1.9], [133.6, 187, 0.4], [149, 179, 2.4], [155.6, 164.4, 2.8],
];
export const POMPEU_LAMP_H = 5.9;
/** Where a lamp's light hangs. */
export const lampHead = ([x, z, ry]: readonly [number, number, number]): Pt => [x + Math.cos(ry) * 2.2, z - Math.sin(ry) * 2.2];

/** Benches: x, z, turn. */
export const POMPEU_BENCHES: readonly (readonly [number, number, number])[] = [
  [58, 190.4, 0], [62.6, 190.4, 0], [66, 170.9, 0], [71, 170.9, 0], [95.4, 183.7, Math.PI], [101.4, 182.5, Math.PI], [115.4, 179.4, Math.PI], [122, 178.3, Math.PI],
  [143.4, 181.6, Math.PI], [98.8, 173.7, 0], [100.7, 173.7, 0], [102.6, 173.7, 0], [44.4, 172.8, Math.PI / 2], [44.4, 186.4, Math.PI / 2],
  [78, 156.8, Math.PI], [94, 156.8, Math.PI], [102, 156.8, Math.PI],
];
export const POMPEU_SWINGS = { x: 102, z: 187.4, half: 2.7 } as const;
export const POMPEU_ROUNDABOUT = { x: 96.8, z: 186.9, r: 1.15 } as const;
/** The yellow canopy over the bar's tables, the bar behind it, and its two tables. */
export const POMPEU_CANOPY = { x0: 133.9, x1: 142.1, z0: 174.8, z1: 178.8, h: 2.75 } as const;
export const POMPEU_BAR = { x: 138, z: 180.6 } as const;
export const POMPEU_TABLES: readonly Pt[] = [[135.8, 176.8], [138.4, 176.8], [140.8, 176.8]];
/** The bronze armchair in memory of Frederic Xifré i Masferrer, its back to the lawn, and the sign beside it. */
export const POMPEU_ARMCHAIR = { x: 147, z: 181.1, half: 0.55, sign: { x: 145.7, z: 181.5 } } as const;
export const POMPEU_DRINK = { x: 93, z: 172.6 } as const;
/** The glass lift down to the station, and the glass roof over its stairs. */
export const POMPEU_LIFT = { x: 105.4, z: 170.2, half: 0.95, h: 3.3 } as const;
export const METRO_ROOF = { x0: 85.5, x1: 92.1, z0: 166.5, z1: 169.5, h: 3.05 } as const;
/** Young trees, lower and lighter than the planes, scattered over the beds. */
export const POMPEU_YOUNG: readonly Pt[] = [[68.6, 189.4], [72.8, 192.4], [89.6, 174.6], [97.4, 171.6], [113.4, 171.4], [123.6, 170.4], [105.2, 183.9], [138.6, 190], [151.6, 189.8], [71.5, 167.5], [74, 156.8], [90, 156.8], [98, 156.8], [106, 156.8]];
/** Long pale benches curving along the curbs of Carrer de la Creu, both sides: from x to x, and which side. */
export const CURB_BENCHES: readonly { x0: number; x1: number; side: 1 | -1 }[] = [
  { x0: 89, x1: 97, side: 1 }, { x0: 102.4, x1: 108.4, side: 1 }, { x0: 58, x1: 68, side: 1 }, { x0: 110, x1: 119, side: -1 }, { x0: 121, x1: 130, side: -1 },
];
/** Bicycle hoops and the city map beside the metro stairs. */
export const POMPEU_EXTRAS = { bikeHoops: [93.6, 94.55, 95.5, 96.45] as readonly number[], bikeHoopZ: 167.2, mapTotem: { x: 80.8, z: 167.4 } } as const;
/** Hedges: a line, and how high they are clipped. */
export const POMPEU_HEDGES: readonly { a: Pt; b: Pt; h: number }[] = [
  { a: [56.6, 192.8], b: [79.6, 192.8], h: 0.95 }, { a: [93.4, 192.9], b: [107.6, 192.9], h: 0.95 },
  { a: [60.4, 167.5], b: [64, 167.5], h: 0.8 }, { a: [66.4, 167.5], b: [70.2, 167.5], h: 0.8 }, { a: [73, 167.5], b: [79, 167.5], h: 0.8 },
  { a: [77.6, 176.6], b: [77.6, 177.8], h: 0.8 }, { a: [95, 169.3], b: [96, 169.3], h: 0.8 },
];

export function inPoly(p: readonly Pt[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, az] = p[i], [bx, bz] = p[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
export const inPompeuSand = (x: number, z: number): boolean => !onShip(x, z) && [POMPEU_PIT, WEST_SAND, EAST_SAND].some((p) => inPoly(p, x, z));

/** The walkers' rounds: across the square, up along the skylight, inland along the houses, and the avenue. */
export const POMPEU_PATHS: [number, number][][] = [
  [[83, 158.4], [83, 165.6], [86.6, 193.4], [87, 200.4]],
  [[85, 180.4], [88.6, 183.2], [92.4, 183.2], [113, 179], [125, 176.8], [130.8, 175.7], [133, 173.6], [147, 173.6]],
  [[57, 200.8], [127, 200.8], [159, 200.8]],
  [[46, 168], [46, 222]],
  [[55.4, 169.4], [73.6, 169.4], [82, 173.4]],
  // Along the sea side and on through the gate into Pep Ventura.
  [[72, 152.6], [112, 152.6], [168, 152.8], [177.6, 156], [188, 156.4]],
];

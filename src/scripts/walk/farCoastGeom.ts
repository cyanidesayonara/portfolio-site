/*
  The coast past the port, out to the three chimneys: after an aerial (ICGC). Carrer d'Eduard Maristany runs on
  beside the railway, past a roundabout, with a jetty and a second basin on the sea side; a road bridge climbs
  from a loop by the cove, crosses the street and the tracks, and winds down to Carrer de la Indústria; then
  blocks of flats behind a promenade and a park by the beach, empty ground, and the power station
  (xemeneiesGeom.ts). World coordinates, heights above the ground, and free of three.js so node --test can read them.
*/
import { STREET_HALF, offsetLine, smoothLine, type Pt } from './avenueGeom.ts';
import { XEM_SITE } from './xemeneiesGeom.ts';

export interface R4 { x0: number; x1: number; z0: number; z1: number }
const inR = (r: R4, x: number, z: number, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;

/** From the end of the port to the fence past the power station, up to the fence along the tracks. */
export const FAR = { x0: 548, x1: XEM_SITE.x1, z1: 3.6 } as const;
/** The ground by the street, out to the basins' edge. */
export const FAR_QUAY = -12.4;
/** The strip along the tracks that stays free for the T4, which is to be built along them (Santtu's note). */
export const FAR_T4 = { z0: -2.2, z1: 3.6 } as const;

// ---- The street and its roundabout -------------------------------------------------------
export const MARISTANY_Z = -6.3;
/** Where it goes off into the haze. */
export const FAR_HAZE = 1230;
export const COAST_ROUND = { x: 580, z: MARISTANY_Z, island: 3.1, r: 4.9, out: 7.2 } as const;
/** One lane of the street past the port, with its way round the island: toward Barcelona, or back. */
export function farLane(out: boolean, from: number, to: number): Pt[] {
  const C = COAST_ROUND, z = MARISTANY_Z + (out ? 1.2 : -1.2), round: Pt[] = [], s = out ? 1 : -1;
  for (let a = 150; a >= 30; a -= 15) round.push([C.x + s * Math.cos((a * Math.PI) / 180) * C.r, C.z + s * Math.sin((a * Math.PI) / 180) * C.r]);
  const pts: Pt[] = [[from, z]];
  if (Math.min(from, to) < C.x && Math.max(from, to) > C.x) pts.push([C.x - s * 9, z], ...round, [C.x + s * 9, z]);
  pts.push([to, z]);
  return smoothLine(pts, 1.6);
}
/** Round the island and back the way one came, for whoever comes from Barcelona. */
export const ROUND_BACK: readonly Pt[] = (() => {
  const C = COAST_ROUND, pts: Pt[] = [[C.x + 9, C.z - 1.2]];
  for (let a = -30; a >= -330; a -= 15) pts.push([C.x + Math.cos((a * Math.PI) / 180) * C.r, C.z + Math.sin((a * Math.PI) / 180) * C.r]);
  pts.push([C.x + 9, C.z + 1.2]);
  return smoothLine(pts, 1.6);
})();

// ---- The road bridge ---------------------------------------------------------------------
const arc = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): Pt[] => Array.from({ length: n + 1 }, (_, i): Pt => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
const PI = Math.PI;
/** How high its roadway is over the street and the tracks, half its roadway, and half of all of it with both pavements. */
export const LINK = { x: 631, h: 7.4, road: STREET_HALF, half: 4.5, foot: -46, top: 2, z1: 16.6, /** Open underneath from here to the end of the tracks. */ open0: -11.6, open1: 14.6 } as const;
/** The bridge from its foot by the cove, over, and round down to Carrer de la Indústria. */
export const BRIDGE_LINE: readonly Pt[] = [
  ...Array.from({ length: 32 }, (_, i): Pt => [LINK.x, LINK.foot + (i * (LINK.z1 - LINK.foot)) / 32]),
  ...arc(LINK.x + 9, LINK.z1, 9, PI, PI / 2, 10), [651, LINK.z1 + 9], ...arc(662, 35, 9.4, -PI / 2, PI / 2, 18), [652, 44.4],
];
/** The street from its foot round by the cove, back up to Carrer d'Eduard Maristany. */
export const LOOP = { x0: LINK.x, x1: 672, z: -52, r: 6 } as const;
export const LOOP_LINE: readonly Pt[] = [
  [LOOP.x0, LINK.foot], ...arc(LOOP.x0 + LOOP.r, LOOP.z + LOOP.r, LOOP.r, PI, 1.5 * PI, 8), ...arc(LOOP.x1 - LOOP.r, LOOP.z + LOOP.r, LOOP.r, -PI / 2, 0, 8), [LOOP.x1, MARISTANY_Z - 2.3],
];
/** Where the pavement crosses the street up from the cove. */
export const FAR_ZEBRA = -13.4;
const runs = (l: readonly Pt[]) => { const at = [0]; for (let i = 1; i < l.length; i++) at.push(at[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return at; };
const AT = runs(BRIDGE_LINE);
export const BRIDGE_LENGTH = AT[AT.length - 1];
/** Up a slope of even steepness that starts and ends gently: 0 to 1. */
const slope = (t: number) => { const e = 0.14, k = 1 / (1 - e), c = Math.max(0, Math.min(1, t)); return c < e ? (k * c * c) / (2 * e) : c > 1 - e ? 1 - (k * (1 - c) ** 2) / (2 * e) : k * (c - e / 2); };
/** The roadway's height `s` meters along from the foot by the cove. */
export function bridgeY(s: number): number {
  const up = LINK.top - LINK.foot, over = LINK.z1 - LINK.foot;
  return LINK.h * (s < up ? slope(s / up) : s < over ? 1 : slope((BRIDGE_LENGTH - s) / (BRIDGE_LENGTH - over)));
}
/** The nearest spot of the bridge's middle line: how far along it is, how far (x, z) is to the side, and the roadway's height there. */
export function onBridge(x: number, z: number): { s: number; d: number; y: number; px: number; pz: number } {
  let s = 0, d = Infinity, px = 0, pz = 0;
  for (let i = 0; i + 1 < BRIDGE_LINE.length; i++) {
    const [ax, az] = BRIDGE_LINE[i], [bx, bz] = BRIDGE_LINE[i + 1], l = AT[i + 1] - AT[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l))), qx = ax + (bx - ax) * t, qz = az + (bz - az) * t, e = Math.hypot(x - qx, z - qz);
    if (e < d) { d = e; s = AT[i] + l * t; px = qx; pz = qz; }
  }
  return { s, d, y: bridgeY(s), px, pz };
}
/** Is (x, z) on the bridge or its ramps, and how high is it there? Null beside it. */
export function bridgeAt(x: number, z: number, pad = 0): number | null {
  if (x < LINK.x - 6 || x > 678 || z < LINK.foot - 0.01 || z > 51) return null;
  const b = onBridge(x, z);
  return b.d <= LINK.half + pad ? b.y : null;
}
/** Is (x, z) under or over the part one can go under? */
export const underBridge = (x: number, z: number): boolean => Math.abs(x - LINK.x) <= LINK.half && z > LINK.open0 && z < LINK.open1;
/** How high a car is at (x, z): on the bridge, unless it drives along the street below it (`dz` is the way it faces). */
export function linkLift(x: number, z: number, dz = 1): number {
  if (underBridge(x, z) && z < 1 && Math.abs(dz) < 0.7) return 0;
  return bridgeAt(x, z, 0) ?? 0;
}
/** Its lanes, all the way from Carrer de la Indústria to Carrer d'Eduard Maristany, and back. */
const WHOLE: readonly Pt[] = [...[...BRIDGE_LINE].reverse(), ...LOOP_LINE.slice(1)];
export const LINK_DOWN: readonly Pt[] = offsetLine(WHOLE, STREET_HALF / 2);
export const LINK_UP: readonly Pt[] = offsetLine([...WHOLE].reverse(), STREET_HALF / 2);
const nearLine = (l: readonly Pt[], x: number, z: number) => Math.min(...l.slice(1).map(([bx, bz], i) => { const [ax, az] = l[i], q = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / q)); return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z); }));
/** Is (x, z) on one of these roadways, `pad` meters round it included? */
export const onFarRoad = (x: number, z: number, pad = 0): boolean => x > 546 && (
  (Math.abs(z - MARISTANY_Z) < 2.3 + pad) || (Math.hypot(x - COAST_ROUND.x, z - COAST_ROUND.z) < COAST_ROUND.out + pad && Math.hypot(x - COAST_ROUND.x, z - COAST_ROUND.z) > COAST_ROUND.island - pad)
  || nearLine(WHOLE, x, z) < STREET_HALF + pad);

// ---- The sea side ------------------------------------------------------------------------
/** The jetty between the two basins: two rows of low houses with a lane under trees between them. */
export const JETTY = { x0: 554, x1: 572, z0: -84, z1: FAR_QUAY } as const;
export const JETTY_ROWS: readonly (R4 & { face: 1 | -1 })[] = [-20, -34.4, -48.8, -63.2].flatMap((z) => [
  { x0: 556.6, x1: 560.4, z0: z - 12.6, z1: z, face: 1 as const }, { x0: 565.6, x1: 569.4, z0: z - 12.6, z1: z, face: -1 as const },
]);
export const JETTY_LANE = 563;
/** The second basin's yard, its hall, and the pier that closes it. */
export const YARD2 = { x0: 588, x1: 626, z0: -40, z1: FAR_QUAY } as const;
export const YARD2_HALL = { x0: 594, x1: 620, z0: -26.5, z1: -14.6, h: 7.4 } as const;
export const PIER2 = { x0: 620, x1: 626, z0: -96, z1: -40 } as const;
export const PONTOON2 = { x0: 603.4, x1: 606, z0: -74, z1: -40 } as const;
/** The white house with a tower, inside the bridge's loop. */
export const TOWER_HOUSE = { x0: 640, x1: 665, z0: -43, z1: -15, wing: 8, h: 7.2, tower: { x: 645.5, z: -37.4, half: 2.6, h: 15 } } as const;
/** Rocks either side of the cove. */
export const GROYNE = { x0: 679.6, x1: 685, z0: -104, z1: -62 } as const;

const ease = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };
/** Where the paved ground ends toward the sea past the second basin, and where the water begins. */
export const landEdge = (x: number): number => (x < 682 ? -58 : -64 - 20 * ease((x - 802) / 26));
export const shoreLine = (x: number): number => (x < 682 ? -74 : -79 - 19 * ease((x - 802) / 26));
export const PROMENADE = { x0: 682, x1: XEM_SITE.x0, z0: -52.6, z1: -46.4 } as const;
/** Ground height on the coast below `landEdge`: a step down to the sand, then a slope into the water. Before x 682, where the edge moves out, one beach runs into the next, as the sand is drawn there (farPort.ts). */
export function beachY(x: number, z: number, ground: number, water: number): number {
  if (x <= COVE_END.x0 || x >= COVE_END.x1) return beachAt(x, z, ground, water);
  const t = (x - COVE_END.x0) / (COVE_END.x1 - COVE_END.x0);
  return beachAt(COVE_END.x0, z, ground, water) * (1 - t) + beachAt(COVE_END.x1, z, ground, water) * t;
}
/** The last column of the cove's sand, 7 m wide: an eighth of the way from the yard to x 682. */
export const COVE_END = { x0: 675, x1: 682 } as const;
function beachAt(x: number, z: number, ground: number, water: number): number {
  const d = landEdge(x) - z, w = landEdge(x) - shoreLine(x);
  if (d <= 0) return ground;
  const sand = ground - 0.3 * Math.min(1, d / 1.4);
  return d < 1.4 ? sand : d < w ? ground - 0.3 - ((ground - 0.3 - water) * (d - 1.4)) / (w - 1.4) : water - (d - w) * 0.1;
}

/** Four blocks of flats round courts that open toward the sea, with streets between them. */
export const COURTS: readonly R4[] = [683.6, 710.2, 736.8, 763.4].map((x) => ({ x0: x, x1: x + 21, z0: -44.6, z1: -14.4 }));
export const COURT_BAR = 8.4, COURT_WING = 6.6;
/** The eucalyptus strip, and the empty lot before the power station's fence. */
export const GUM_STRIP = { x0: 786.4, x1: 796, z0: -44.6, z1: -11.4 } as const;
export const LOT = { x0: 796, x1: XEM_SITE.x0, z0: -45.4, z1: -11.4 } as const;

/** Lamps over the pavement by the street, and along the jetty and the promenade. */
export const FAR_LAMPS: readonly (readonly [number, number])[] = [
  ...[556, 596, 616, 646, 662, 682, 707.4, 734, 760.6, 787, 809, 828].map((x) => [x, -10.6] as const),
  ...[-26, -47.6, -62, -79].map((z) => [JETTY_LANE, z] as const),
  ...[646, 660, 692, 714, 736, 758, 780, 802, 823].map((x) => [x, x < 680 ? -56.9 : -53.4] as const),
];
/** Trees: planes along the pavement, tamarisks on the jetty and in the park, eucalyptus on their strip. */
export const JETTY_TREES: readonly number[] = [-22.4, -30, -36.8, -43.6, -51.2, -58, -65.6, -72.6];
export const PARK_TREES: readonly (readonly [number, number])[] = Array.from({ length: 26 }, (_, i) => [689 + i * 4.6 + ((i * 7) % 5) * 0.5, -56.4 - ((i * 13) % 7) * 0.95] as const).filter(([x]) => x < 808);
export const GUM_TREES: readonly (readonly [number, number])[] = Array.from({ length: 11 }, (_, i) => [788.6 + (i % 2) * 4.6, -14 - i * 2.8] as const);
export const FAR_DRINK = { x: 720, z: -54.2 } as const, FAR_BOWL = { x: 702, z: -53.9 } as const;

/** Where people stroll: along the street, down the jetty and back, along the promenade, by the sea, and through the hall. */
export const FAR_PATHS: readonly [number, number][][] = [
  [[520, -11.2], [552, -9.8], [579, -14.9 + 5.2], [600, -9.6], [636, -9.8], [666, -9.7]],
  [[563, -14], [562.2, -40], [562.3, -70], [564.4, -78], [564, -50], [564, -16]],
  [[679, -9.7], [730, -9.6], [780, -9.7], [822, -9.6], [870, -9.5]],
  [[686, -49.4], [730, -50.2], [780, -49.6], [826, -49.6], [833, -50]],
  [[808, -48.6], [770, -48.8], [720, -48.6], [688, -48.8]],
  [[832, -57.6], [860, -52], [883, -51.4], [906, -51.4], [928, -57.6], [933, -62], [932, -72], [883, -78], [836, -76], [832, -64]],
  [[883, -9.4], [883, -16], [883, -30], [866.6, -44], [849, -46], [833, -46], [833, -30]],
  [[552, 47.8], [590, 47.9], [625, 47.6]], [[640, 41], [600, 40.8], [554, 41]],
];

// ---- Where one can walk ------------------------------------------------------------------
const M = 0.4;
const OPEN: readonly R4[] = [
  { x0: 547, x1: FAR.x1 - M, z0: FAR_QUAY + M, z1: FAR.z1 - M },
  { x0: JETTY.x0 + M, x1: JETTY.x1 - M, z0: JETTY.z0 + M, z1: FAR_QUAY + 1 },
  { x0: YARD2.x0 + M, x1: YARD2.x1 + 1, z0: YARD2.z0 + M, z1: FAR_QUAY + 1 },
  { x0: PIER2.x0 + M, x1: PIER2.x1 - M, z0: PIER2.z0 + M, z1: PIER2.z1 + 1 },
  { x0: PONTOON2.x0 + 0.25, x1: PONTOON2.x1 - 0.25, z0: PONTOON2.z0 + 0.25, z1: PONTOON2.z1 + 1 },
  { x0: YARD2.x1, x1: FAR.x1 - M, z0: -104, z1: FAR_QUAY + 1 },
];
/** Carrer de la Indústria between Gorg and the foot of the bridge. */
export const FAR_INDUSTRIA = { x0: 547, x1: 654, z0: 39.2, z1: 49.6 } as const;
/** Is this out past the port, or past Gorg's end of Carrer de la Indústria? `y` is how high the feet are above the ground. */
export const inFarCoast = (x: number, z: number, y = 0): boolean => (z < 4 || (y > 1.2 && x > 625 && z < 14) ? x > FAR.x0 - 0.4 && z > -106 && (z > -93 || x > 610) : z < 66 && (x > 549 || (x > FAR.x0 - 0.6 && z > FAR_INDUSTRIA.z0 && z < FAR_INDUSTRIA.z1)));
/** The nearest spot a walker can stand on. */
export function clampFarCoast(x: number, z: number, y = 0): { x: number; z: number } {
  const b = onBridge(x, z), up = z > 4 || (y > 1.2 && b.d < LINK.half + 1);
  if (up) {
    const I = FAR_INDUSTRIA, ix = Math.max(I.x0, Math.min(I.x1, x)), iz = Math.max(I.z0 + M, Math.min(I.z1 - M, z)), e = Math.hypot(ix - x, iz - z), wide = LINK.half - M, over = Math.max(0, b.d - wide);
    if (z > 4 && y < 1.2 && e <= over) return { x: ix, z: iz };
    if (!over) return { x, z };
    return { x: b.px + ((x - b.px) * wide) / b.d, z: b.pz + ((z - b.pz) * wide) / b.d };
  }
  let best = { x, z }, d = Infinity;
  for (const o of OPEN) {
    const cx = Math.max(o.x0, Math.min(o.x1, x)), cz = Math.max(o.z0 === -104 ? shoreLine(cx) - 5 : o.z0, Math.min(o.z1, z)), e = (cx - x) ** 2 + (cz - z) ** 2;
    if (e < d) { d = e; best = { x: cx, z: cz }; }
  }
  return best;
}
/** What the ground is out here, `y` being how high the feet are: null in the water. */
export function farGround(x: number, z: number, y: number, ground: number, water: number): { y: number; kind: 'paving' | 'sand' | 'deck' | 'water' } {
  const b = bridgeAt(x, z);
  if (b !== null && (!underBridge(x, z) || y > ground + b - 1.6)) return { y: ground + b, kind: 'paving' };
  if (z >= FAR_QUAY || inR(JETTY, x, z) || inR(YARD2, x, z) || inR(PIER2, x, z)) return { y: ground, kind: 'paving' };
  if (inR(PONTOON2, x, z)) return { y: water + 1.1 + (z > PONTOON2.z1 - 6 ? ((z - PONTOON2.z1 + 6) / 6) * (ground - water - 1.1) : 0), kind: 'deck' };
  if (x < YARD2.x1) return { y: water - 2, kind: 'water' };
  if (inR(LOT, x, z) || (x > XEM_SITE.x0 + 1 && z > XEM_SITE.z0 && z < -70)) return { y: ground, kind: 'sand' };
  const h = beachY(x, z, ground, water);
  return { y: h, kind: z >= landEdge(x) ? 'paving' : h > water ? 'sand' : 'water' };
}

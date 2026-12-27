/*
  Where the lower end of Avinguda d'en Martí Pujol goes, after the ICGC aerial, OpenStreetMap and
  walking videos: its road runs on under the lower street, La Rambla (where there is a hole to look down
  through) and the tracks, comes out by the beach, bends toward Barcelona as it climbs, and joins
  Carrer d'Eduard Maristany. A raised walk goes along its inner side all the way. Heights here are
  over the ground. Free of three.js so node --test can read it.
*/
import { offsetLine, type Pt } from './avenueGeom.ts';
import { CUT, cutDrop } from './pujolGeom.ts';

/** The middle of the two lanes, half their width, and the raised walk beside them (on the right going down). */
export const SEA_ROAD = { x: CUT.x0 + CUT.half, half: CUT.half, walk: CUT.walk, curb: 0.13, wall: 0.25 } as const;
/** From where the walls stand, seen from the middle of the lanes: left and right of somebody going down. */
export const SIDES = { left: -SEA_ROAD.half, right: SEA_ROAD.half + SEA_ROAD.walk } as const;
/** Under cover from the avenue's deck to `sea`, but for the hole in La Rambla. */
export const COVER = { town: CUT.z0, sea: -0.2, hole0: 14.7, hole1: 20.3, ceiling: -0.55 } as const;
/** The bend: its middle and radius; then the way over to Carrer d'Eduard Maristany, whose middle is at `z`. */
export const BEND = { x: SEA_ROAD.x + 6, r: 6, toX: 84, z: 0.625, end: 86 } as const;
/** The climb to street level: from under the tracks to where it is level again. */
const RISE = { z: 7, x: 70 } as const;

/** The middle of the lanes from the deck's edge by the beach on. */
export const BEACH_LINE: readonly Pt[] = (() => {
  const p: Pt[] = [], low = COVER.sea - BEND.r;
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * (Math.PI / 2); p.push([BEND.x - Math.cos(a) * BEND.r, COVER.sea - Math.sin(a) * BEND.r]); }
  const n = 60;
  for (let i = 1; i <= n; i++) { const t = i / n; p.push([BEND.x + (BEND.toX - BEND.x) * t, low + (BEND.z - low) * t * t * (3 - 2 * t)]); }
  p.push([BEND.end, BEND.z]);
  return p;
})();
const AT: number[] = [0];
for (let i = 1; i < BEACH_LINE.length; i++) AT.push(AT[i - 1] + Math.hypot(BEACH_LINE[i][0] - BEACH_LINE[i - 1][0], BEACH_LINE[i][1] - BEACH_LINE[i - 1][1]));
const RISE_LEN = RISE.z - COVER.sea + AT[BEACH_LINE.findIndex(([x]) => x >= RISE.x)];

/** Smoothly from 0 to 1, level at both ends and a steady slope between. */
const ease = (t: number, r = 0.14) => { const k = 2 * r * (1 - r); return t <= 0 ? 0 : t >= 1 ? 1 : t < r ? (t * t) / k : t > 1 - r ? 1 - ((1 - t) ** 2) / k : (t - r / 2) / (1 - r); };
/** How far down the road is `s` meters past the deck's edge by the beach (before it: less than 0). */
const beachDrop = (s: number) => CUT.depth * (1 - ease((s + RISE.z - COVER.sea) / RISE_LEN));

export interface RoadSpot {
  /** Meters to the right of the middle of the lanes, for somebody going down to the sea. */
  lat: number;
  /** How far below the ground the road is. */
  drop: number;
  /** Street, Rambla or tracks run over it. */
  covered: boolean;
  /** Meters along the road from the deck's edge by the beach; less than 0 before it. */
  s: number;
}
/** Where (x, z) lies along the road and to which side of its middle, however far off. */
function project(x: number, z: number): { s: number; lat: number } {
  if (z >= COVER.sea && x < BEND.x) return { s: COVER.sea - z, lat: x - SEA_ROAD.x };
  let best = Infinity, lat = 0, s = 0;
  for (let i = 0; i + 1 < BEACH_LINE.length; i++) {
    const [ax, az] = BEACH_LINE[i], [bx, bz] = BEACH_LINE[i + 1], ux = bx - ax, uz = bz - az, l = ux * ux + uz * uz;
    const t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / l)), dx = x - ax - ux * t, dz = z - az - uz * t, d = dx * dx + dz * dz;
    if (d < best) { best = d; s = AT[i] + Math.sqrt(l) * t; lat = Math.sign(ux * dz - uz * dx) * Math.sqrt(d); }
  }
  return { s, lat };
}
/** The road under or at (x, z), as far as `pad` meters into its walls; undefined where there is none. */
export function roadAt(x: number, z: number, pad = 0): RoadSpot | undefined {
  if (z > CUT.z1 || z < -11 || x < CUT.x0 - 1 || x > BEND.end || (z > 5 && x > CUT.x1 + 1)) return undefined;
  const { s, lat } = project(x, z);
  if (lat < SIDES.left - pad || lat > SIDES.right + pad) return undefined;
  return { s, lat, drop: s < 0 && z > CUT.z0 ? cutDrop(z) : beachDrop(s), covered: s < 0 && z < COVER.town && (z < COVER.hole0 || z > COVER.hole1) };
}
export const roadDrop = (x: number, z: number) => roadAt(x, z)?.drop ?? 0;

/** Anybody higher than this over the ground is up on the street, not under it. */
const OVER = -0.7;
/** From here on there is a wall beside the road; nearer the top the pavement just slopes into it. */
export const WALLED = 0.4;
const isDown = (r: RoadSpot, y: number) => y < (r.covered ? OVER : -r.drop / 2);

/** What somebody at (x, z), feet at `y`, stands on down there, or undefined if they are not over the road or are up above it. */
export function roadFloor(x: number, z: number, y: number): number | undefined {
  const r = roadAt(x, z, y < OVER ? 0.6 : 0);
  if (!r || r.drop < 0.001 || (r.covered && y > OVER)) return undefined;
  return -r.drop + (r.lat > SEA_ROAD.half ? SEA_ROAD.curb * Math.min(1, r.drop / 0.3) : 0);
}
/** Is somebody at (x, z, y) down in the cut or the tunnel? */
export function inRoad(x: number, z: number, y: number): RoadSpot | undefined {
  const r = y < -0.35 ? roadAt(x, z, 0.6) : undefined;
  return r && isDown(r, y) ? r : undefined;
}

const PAD = 0.35;
/** Keep whoever is down there between the walls and whoever is up on the street out of the hole; undefined where neither matters. */
export function clampRoad(x: number, z: number, y: number): { x: number; z: number; down: boolean } | undefined {
  const r = roadAt(x, z, 0.6);
  if (!r || r.drop < WALLED) return undefined;
  if (isDown(r, y)) {
    const lat = Math.min(SIDES.right - PAD, Math.max(SIDES.left + PAD, r.lat));
    return lat === r.lat ? { x, z, down: true } : { ...across(x, z, lat), down: true };
  }
  if (r.covered || r.lat < SIDES.left || r.lat > SIDES.right) return undefined;
  // Fell over the rail: back up by the nearest side.
  const out = r.lat - SIDES.left < SIDES.right - r.lat ? SIDES.left - 0.6 : SIDES.right + 0.6;
  const ends = z > COVER.town ? [COVER.town - 0.5] : z > COVER.sea ? [COVER.hole0 - 0.4, COVER.hole1 + 0.5] : [COVER.sea + 0.5];
  const end = ends.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a));
  return Math.abs(end - z) < Math.abs(out - r.lat) && x < SEA_ROAD.x + SIDES.right ? { x, z: end, down: false } : { ...across(x, z, out), down: false };
}
/** Straight across the road from (x, z): `to` meters to the right of its middle. */
const across = (x: number, z: number, to: number) => { const p = roadSpot(project(x, z).s, to); return { x: p.x, z: p.z }; };
/** A place for a camera at (x, z) that looks at somebody `at` meters along the road: moved in between the walls, clear of them, and to the outside of the bend, where it can see round it. */
export function betweenWalls(x: number, z: number, at: number): { x: number; z: number } {
  const p = project(x, z), s = Math.min(at + 4.8, Math.max(at - 4.8, p.s)), bend = Math.min(1, Math.max(0, Math.min(at + 3, 17 - at) / 3));
  return roadSpot(s, Math.min(SIDES.right - 0.9 - bend * 4, Math.max(SIDES.left + 0.9, p.lat)));
}
/** The spot `s` meters along the road and `lat` to the right of its middle, and which way it runs there. */
export function roadSpot(s: number, lat: number): { x: number; z: number; dir: number } {
  if (s <= 0) return { x: SEA_ROAD.x + lat, z: COVER.sea - s, dir: -Math.PI / 2 };
  let i = 0;
  while (i + 2 < AT.length && AT[i + 1] < s) i++;
  const [ax, az] = BEACH_LINE[i], [bx, bz] = BEACH_LINE[i + 1], l = AT[i + 1] - AT[i], t = Math.min(1, (s - AT[i]) / l), ux = (bx - ax) / l, uz = (bz - az) / l;
  return { x: ax + ux * l * t - uz * lat, z: az + uz * l * t + ux * lat, dir: Math.atan2(uz, ux) };
}
/** How far the camera should follow the road, for somebody down in it: 0 out on the avenue's ramp, 1 under cover and round the bend, 0 again near the top. */
export const roadCamera = (r: RoadSpot) => Math.min(1, Math.max(0, r.s < 0 ? (COVER.town + 2.5 - (COVER.sea - r.s)) / 3.5 : (r.drop - 0.6) / 0.6));
/** Any part of this rectangle over the covered stretches? What stands there is up on the street. */
export const overRoad = (x0: number, x1: number, z0: number, z1: number) =>
  x1 > CUT.x0 - 0.7 && x0 < CUT.x1 + 0.7 && z1 > COVER.sea - 0.05 && z0 < COVER.town + 0.4;

/** The line `lat` meters to the right of the middle, from the deck's edge by the beach to where the road is `drop` deep. */
export function besideRoad(lat: number, drop: number): Pt[] {
  const n = BEACH_LINE.findIndex((_, i) => beachDrop(AT[i]) <= drop);
  const l = offsetLine(BEACH_LINE, lat).slice(0, n + 1);
  l[0] = [l[0][0], COVER.sea];
  return l;
}
/** The promenade is not paved from here to there: the hole's own paving goes round it (seaRoad.ts). */
export const BEACH_BAY = { x0: 43.6, x1: 76, z0: -10, z1: 4 } as const;
/** Where La Rambla has a hole, walls included. */
export const RAMBLA_HOLE = { x0: CUT.x0 - SEA_ROAD.wall, x1: CUT.x1 + SEA_ROAD.wall, z0: COVER.hole0, z1: COVER.hole1 } as const;

// ---- By the beach ------------------------------------------------------------------------
const zebraZ = BEACH_LINE.reduce((a, b) => (Math.abs(b[0] - 73) < Math.abs(a[0] - 73) ? b : a));
/** The zebra where the road comes up. */
export const BEACH_ZEBRA = { x: zebraZ[0], z: zebraZ[1], turn: 0.24 } as const;
/** The car park at the start of Carrer d'Eduard Maristany, where the traffic turns round: its asphalt, and the island the parked cars stand on. */
export const CAR_PARK = { x0: 86.6, x1: 117.5, z0: -10.3, z1: -1.8 } as const;
/** The far part of the car park, which the traffic leaves alone: a row of cars facing the sea, and small trees along the street. */
export const PARKED_ROW: readonly Pt[] = [102.4, 104.6, 106.8, 111.2, 113.4].map((x) => [x, -7.6]);
export const CAR_PARK_TREES: readonly Pt[] = [[101.6, -3.1], [106.4, -3], [111.2, -3.1], [116, -3]];
export const PARKED_BY_BEACH: readonly Pt[] = [[90.3, -4.4], [92.4, -4.4], [94.5, -4.4]];
/** Wooden posts along the open sides of the road, where there is no wall any more. */
export const BEACH_POSTS: readonly Pt[] = [
  ...offsetLine(BEACH_LINE, SIDES.left - 0.35).filter(([x], i) => x > 68.4 && x < 84 && i % 4 === 0),
  ...offsetLine(BEACH_LINE, SIDES.right + 0.35).filter(([x, z], i) => x > 68 && z < 3.4 && i % 4 === 1),
].filter(([x]) => Math.abs(x - BEACH_ZEBRA.x) > 1.9);
/**
 * The garden round the bend, open to the beach: sandy ground with small trees and benches, and a dark paved
 * path along its Montgat side and along the sand (ICGC aerial). `x0`..`x1` by `z0`..`z1`, the path not included.
 */
export const BEACH_GARDEN = { x0: 43.4, x1: 85.4, z0: -17.9, z1: -9.9, path: 2.1 } as const;
export const GARDEN_TREES: readonly Pt[] = [[46.6, -14.9], [52.6, -12.1], [57.2, -16.2], [66.8, -12.6], [71.2, -16.4], [76.4, -13], [81.6, -15.8], [82.6, -11.4]];
/** Its benches: x, z, turn. */
export const GARDEN_BENCHES: readonly (readonly [number, number, number])[] = [[50.6, -16.4, Math.PI], [61.6, -12.4, 0], [73.6, -12, 0], [77.6, -16.7, Math.PI]];
/** Palms on the triangle inside the bend. */
export const BEND_PALMS: readonly Pt[] = [[57.4, -0.2], [63.6, 0.9]];

/** What the traffic drives, from the avenue's ramp down to where Carrer d'Eduard Maristany starts, and back up. */
const LANES: Pt[] = [[SEA_ROAD.x, CUT.z1 - 1], [SEA_ROAD.x, COVER.sea + 0.4], ...BEACH_LINE], LANE_OFF = 1.35;
export const SEA_DOWN: readonly Pt[] = offsetLine(LANES, LANE_OFF), SEA_UP: readonly Pt[] = offsetLine([...LANES].reverse(), LANE_OFF);
/** The same with a turn round the car park between. */
export const SEA_LANE: readonly Pt[] = [
  ...SEA_DOWN,
  [92.4, BEND.z + LANE_OFF], [97.2, -0.8], [97.4, -6.8], [95, -8.8], [89.6, -9.1], [87.6, -7.4], [87.6, -2.6], [86.6, BEND.z - LANE_OFF],
  ...SEA_UP,
];

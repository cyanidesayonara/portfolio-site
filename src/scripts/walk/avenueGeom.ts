/*
  Avinguda d'Alfons XIII, the four-lane street before the Palau d'Esports, and the roundabout at the
  Palau's corner. It has three arms: both ways along the avenue, and Carrer d'Antoni Bori up past the
  Palau to Màgica. That street goes on toward the sea from the avenue, a little to one side of the
  roundabout, and runs down beside Rambla del Gorg. In town the roundabout is on Avinguda del Marquès
  de Mont-roig, a street nearer the sea; the walk folds the two avenues into one.

  Free of three.js so tests and the traffic (rondaLogic.ts) can use it. Everything but AVENUE_Z and
  AVENUE_X0/X1 is in Ronda's local frame, like rondaGeom.ts (`streetWorld` gives the world's).
*/
import { RONDA_DX, RONDA_DZ } from './marinaOffset.ts';

export type Pt = readonly [number, number];
type Rect = { x0: number; x1: number; z0: number; z1: number };

/** The middle of the avenue in the world, and how far each curb is from it. */
export const AVENUE_Z = 228, AVENUE_HALF = 7.4;
/** Between the houses on either side, toward Montgat. */
export const AVENUE_WIDTH = 22;
/** World x where the avenue starts behind Dalt de la Vila, and where it goes into the haze past Sant Adrià. */
export const AVENUE_X0 = 48, AVENUE_X1 = 520;

/** The avenue in the local frame. */
export const ROAD = { x0: -220, x1: -104, z: 140, z0: 140 - AVENUE_HALF, z1: 140 + AVENUE_HALF } as const;
/** `r` out to the curb, `island` to the planted middle, `walk` to the edge of the pavement round it, `drive` where cars go round. */
export const ROUNDABOUT = { x: -176, z: 140, r: 12.4, island: 5.4, walk: 13.8, drive: 9.6 } as const;

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const toC = (p: Pt) => Math.hypot(p[0] - ROUNDABOUT.x, p[1] - ROUNDABOUT.z);

/** A line through `pts`, a point every `step`, its corners rounded over about `round` meters. */
export function smoothLine(pts: readonly Pt[], round: number, step = 0.5): Pt[] {
  const raw: Pt[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(dist(a, b) / step));
    for (let k = 0; k < n; k++) raw.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  raw.push(pts[pts.length - 1]);
  const w = Math.round(round / step);
  return raw.map((_, i) => {
    const k = Math.min(w, i, raw.length - 1 - i);
    let x = 0, z = 0;
    for (let j = i - k; j <= i + k; j++) { x += raw[j][0]; z += raw[j][1]; }
    return [x / (2 * k + 1), z / (2 * k + 1)] as Pt;
  });
}
/** The line `off` meters to the right of `line`, as it runs. */
export function offsetLine(line: readonly Pt[], off: number): Pt[] {
  return line.map(([x, z], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = dist(a, b) || 1;
    return [x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off] as Pt;
  });
}

export type ArmId = 'montgat' | 'barcelona' | 'magica' | 'sea';
/** Half the width of the two smaller streets' roadway. */
export const STREET_HALF = 2.9;
const C: Pt = [ROUNDABOUT.x, ROUNDABOUT.z];
/** The middle of each street, from the roundabout (`sea`: from the avenue) out to where it is lost in the haze. */
export const ARM_LINES: Readonly<Record<ArmId, readonly Pt[]>> = {
  montgat: smoothLine([C, [-330, 140]], 0),
  barcelona: smoothLine([C, [10, 140]], 0),
  magica: smoothLine([C, [-176, 197.9], [10, 197.9]], 5),
  sea: smoothLine([[-156, 140], [-156, 123], [-142.5, 110], [-142.5, 24.7], [10, 24.7]], 5),
};
/** How far the lanes are from the middle of their arm. */
const LANE_OFFS: Readonly<Record<ArmId, readonly number[]>> = { montgat: [1.6, 4.8], barcelona: [1.6, 4.8], magica: [1.45], sea: [1.45] };

/** The zebra before the Palau's steps, where most of what happens here happens: pavement to pavement. */
export const CROSSING = { x0: -199, x1: -191, z0: 132, z1: 148 } as const;
/** All the zebra crossings; the first is CROSSING. `along` is the axis the traffic runs on there. */
export const CROSSINGS: readonly (Rect & { along: 'x' | 'z' })[] = [
  { ...CROSSING, along: 'x' },
  { x0: -148, x1: -143, z0: 132, z1: 148, along: 'x' },
  { x0: -179.5, x1: -172.5, z0: 155.6, z1: 159.1, along: 'z' },
  { x0: -159.5, x1: -152.5, z0: 124.9, z1: 128.4, along: 'z' },
];

/** Is (x, z) on the avenue's roadway or the roundabout? */
export const onRoad = (x: number, z: number) => (z > ROAD.z0 && z < ROAD.z1) || toC([x, z]) < ROUNDABOUT.r;
/** Where the two smaller streets open out: from `half` meters each side at z0 to their own width at z1. */
export const FLARES = [{ x: -176, z0: 150.6, z1: 155.4, half: 4.6 }, { x: -156, z0: 132.6, z1: 128.8, half: 4.6 }] as const;
const onFlare = (x: number, z: number, pad: number) => FLARES.some((f) => {
  const t = (z - f.z0) / (f.z1 - f.z0);
  return t > 0 && t < 1 && Math.abs(x - f.x) < f.half + pad + (STREET_HALF - f.half) * t;
});

/** Is (x, z) on any roadway, `pad` meters round it included? */
export const onStreet = (x: number, z: number, pad = 0) => (z > ROAD.z0 - pad && z < ROAD.z1 + pad) || toC([x, z]) < ROUNDABOUT.r + pad || onFlare(x, z, pad)
  || (['magica', 'sea'] as const).some((id) => ARM_LINES[id].some(([a, b]) => Math.hypot(x - a, z - b) < STREET_HALF + pad));
/** A local line in the world's frame. */
export const streetWorld = (line: readonly Pt[]): Pt[] => line.map(([x, z]) => [x + RONDA_DX, z + RONDA_DZ] as Pt);

export interface Route {
  from: ArmId;
  to: ArmId;
  /** A point every half meter or so, and how far along each is. */
  pts: Pt[];
  at: number[];
  length: number;
  /** Where a car waits for a gap in the roundabout, and where it is out of it again (both 0 if it never gets there). */
  enter: number;
  leave: number;
  /** Where a car up from the sea waits to turn onto the avenue. */
  join: number;
  /** The zebras on the way: which, and where they start and end. */
  crossings: { i: number; s0: number; s1: number }[];
  bus: boolean;
}

const angle = (p: Pt) => Math.atan2(p[1] - ROUNDABOUT.z, p[0] - ROUNDABOUT.x);
const TAU = Math.PI * 2;
/** How far round from `a` a car has to go to reach `b` (its angle falls as it drives). */
export const roundTo = (a: number, b: number) => (((a - b) % TAU) + TAU) % TAU;

const lane = (id: ArmId, i: number, out: boolean) => { const l = offsetLine(ARM_LINES[id], LANE_OFFS[id][i] * (out ? 1 : -1)); return out ? l : l.reverse(); };

function finish(from: ArmId, to: ArmId, pts: Pt[], bus = false): Route {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + dist(pts[i - 1], pts[i]));
  const inRing = pts.map((p) => toC(p) < ROUNDABOUT.r + 0.9), first = inRing.indexOf(true);
  // On the avenue cars wait a little farther back, out of the way of a bus turning in from the next lane.
  const wait = from === 'magica' ? first : pts.findIndex((p) => toC(p) < ROUNDABOUT.r + 3.4);
  const crossings = CROSSINGS.flatMap((r, i) => {
    const on = pts.flatMap(([x, z], k) => (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 ? [k] : []));
    return on.length ? [{ i, s0: at[on[0]], s1: at[on[on.length - 1]] }] : [];
  });
  return {
    from, to, pts, at, length: at[at.length - 1], crossings, bus,
    enter: first < 0 ? 0 : at[wait], leave: first < 0 ? 0 : at[inRing.lastIndexOf(true)],
    join: from === 'sea' ? at[pts.findIndex((p) => p[1] > ROAD.z0 - 0.6)] : 0,
  };
}
/** In by one arm, round the island and out by another. Cars up from the sea come in by Barcelona's. */
function round(from: ArmId, inLane: number, to: ArmId, outLane: number, bus = false): Route {
  const arm = from === 'sea' ? 'barcelona' : from;
  const inbound = from === 'sea' ? [...lane('sea', 0, false).filter((p) => p[1] < 129.5), [-157.4, 133.4] as Pt] : lane(from, inLane, false).filter((p) => toC(p) > 15.5);
  const outbound = lane(to, outLane, true).filter((p) => toC(p) > 15.5);
  const a0 = angle(ARM_LINES[arm][30]), sweep = roundTo(a0, angle(ARM_LINES[to][30])) || TAU, ease = 0.4;
  const ring: Pt[] = [];
  for (let t = ease; t <= sweep - ease + 1e-6; t += 0.05) ring.push([C[0] + Math.cos(a0 - t) * ROUNDABOUT.drive, C[1] + Math.sin(a0 - t) * ROUNDABOUT.drive]);
  // Only the join with the roundabout is rounded, so far-off lanes stay exactly where they are drawn.
  const near = smoothLine([inbound[inbound.length - 1], ...ring, outbound[0]], 2.5);
  return finish(from, to, [...inbound.slice(0, -1), ...near, ...outbound.slice(1)], bus);
}
/** Off the avenue toward the sea, before the roundabout. */
function turnOff(): Route {
  const a = lane('barcelona', 1, false).filter((p) => p[0] > -148), b = lane('sea', 0, true).filter((p) => p[1] < 127);
  return finish('barcelona', 'sea', [...a.slice(0, -1), ...smoothLine([a[a.length - 1], [b[0][0], ROAD.z - LANE_OFFS.barcelona[1]], b[0]], 2.5), ...b.slice(1)]);
}

/** Every way through, keeping right: the outer lane turns right, the inner one left, and both go straight on. */
export const ROUTES: readonly Route[] = [
  round('montgat', 1, 'barcelona', 1, true), round('barcelona', 1, 'montgat', 1, true),
  round('montgat', 0, 'barcelona', 0), round('barcelona', 0, 'montgat', 0),
  round('montgat', 1, 'magica', 0), round('barcelona', 0, 'magica', 0),
  round('magica', 0, 'barcelona', 1), round('magica', 0, 'montgat', 0),
  turnOff(), round('sea', 0, 'montgat', 1), round('sea', 0, 'magica', 0), round('sea', 0, 'barcelona', 0),
];

/** Where a car is `s` meters along its route, and which way it faces. */
export function routeAt(r: Route, s: number): { x: number; z: number; dx: number; dz: number } {
  let lo = 0, hi = r.at.length - 1;
  const q = Math.max(0, Math.min(r.length, s));
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.at[m] <= q) lo = m; else hi = m; }
  const [a, b] = [r.pts[lo], r.pts[hi]], l = r.at[hi] - r.at[lo] || 1, t = (q - r.at[lo]) / l;
  const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, over = s - q;
  return { x: a[0] + (b[0] - a[0]) * t + dx * over, z: a[1] + (b[1] - a[1]) * t + dz * over, dx, dz };
}

/*
  Avinguda del Marquès de Mont-roig, the four-lane street that Avinguda d'Alfons XIII becomes by Pep
  Ventura, and the roundabout at Plaça del President Tarradellas. It has three arms: both ways along the
  avenue, and Carrer de Pau Claris up past the Palau to Màgica. Carrer d'Antoni Bori goes on toward the sea
  from the avenue, past the tram stop, and runs down beside Rambla del Gorg.

  Free of three.js so tests and the traffic (townRoadsGeom.ts) can use it. Everything but AVENUE_Z and
  AVENUE_X0/X1 is in the avenue's local frame, RONDA_DX and AVENUE_DZ from the world's (`streetWorld`).
*/
import { AVENUE_DZ, RONDA_DX } from './marinaOffset.ts';

export type Pt = readonly [number, number];
type Rect = { x0: number; x1: number; z0: number; z1: number };

/** The middle of the avenue in the world, and how far each curb is from it. */
export const AVENUE_Z = 228, AVENUE_HALF = 7.4;
/** Between the houses on either side, toward Montgat. */
export const AVENUE_WIDTH = 22;
/** World x where the avenue starts behind Dalt de la Vila, and where it goes into the haze past Sant Adrià. */
export const AVENUE_X0 = 48, AVENUE_X1 = 600;

/** Avinguda d'Alfons XIII where it goes by the Palau: the middle of its roadway in the world, and how far each curb is from it. */
export const ALFONS = { z: 283, half: 3.2 } as const;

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
  montgat: smoothLine([C, [-410, 140]], 0),
  barcelona: smoothLine([C, [10, 140]], 0),
  magica: smoothLine([C, [-176, 286.9], [10, 286.9]], 5),
  sea: smoothLine([[-142.5, 140], [-142.5, 24.7], [10, 24.7]], 5),
};
/** How far the lanes are from the middle of their arm. Toward Barcelona the tram has the middle of the avenue (tramGeom.ts), and there is one lane each way. */
const LANE_OFFS: Readonly<Record<ArmId, readonly number[]>> = { montgat: [1.6, 4.8], barcelona: [5.3, 5.3], magica: [1.45], sea: [1.45] };

/** The zebra to Plaça del President Tarradellas, where most of what happens here happens: pavement to pavement. */
export const CROSSING = { x0: -199, x1: -191, z0: 132, z1: 148 } as const;
/** All the zebra crossings; the first is CROSSING. `along` is the axis the traffic runs on there. */
export const CROSSINGS: readonly (Rect & { along: 'x' | 'z' })[] = [
  { ...CROSSING, along: 'x' },
  { x0: -135.5, x1: -130.5, z0: 132, z1: 148, along: 'x' },
  { x0: -179.5, x1: -172.5, z0: 155.6, z1: 159.1, along: 'z' },
  { x0: -146, x1: -139, z0: 124.9, z1: 128.4, along: 'z' },
  // Over Carrer de Pau Claris either side of Avinguda d'Alfons XIII.
  { x0: -179.5, x1: -172.5, z0: 187, z1: 190.5, along: 'z' },
  { x0: -179.5, x1: -172.5, z0: 199.6, z1: 203.1, along: 'z' },
];

/** Is (x, z) on the avenue's roadway or the roundabout? */
export const onRoad = (x: number, z: number) => (z > ROAD.z0 && z < ROAD.z1) || toC([x, z]) < ROUNDABOUT.r;
/** Where the two smaller streets open out: from `half` meters each side at z0 to their own width at z1. */
export const FLARES = [{ x: -176, z0: 150.6, z1: 155.4, half: 4.6 }, { x: -142.5, z0: 132.6, z1: 128.8, half: 4.6 }] as const;
const onFlare = (x: number, z: number, pad: number) => FLARES.some((f) => {
  const t = (z - f.z0) / (f.z1 - f.z0);
  return t > 0 && t < 1 && Math.abs(x - f.x) < f.half + pad + (STREET_HALF - f.half) * t;
});

/** Is (x, z) on any roadway, `pad` meters round it included? */
export const onStreet = (x: number, z: number, pad = 0) => (z > ROAD.z0 - pad && z < ROAD.z1 + pad) || toC([x, z]) < ROUNDABOUT.r + pad || onFlare(x, z, pad)
  || (['magica', 'sea'] as const).some((id) => ARM_LINES[id].some(([a, b]) => Math.hypot(x - a, z - b) < STREET_HALF + pad));
/** A local line in the world's frame. */
export const streetWorld = (line: readonly Pt[]): Pt[] => line.map(([x, z]) => [x + RONDA_DX, z + AVENUE_DZ] as Pt);

const angle = (p: Pt) => Math.atan2(p[1] - ROUNDABOUT.z, p[0] - ROUNDABOUT.x);
const TAU = Math.PI * 2;
/** How far round from `a` a car has to go to reach `b` (its angle falls as it drives). */
const roundTo = (a: number, b: number) => (((a - b) % TAU) + TAU) % TAU;

const lane = (id: ArmId, i: number, out: boolean) => { const l = offsetLine(ARM_LINES[id], LANE_OFFS[id][i] * (out ? 1 : -1)); return out ? l : l.reverse(); };

/** In by one arm, round the island and out by another. Cars up from the sea come in by Barcelona's. */
function round(from: ArmId, inLane: number, to: ArmId, outLane: number): Pt[] {
  const arm = from === 'sea' ? 'barcelona' : from;
  const inbound = from === 'sea' ? [...lane('sea', 0, false).filter((p) => p[1] < 129.5), [-143.9, 133.4] as Pt, [-147, ROAD.z - LANE_OFFS.barcelona[1]] as Pt, [-161, ROAD.z - LANE_OFFS.barcelona[1]] as Pt] : lane(from, inLane, false).filter((p) => toC(p) > 15.5);
  const outbound = lane(to, outLane, true).filter((p) => toC(p) > 15.5);
  const a0 = angle(ARM_LINES[arm][30]), sweep = roundTo(a0, angle(ARM_LINES[to][30])) || TAU, ease = 0.4;
  const ring: Pt[] = [];
  for (let t = ease; t <= sweep - ease + 1e-6; t += 0.05) ring.push([C[0] + Math.cos(a0 - t) * ROUNDABOUT.drive, C[1] + Math.sin(a0 - t) * ROUNDABOUT.drive]);
  // Only the join with the roundabout is rounded, so far-off lanes stay exactly where they are drawn.
  const k = from === 'sea' ? 4 : 1, near = smoothLine([...inbound.slice(-k), ...ring, outbound[0]], 2.5);
  return [...inbound.slice(0, -k), ...near, ...outbound.slice(1)];
}
/** Off the avenue toward the sea, before the roundabout. */
function turnOff(): Pt[] {
  const a = lane('barcelona', 1, false).filter((p) => p[0] > -134.5), b = lane('sea', 0, true).filter((p) => p[1] < 127);
  return [...a.slice(0, -1), ...smoothLine([a[a.length - 1], [b[0][0], ROAD.z - LANE_OFFS.barcelona[1]], b[0]], 2.5), ...b.slice(1)];
}

/** A way through the roundabout for `townRoadsGeom.ts`: from an arm, by its lane `i`, to another by lane `o`. */
export const roundWay = (from: ArmId, i: number, to: ArmId, o: number): Pt[] => (from === 'barcelona' && to === 'sea' ? turnOff() : round(from, i, to, o));

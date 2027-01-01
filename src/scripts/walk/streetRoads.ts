/*
  Lays the town's straight roadways (townRoadsGeom.ts): asphalt, low curbs that stop where another road
  comes in, painted lines and zebras at the corners, and the cars parked along them. Each district
  lays the part that lies inside it.
*/
import * as THREE from 'three';
import { avenueAsphalt, joinRoads, layCrossing, roadLines } from './avenue';
import { AVENUE_HALF, AVENUE_Z, STREET_HALF } from './avenueGeom';
import { SIDE, besideC31 } from './c31Geom';
import { bakeSteps } from './bake';
import { put, type GroundFn } from './civicKit';
import type { BoxCollider } from './level';
import { M, box } from './models';
import { SIDE_LANE } from './pujolGeom';
import { AVENUE_ZEBRAS, C31_ROADS, FRONT_STREET, FRONT_ZEBRAS, ROAD_CARS, STREET_ZEBRAS, TOWN_ROADS, type Rect, type Road } from './townRoadsGeom';
import { makeCar } from './vehicles';

/** The stretches of `a`..`b` outside every hole. */
function between(a: number, b: number, holes: readonly (readonly [number, number])[]) {
  const out: [number, number][] = [];
  let at = a;
  for (const [p, q] of [...holes].sort((m, n) => m[0] - n[0])) { if (p > at) out.push([at, Math.min(p, b)]); at = Math.max(at, q); if (at >= b) break; }
  if (at < b) out.push([at, b]);
  return out;
}
/** Every road that takes a curb away, those that lay themselves included: the avenue, the square's streets, the lane beside the cut. */
/** Carrer de Pau Claris (avenueGeom.ts) between the roundabout and Màgica: Avinguda d'Alfons XIII stops at its curbs. */
const CLARIS: Road = { x0: 476 - STREET_HALF, x1: 476 + STREET_HALF, z0: 244, z1: 370, along: 'z' };
/** The street along the motorway (c31.ts) where Town roads come out on it: from their last meters to its far curb. */
const ON_SIDE: readonly Rect[] = C31_ROADS.filter((r) => r.along === 'z').map((r) => ({ x0: r.x0 - 3, x1: r.x1 + 3, z0: r.z1 - 0.01, z1: besideC31((r.x0 + r.x1) / 2, SIDE.curbB) }));
const ALL: readonly Rect[] = [...TOWN_ROADS, CLARIS, ...ON_SIDE, { ...SIDE_LANE, z1: 40 }, { x0: 40, x1: 560, z0: AVENUE_Z - AVENUE_HALF, z1: AVENUE_Z + AVENUE_HALF }, { x0: 60, x1: 176, z0: 159.9, z1: 170 }];

export interface RoadsEnv { groundY: number; ground: GroundFn; addBox: (b: Omit<BoxCollider, 'district'>) => void }

export function* layRoads(root: THREE.Object3D, env: RoadsEnv, area: Rect): Generator<void, void, void> {
  const Y = env.groundY, g = new THREE.Group(), lines = roadLines(0.024), curb = M(0xbdb7aa, 0.9);
  const flat = (w: number, d: number, x: number, z: number) => { const c = put(g, box(w, 0.09, d, curb), x, 0.045, z); c.castShadow = false; c.receiveShadow = true; };
  let painted = false;
  const line = (w: number, d: number, x: number, z: number) => { lines.line(w, d, x, z); painted = true; };
  for (const r of TOWN_ROADS) {
    const x0 = Math.max(r.x0, area.x0), x1 = Math.min(r.x1, area.x1), z0 = Math.max(r.z0, area.z0), z1 = Math.min(r.z1, area.z1);
    if (x1 <= x0 || z1 <= z0) continue;
    const down = r.along === 'z', others = ALL.filter((o) => o !== r);
    // Where two cross, the one that runs inland is laid through and the other stops at its curb.
    const holes = down ? [] : others.filter((o) => o.z0 < z1 && o.z1 > z0 && 'along' in o && o.along === 'z').map((o) => [o.x0, o.x1] as const);
    for (const [p, q] of down ? [[x0, x1]] : between(x0, x1, holes)) root.add(env.ground(p, q, z0, z1, Y + 0.012, avenueAsphalt(), 6));
    // Curbs along both sides, open where another road runs over them.
    for (const s of [-1, 1]) {
      const at = down ? (s < 0 ? r.x0 : r.x1) + s * 0.08 : (s < 0 ? r.z0 : r.z1) + s * 0.08, [a, b] = down ? [z0, z1] : [x0, x1];
      const open = others.filter((o) => (down ? at > o.x0 && at < o.x1 : at > o.z0 && at < o.z1)).map((o) => (down ? [o.z0, o.z1] : [o.x0, o.x1]) as [number, number]);
      for (const [p, q] of between(a, b, open)) if (q - p > 0.05) { if (down) flat(0.16, q - p, at, (p + q) / 2); else flat(q - p, 0.16, (p + q) / 2, at); }
    }
    // An end that no other road takes on gets a curb of its own.
    const past = (x: number, z: number) => x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1 && !others.some((o) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1);
    if (down) for (const [e, s] of [[r.z0, -1], [r.z1, 1]]) { if (past((r.x0 + r.x1) / 2, e + s * 0.3)) flat(r.x1 - r.x0 + 0.32, 0.16, (r.x0 + r.x1) / 2, e + s * 0.08); }
    else for (const [e, s] of [[r.x0, -1], [r.x1, 1]]) { if (past(e + s * 0.3, (r.z0 + r.z1) / 2)) flat(0.16, r.z1 - r.z0 + 0.32, e + s * 0.08, (r.z0 + r.z1) / 2); }
    // Corners: a zebra over the streets that run inland, square studs over those that cross them.
    const mid = down ? (r.x0 + r.x1) / 2 : (r.z0 + r.z1) / 2, meets = others.filter((o) => (down ? o.x0 < r.x1 && o.x1 > r.x0 && o.z0 < z1 + 4 && o.z1 > z0 - 4 : o.z0 < r.z1 && o.z1 > r.z0 && o.x0 < x1 + 4 && o.x1 > x0 - 4));
    if (down) {
      const wide = (r.x1 - r.x0) / 2 - 0.55;
      for (const c of meets) for (const at of [c.z0 - 1.7, c.z1 + 1.7]) {
        if (at < r.z0 + 1 || at > r.z1 - 1 || at < area.z0 || at >= area.z1 || at < 33 || meets.some((o) => o !== c && at > o.z0 - 1 && at < o.z1 + 1)) continue;
        for (let k = -wide; k <= wide + 0.01; k += (wide * 2) / Math.round((wide * 2) / 0.86)) line(0.42, 1.9, mid + k, at);
      }
      // Where the row of parked cars ends.
      if (r.row) for (const [p, q] of between(z0, z1, meets.map((c) => [c.z0 - 3.4, c.z1 + 3.4] as const))) line(0.1, q - p, mid + r.row * 0.45, (p + q) / 2);
      // A broken line down the middle where cars drive both ways.
      if (r.x1 - r.x0 > 5.5) for (let z = Math.ceil(z0) + 1; z + 2 < z1; z += 5) if (!meets.some((o) => z + 2 > o.z0 - 1 && z < o.z1 + 1)) line(0.12, 2, mid, z + 1);
    } else {
      const wide = (r.z1 - r.z0) / 2;
      for (const c of meets) for (const x of [c.x0 - 0.7, c.x1 + 0.7]) if (x > r.x0 + 0.5 && x < r.x1 - 0.5 && x > area.x0 && x <= area.x1) for (let k = -1; k <= 1; k++) line(0.5, 0.42, x, mid + k * (wide - 0.7));
      if (r.z1 - r.z0 > 5.5) for (let x = Math.ceil(x0) + 1; x + 2 < x1; x += 5) if (!meets.some((o) => x + 2 > o.x0 - 1 && x < o.x1 + 1)) line(2, 0.12, x + 1, mid);
    }
    yield;
  }
  for (const x of FRONT_ZEBRAS) if (x > area.x0 && x < area.x1 && FRONT_STREET.z > area.z0 && FRONT_STREET.z < area.z1) for (let k = -1.2; k <= 1.21; k += 0.8) line(2.4, 0.42, x, FRONT_STREET.z + k);
  for (const c of STREET_ZEBRAS) if (c.x > area.x0 && c.x < area.x1 && c.z > area.z0 && c.z < area.z1) {
    const n = Math.round((c.half * 2 - 0.5) / 0.8), wide = c.half - 0.45;
    for (let i = 0; i <= n; i++) { const k = -wide + (i / n) * wide * 2; if (c.along === 'x') line(2.4, 0.42, c.x, c.z + k); else line(0.42, 2.4, c.x + k, c.z); }
  }
  if (painted) lines.lay(g);
  for (const c of ROAD_CARS) {
    if (c.x < area.x0 || c.x >= area.x1 || c.z < area.z0 || c.z >= area.z1) continue;
    put(g, makeCar('car', c.paint, false), c.x, 0.012, c.z, c.ry);
    env.addBox({ x0: c.x - 0.86, x1: c.x + 0.86, z0: c.z - 2.05, z1: c.z + 2.05, top: Y + 1.4, kind: 'car' });
  }
  yield;
  yield* bakeSteps(g, 0, false);
  g.position.y = Y;
  root.add(g);
  for (const c of AVENUE_ZEBRAS) if (c.x0 >= area.x0 && c.x0 < area.x1 && AVENUE_Z > area.z0 && AVENUE_Z < area.z1) layCrossing(root, Y, c);
  joinRoads(root);
}

/*
  The town's traffic: cars and buses going round their circuits (townRoadsGeom.ts) for as long as the walk
  lasts. They keep their distance, take turns at junctions, slow down for corners, and stop for
  anybody in the road or stepping onto a zebra. Nobody is ever hit. Free of three.js so node --test can
  drive it.
*/
import { CIRCUITS, JUNCTIONS, ZEBRAS, trafficDrop, type Rect } from './townRoadsGeom.ts';
import { AVENUE_HALF, AVENUE_Z, ROUNDABOUT, type Pt } from './avenueGeom.ts';
import { AVENUE_DZ, RONDA_DX } from './marinaOffset.ts';

/** Somebody about, and how high their feet are, if they are not simply in the street. */
type P = { x: number; z: number; y?: number };
export type Kind = 'car' | 'van' | 'bus';
/** Half of how long and how wide each is; a taxi is a little longer than the rest. */
export const HALF_LONG = { car: 2.05, van: 2.65, bus: 4.2 } as const, HALF_WIDE = { car: 0.86, van: 1, bus: 1.1 } as const;

export interface TownCar extends P {
  /** Which circuit it drives, and how far along that its middle is. */
  way: number;
  s: number;
  /** Which way it faces. */
  dx: number;
  dz: number;
  /** The speed it likes to keep, and the one it is doing. */
  speed: number;
  now: number;
  /** Half its length. */
  half: number;
  kind: Kind;
  /** How long somebody in the road has held it up. */
  held: number;
  /** The junctions it has the right to be in: passes of its own way. */
  mine: Pass[];
}
/** One pass of a way through a junction, from `s0` to `s1` along it. */
interface Pass { way: number; j: number; s0: number; s1: number }
interface Way {
  pts: readonly Pt[];
  at: readonly number[];
  /** The fastest anybody drives at each point. */
  most: readonly number[];
  length: number;
  passes: readonly Pass[];
  /** Where it goes off into the haze, and the spot where it comes back out of it. */
  jumps: readonly { s: number; x: number; z: number }[];
  /** The zebras on it: which, and where they start and end. */
  zebras: readonly { i: number; s0: number; s1: number }[];
}

const STEP = 0.5, C = { x: ROUNDABOUT.x + RONDA_DX, z: ROUNDABOUT.z + AVENUE_DZ };
const inRect = (r: Rect, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
/** The stretches of a way inside `r`; two with only a step between them count as one. */
function inside(pts: readonly Pt[], at: readonly number[], r: Rect): [number, number][] {
  const out: [number, number][] = [];
  pts.forEach(([x, z], i) => {
    if (!inRect(r, x, z)) return;
    const last = out[out.length - 1];
    if (last && at[i] - last[1] < 3) last[1] = at[i]; else out.push([at[i], at[i]]);
  });
  return out;
}
const WAYS: readonly Way[] = CIRCUITS.map((c, way) => {
  const pts: Pt[] = [], at: number[] = [];
  for (const leg of c.legs) {
    // Points at even steps, so finding a place on the way is quick.
    const run = [0];
    for (let i = 1; i < leg.length; i++) run.push(run[i - 1] + Math.hypot(leg[i][0] - leg[i - 1][0], leg[i][1] - leg[i - 1][1]));
    const len = run[run.length - 1], n = Math.round(len / STEP), from = at.length ? at[at.length - 1] : 0;
    for (let i = 0, k = 0; i <= n; i++) {
      const s = (len * i) / n;
      while (k + 2 < run.length && run[k + 1] < s) k++;
      const t = (s - run[k]) / (run[k + 1] - run[k] || 1);
      pts.push([leg[k][0] + (leg[k + 1][0] - leg[k][0]) * t, leg[k][1] + (leg[k + 1][1] - leg[k][1]) * t]);
      at.push(from + s);
    }
  }
  const starts = c.legs.map((l) => l[0]), ends = c.legs.map((l) => l[l.length - 1]);
  let s = 0;
  const jumps = c.legs.flatMap((l, k) => {
    for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
    const [x, z] = starts[(k + 1) % starts.length];
    return Math.hypot(ends[k][0] - x, ends[k][1] - z) > 1 ? [{ s, x, z }] : [];
  });
  const most = pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 4)], b = pts[Math.min(pts.length - 1, i + 4)], u = Math.atan2(z - a[1], x - a[0]), v = Math.atan2(b[1] - z, b[0] - x);
    let turn = Math.abs(v - u); if (turn > Math.PI) turn = Math.PI * 2 - turn;
    const ring = Math.hypot(x - C.x, z - C.z) < ROUNDABOUT.r + 2, wide = Math.abs(z - AVENUE_Z) < AVENUE_HALF || x < -333;
    if (c.speed) return Math.min(c.speed * 1.2, 21 / Math.max(0.01, turn));
    return Math.max(3, Math.min(ring ? 5.2 : wide ? 9.6 : 6.6, 2.1 / Math.max(0.01, turn)));
  });
  return {
    pts, at, most, jumps, length: at[at.length - 1],
    passes: JUNCTIONS.flatMap((r, j) => {
      const runs = inside(pts, at, r), last = runs[runs.length - 1], length = at[at.length - 1];
      // A way that starts in the middle of a junction goes through it once, not in two parts.
      if (runs.length > 1 && runs[0][0] < 1 && last[1] > length - 1 && !jumps.some((q) => q.s > length - 1)) { last[1] = length + runs[0][1]; runs.shift(); }
      return runs.map(([s0, s1]) => ({ way, j, s0, s1 }));
    }),
    zebras: ZEBRAS.flatMap((r, i) => inside(pts, at, r).map(([s0, s1]) => ({ i, s0, s1 }))),
  };
});
export const WAY_LENGTHS = WAYS.map((w) => w.length);

const wrap = (s: number, l: number) => ((s % l) + l) % l;
const indexAt = (w: Way, s: number) => {
  let i = Math.min(w.at.length - 2, Math.floor(s / STEP));
  while (i > 0 && w.at[i] > s) i--;
  while (i < w.at.length - 2 && w.at[i + 1] <= s) i++;
  return i;
};
/** The spot `s` meters along a way, and which way it runs there. */
export function wayAt(way: number, s: number): P & { dx: number; dz: number } {
  const w = WAYS[way], q = wrap(s, w.length), i = indexAt(w, q), [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1], l = w.at[i + 1] - w.at[i] || 1, t = (q - w.at[i]) / l;
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / l, dz: (bz - az) / l };
}

/** Do two passes through a junction get in each other's way? Not if they come in by the same lane: then one follows the other. */
const clash = (() => {
  const known = new Map<Pass, Map<Pass, boolean>>();
  const work = (a: Pass, b: Pass) => {
    const p = wayAt(a.way, a.s0), q = wayAt(b.way, b.s0);
    if (Math.hypot(p.x - q.x, p.z - q.z) < 0.7 && p.dx * q.dx + p.dz * q.dz > 0.9) return false;
    for (let s = a.s0; s <= a.s1; s += 0.6) {
      const u = wayAt(a.way, s);
      // Side by side they pass closer than when one of them is turning.
      for (let t = b.s0; t <= b.s1; t += 0.6) { const v = wayAt(b.way, t); if (Math.hypot(u.x - v.x, u.z - v.z) < (Math.abs(u.dx * v.dx + u.dz * v.dz) > 0.98 ? 2.3 : 3.5)) return true; }
    }
    return false;
  };
  return (a: Pass, b: Pass) => {
    let m = known.get(a);
    if (!m) known.set(a, (m = new Map()));
    let c = m.get(b);
    if (c === undefined) m.set(b, (c = work(a, b)));
    return c;
  };
})();

/** How far (x, z) is from the outline of a vehicle; 0 inside it. */
function fromBody(o: TownCar, x: number, z: number) {
  const ex = x - o.x, ez = z - o.z, along = Math.abs(ex * o.dx + ez * o.dz) - o.half, side = Math.abs(ez * o.dx - ex * o.dz) - HALF_WIDE[o.kind];
  return Math.hypot(Math.max(0, along), Math.max(0, side));
}
/** Where somebody `r` wide who has walked into `v` is put: out at its nearest side. Null when clear of it. */
export function outOfVehicle(v: Pick<TownCar, 'x' | 'z' | 'dx' | 'dz' | 'half' | 'kind'>, p: { x: number; z: number }, r: number): { x: number; z: number } | null {
  const ex = p.x - v.x, ez = p.z - v.z, along = ex * v.dx + ez * v.dz, side = ez * v.dx - ex * v.dz;
  const over = v.half + r - Math.abs(along), wide = HALF_WIDE[v.kind] + (v.kind === 'bus' ? 0.15 : 0.06) + r - Math.abs(side);
  if (over <= 0 || wide <= 0) return null;
  const [a, b] = over < wide ? [Math.sign(along || 1) * over, 0] : [0, Math.sign(side || 1) * wide];
  return { x: p.x + v.dx * a - v.dz * b, z: p.z + v.dz * a + v.dx * b };
}

/** Out of reach of somebody up in the street, or up there while they are down here. */
const apart = (p: P, x: number, z: number, dz: number) => Math.abs((p.y ?? 0) + trafficDrop(x, z, dz)) > 1.4;
/** One on the bridge past the port or on one over the motorway, the other in the road under it. */
const overOrUnder = (a: TownCar, b: TownCar) => ((a.x > 620 && b.x > 620) || (a.z > 345 && b.z > 345)) && Math.abs(trafficDrop(a.x, a.z, a.dz) - trafficDrop(b.x, b.z, b.dz)) > 3;

const BRAKE = 9, PULL_AWAY = 2.8;

export class TownTraffic {
  cars: TownCar[] = [];
  /** Who is waiting to go into each junction, first come first. */
  private queue: { v: TownCar; pass: Pass }[][] = [];

  constructor() { this.reset(); }

  reset() {
    this.queue = JUNCTIONS.map(() => []);
    this.cars = [];
    CIRCUITS.forEach((c, way) => {
      const n = c.cars + (c.buses ?? 0);
      for (let i = 0; i < n; i++) {
        const kind: Kind = i >= c.cars ? 'bus' : i >= c.cars - (c.vans ?? 0) ? 'van' : 'car', half = HALF_LONG[kind], speed = c.speed ? c.speed + ((i * 3) % 5) * 0.4 - (kind === 'bus' ? 1.5 : 0) : kind === 'bus' ? 7.6 : 8.4 + ((way * 5 + i * 3) % 6) * 0.3;
        // Evenly along the way, nudged on until clear of everybody and of the junctions.
        let s = ((i + 0.37 + ((way * 0.29) % 1)) / n) * WAYS[way].length;
        const free = () => !WAYS[way].passes.some((p) => wrap(s, WAYS[way].length) + half + 1 > p.s0 && wrap(s, WAYS[way].length) - half - 1 < p.s1) && this.cars.every((o) => { const q = wayAt(way, s); return Math.hypot(o.x - q.x, o.z - q.z) > o.half + half + 4; });
        for (let k = 0; k < 400 && !free(); k++) s += 2;
        s = wrap(s, WAYS[way].length);
        this.cars.push({ way, s, ...wayAt(way, s), speed, now: Math.min(speed, 5), half, kind, held: 0, mine: [] });
      }
    });
  }

  /** Is there room for `v` behind the far side of a junction? Not while somebody slow, or a busy zebra, is right there. */
  private room(v: TownCar, pass: Pass, busy: readonly boolean[]) {
    const w = WAYS[v.way], end = pass.s1 + v.half * 2 + 1.4;
    if (w.zebras.some((c) => busy[c.i] && c.s0 > pass.s0 && c.s0 < end)) return false;
    for (const o of this.cars) {
      if (o === v || o.now > 1.5 || Math.hypot(o.x - v.x, o.z - v.z) > pass.s1 - pass.s0 + 30) continue;
      for (let s = pass.s1; s <= end; s += 1) { const q = wayAt(v.way, s); if (fromBody(o, q.x, q.z) < 0.9) return false; }
    }
    return true;
  }

  /** Move everything on by `dt`, with nobody going into the junctions in `shut`; returns a driver who has waited long enough to sound the horn. */
  step(dt: number, people: readonly P[] = [], shut: readonly number[] = []): TownCar | null {
    let honk: TownCar | null = null;
    const busy = ZEBRAS.map((c) => people.some((p) => {
      const [ax, az] = c.along === 'x' ? [0.6, c.pad] : [c.pad, 0.6];
      return p.x > c.x0 - ax && p.x < c.x1 + ax && p.z > c.z0 - az && p.z < c.z1 + az;
    }));
    // Whose turn it is at each junction: whoever came first, unless there is nowhere to go on to.
    this.queue.forEach((q, j) => {
      for (let i = 0; i < q.length; i++) {
        const { v, pass } = q[i];
        if (shut.includes(j) || !this.room(v, pass, busy)) continue;
        if (this.cars.some((o) => o !== v && o.mine.some((m) => m.j === j && clash(pass, m)))) continue;
        if (q.slice(0, i).some((e) => clash(pass, e.pass) && this.room(e.v, e.pass, busy))) continue;
        v.mine.push(pass);
        q.splice(i--, 1);
      }
    });
    for (const v of this.cars) {
      const w = WAYS[v.way], ahead = (s: number) => wrap(s - v.s + 6, w.length) - 6, look = v.half + 5 + (v.now * v.now) / BRAKE;
      let free = Infinity, blocked = false;
      for (const c of w.zebras) if (busy[c.i]) {
        const gap = ahead(c.s0) - v.half - 0.9;
        if (gap > -0.8 && gap < 40) free = Math.min(free, Math.max(0, gap));
      }
      for (const j of w.jumps) { const gap = ahead(j.s); if (gap >= 0 && gap < look && this.cars.some((o) => o !== v && Math.hypot(o.x - j.x, o.z - j.z) < o.half + v.half + 2)) free = Math.min(free, Math.max(0, gap - 0.05)); }
      v.mine = v.mine.filter((m) => wrap(m.s1 + v.half - v.s + 60, w.length) > 60);
      // The next junction it has no right to yet. One at a time: two cars that each hold what the other waits for would stand there for good.
      let next: Pass | undefined, gap = look + 4;
      for (const pass of w.passes) {
        const g = ahead(pass.s0) - v.half;
        if (g > -0.6 && g < gap && !v.mine.includes(pass)) { next = pass; gap = g; }
      }
      if (next) {
        const pass = next;
        if (!this.queue[pass.j].some((e) => e.v === v && e.pass === pass)) this.queue[pass.j].push({ v, pass });
        free = Math.min(free, Math.max(0, gap));
      }
      const near = this.cars.filter((o) => o !== v && Math.abs(o.x - v.x) < look + 8 && Math.abs(o.z - v.z) < look + 8 && !overOrUnder(v, o)), folk = people.filter((p) => Math.abs(p.x - v.x) < look + 3 && Math.abs(p.z - v.z) < look + 3);
      // From just behind the front bumper: nobody beside or behind a car holds it up.
      if (near.length || folk.length || v.s + look > w.length) for (let t = -0.8; t <= look; t += 0.8) {
        const q = wayAt(v.way, v.s + v.half + t);
        if (t >= 0) for (const o of near) if (fromBody(o, q.x, q.z) < 1.05) free = Math.min(free, Math.max(0, t - 1.7));
        for (const p of folk) if (Math.hypot(p.x - q.x, p.z - q.z) < 1.55 && !apart(p, q.x, q.z, q.dz)) {
          free = Math.min(free, Math.max(0, t - 1.2));
          if (t < 2.4) blocked = true;
        }
      }
      let most = v.speed;
      for (let d = -v.half; d <= v.half + 6; d += 1.5) { const i = indexAt(w, wrap(v.s + d, w.length)); most = Math.min(most, Math.sqrt(w.most[i] ** 2 + Math.max(0, d) * 3)); }
      const want = Math.min(most, Math.sqrt(1.2 * BRAKE * free));
      v.now = want < v.now ? Math.max(want, v.now - BRAKE * 1.6 * dt) : Math.min(want, v.now + PULL_AWAY * dt);
      if (free < 0.02) v.now = 0;
      v.s = wrap(v.s + Math.min(v.now * dt, free), w.length);
      v.held = blocked && v.now < 0.3 ? v.held + dt : 0;
      if (v.held > 3) { v.held = -6; honk = v; }
      const at = wayAt(v.way, v.s);
      v.x = at.x; v.z = at.z; v.dx = at.dx; v.dz = at.dz;
    }
    return honk;
  }
}

/*
  The human follows Millie in a straight line while there is one. Where a wall, a stairwell or a
  fence is in the way they go the way she went: she leaves a trail, and they head for the newest
  point of it that they can walk straight to.
*/
import type { Ground } from './pocket';

export interface Spot { x: number; z: number }

/** How far apart the points of the trail are (m), and how many are kept: more than the longest leash. */
const EVERY = 0.6;
const KEEP = 48;
/** Moved this far in one go, she was put there (a restart, the metro): the old trail leads nowhere. */
const JUMPED = 4;
/** How far apart the checks along a line are (m), and how much the floor may rise or drop between them. */
const STEP = 0.35;
const RISE = 0.45;

/** Room to spare on both sides, once away from whatever they are standing against (m). */
const SPARE = 0.15;

/** Whether someone of radius r can walk straight from one spot to the other, with a little room to spare. */
export function clearLine(g: Ground, from: Spot & { y: number }, to: Spot, r: number): boolean {
  const dx = to.x - from.x, dz = to.z - from.z, len = Math.hypot(dx, dz), n = Math.ceil(len / STEP);
  let y = from.y;
  for (let i = 1; i < n; i++) {
    const x = from.x + (dx * i) / n, z = from.z + (dz * i) / n, p = { x, z };
    const f = g.floor(x, z, y + 0.3);
    if (Math.abs(f - y) > RISE) return false;
    y = f;
    g.collide(p, r + SPARE * Math.min(1, (len * i) / n / 0.8), y);
    if (Math.abs(p.x - x) > 0.05 || Math.abs(p.z - z) > 0.05) return false;
  }
  return true;
}

export class Trail {
  readonly points: Spot[] = [];

  reset() { this.points.length = 0; }

  /** Call every step with where Millie is. */
  add(at: Spot) {
    const last = this.points[this.points.length - 1];
    const d = last ? Math.hypot(at.x - last.x, at.z - last.z) : Infinity;
    if (d < EVERY) return;
    if (d > JUMPED) this.reset();
    // Back where she was a moment ago: drop the loop, so running on the spot does not use the trail up.
    const back = this.points.findIndex((p) => Math.hypot(at.x - p.x, at.z - p.z) < EVERY * 0.8);
    if (back >= 0) this.points.length = back;
    this.points.push({ x: at.x, z: at.z });
    if (this.points.length > KEEP) this.points.shift();
  }

  /**
   * The newest point that can be walked straight to, further along than the one they are at (never
   * back, or they dither at corners). Null when there is none: Millie fits through gaps that the
   * human does not.
   */
  next(g: Ground, from: Spot & { y: number }, r: number): Spot | null {
    let at = -1, near = 0.8;
    this.points.forEach((p, i) => {
      const d = Math.hypot(p.x - from.x, p.z - from.z);
      if (d <= near && clearLine(g, from, p, r)) { near = d; at = i; }
    });
    for (let i = this.points.length - 1; i > at; i--) if (clearLine(g, from, this.points[i], r)) return this.points[i];
    return null;
  }
}

/** Size of the squares the search below goes by (m), how far it looks and how many squares it may try. */
const CELL = 0.35;
const REACH = 20;
const TRIES = 1500;
/** Squares nearer the goal are tried first, at the price of a way that may be a little longer. */
const HASTE = 1.6;

/**
 * The way on foot from one spot to within a step of another, round whatever is between them, or
 * null when there is none nearby. For when neither Millie nor her trail is in sight. `rise` is the
 * highest ledge they can get up; a detour of a few meters is better than one.
 */
export function wayRound(g: Ground, from: Spot & { y: number }, to: Spot, r: number, rise = RISE): Spot[] | null {
  interface Node { i: number; j: number; y: number; cost: number; back: Node | null }
  const at = (n: { i: number; j: number }) => ({ x: from.x + n.i * CELL, z: from.z + n.j * CELL });
  const left = (n: { i: number; j: number }) => { const p = at(n); return Math.hypot(p.x - to.x, p.z - to.z); };
  const id = (i: number, j: number) => (i + 128) * 256 + j + 128;
  const best = new Map<number, number>([[id(0, 0), 0]]), solid = new Set<number>();
  // A heap, the most promising square first.
  const open: { n: Node; f: number }[] = [];
  const push = (e: { n: Node; f: number }) => {
    let k = open.push(e) - 1;
    for (let up = (k - 1) >> 1; k > 0 && open[up].f > e.f; k = up, up = (k - 1) >> 1) open[k] = open[up];
    open[k] = e;
  };
  const pop = () => {
    const top = open[0], e = open.pop()!;
    if (!open.length) return top;
    let k = 0;
    for (let c = 1; c < open.length; k = c, c = 2 * k + 1) {
      if (c + 1 < open.length && open[c + 1].f < open[c].f) c++;
      if (open[c].f >= e.f) break;
      open[k] = open[c];
    }
    open[k] = e;
    return top;
  };
  push({ n: { i: 0, j: 0, y: from.y, cost: 0, back: null }, f: 0 });
  for (let tries = 0; open.length && tries < TRIES; tries++) {
    const { n } = pop();
    if (left(n) < 0.8) {
      const way: Spot[] = [];
      for (let m: Node | null = n; m?.back; m = m.back) way.unshift(at(m));
      return way;
    }
    if (n.cost > best.get(id(n.i, n.j))!) continue;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const next = { i: n.i + di, j: n.j + dj }, key = id(next.i, next.j);
      const cost = n.cost + CELL * Math.hypot(di, dj);
      if (solid.has(key) || cost >= (best.get(key) ?? REACH)) continue;
      const p = at(next), y = g.floor(p.x, p.z, n.y + Math.max(0.3, rise)), q = { ...p };
      if (Math.abs(y - n.y) > rise) continue;
      g.collide(q, r + 0.03, y);
      if (Math.hypot(q.x - p.x, q.z - p.z) > 0.02) { solid.add(key); continue; }
      const real = cost + (Math.abs(y - n.y) > RISE ? 4 : 0);
      if (real >= (best.get(key) ?? REACH)) continue;
      best.set(key, real);
      push({ n: { ...next, y, cost: real, back: n }, f: real + left(next) * HASTE });
    }
  }
  return null;
}

/**
 * Where to walk to get a leash off the poles it is hooked round: along it, from the hand's end
 * (the last point), keeping r clear of each pole on the side the leash passes.
 */
export function alongLeash(pts: readonly Spot[], from: Spot, poles: readonly (Spot & { r: number })[], r: number, ahead = 0.9): Spot {
  let i = pts.length - 1, left = ahead;
  while (i > 0 && left > 0) { left -= Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); i--; }
  const to = { x: pts[i].x, z: pts[i].z };
  for (const o of poles) {
    const dx = to.x - o.x, dz = to.z - o.z, d = Math.hypot(dx, dz), keep = o.r + r + 0.15;
    if (d < keep && d > 1e-3) { to.x = o.x + (dx / d) * keep; to.z = o.z + (dz / d) * keep; }
  }
  return Math.hypot(to.x - from.x, to.z - from.z) < 0.15 ? { x: pts[0].x, z: pts[0].z } : to;
}

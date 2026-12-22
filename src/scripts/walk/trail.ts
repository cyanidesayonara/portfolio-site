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
   * The newest point that can be walked straight to; at a tight corner, where none past it can,
   * the one after the point they are at. Null when they are nowhere near the trail.
   */
  next(g: Ground, from: Spot & { y: number }, r: number): Spot | null {
    let at = -1, near = 0.8;
    this.points.forEach((p, i) => {
      const d = Math.hypot(p.x - from.x, p.z - from.z);
      if (d <= near) { near = d; at = i; }
    });
    for (let i = this.points.length - 1; i > at + 1; i--) if (clearLine(g, from, this.points[i], r)) return this.points[i];
    return this.points[at < 0 ? -1 : Math.min(at + 1, this.points.length - 1)] ?? null;
  }
}

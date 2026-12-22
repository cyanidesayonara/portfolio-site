/*
  What the apartment blocks hide. The map is mostly streets between tall solid blocks, so a
  good part of what is built around Millie stands behind one and need not be drawn. The region
  a box hides from a point is convex, so a thing is certainly hidden when every corner of its
  bounding box is hidden by the same block. detailCull.ts asks for each mesh.

  Blocks that touch hide as one: `occludersFor` also makes boxes that run through neighbors,
  as tall as the lower of them. Each box is a little smaller than its block, so what peeks out
  from behind a corner is back before the camera, a few frames on, can see it.
*/
export interface OccluderBlock { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; district: string }
export interface Occluder { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; districts: string[] }
interface P3 { x: number; y: number; z: number }

/** How much smaller than its block an occluder is, on each side and at the top (m). */
export const INSET = 0.6;
/** Blocks this close to the camera, or to its line to Millie, may be drawn see-through (fade.ts). */
const NEAR_CAMERA = 5.5, NEAR_LINE = 1.8;

const inside = (a: Occluder, b: Occluder) =>
  a.x0 >= b.x0 && a.x1 <= b.x1 && a.z0 >= b.z0 && a.z1 <= b.z1 && a.y0 >= b.y0 && a.y1 <= b.y1;

/** The blocks, and the boxes that run through blocks that touch, each `INSET` smaller all round. */
export function occludersFor(blocks: readonly OccluderBlock[]): Occluder[] {
  const all: Occluder[] = blocks.map(({ district, ...b }) => ({ ...b, districts: [district] }));
  const add = (n: Occluder) => { if (!all.some((o) => inside(n, o))) all.push(n); };
  for (let i = 0; i < all.length && all.length < 600; i++) for (let j = 0; j < i; j++) {
    const a = all[i], b = all[j], y0 = Math.max(a.y0, b.y0), y1 = Math.min(a.y1, b.y1);
    if (y1 - y0 < 4) continue;
    const ox0 = Math.max(a.x0, b.x0), ox1 = Math.min(a.x1, b.x1), oz0 = Math.max(a.z0, b.z0), oz1 = Math.min(a.z1, b.z1);
    const districts = [...new Set([...a.districts, ...b.districts])];
    if (ox1 >= ox0 && oz1 - oz0 > 4) add({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), z0: oz0, z1: oz1, y0, y1, districts });
    if (oz1 >= oz0 && ox1 - ox0 > 4) add({ x0: ox0, x1: ox1, z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1), y0, y1, districts });
  }
  return all.filter((o, i) => !all.some((p, j) => i !== j && inside(o, p)))
    .map((o) => ({ ...o, x0: o.x0 + INSET, x1: o.x1 - INSET, z0: o.z0 + INSET, z1: o.z1 - INSET, y1: o.y1 - INSET }));
}

/** Whether the line from a to b meets the box (grown by `pad`). */
export function lineMeets(o: Occluder, ax: number, ay: number, az: number, bx: number, by: number, bz: number, pad = 0): boolean {
  let t0 = 0, t1 = 1, d = bx - ax;
  if (Math.abs(d) < 1e-6) { if (ax < o.x0 - pad || ax > o.x1 + pad) return false; } else {
    const p = (o.x0 - pad - ax) / d, q = (o.x1 + pad - ax) / d;
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 > t1) return false;
  }
  d = bz - az;
  if (Math.abs(d) < 1e-6) { if (az < o.z0 - pad || az > o.z1 + pad) return false; } else {
    const p = (o.z0 - pad - az) / d, q = (o.z1 + pad - az) / d;
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 > t1) return false;
  }
  d = by - ay;
  if (Math.abs(d) < 1e-6) return ay >= o.y0 - pad && ay <= o.y1 + pad;
  const p = (o.y0 - pad - ay) / d, q = (o.y1 + pad - ay) / d;
  return Math.max(t0, Math.min(p, q)) <= Math.min(t1, Math.max(p, q));
}

export class Occlusion {
  private live: Occluder[] = [];
  private cam: P3 = { x: 0, y: 0, z: 0 };
  readonly occluders: Occluder[];
  constructor(occluders: Occluder[]) { this.occluders = occluders; }

  /** Pick the blocks that hide things from `cam` now. `keepClear` is what the camera looks through walls at. */
  aim(cam: P3, keepClear: P3 | null, shown: (district: string) => boolean): void {
    this.cam = { x: cam.x, y: cam.y, z: cam.z };
    this.live.length = 0;
    for (const o of this.occluders) {
      const dx = Math.max(o.x0 - cam.x, 0, cam.x - o.x1), dz = Math.max(o.z0 - cam.z, 0, cam.z - o.z1), dy = Math.max(o.y0 - cam.y, 0, cam.y - o.y1);
      const d = Math.hypot(dx, dy, dz);
      if (d < NEAR_CAMERA || d > 160) continue;
      if (keepClear && lineMeets(o, cam.x, cam.y, cam.z, keepClear.x, keepClear.y, keepClear.z, NEAR_LINE)) continue;
      if (o.districts.every(shown)) this.live.push(o);
    }
  }

  /** Hide nothing until the next `aim`. */
  off(): void { this.live.length = 0; }

  /** Whether one block hides all of `corners` (x, y, z in a row), the first point being the middle of them. */
  hides(corners: ArrayLike<number>): boolean {
    const { x, y, z } = this.cam;
    next: for (const o of this.live) {
      for (let i = 0; i < corners.length; i += 3) if (!lineMeets(o, x, y, z, corners[i], corners[i + 1], corners[i + 2])) continue next;
      return true;
    }
    return false;
  }
}

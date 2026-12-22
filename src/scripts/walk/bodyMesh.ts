/*
  Living bodies as one skin. A body is described as a handful of tapered
  capsules, each tied to a bone; they melt into one smooth field, and this file
  turns that field into a mesh (surface nets on a sparse grid) whose vertices
  already know which bones move them. Hips, shoulders and cheeks come out as one
  continuous surface that bends at the joints, instead of parts stuck together.

  The same field, pushed out and cut to a region, gives anything worn: a
  harness, a shirt. Three.js math only, so the tests can import it.
*/

export type V3 = [number, number, number];

/** A tapered capsule from `a` (radius `ra`) to `b` (`rb`), moved by bone `bone`. */
export interface Prim {
  bone: number;
  a: V3;
  b: V3;
  ra: number;
  rb: number;
  /** How softly it melts into what came before it (m). */
  k: number;
  /** Width across the body (z) relative to its height; 1 is round. */
  sz: number;
  /** Neighbors in the list with the same number are pieces of one strand of even thickness. */
  strand?: number;
}

export interface SurfaceOptions {
  /** Grid step (m). */
  step: number;
  /** Extra thickness over the body (m), for things worn. */
  offset?: number;
  /** Keep only where this is negative (a signed distance, m), closing the surface at the cut. */
  region?: (x: number, y: number, z: number) => number;
  /** Drop faces whose center fails this test, leaving an open edge (for joining two grids). */
  keep?: (x: number, y: number, z: number) => boolean;
  /** How far a joint's bend spreads (m). */
  blend?: number;
}

export interface Surface {
  position: Float32Array;
  normal: Float32Array;
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
  index: number[];
}

/** Signed distance to one tapered capsule. */
export function primDistance(q: Prim, x: number, y: number, z: number) {
  const s = q.sz;
  const bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], bz = (q.b[2] - q.a[2]);
  const px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2];
  const l2 = bx * bx + by * by + bz * bz;
  const t = l2 > 1e-12 ? Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l2)) : 0;
  const dx = px - bx * t, dy = py - by * t, dz = (pz - bz * t) / s;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (q.ra + (q.rb - q.ra) * t);
  return s < 1 ? d * s : d;
}

/** The whole body's field: every capsule melted together. */
export function bodyDistance(prims: Prim[], x: number, y: number, z: number) {
  let d = 1e9;
  for (let i = 0; i < prims.length; i++) {
    const q = prims[i];
    let e = primDistance(q, x, y, z);
    // The pieces of one strand join without swelling.
    if (q.strand) while (i + 1 < prims.length && prims[i + 1].strand === q.strand) e = Math.min(e, primDistance(prims[++i], x, y, z));
    const h = Math.max(q.k - Math.abs(d - e), 0) / q.k;
    d = Math.min(d, e) - h * h * q.k * 0.25;
  }
  return d;
}

export function buildSurface(prims: Prim[], opt: SurfaceOptions): Surface {
  const { step, offset = 0, region, keep, blend = 0.016 } = opt;
  // Only the capsules near the block being worked on; the rest cannot touch it.
  let local = prims;
  const field = (x: number, y: number, z: number) => {
    const d = bodyDistance(local, x, y, z) - offset;
    if (!region) return d;
    // A slightly rounded rim, which a grid can follow without steps.
    const r = region(x, y, z), h = Math.max(0.008 - Math.abs(d - r), 0) / 0.008;
    return Math.max(d, r) + h * h * 0.002;
  };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of prims) {
    for (let i = 0; i < 3; i++) {
      const w = i === 2 ? Math.max(1, q.sz) : 1;
      lo[i] = Math.min(lo[i], q.a[i] - q.ra * w, q.b[i] - q.rb * w);
      hi[i] = Math.max(hi[i], q.a[i] + q.ra * w, q.b[i] + q.rb * w);
    }
  }
  const pad = offset + step * 2.5;
  // Whole blocks of cells, so far-away blocks can be skipped with one sample.
  const B = 4;
  const n = lo.map((l, i) => Math.ceil((hi[i] - l + pad * 2) / step / B) * B);
  const o = lo.map((l) => l - pad);
  const nx = n[0] + 1, ny = n[1] + 1, nz = n[2] + 1;
  const val = new Float32Array(nx * ny * nz).fill(Number.NaN);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const sample = (i: number, j: number, k: number) => {
    const c = at(i, j, k);
    if (Number.isNaN(val[c])) val[c] = field(o[0] + i * step, o[1] + j * step, o[2] + k * step);
    return val[c];
  };
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [], index: number[] = [];
  const reach = step * B * 0.9 + 0.03;
  const cells: number[] = [];
  const blocks: [number, number, Prim[]][] = [];
  const g = new Float32Array(8);
  for (let bk = 0; bk < n[2]; bk += B) for (let bj = 0; bj < n[1]; bj += B) for (let bi = 0; bi < n[0]; bi += B) {
    const mx = o[0] + (bi + B / 2) * step, my = o[1] + (bj + B / 2) * step, mz = o[2] + (bk + B / 2) * step;
    local = prims;
    if (Math.abs(field(mx, my, mz)) > reach) continue;
    const dist = prims.map((q) => primDistance(q, mx, my, mz));
    // A capsule shapes the surface only within its melt radius, and holds skin only within a few blend widths.
    const span = step * B * 0.87 * 1.15 + offset + 0.015;
    local = prims.filter((q, i) => dist[i] < span + Math.max(q.k, blend * 5));
    if (!local.length) continue;
    const first = pos.length / 3;
    for (let k = bk; k < bk + B; k++) for (let j = bj; j < bj + B; j++) for (let i = bi; i < bi + B; i++) {
      let inside = 0;
      for (let c = 0; c < 8; c++) {
        g[c] = sample(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2));
        if (g[c] < 0) inside++;
      }
      if (inside === 0 || inside === 8) continue;
      // The average of where the surface crosses the cell's edges.
      let sx = 0, sy = 0, sz = 0, m = 0;
      for (let c = 0; c < 8; c++) for (let axis = 0; axis < 3; axis++) {
        const e = c | (1 << axis);
        if (e === c || (g[c] < 0) === (g[e] < 0)) continue;
        const t = g[c] / (g[c] - g[e]);
        sx += (c & 1) + (axis === 0 ? t : 0);
        sy += ((c >> 1) & 1) + (axis === 1 ? t : 0);
        sz += (c >> 2) + (axis === 2 ? t : 0);
        m++;
      }
      vert[at(i, j, k)] = pos.length / 3;
      pos.push(o[0] + (i + sx / m) * step, o[1] + (j + sy / m) * step, o[2] + (k + sz / m) * step);
      cells.push(i, j, k);
    }
    if (pos.length / 3 > first) blocks.push([first, pos.length / 3, local]);
  }
  // Two triangles for every grid edge the surface crosses, joining the four cells round it.
  for (let c = 0; c < cells.length; c += 3) {
    const cell = [cells[c], cells[c + 1], cells[c + 2]];
    const v0 = sample(cell[0], cell[1], cell[2]);
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3, w = (axis + 2) % 3;
      if (cell[u] === 0 || cell[w] === 0) continue;
      const e = [...cell];
      e[axis]++;
      const v1 = sample(e[0], e[1], e[2]);
      if ((v0 < 0) === (v1 < 0)) continue;
      const pick = (du: number, dw: number) => { const q = [...cell]; q[u] -= du; q[w] -= dw; return vert[at(q[0], q[1], q[2])]; };
      const q0 = pick(0, 0), q1 = pick(1, 0), q2 = pick(1, 1), q3 = pick(0, 1);
      if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue;
      if (keep) {
        const mid = (a: number) => (pos[q0 * 3 + a] + pos[q2 * 3 + a]) / 2;
        if (!keep(mid(0), mid(1), mid(2))) continue;
      }
      if (v0 < 0) index.push(q0, q1, q2, q0, q2, q3);
      else index.push(q0, q2, q1, q0, q3, q2);
    }
  }

  const count = pos.length / 3;
  const position = new Float32Array(pos), normal = new Float32Array(pos.length);
  const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4);
  const bones = Math.max(...prims.map((q) => q.bone)) + 1;
  const near = new Float64Array(bones);
  const h = step * 0.5;
  for (const [from, end, nearby] of blocks) for (let v = from; v < end; v++) {
    local = nearby;
    let x = position[v * 3], y = position[v * 3 + 1], z = position[v * 3 + 2];
    let gx = 0, gy = 0, gz = 0;
    for (let pass = 0; pass < (region ? 3 : 2); pass++) {
      gx = field(x + h, y, z) - field(x - h, y, z);
      gy = field(x, y + h, z) - field(x, y - h, z);
      gz = field(x, y, z + h) - field(x, y, z - h);
      const l = Math.hypot(gx, gy, gz) || 1;
      gx /= l; gy /= l; gz /= l;
      if (pass < (region ? 2 : 1)) {
        // Settle onto the surface, so a coarse grid still follows the true shape.
        const d = Math.max(-step * 0.5, Math.min(step * 0.5, field(x, y, z)));
        x -= gx * d; y -= gy * d; z -= gz * d;
      }
    }
    position[v * 3] = x; position[v * 3 + 1] = y; position[v * 3 + 2] = z;
    normal[v * 3] = gx; normal[v * 3 + 1] = gy; normal[v * 3 + 2] = gz;
    boneWeights(local, x, y, z, blend, near, skinIndex, skinWeight, v);
  }
  return { position, normal, skinIndex, skinWeight, index };
}

/** The four bones that hold a point, by how near their capsules are. */
export function boneWeights(prims: Prim[], x: number, y: number, z: number, blend: number, near: Float64Array, skinIndex: Uint16Array, skinWeight: Float32Array, v: number) {
  near.fill(1e9);
  let min = 1e9;
  for (const q of prims) {
    const d = primDistance(q, x, y, z);
    if (d < near[q.bone]) near[q.bone] = d;
    if (d < min) min = d;
  }
  let sum = 0;
  for (let s = 0; s < 4; s++) {
    let best = 0;
    for (let b = 1; b < near.length; b++) if (near[b] < near[best]) best = b;
    const w = near[best] > 1e8 ? 0 : Math.exp(-(near[best] - min) / blend);
    skinIndex[v * 4 + s] = w > 0 ? best : 0;
    skinWeight[v * 4 + s] = w;
    sum += w;
    near[best] = 1e9 + 1;
  }
  for (let s = 0; s < 4; s++) skinWeight[v * 4 + s] /= sum;
}

/** Several surfaces as one. */
export function joinSurfaces(list: Surface[]): Surface {
  const cat = (k: 'position' | 'normal' | 'skinWeight') => {
    const out = new Float32Array(list.reduce((s, g) => s + g[k].length, 0));
    let at = 0;
    for (const g of list) { out.set(g[k], at); at += g[k].length; }
    return out;
  };
  const skinIndex = new Uint16Array(list.reduce((s, g) => s + g.skinIndex.length, 0));
  const index: number[] = [];
  let at = 0;
  for (const g of list) {
    skinIndex.set(g.skinIndex, at * 4);
    for (const i of g.index) index.push(i + at);
    at += g.position.length / 3;
  }
  return { position: cat('position'), normal: cat('normal'), skinWeight: cat('skinWeight'), skinIndex, index };
}

/**
  A two-link limb in its plane: the turns that put its end at (tx, ty) from its root,
  given each link's resting direction. `bend` is +1 or -1 for which way the joint points.
*/
export function reach2(l1: number, l2: number, tx: number, ty: number, bend: 1 | -1) {
  const d = Math.max(Math.abs(l1 - l2) + 1e-4, Math.min(l1 + l2 - 1e-4, Math.hypot(tx, ty)));
  const dir = Math.atan2(ty, tx);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const first = dir + bend * a;
  const jx = Math.cos(first) * l1, jy = Math.sin(first) * l1;
  return { first, second: Math.atan2(Math.sin(dir) * d - jy, Math.cos(dir) * d - jx) };
}

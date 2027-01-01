/*
  Clothes, cut from the body they are worn on (people.ts): the skin inside a region, lifted off,
  let down where cloth would hang rather than cling, eased smooth, and clipped clean at the hem
  with the edge turned in. Skirts are turned round the legs instead. Three.js math only.
*/
import type { Surface } from './bodyMesh.ts';
import type { Body } from './people.ts';
import { meshOf } from './people.ts';

/** A signed distance (m), negative inside. */
export type Region = (x: number, y: number, z: number) => number;

export interface Cut {
  region: Region;
  /** How far the cloth stays off the skin (m). */
  gap: Region;
  /** A shape it hangs from: cloth nearer than this goes out to it. */
  over?: Region;
  /** Where it falls straight from what is above it: how far out it is, by direction and height (`fallFrom`). */
  fall?: (x: number, y: number, z: number) => number;
  /** Below this height it is exactly that far out, to meet the rings of `hang`. */
  meet?: number;
  /** Rounds of easing, 0 for what clings. */
  ease?: number;
  /** How far the edge is turned in (m); 0 leaves it open. */
  hem?: number | Region;
}

export function refreshNormals(s: Surface): Surface {
  const p = s.position, n = s.normal.fill(0), idx = s.index;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) { n[v] += nx; n[v + 1] += ny; n[v + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return s;
}

/** Something worn on the skin. */
export function cutFrom(body: Body, fine: boolean, { region, gap, over, fall, meet = -9, ease = 0, hem = 0.008 }: Cut): Surface {
  const { index: tris, skinIndex: si, skinWeight: sw } = meshOf(fine), P = body.position, N = body.normal, points = P.length / 3;
  // From afar the triangles are larger, so a round of easing goes farther and the border must be wider.
  if (!fine) ease = Math.ceil(ease / 5);
  const d = new Float32Array(points).fill(Number.NaN);
  // ---- The skin under it, and a border of skin beyond so the edge eases with the rest ----
  const edge = (ease ? 0.05 : 0.02) * (fine ? 1 : 2), place = new Int32Array(points).fill(-1), from: number[] = [], idx: number[] = [];
  for (let i = 0; i < tris.length; i += 3) {
    let near = false;
    for (let c = 0; c < 3; c++) { const v = tris[i + c]; if (Number.isNaN(d[v])) d[v] = region(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); if (d[v] < edge) near = true; }
    if (!near) continue;
    for (let c = 0; c < 3; c++) { const v = tris[i + c]; if (place[v] < 0) { place[v] = from.length; from.push(v); } idx.push(place[v]); }
  }
  const n = from.length, q = new Float32Array(n * 3), off = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = from[i] * 3;
    let out = gap(P[v], P[v + 1], P[v + 2]);
    off[i] = out;
    if (over) for (let s = 0; s < 8 && out < 0.07; s++) { const e = over(P[v] + N[v] * out, P[v + 1] + N[v + 1] * out, P[v + 2] + N[v + 2] * out); if (e > -0.0005) break; out -= e; }
    for (let c = 0; c < 3; c++) q[i * 3 + c] = P[v + c] + N[v + c] * Math.min(out, 0.07);
  }
  const drop = (i: number) => {
    const x = q[i * 3], z = q[i * 3 + 2], want = fall!(x, q[i * 3 + 1], z), have = Math.hypot(x, z);
    if (have > 0.03 && want > 0 && (have < want || q[i * 3 + 1] < meet)) { q[i * 3] = (x / have) * want; q[i * 3 + 2] = (z / have) * want; }
  };
  if (fall) for (let i = 0; i < n; i++) drop(i);
  // ---- Ease: cloth bridges hollows, and is never nearer the skin than the gap ----
  if (ease) {
    const sum = new Float32Array(n * 3), m = new Float32Array(n);
    for (let round = 0; round < ease; round++) {
      sum.fill(0); m.fill(0);
      for (let i = 0; i < idx.length; i++) {
        const a = idx[i], b = idx[i % 3 === 2 ? i - 2 : i + 1];
        for (let c = 0; c < 3; c++) { sum[a * 3 + c] += q[b * 3 + c]; sum[b * 3 + c] += q[a * 3 + c]; }
        m[a]++; m[b]++;
      }
      for (let i = 0; i < n; i++) {
        const v = from[i] * 3;
        for (let c = 0; c < 3; c++) q[i * 3 + c] += (sum[i * 3 + c] / m[i] - q[i * 3 + c]) * 0.6;
        const e = off[i] - ((q[i * 3] - P[v]) * N[v] + (q[i * 3 + 1] - P[v + 1]) * N[v + 1] + (q[i * 3 + 2] - P[v + 2]) * N[v + 2]);
        if (e > 0) for (let c = 0; c < 3; c++) q[i * 3 + c] += N[v + c] * e;
        if (fall) drop(i);
      }
    }
  }
  // ---- Clip it at the edge, measured on the cloth as it hangs ----
  const cloth: Surface = { position: q, normal: new Float32Array(n * 3), skinIndex: new Uint16Array(n * 4), skinWeight: new Float32Array(n * 4), index: idx }, under = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) under[i * 3 + c] = N[from[i] * 3 + c];
    for (let c = 0; c < 4; c++) { cloth.skinIndex[i * 4 + c] = si[from[i] * 4 + c]; cloth.skinWeight[i * 4 + c] = sw[from[i] * 4 + c] / 255; }
  }
  return clip(cloth, region, hem, under);
}

/** What of a surface is inside a region, its edge turned in by `hem` against `under` (the way out of the body). */
export function clip(whole: Surface, region: Region, hem: number | Region = 0, under: Float32Array = whole.normal): Surface {
  const q = whole.position, idx = whole.index, n = q.length / 3, e = new Float32Array(n);
  for (let i = 0; i < n; i++) e[i] = region(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]);
  // Where along an edge the border runs. Found by halving, since a neckline curves within one triangle.
  const cross = (a: number, b: number) => {
    let from = 0, to = 1;
    for (let n = 0; n < 7; n++) { const t = (from + to) / 2, k = region(q[a * 3] + (q[b * 3] - q[a * 3]) * t, q[a * 3 + 1] + (q[b * 3 + 1] - q[a * 3 + 1]) * t, q[a * 3 + 2] + (q[b * 3 + 2] - q[a * 3 + 2]) * t); if (k < 0 === e[a] < 0) from = t; else to = t; }
    return (from + to) / 2;
  };
  const position: number[] = [], skinIndex: number[] = [], skinWeight: number[] = [], index: number[] = [], made = new Map<number, number>(), border: [number, number][] = [], out1: number[] = [];
  const point = (a: number, b: number, t: number) => {
    const key = a === b ? a : n + a * n + b, known = made.get(key);
    if (known !== undefined) return known;
    for (let c = 0; c < 3; c++) { position.push(q[a * 3 + c] + (q[b * 3 + c] - q[a * 3 + c]) * t); out1.push(under[a * 3 + c] + (under[b * 3 + c] - under[a * 3 + c]) * t); }
    // Held by what holds both ends, so an edge bends with the cloth it was cut from.
    const w = new Map<number, number>();
    for (const [v, k] of a === b ? [[a, 1]] : [[a, 1 - t], [b, t]]) for (let c = 0; c < 4; c++) { const bone = whole.skinIndex[v * 4 + c], q = whole.skinWeight[v * 4 + c] * k; if (q) w.set(bone, (w.get(bone) ?? 0) + q); }
    const best = [...w].sort((p, r) => r[1] - p[1]).slice(0, 4), sum = best.reduce((p, r) => p + r[1], 0) || 1;
    for (let c = 0; c < 4; c++) { skinIndex.push(best[c]?.[0] ?? 0); skinWeight.push((best[c]?.[1] ?? 0) / sum); }
    made.set(key, position.length / 3 - 1);
    return position.length / 3 - 1;
  };
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i], idx[i + 1], idx[i + 2]], ins = t.map((v) => e[v] < 0);
    if (!ins[0] && !ins[1] && !ins[2]) continue;
    const poly: number[] = [];
    let leave = -1, back = -1;
    for (let c = 0; c < 3; c++) {
      const a = t[c], b = t[(c + 1) % 3];
      if (ins[c]) poly.push(point(a, a, 0));
      if (ins[c] !== ins[(c + 1) % 3]) {
        const lo = Math.min(a, b), hi = Math.max(a, b), at = point(lo, hi, cross(lo, hi));
        if (ins[c]) leave = at; else back = at;
        poly.push(at);
      }
    }
    for (let c = 1; c + 1 < poly.length; c++) index.push(poly[0], poly[c], poly[c + 1]);
    if (leave >= 0 && back >= 0) border.push([leave, back]);
  }
  const s = (): Surface => refreshNormals({ position: new Float32Array(position), normal: new Float32Array(position.length), skinIndex: new Uint16Array(skinIndex), skinWeight: new Float32Array(skinWeight), index });
  if (!hem) return s();
  // ---- The hem: an edge with thickness, turned in toward the skin ----
  const lit = s().normal, lip = new Map<number, number>(), turnIn = (v: number) => {
    let to = lip.get(v);
    if (to === undefined) {
      to = position.length / 3; lip.set(v, to);
      const deep = typeof hem === 'number' ? hem : hem(position[v * 3], position[v * 3 + 1], position[v * 3 + 2]);
      for (let c = 0; c < 3; c++) position.push(position[v * 3 + c] - out1[v * 3 + c] * deep);
      for (let c = 0; c < 4; c++) { skinIndex.push(skinIndex[v * 4 + c]); skinWeight.push(skinWeight[v * 4 + c]); }
    }
    return to;
  };
  for (const [a, b] of border) { const c = turnIn(a), g = turnIn(b); index.push(a, c, g, a, g, b); }
  const out = s();
  // Lit like the cloth it ends, so the hem does not glow.
  out.normal.set(lit);
  for (const [v, to] of lip) for (let c = 0; c < 3; c++) out.normal[to * 3 + c] = lit[v * 3 + c];
  return out;
}

/** The same a little further out (m), for a band sewn on. */
export function lifted(s: Surface, by: number): Surface {
  return { ...s, position: s.position.map((v, i) => v + s.normal[i] * by) };
}

/** About how far a point is from a surface, out being positive; 1 where nothing is near. */
export function distanceTo(list: Surface[], cell = 0.03): Region {
  const one = list.map((s) => near(s, cell));
  return (x, y, z) => Math.min(...one.map((d) => d(x, y, z)));
}
function near(s: Surface, cell: number): Region {
  const grid = new Map<number, number[]>(), key = (x: number, y: number, z: number) => (Math.floor(x / cell) + 64) * 65536 + (Math.floor(y / cell) + 64) * 256 + Math.floor(z / cell) + 128;
  const { position: p, normal: n } = s;
  for (let v = 0; v < p.length; v += 3) { const c = key(p[v], p[v + 1], p[v + 2]), l = grid.get(c); if (l) l.push(v); else grid.set(c, [v]); }
  return (x, y, z) => {
    let w = 0, d = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const l = grid.get(key(x + i * cell, y + j * cell, z + k * cell));
      if (l) for (const v of l) {
        const dx = x - p[v], dy = y - p[v + 1], dz = z - p[v + 2], m = Math.exp(-(dx * dx + dy * dy + dz * dz) / 0.0002);
        w += m; d += (dx * n[v] + dy * n[v + 1] + dz * n[v + 2]) * m;
      }
    }
    return w > 1e-6 ? d / w : 1;
  };
}

/** With the inside of the cloth to see where it stands open: the same points, the other way round. */
const lined = (s: Surface, inside: number[]): Surface => ({ ...s, index: [...s.index, ...inside] });
/** The same for what of a surface lies in `where`: up a sleeve, or a leg of shorts. */
export function lining(s: Surface, where: Region): Surface {
  const inside: number[] = [], p = s.position;
  for (let i = 0; i < s.index.length; i += 3) { const v = s.index[i] * 3; if (where(p[v], p[v + 1], p[v + 2]) < 0) inside.push(s.index[i], s.index[i + 2], s.index[i + 1]); }
  return lined(s, inside);
}

/**
  How far from the middle cloth hangs that falls from `top`: as far as the body and `gap`, and no
  more than `draw` a meter nearer than it was above. 0 above the top and out on the arms.
*/
export function fallFrom(body: Body, { top, low, gap, draw, wide = 0.21 }: { top: number; low: number; gap: number; draw: number; wide?: number }) {
  const A = 48, STEP = 0.02, D = Math.ceil((top - low) / STEP) + 1, P = body.position, R = new Float32Array(A * (D + 1));
  for (let v = 0; v < P.length; v += 3) {
    const j = Math.round((top - P[v + 1]) / STEP);
    if (j < -1 || j > D || Math.abs(P[v + 2]) > wide) continue;
    const r = Math.hypot(P[v], P[v + 2]), a = Math.round((Math.atan2(P[v + 2], P[v]) / (Math.PI * 2) + 1) * A);
    for (let i = -2; i <= 2; i++) for (let k = Math.max(0, j - 1); k <= Math.min(D, j + 1); k++) { const c = ((a + i) % A) + k * A; R[c] = Math.max(R[c], r * Math.cos((i / A) * Math.PI * 1.4) + gap); }
  }
  for (let j = 0; j <= D; j++) {
    if (j) for (let i = 0; i < A; i++) R[i + j * A] = Math.max(R[i + j * A], R[i + (j - 1) * A] - draw * STEP);
    // Spanned from one point it rests on to the next.
    for (let n = 0; n < 6; n++) { const old = R.slice(j * A, j * A + A); for (let i = 0; i < A; i++) R[i + j * A] = Math.max(old[i], (old[(i + A - 1) % A] + old[(i + 1) % A]) / 2); }
  }
  return (x: number, y: number, z: number) => {
    const t = (top - y) / STEP;
    if (t < 0 || Math.abs(z) > (y < 1.15 ? 0.3 : wide)) return 0;
    const a = (Math.atan2(z, x) / (Math.PI * 2) + 1) * A, i = Math.floor(a), u = a - i, j = Math.min(D - 1, Math.floor(t)), w = Math.min(1, t - j), g = (p: number, q: number) => R[(p % A) + q * A];
    return ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w) * Math.min(1, 0.94 + t * 0.012);
  };
}

type Hold = (x: number, y: number, z: number) => [number, number, number, number];
const ramp = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/**
  How much of a shirt the `bones` carry (hips, torso, left leg, right leg) round the waist. The
  skin at the side of a hip goes with the thigh; cloth over it mostly does not.
*/
export function holdOf(body: Body, bones: readonly number[]): Hold {
  const H = 24, W = 16, { skinIndex: si, skinWeight: sw } = meshOf(true), P = body.position, held = new Float32Array(H * W * 4), bin = (y: number) => ((y - 0.9) / 0.3) * H;
  for (let v = 0; v < P.length / 3; v++) {
    const y = P[v * 3 + 1];
    if (y < 0.9 || y > 1.2 || Math.abs(P[v * 3 + 2]) > 0.2) continue;
    const a = Math.round((Math.atan2(P[v * 3 + 2], P[v * 3]) / (Math.PI * 2) + 1) * W), b = Math.floor(bin(y));
    for (let j = Math.max(0, b - 1); j <= Math.min(H - 1, b + 1); j++) for (const i of [-1, 0, 1]) for (let c = 0; c < 4; c++) { const q = bones.indexOf(si[v * 4 + c]); if (q >= 0) held[(((a + i) % W) + j * W) * 4 + q] += sw[v * 4 + c] * (i ? 1 : 2); }
  }
  return (x, y, z) => {
    const u = (Math.atan2(z, x) / (Math.PI * 2) + 1) * W, k = Math.floor(u), t = Math.max(0, Math.min(H - 1.001, bin(y) - 0.5)), b = Math.floor(t);
    const at = (q: number) => [b, b + 1].reduce((sum, j) => sum + (held[((k % W) + j * W) * 4 + q] * (1 - u + k) + held[(((k + 1) % W) + j * W) * 4 + q] * (u - k)) * (j === b ? 1 - t + b : t - b), 0);
    const w = [0, 1, 2, 3].map(at), sum = w[0] + w[1] + w[2] + w[3] || 1, legs = (w[2] + w[3]) / sum, keep = 0.3;
    // Below the hips it swings with both legs, more with the nearer, and more in front than behind.
    const own = ramp(1.0, 0.93, y), leg = ramp(0.96, 0.82, y) * (0.62 + 0.18 * Math.max(-1, Math.min(1, x * 20))), right = ramp(-0.12, 0.12, z), want = [1 - leg, 0, leg * (1 - right), leg * right];
    return [w[0] / sum + legs * (1 - keep), w[1] / sum, (w[2] / sum) * keep, (w[3] / sum) * keep].map((q, c) => q * (1 - own) + want[c] * own) as [number, number, number, number];
  };
}
/** Cloth that ends above a joint goes with the limb over it, and is not dragged along by what bends below: `from` gives its share to `to`. */
export function letGo(s: Surface, pairs: readonly (readonly [from: number, to: number])[]): Surface {
  const skinIndex = s.skinIndex.map((b, i) => (s.skinWeight[i] ? pairs.find(([from]) => from === b)?.[1] ?? b : b));
  return { ...s, skinIndex };
}
/** Hands the lower part of a shirt over to that, from `y0` down to `y1`. */
export function holdWith(s: Surface, bones: readonly number[], hold: Hold, y0: number, y1: number): Surface {
  const skinIndex = s.skinIndex.slice(), skinWeight = s.skinWeight.slice();
  for (let i = 0; i < skinWeight.length / 4; i++) {
    const [x, y, z] = [s.position[i * 3], s.position[i * 3 + 1], s.position[i * 3 + 2]], t = ramp(y0, y1, y);
    if (!t || Math.abs(z) > 0.24) continue;
    const w = new Map<number, number>();
    for (let c = 0; c < 4; c++) w.set(skinIndex[i * 4 + c], (w.get(skinIndex[i * 4 + c]) ?? 0) + skinWeight[i * 4 + c] * (1 - t));
    hold(x, y, z).forEach((q, c) => w.set(bones[c], (w.get(bones[c]) ?? 0) + q * t));
    const best = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((a, b) => a + b[1], 0);
    for (let c = 0; c < 4; c++) { skinIndex[i * 4 + c] = best[c]?.[0] ?? 0; skinWeight[i * 4 + c] = (best[c]?.[1] ?? 0) / sum; }
  }
  return { ...s, skinIndex, skinWeight };
}

export interface Hang { top: number; hem: number; bones: readonly number[]; fine: boolean; /** How much it stands off at the hem (m). */ flare: number; rows?: number }
/** The part of a shirt below the waist: rings out at `fall`, held by `hold`. */
export function hang(fall: (x: number, y: number, z: number) => number, hold: Hold, { top, hem, bones, fine, flare, rows }: Hang): Surface {
  const A = fine ? 64 : 24, D = rows ?? (fine ? 11 : 5), position: number[] = [], index: number[] = [], inside: number[] = [], skinIndex: number[] = [], skinWeight: number[] = [];
  for (let j = 0; j <= D + 1; j++) for (let i = 0; i < A; i++) {
    const lip = j > D, a = (i / A) * Math.PI * 2, y = top + (hem - top) * (Math.min(j, D) / D), c = Math.cos(a), s = Math.sin(a);
    // It starts just under the cloth above and comes out from it, so no gap shows.
    const r = fall(c * 0.1, y, s * 0.1) + (fine ? 0.0012 : 0.003) * ramp(top, top - 0.03, y) - 0.0016 * ramp(top - 0.03, top, y) + flare * ramp(0.98, 0.9, y) - (lip ? 0.01 : 0);
    position.push(c * r, y + (lip ? 0.003 : 0), s * r);
    skinIndex.push(...bones); skinWeight.push(...hold(c * 0.1, y, s * r));
    if (j) { const p = (j - 1) * A + i, q = (j - 1) * A + ((i + 1) % A); index.push(p, q, q + A, p, q + A, p + A); if (j > D * 0.4) inside.push(p, q + A, q, p, p + A, q + A); }
  }
  return lined(refreshNormals({ position: new Float32Array(position), normal: new Float32Array(position.length), skinIndex: new Uint16Array(skinIndex), skinWeight: new Float32Array(skinWeight), index }), inside);
}

/** A skirt: rings that fall from the waist, never nearer the body than it is there, widening by `flare` a meter, less `close` in front and behind (so it lies on the legs of who sits down). */
export function skirt(body: Body, { top, hem, flare, close, fold, fine, bones }: { top: number; hem: number; flare: number; close: number; fold: number; fine: boolean; bones: { hips: number; legs: readonly [number, number]; knees: readonly [number, number] } }): Surface {
  const A = fine ? 72 : 28, D = fine ? 22 : 9, P = body.position, reach = new Float32Array(A * (D + 1));
  // How far out the body is, by direction and height.
  for (let v = 0; v < P.length; v += 3) {
    const y = P[v + 1];
    if (y > top + 0.02 || y < hem - 0.02 || Math.abs(P[v + 2]) > 0.3) continue;
    const r = Math.hypot(P[v], P[v + 2]), a = (Math.atan2(P[v + 2], P[v]) / (Math.PI * 2) + 1) * A, j = Math.round(((top - y) / (top - hem)) * D), w = fine ? 2 : 1;
    for (let i = -w; i <= w; i++) for (const k of [j - 1, j, j + 1]) if (k >= 0 && k <= D) { const c = (Math.round(a + i) + A) % A + k * A; reach[c] = Math.max(reach[c], r * Math.cos((i / A) * Math.PI)); }
  }
  const position: number[] = [], index: number[] = [], inside: number[] = [], skinIndex: number[] = [], skinWeight: number[] = [], now = new Float32Array(A), smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j <= D + 1; j++) {
    const lip = j > D, k = Math.min(j, D), y = top + (hem - top) * (k / D), fall = (top - hem) / D;
    for (let i = 0; i < A && !lip; i++) now[i] = Math.max(now[i] + (k ? (flare - close * Math.cos((i / A) * Math.PI * 2) ** 2) * fall : 0), reach[i + k * A] + 0.011);
    // Cloth spans the hollows between one point it rests on and the next.
    for (let n = 0; n < (fine ? 8 : 3) && !lip; n++) { const old = now.slice(); for (let i = 0; i < A; i++) now[i] = Math.max(old[i], (old[(i + A - 1) % A] + old[(i + 1) % A]) / 2); }
    for (let i = 0; i < A; i++) {
      const a = (i / A) * Math.PI * 2, down = (top - y) / (top - hem), wave = fine ? fold * down * (Math.sin(a * 13 + Math.sin(y * 7) * 0.9) * 0.6 + Math.sin(a * 7 + 1.3) * 0.4) : 0, r = now[i] + wave - (lip ? 0.012 : 0), z = Math.sin(a) * r;
      position.push(Math.cos(a) * r, y + (lip ? 0.004 : 0), z);
      const right = smooth(-0.11, 0.11, z), leg = smooth(top - 0.02, top - 0.17, y), knee = smooth(0.56, 0.36, y) * leg;
      skinIndex.push(bones.hips, 0, 0, 0); skinWeight.push(1 - leg, 0, 0, 0);
      const s = right > 0.5 ? 1 : 0, big = Math.max(right, 1 - right), o = skinIndex.length - 4;
      skinIndex[o + 1] = bones.legs[s]; skinWeight[o + 1] = (leg - knee) * big;
      skinIndex[o + 2] = knee > leg - knee ? bones.knees[1 - s] : bones.legs[1 - s]; skinWeight[o + 2] = leg * (1 - big);
      skinIndex[o + 3] = bones.knees[s]; skinWeight[o + 3] = knee * big;
      if (j) { const p = (j - 1) * A + i, q = (j - 1) * A + ((i + 1) % A); index.push(p, q, q + A, p, q + A, p + A); if (j > D * 0.4) inside.push(p, q + A, q, p, p + A, q + A); }
    }
  }
  return lined(refreshNormals({ position: new Float32Array(position), normal: new Float32Array(position.length), skinIndex: new Uint16Array(skinIndex), skinWeight: new Float32Array(skinWeight), index }), inside);
}

/** The sole of a shoe, `side` -1 for the left: the outline of what is over it, a little out, with a tread and a rim. */
export function sole(upper: Surface, side: number, bone: number, fine: boolean): Surface {
  const P = upper.position, pts: [number, number][] = [], A = fine ? 32 : 14;
  for (let v = 0; v < P.length; v += 3) if (P[v + 1] < 0.045 && P[v + 2] * side > 0.04 && Math.abs(P[v + 2]) < 0.3) pts.push([P[v], P[v + 2]]);
  const mid = [0, 1].map((k) => (Math.min(...pts.map((p) => p[k])) + Math.max(...pts.map((p) => p[k]))) / 2);
  // The outline the way a strap pulled round it would lie: the farthest reach in every direction.
  const edge = Array.from({ length: A }, (_, i) => {
    const a = (i / A) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), far = Array.from({ length: 24 }, (_, j) => { const b = (j / 24) * Math.PI * 2; return [Math.cos(b), Math.sin(b), Math.max(...pts.map((p) => (p[0] - mid[0]) * Math.cos(b) + (p[1] - mid[1]) * Math.sin(b))) + 0.0075] as const; });
    return Math.min(...far.map(([x, z, d]) => { const k = x * c + z * s; return k > 0.05 ? d / k : 9; }));
  });
  const position: number[] = [], index: number[] = [], rings = [[0.0015, -0.004], [0.006, 0], [0.019, 0.0005], [0.023, -0.004], [0.026, -0.016]] as const;
  for (const [y, out] of rings) for (let i = 0; i < A; i++) { const a = (i / A) * Math.PI * 2, d = edge[i] + out, x = Math.cos(a) * d; position.push(mid[0] + x, y + 0.006 * Math.max(0, (x - 0.07) / 0.06) ** 2, mid[1] + Math.sin(a) * d); }
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < A; i++) { const p = j * A + i, q = j * A + ((i + 1) % A); index.push(p, p + A, q + A, p, q + A, q); }
  for (let i = 1; i + 1 < A; i++) index.push(0, i, i + 1);
  const n = position.length / 3, skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { skinIndex[i * 4] = bone; skinWeight[i * 4] = 1; }
  return refreshNormals({ position: new Float32Array(position), normal: new Float32Array(position.length), skinIndex, skinWeight, index });
}

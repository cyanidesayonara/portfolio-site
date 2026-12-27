/*
  Palau Municipal d'Esports, the town's basketball hall (1991), in Palau i Parc. After photos of the
  real one: two long curved walls of gray stone, darker at the foot with a band of windows, a thin
  canopy on slim posts all the way round, and a pale yellow-green roof that steps down toward the
  back. The walls stand out past each other at the doors, the right one taller, over a wide flight
  of steps. Built in its own frame round the oval's middle, facing -z; palauGeom.ts has the plan.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed } from './models';
import { glazing, type Pane } from './canalParts';
import { put } from './civicKit';
import { signTexture, rng } from './textures';
import { PALAU, PALAU_DOORS, PALAU_STEPS, PALAU_WINGS } from './palauGeom';

const { a: A, b: B } = PALAU;
/** Top of the dark foot, of the long walls, and of the canopy's inner edge. */
const FOOT = 3.3, WALL = 7.4, EAVE = 9.5;
type P2 = readonly [number, number];
type V3 = [number, number, number];

/** Four-sided faces with their own texture coordinates in meters, gathered into one mesh. */
class Quads {
  pos: number[] = []; uv: number[] = [];
  quad(a: V3, b: V3, c: V3, d: V3, u0: number, u1: number, w: readonly [number, number, number, number]) {
    this.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    this.uv.push(u0, w[0], u1, w[1], u1, w[2], u0, w[0], u1, w[2], u0, w[3]);
  }
  mesh(mat: THREE.Material, tile = 1) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv.map((v) => v / tile), 2));
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
}
/** A wall along `pts` (seen from the right as you walk along them), from `y0` up to `y1` at each point. */
function wall(q: Quads, pts: readonly P2[], y0: number, y1: (i: number) => number, u = 0) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), h0 = y1(i - 1), h1 = y1(i);
    q.quad([ax, y0, az], [bx, y0, bz], [bx, h1, bz], [ax, h0, az], u, u + l, [y0, y0, h1, h0]);
    u += l;
  }
}
/** A flat or sloping band between two lines of points of the same count. */
function band(q: Quads, inner: readonly P2[], outer: readonly P2[], yi: number, yo: number, up: boolean) {
  for (let i = 1; i < inner.length; i++) {
    const p: V3 = [inner[i - 1][0], yi, inner[i - 1][1]], r: V3 = [inner[i][0], yi, inner[i][1]], s: V3 = [outer[i][0], yo, outer[i][1]], t: V3 = [outer[i - 1][0], yo, outer[i - 1][1]];
    if (up) q.quad(p, r, s, t, i, i + 1, [0, 0, 1, 1]); else q.quad(t, s, r, p, i, i + 1, [0, 0, 1, 1]);
  }
}
/** The oval scaled by `k`, from angle `from` to `to`, counted from +x toward +z. */
const oval = (k: number, from: number, to: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = from + ((to - from) * i) / n;
  return [Math.cos(t) * A * k, Math.sin(t) * B * k] as const;
});

let slabMap: THREE.CanvasTexture | undefined;
/** Rows of long stone slabs, no two quite the same gray: `SLAB` meters to a repeat. */
const SLAB = 4.8;
function slabs() {
  if (slabMap) return slabMap;
  const c = document.createElement('canvas'), g = c.getContext('2d')!, r = rng(77), rows = 8, cols = 4, w = 128, h = 64;
  c.width = c.height = 512;
  for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) {
    const v = 176 + Math.round(r() * 30), off = [0, 44, 86, 22][y % 4], px = x * w + off;
    // The slab that runs off one side comes back in on the other.
    const col = x < 0 ? '' : `rgb(${v},${v - 2},${v - 8})`;
    for (const at of [px, px - 512]) if (col) {
      g.fillStyle = col; g.fillRect(at, y * h, w, h);
      g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(at, y * h + r() * h, w, 5 + r() * 9);
      g.fillStyle = 'rgba(60,60,58,0.34)'; g.fillRect(at, y * h, w, 1.5); g.fillRect(at, y * h, 1.5, h);
    }
  }
  slabMap = new THREE.CanvasTexture(c);
  slabMap.wrapS = slabMap.wrapT = THREE.RepeatWrapping;
  slabMap.colorSpace = THREE.SRGBColorSpace;
  slabMap.anisotropy = 8;
  return slabMap;
}
let stones: { light: THREE.MeshStandardMaterial; dark: THREE.MeshStandardMaterial } | undefined;
const stone = () => stones ??= {
  light: new THREE.MeshStandardMaterial({ map: slabs(), roughness: 0.9 }),
  dark: new THREE.MeshStandardMaterial({ map: slabs(), color: 0x85878b, roughness: 0.85 }),
};

export function* makePalau(): Generator<void, { group: THREE.Group; panes: Pane[] }, void> {
  const g = new THREE.Group(), panes: Pane[] = [];
  const steel = M(0xdcdad2, 0.5, 0.2), frame = M(0x3b4148, 0.45, 0.4), shade = M(0x453b35, 0.95), slab = M(0xc9c5ba, 0.9), roofM = M(0xd9d79a, 0.6, 0.1), rib = M(0xc5c485, 0.6, 0.1), under = M(0x9a9a92, 0.8);
  const light = new Quads(), dark = new Quads(), recess = new Quads(), top = new Quads(), below = new Quads(), roof = new Quads();
  /** Stone in two tones: dark up to `FOOT`, light above. */
  const stoneWall = (pts: readonly P2[], h: (i: number) => number, u = 0) => { wall(dark, pts, 0, () => FOOT, u); wall(light, pts, FOOT, h, u); };
  const lid = (pts: readonly P2[], back: readonly P2[], h: (i: number) => number) => {
    for (let i = 1; i < pts.length; i++) light.quad([pts[i - 1][0], h(i - 1), pts[i - 1][1]], [pts[i][0], h(i), pts[i][1]], [back[i][0], h(i), back[i][1]], [back[i - 1][0], h(i - 1), back[i - 1][1]], 0, 1, [0, 0, 0.5, 0.5]);
  };

  // ---- The long walls: once round the back from the left of the doors to the right of them. ----
  const at = (z: number) => Math.asin(z / B), N = 48;
  const a0 = at(-6.4), a1 = Math.PI - at(-7), body = oval(1, a0, a1, N);
  const S = PALAU_STEPS, D = PALAU_DOORS, [li, lo] = PALAU_WINGS.left, [ro, ri] = PALAU_WINGS.right;
  // From the oval on: straight ahead to the wall on the left, and along the one on the right to where
  // its top climbs past the canopy. `k` scales the oval, `off` moves the straight parts to match.
  const ahead = [-15.4, -13, -10.8, -8.6], beside = [0.9, 0.75, 0.6], rl = Math.hypot(ri[0] - ro[0], ri[1] - ro[1]);
  const round = (k: number, off: number): P2[] => [
    ...ahead.map((z) => [body[0][0] + off, z] as const), ...oval(k, a0, a1, N),
    ...beside.map((t) => [ro[0] + (ri[0] - ro[0]) * t - ((ri[1] - ro[1]) / rl) * off, ro[1] + (ri[1] - ro[1]) * t + ((ri[0] - ro[0]) / rl) * off] as const),
  ];
  const gap = round(0.92, -1.1), front = Math.sqrt(1 - (D.z / B) ** 2) * A;
  // Walked with the outside on the right hand.
  const walls = round(1, 0).slice(0, ahead.length + N + 1).reverse();
  stoneWall(walls, () => WALL);
  lid(walls, gap.slice(0, walls.length).reverse(), () => WALL);
  wall(recess, [...gap].reverse(), WALL - 0.2, () => EAVE + 0.1);
  wall(recess, [gap[0], [li[0] + 0.3, D.z + 0.3]], WALL - 1, () => EAVE + 0.1);
  // A flat roof over everything inside, below the big one.
  for (const [i, p] of gap.entries()) if (i) below.quad([0, EAVE + 0.1, 0], [p[0], EAVE + 0.1, p[1]], [gap[i - 1][0], EAVE + 0.1, gap[i - 1][1]], [0, EAVE + 0.1, 0], 0, 1, [0, 0, 1, 1]);
  for (const [p, q] of [[gap[0], [front, D.z]], [[front, D.z], [-front, D.z]], [[-front, D.z], gap[gap.length - 1]]] as const) below.quad([0, EAVE + 0.1, 0], [p[0], EAVE + 0.1, p[1]], [q[0], EAVE + 0.1, q[1]], [0, EAVE + 0.1, 0], 0, 1, [0, 0, 1, 1]);
  yield;
  // Windows in the foot, in threes, and a few in the stone above; one bay is the side door.
  const win = (i: number, y: number, h: number, seed: number) => {
    const [ax, az] = body[i], [bx, bz] = body[i + 1], l = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, ry = Math.atan2(mx / (A * A), mz / (B * B)), out = 0.03;
    panes.push(...glazing(g, { x: mx + Math.sin(ry) * out, z: mz + Math.cos(ry) * out, ry, len: l - 0.24, y, h, n: 1, seed, frame }));
  };
  const DOOR = 7;
  for (let i = 1; i < N - 1; i++) {
    if (i % 4 !== 0 && Math.abs(i - DOOR) > 1) win(i, 1.75, 1.7, i);
    if (i % 12 === 9 || i % 12 === 10) win(i, 5.4, 1.2, i + 3);
  }
  yield;
  // The canopy: a thin roof over the gap above the walls, tipped up a little, on slim posts.
  const inner = round(0.9, -1.3), outer = round(1.07, 0.95), posts = round(0.985, -0.2), high = round(1.05, 0.7);
  band(top, inner, outer, EAVE + 0.16, EAVE + 0.62, true);
  band(below, inner, outer, EAVE, EAVE + 0.5, false);
  wall(top, [...outer].reverse(), EAVE + 0.5, () => EAVE + 0.62);
  for (let i = 0; i < posts.length; i += i < ahead.length ? 1 : 2) {
    const [px, pz] = posts[i], [gx, gz] = gap[i], [hx, hz] = high[i];
    put(g, cyl(0.06, 0.06, EAVE + 0.36 - WALL, steel, 7), px, (EAVE + 0.36 + WALL) / 2, pz);
    g.add(rod(new THREE.Vector3(gx, EAVE - 0.02, gz), new THREE.Vector3(hx, EAVE + 0.38, hz), 0.05, steel, 5));
    if (i % 12 === 0) yield;
  }

  // ---- The roof: four lengths, each lower than the one before it, ribbed down the sides. ----
  const K = 0.86, RB = B * K, RA = A * K, half = (z: number) => RA * Math.sqrt(Math.max(0, 1 - (z / RB) ** 2));
  for (const [z0, z1, h0, h1] of [[-11.4, 0, 11.6, 13.9], [0, 4.7, 12.3, 12.9], [4.7, 8.7, 11.4, 11.9], [8.7, 12.46, 10.6, 11]] as const) {
    const n = 10, zs = Array.from({ length: n + 1 }, (_, i) => z0 + ((z1 - z0) * i) / n), h = (i: number) => h0 + ((h1 - h0) * i) / n;
    const right = zs.map((z) => [-half(z), z] as const), left = zs.map((z) => [half(z), z] as const);
    wall(roof, right, EAVE - 0.4, h);
    wall(roof, [...left].reverse(), EAVE - 0.4, (i) => h(n - i));
    for (let i = 1; i <= n; i++) roof.quad([right[i - 1][0], h(i - 1), zs[i - 1]], [right[i][0], h(i), zs[i]], [left[i][0], h(i), zs[i]], [left[i - 1][0], h(i - 1), zs[i - 1]], 0, 1, [0, 0, 1, 1]);
    wall(roof, [left[0], right[0]], EAVE - 0.4, () => h0);
    // The step down: a strip of windows looking back over the next length.
    wall(roof, [right[n], left[n]], EAVE - 0.4, () => h1);
    if (z1 < 9) panes.push(...glazing(g, { x: 0, z: z1 + 0.03, ry: 0, len: half(z1) * 2 - 1.2, y: h1 - 0.62, h: 0.7, n: 8, seed: Math.round(z1), frame }));
    for (let z = z0 + 0.35; z < z1; z += 0.62) for (const s of [-1, 1]) {
      const t = (z - z0) / (z1 - z0), hh = h0 + (h1 - h0) * t, m = put(g, box(0.07, hh - EAVE - 0.25, 0.07, rib), s * (half(z) + 0.02), (hh + EAVE + 0.25) / 2, z);
      m.castShadow = false;
    }
    yield;
  }

  // ---- The doors, set back between the two walls. ----
  wall(recess, [[front, D.z], [-front, D.z]], 0, () => EAVE + 0.4);
  panes.push(...glazing(g, { x: 0, z: D.z - 0.06, ry: Math.PI, len: D.half * 2 - 0.3, y: S.h + 1.95, h: 3.7, n: 8, seed: 4, frame }));
  for (const x of [-3.2, -1.95, -0.65, 0.65, 1.95, 3.2]) put(g, cyl(0.02, 0.02, 0.6, steel, 6), x + 0.12, S.h + 1.1, D.z - 0.2);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.86, 0.12), new THREE.MeshStandardMaterial({ map: signTexture("Palau d'Esports", 'Bàsquet', '#5d8a3a', { bg: '#e9ecdf', fg: '#2f3a2c', aspect: 8.4 / 0.86 }), roughness: 0.6 }));
  put(g, sign, 0, S.h + 4.4, D.z - 0.22, Math.PI);
  // Its canopy, held by one round column.
  const lip = new Quads(), cy = 6.7, C: [number, number][] = [[-D.half, D.z], [-D.half, -16.1], [7.2, -15.2], [D.half + 0.4, D.z]];
  lip.quad([C[0][0], cy, C[0][1]], [C[3][0], cy, C[3][1]], [C[2][0], cy + 0.2, C[2][1]], [C[1][0], cy + 0.2, C[1][1]], 0, 1, [0, 0, 1, 1]);
  lip.quad([C[1][0], cy - 0.12, C[1][1]], [C[2][0], cy - 0.12, C[2][1]], [C[3][0], cy - 0.3, C[3][1]], [C[0][0], cy - 0.3, C[0][1]], 0, 1, [0, 0, 1, 1]);
  wall(lip, [C[2], C[1]], cy - 0.12, () => cy + 0.2);
  g.add(lip.mesh(under));
  put(g, cyl(0.17, 0.17, cy - S.h - 0.1, frame, 14), 1.3, (cy + S.h - 0.1) / 2, -14.9);

  // The two walls that stand out at the doors: faces, backs, ends and sloping tops.
  const stand = (p: P2, q: P2, hp: number, hq: number, th: number) => {
    // `p` to `q` with the open side on the right; the wall is `th` thick behind it.
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l * th, nz = (q[0] - p[0]) / l * th, pb: P2 = [p[0] + nx, p[1] + nz], qb: P2 = [q[0] + nx, q[1] + nz], h = [hp, hq];
    stoneWall([p, q], (i) => h[i]); stoneWall([qb, pb], (i) => h[1 - i]);
    stoneWall([q, qb], () => hq); stoneWall([pb, p], () => hp);
    lid([p, q], [pb, qb], (i) => h[i]);
  };
  stand(lo, li, 10.9, 7.7, 0.55);
  stand(ro, ri, 12.4, WALL + 0.5, 0.55);
  stand([ro[0], D.z], [ro[0], ro[1]], 9.2, 12.4, 0.5);
  yield;
  // Three flagpoles and a window on the left wall, and long windows in the right one.
  const face = (p: P2, q: P2, t: number, out: number): [number, number, number] => {
    const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz);
    return [p[0] + dx * t + (dz / l) * out, p[1] + dz * t - (dx / l) * out, Math.atan2(dz, -dx)];
  };
  for (const t of [0.2, 0.34, 0.48]) { const [x, z] = face(lo, li, t, 0.28); put(g, cyl(0.03, 0.04, 4.6, frame, 7), x, 6.1, z); put(g, box(0.1, 0.1, 0.3, frame), x, 4.1, z); }
  { const [x, z, ry] = face(lo, li, 0.72, 0.03); panes.push(...glazing(g, { x, z, ry, len: 1.3, y: 4.2, h: 1.5, n: 1, seed: 1, frame })); }
  for (const [i, t] of [0.34, 0.6, 0.86].entries()) { const [x, z, ry] = face(ro, ri, t, 0.03); panes.push(...glazing(g, { x, z, ry, len: 2.6, y: 4.3, h: 1.3, n: 2, seed: i + 2, frame })); }

  // ---- The steps, round three sides of the landing. ----
  for (let k = 0; k < S.n; k++) {
    const h = (S.h * (k + 1)) / S.n, e = S.run * (1 - k / S.n), x = S.half + e, z0 = S.front - e;
    put(g, box(x * 2, S.h / S.n + 0.01, S.back - z0, slab), 0, h - S.h / S.n / 2, (z0 + S.back) / 2);
  }
  // A door up the side toward the park, with its own stair along the wall and a shelter over it.
  {
    const x = A + 0.05, z = (body[DOOR][1] + body[DOOR + 1][1]) / 2, st = 9;
    put(g, box(0.14, 2.5, 1.5, frame), x - 0.02, 4.55, z);
    put(g, box(1.3, 0.16, 1.9, slab), x + 0.6, 3.22, z);
    for (let i = 0; i < st; i++) put(g, box(1.2, (3.3 * (st - i)) / (st + 1), 0.36, slab), x + 0.62, (3.3 * (st - i)) / (st + 1) / 2, z + 1.1 + i * 0.36);
    put(g, box(1.7, 0.12, 2.6, under), x + 0.75, 6.1, z);
    for (const [y, zz, l] of [[4.2, z - 0.95, 1.2]] as const) put(g, box(l, 0.06, 0.06, frame), x + 0.65, y, zz);
    g.add(rod(new THREE.Vector3(x + 1.22, 4.2, z + 0.9), new THREE.Vector3(x + 1.22, 1.2, z + 1.1 + st * 0.36), 0.035, frame, 6));
    for (let i = 0; i <= 4; i++) put(g, cyl(0.02, 0.02, 0.95, frame, 5), x + 1.22, 3.7 - i * 0.74, z + 0.95 + i * 0.82);
  }
  g.add(light.mesh(stone().light, SLAB), dark.mesh(stone().dark, SLAB), recess.mesh(shade), top.mesh(steel), below.mesh(under), roof.mesh(roofM));
  shadowed(g, true, true);
  return { group: g, panes };
}

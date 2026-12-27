/*
  Four buildings that stand alone and are seen from every side: the Torre Arnús and Can Solei in
  the park of that name, the yacht club in the port, and the Màgica shopping center. Each is built
  around the origin with its front toward -z, and returns where its window panes go (the town's
  instanced windows; canalParts.ts `Pane`).
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed } from './models';
import { glazing, type Pane } from './canalParts';
import { slab } from './clutter';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const adder = (g: THREE.Object3D) => <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };

/** A tiled hipped roof w by d at the eaves, `h` tall; `gable` closes the ends upright instead. */
export function tileRoof(w: number, d: number, h: number, tile: THREE.Material, gable = false) {
  const g = new THREE.Group(), r = gable ? w / 2 : Math.max(0.01, w / 2 - d / 2), long = gable || w >= d;
  const [W, D, R] = long ? [w / 2, d / 2, r] : [w / 2, d / 2, 0.01];
  const A = V(-W, 0, D), B = V(W, 0, D), C = V(W, 0, -D), E = V(-W, 0, -D), P = V(-R, h, 0), Q = V(R, h, 0);
  const pos: number[] = [];
  const tri = (...p: THREE.Vector3[]) => { for (const q of p) pos.push(q.x, q.y, q.z); };
  tri(A, B, Q); tri(A, Q, P); tri(C, E, P); tri(C, P, Q);
  if (!gable) { tri(B, C, Q); tri(E, A, P); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, tile));
  // Rows of cover tiles running up each slope to the ridge or the hip.
  const step = 0.42;
  for (const s of [-1, 1]) for (let x = -W + 0.2; x < W; x += step) {
    const k = Math.abs(x) <= R ? 1 : (W - Math.abs(x)) / (W - R);
    g.add(rod(V(x, 0.02, s * D), V(x, h * k + 0.02, s * D * (1 - k)), 0.075, tile, 5));
  }
  if (!gable) for (const s of [-1, 1]) for (let z = -D + 0.2; z < D; z += step) {
    const k = 1 - Math.abs(z) / D;
    g.add(rod(V(s * W, 0.02, z), V(s * (W - (W - R) * k), h * k + 0.02, z), 0.075, tile, 5));
  }
  g.add(rod(P, Q, 0.13, tile, 6));
  if (!gable) for (const [a, b] of [[A, P], [B, Q], [C, Q], [E, P]]) g.add(rod(a, b, 0.12, tile, 6));
  return g;
}

/** A framed window with a sill, and shutters folded back when a material is given. */
export function windowAt(g: THREE.Object3D, panes: Pane[], x: number, y: number, z: number, ry: number, w: number, h: number, frame: THREE.Material, shutter: THREE.Material | null, seed: number) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (o: THREE.Mesh, u: number, v: number, out: number) => { o.position.set(x + u * c + out * s, y + v, z - u * s + out * c); o.rotation.y = ry; g.add(o); };
  for (const k of [-1, 1]) at(box(0.14, h + 0.28, 0.14, frame), k * (w / 2 + 0.07), 0, 0.05);
  at(box(w + 0.28, 0.16, 0.16, frame), 0, h / 2 + 0.08, 0.06);
  at(box(w + 0.4, 0.12, 0.28, frame), 0, -h / 2 - 0.06, 0.1);
  at(box(0.05, h, 0.05, frame), 0, 0, 0.04);
  at(box(w, 0.05, 0.05, frame), 0, h * 0.18, 0.04);
  if (shutter) for (const k of [-1, 1]) {
    at(box(w / 2, h, 0.05, shutter), k * (w * 0.75 + 0.16), 0, 0.1);
    for (let j = 0; j < 7; j++) at(box(w / 2 - 0.12, 0.05, 0.03, shutter), k * (w * 0.75 + 0.16), -h / 2 + (j + 0.7) * (h / 7.4), 0.135);
  }
  panes.push({ x: x - 0.02 * s, y, z: z - 0.02 * c, ry, w, h, lit: (seed * 7) % 5 > 1 });
}

/** A block with round-headed openings through it, for porches: `n` arches over `len`. */
export function arcade(len: number, h: number, n: number, depth: number, m: THREE.Material) {
  const s = new THREE.Shape([new THREE.Vector2(-len / 2, 0), new THREE.Vector2(len / 2, 0), new THREE.Vector2(len / 2, h), new THREE.Vector2(-len / 2, h)]);
  const p = len / n, r = p / 2 - 0.24;
  for (let i = 0; i < n; i++) {
    const c = -len / 2 + (i + 0.5) * p, q: THREE.Vector2[] = [new THREE.Vector2(c - r, 0.001)];
    for (let k = 0; k <= 12; k++) { const a = Math.PI - (k / 12) * Math.PI; q.push(new THREE.Vector2(c + Math.cos(a) * r, h - 0.45 - r + Math.sin(a) * r)); }
    q.push(new THREE.Vector2(c + r, 0.001));
    s.holes.push(new THREE.Path(q));
  }
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), m);
}

function balustrade(g: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, y: number, m: THREE.Material) {
  const len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(x1 - x0) > Math.abs(z1 - z0), n = Math.max(2, Math.round(len / 0.32));
  for (const [v, t] of [[0.06, 0.12], [0.86, 0.12]]) { const b = box(along ? len : 0.2, t, along ? 0.2 : len, m); b.position.set((x0 + x1) / 2, y + v, (z0 + z1) / 2); g.add(b); }
  for (let i = 0; i <= n; i++) {
    const t = i / n, end = i === 0 || i === n, b = end ? box(0.24, 0.96, 0.24, m) : cyl(0.045, 0.075, 0.7, m, 7);
    b.position.set(x0 + (x1 - x0) * t, y + (end ? 0.48 : 0.46), z0 + (z1 - z0) * t);
    g.add(b);
  }
}

/**
  Ca l'Arnús, the banker's house in the park, after photos and the aerial photo: a three-floor
  middle block with a slightly forward center bay, under a hipped tile roof with a glazed lantern;
  a wing on each side whose upper floor is an open arcade with a terrace on top; and a porch on
  columns with a balcony. Shown whole, not walled up as it stands today. `W` by `D` holds all of it;
  front at -z.
*/
export function makeTorreArnus(W: number, D: number) {
  const g = new THREE.Group(), put = adder(g), panes: Pane[] = [];
  const wall = M(0xdcc79b, 0.9), trim = M(0xeadcb8, 0.86), base = M(0xb5a588, 0.92), tile = M(0xb2563a, 0.9), floor = M(0xc07a5c, 0.9), wood = M(0x5c3d26, 0.75), iron = M(0x2f343b, 0.5, 0.5), inner = M(0xc9b083, 0.92);
  const C = 8.4, L = 10.6, F1 = 3.9, F2 = 7.0, H = 9.2, wing = (W - C) / 2 - 0.1, zc = D / 2 - L / 2 - 0.2, front = zc - L / 2, back = zc + L / 2;
  put(box(C, H, L, wall), 0, H / 2, zc);
  put(box(3.2, H, 0.5, wall), 0, H / 2, front - 0.05);
  put(box(W, 0.55, L + 0.16, base), 0, 0.27, zc);
  for (const [y, t, o] of [[F1, 0.2, 0.2], [F2, 0.22, 0.26], [H - 0.32, 0.16, 0.3], [H - 0.04, 0.26, 0.8]] as const) {
    put(box(C + o, t, L + o, trim), 0, y, zc);
    put(box(3.2 + o, t, 0.5 + o, trim), 0, y, front - 0.05);
  }
  // Corner stones laid in courses on the middle block and on the center bay.
  for (let i = 0; i < 13; i++) {
    const y = 0.8 + i * 0.62;
    for (const s of [-1, 1]) {
      put(box(i % 2 ? 0.5 : 0.7, 0.5, 0.1, trim), s * (C / 2 - (i % 2 ? 0.25 : 0.35)), y, front - 0.02);
      put(box(0.5, 0.5, 0.1, trim), s * 1.35, y, front - 0.31);
      put(box(i % 2 ? 0.5 : 0.7, 0.5, 0.1, trim), s * (C / 2 - (i % 2 ? 0.25 : 0.35)), y, back + 0.02);
    }
  }
  // The roof, its lantern over the stairwell, and four chimneys.
  put(tileRoof(C + 0.9, L + 0.9, 1.7, tile), 0, H + 0.08, zc);
  const LY = H + 1.2;
  put(box(2.3, 1.4, 2.3, trim), 0, LY + 0.3, zc);
  for (let i = 0; i < 4; i++) {
    const ry = (i * Math.PI) / 2;
    windowAt(g, panes, Math.sin(ry) * 1.15, LY + 0.58, zc + Math.cos(ry) * 1.15, ry, 1.5, 0.62, trim, null, 5 + i);
  }
  put(tileRoof(2.9, 2.9, 0.7, tile), 0, LY + 1.02, zc);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { put(box(0.5, 1.6, 0.5, wall), x * (C / 2 - 0.6), H + 0.8, zc + z * (L / 2 - 1)); put(box(0.66, 0.12, 0.66, trim), x * (C / 2 - 0.6), H + 1.64, zc + z * (L / 2 - 1)); }
  let seed = 1;
  const hood = (x: number, y: number, z: number, w: number) => put(box(w, 0.13, 0.36, trim), x, y, z);
  const railing = (x: number, z: number, w: number, y: number) => {
    for (const v of [0.08, 0.9]) put(box(w, 0.04, 0.04, iron), x, y + v, z);
    for (let i = 0; i <= 8; i++) put(cyl(0.012, 0.012, 0.84, iron, 4), x - w / 2 + (i * w) / 8, y + 0.48, z);
  };
  for (const x of [-2.75, 2.75]) {
    windowAt(g, panes, x, 2.2, front, Math.PI, 1.15, 2.0, trim, null, seed++);
    windowAt(g, panes, x, 5.4, front, Math.PI, 1.05, 2.1, trim, null, seed++);
    hood(x, 6.72, front - 0.12, 1.6);
    railing(x, front - 0.24, 1.4, 4.32);
    windowAt(g, panes, x, 8.0, front, Math.PI, 0.8, 0.62, trim, null, seed++);
  }
  windowAt(g, panes, 0, 5.35, front - 0.3, Math.PI, 1.1, 2.3, trim, null, seed++);
  windowAt(g, panes, 0, 8.05, front - 0.3, Math.PI, 0.72, 0.6, trim, null, seed++);
  // A round-headed pediment with a carved shield over the balcony door.
  put(new THREE.Mesh(slab([[-1, 0], [1, 0], ...Array.from({ length: 9 }, (_, i): [number, number] => { const a = ((i + 0.5) / 9) * Math.PI; return [Math.cos(a) * 0.95, 0.12 + Math.sin(a) * 0.42]; })], 0.24, 0), trim), 0, 6.68, front - 0.36);
  put(box(0.34, 0.4, 0.1, inner), 0, 6.86, front - 0.52);
  for (const x of [-2.8, 0, 2.8]) {
    windowAt(g, panes, x, 2.2, back, 0, 1.1, 1.9, trim, null, seed++);
    windowAt(g, panes, x, 5.4, back, 0, 1.0, 1.9, trim, null, seed++);
    windowAt(g, panes, x, 8.0, back, 0, 0.8, 0.62, trim, null, seed++);
  }
  // The porch: columns in pairs at its corners, a balcony on it, and steps down.
  const PW = 5.8, PD = 2.1, pz = front - PD, step = M(0xcfc3a8, 0.9);
  put(box(PW + 0.3, 0.55, PD, base), 0, 0.27, front - PD / 2);
  for (const x of [-PW / 2 + 0.35, -PW / 2 + 1.15, PW / 2 - 1.15, PW / 2 - 0.35]) {
    put(box(0.5, 0.14, 0.5, trim), x, 0.62, pz + 0.35);
    put(cyl(0.16, 0.2, F1 - 1.15, trim, 14), x, 0.69 + (F1 - 1.15) / 2, pz + 0.35);
    put(cyl(0.26, 0.17, 0.12, trim, 14), x, F1 - 0.42, pz + 0.35);
    put(box(0.5, 0.1, 0.5, trim), x, F1 - 0.31, pz + 0.35);
  }
  put(box(PW, 0.4, PD, trim), 0, F1 - 0.06, front - PD / 2);
  put(box(PW - 0.3, 0.03, PD - 0.3, floor), 0, F1 + 0.15, front - PD / 2);
  balustrade(g, -PW / 2 + 0.14, pz + 0.16, PW / 2 - 0.14, pz + 0.16, F1 + 0.14, trim);
  for (const s of [-1, 1]) balustrade(g, s * (PW / 2 - 0.14), pz + 0.16, s * (PW / 2 - 0.14), front - 0.12, F1 + 0.14, trim);
  for (let i = 0; i < 3; i++) put(box(2.6, 0.42 - i * 0.14, 0.34, step), 0, (0.42 - i * 0.14) / 2, pz - 0.17 - i * 0.32);
  put(box(1.7, 2.8, 0.12, trim), 0, 1.95, front - 0.32);
  for (const s of [-1, 1]) { put(box(0.68, 2.5, 0.1, wood), s * 0.35, 1.8, front - 0.38); for (const y of [1.25, 2.4]) put(box(0.44, 0.8, 0.04, M(0x6f4b30, 0.75)), s * 0.35, y, front - 0.44); }
  // The wings.
  const arch = (r: number, h: number): [number, number][] => {
    const p: [number, number][] = [[-r, 0], [r, 0]];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; p.push([Math.cos(a) * r, h - r + Math.sin(a) * r]); }
    return p;
  };
  for (const s of [-1, 1]) {
    const x = s * (C / 2 + wing / 2), out = s * (C / 2 + wing), top = F2 - F1 - 0.2;
    put(box(wing, F1 - 0.1, L, wall), x, (F1 - 0.1) / 2, zc);
    put(box(wing + 0.1, 0.2, L + 0.2, trim), x, F1, zc);
    // The open upper floor: arches along the side, one at each end, a warm back wall and a ceiling.
    const side = put(arcade(L, top, 6, 0.3, wall), out - s * 0.15, F1 + 0.1, zc);
    side.rotation.y = Math.PI / 2;
    for (const z of [front + 0.15, back - 0.15]) put(arcade(wing, top, 1, 0.3, wall), x, F1 + 0.1, z);
    put(box(0.04, top, L - 0.7, inner), s * (C / 2 + 0.03), F1 + 0.1 + top / 2, zc);
    for (const z of [-3.6, 0, 3.6]) put(box(0.08, 2.1, 1.0, wood), s * (C / 2 + 0.06), F1 + 1.15, zc + z);
    put(box(wing, 0.16, L, trim), x, F2 - 0.04, zc);
    put(box(wing + 0.24, 0.16, L + 0.24, trim), x, F2 + 0.08, zc);
    put(box(wing - 0.3, 0.03, L - 0.3, floor), x, F2 + 0.18, zc);
    for (const z of [front + 0.14, back - 0.14]) { balustrade(g, s * (C / 2 + 0.2), z, out - s * 0.14, z, F2 + 0.16, trim); balustrade(g, s * (C / 2 + 0.3), z, out - s * 0.3, z, F1 + 0.1, trim); }
    balustrade(g, out - s * 0.14, front + 0.14, out - s * 0.14, back - 0.14, F2 + 0.16, trim);
    balustrade(g, out - s * 0.15, front + 0.3, out - s * 0.15, back - 0.3, F1 + 0.1, trim);
    // Below: a round-headed garden door in front, windows along the side.
    put(new THREE.Mesh(slab(arch(0.86, 2.95), 0.14, 0), trim), x, 0.3, front - 0.02);
    put(new THREE.Mesh(slab(arch(0.66, 2.7), 0.2, 0), wood), x, 0.3, front - 0.02);
    for (let i = 0; i < 2; i++) put(box(1.9, 0.3 - i * 0.15, 0.32, step), x, (0.3 - i * 0.15) / 2, front - 0.24 - i * 0.3);
    for (const z of [-4, -1.35, 1.35, 4]) windowAt(g, panes, out, 2.1, zc + z, (s * Math.PI) / 2, 0.95, 1.7, trim, null, seed++);
    windowAt(g, panes, x, 2.1, back, 0, 0.95, 1.7, trim, null, seed++);
    for (const z of [-3.2, 0, 3.2]) windowAt(g, panes, s * C / 2, 8.15, zc + z, (s * Math.PI) / 2, 0.8, 0.6, trim, null, seed++);
  }
  shadowed(g, true, true);
  return { group: g, panes };
}

/**
  Can Solei, after photos of the two twin houses there: cream walls with pink string courses, two
  floors of five open arches looking onto the plane-tree avenue, a terrace over them, and a low
  gable set back behind it. Front at +z.
*/
export function makeCanSolei(W: number, D: number) {
  const g = new THREE.Group(), put = adder(g), panes: Pane[] = [];
  const wall = M(0xf0e5cd, 0.9), pink = M(0xd59a8a, 0.86), inner = M(0xe3cf9f, 0.92), tile = M(0xad5a3c, 0.92), floor = M(0xc07a5c, 0.9), wood = M(0x5c3d26, 0.78), iron = M(0x2f343b, 0.5, 0.5), base = M(0xc9bda5, 0.92);
  const G = 2.7, F1 = 3.7, F2 = 7.0, H = 8.7, R = 2.1, B = D - G, zb = -D / 2 + B / 2, wallZ = D / 2 - G, zg = D / 2 - G / 2;
  put(new THREE.Mesh(slab([[-W / 2, 0], [W / 2, 0], [W / 2, H], [0, H + R], [-W / 2, H]], B, 0), wall), 0, 0, zb);
  const roof = put(tileRoof(B + 0.7, W + 1, (R * (W + 1)) / W, tile, true), 0, H - 0.12, zb);
  roof.rotation.y = Math.PI / 2;
  put(box(W + 0.1, 0.5, B + 0.1, base), 0, 0.25, zb);
  for (const y of [F1, F2]) put(box(W + 0.14, 0.14, B + 0.14, pink), 0, y, zb);
  // The galleries: two floors of arches, open to the ends, with doors on the back wall.
  for (const [y, h] of [[0.02, F1 - 0.16], [F1 + 0.12, F2 - F1 - 0.24]] as const) {
    put(arcade(W, h, 5, 0.4, wall), 0, y, D / 2 - 0.2);
    for (const s of [-1, 1]) { const e = put(arcade(G - 0.4, h, 1, 0.4, wall), s * (W / 2 - 0.2), y, zg - 0.2); e.rotation.y = Math.PI / 2; }
    put(box(W - 0.8, h, 0.04, inner), 0, y + h / 2, wallZ + 0.03);
    for (let i = 0; i < 5; i++) {
      const x = -W / 2 + (i + 0.5) * (W / 5), door = i === 2 || y > 1;
      if (door) { put(box(1.3, 2.4, 0.08, pink), x, y + 1.2, wallZ + 0.06); put(box(1.1, 2.3, 0.1, wood), x, y + 1.15, wallZ + 0.08); } else windowAt(g, panes, x, y + 1.6, wallZ + 0.05, 0, 1.1, 1.5, pink, null, i + 2);
    }
  }
  put(box(W, 0.06, G, floor), 0, 0.03, zg);
  put(box(W + 0.06, 0.24, G + 0.03, wall), 0, F1, zg);
  put(box(W + 0.18, 0.1, G + 0.09, pink), 0, F1 - 0.04, zg);
  put(box(W + 0.06, 0.24, G + 0.03, wall), 0, F2, zg);
  put(box(W + 0.22, 0.12, G + 0.11, pink), 0, F2 + 0.02, zg);
  put(box(W - 0.4, 0.03, G - 0.3, floor), 0, F2 + 0.14, zg);
  for (let i = 0; i < 5; i++) { const x = -W / 2 + (i + 0.5) * (W / 5), r = W / 10 - 0.24; balustrade(g, x - r, D / 2 - 0.2, x + r, D / 2 - 0.2, F1 + 0.12, pink); }
  balustrade(g, -W / 2 + 0.16, D / 2 - 0.16, W / 2 - 0.16, D / 2 - 0.16, F2 + 0.12, pink);
  for (const s of [-1, 1]) balustrade(g, s * (W / 2 - 0.16), D / 2 - 0.16, s * (W / 2 - 0.16), wallZ + 0.1, F2 + 0.12, pink);
  // The set-back top floor, a little parapet on the gable, and the plain sides and rear.
  let seed = 2;
  for (const x of [-5.4, -1.8, 1.8, 5.4]) windowAt(g, panes, x, F2 + 1.05, wallZ, 0, 0.95, 1.5, pink, null, seed++);
  put(box(2, 0.5, 0.5, wall), 0, H + R + 0.12, wallZ - 0.3);
  put(box(2.2, 0.12, 0.6, pink), 0, H + R + 0.42, wallZ - 0.3);
  for (const s of [-1, 1]) for (const z of [-4, 0, 4]) for (const [y, w, h] of [[1.9, 0.9, 1.3], [5.2, 0.9, 1.5], [7.9, 0.7, 0.7]] as const) windowAt(g, panes, s * W / 2, y, zb + z, (s * Math.PI) / 2, w, h, pink, null, seed++);
  for (const x of [-6.6, -2.2, 2.2, 6.6]) for (const [y, w, h] of [[1.9, 0.9, 1.1], [5.2, 0.9, 1.2], [8.0, 0.7, 0.8]] as const) windowAt(g, panes, x, y, -D / 2, Math.PI, w, h, pink, null, seed++);
  windowAt(g, panes, 0, 5.2, -D / 2, Math.PI, 0.9, 1.2, pink, null, seed++);
  put(box(1.5, 2.5, 0.12, pink), 0, 1.25, -D / 2 - 0.02);
  put(box(1.2, 2.3, 0.16, wood), 0, 1.15, -D / 2 - 0.03);
  put(box(0.8, 1.7, 0.8, wall), -4.6, H + R - 0.5, zb - 2);
  put(box(1, 0.12, 1, pink), -4.6, H + R + 0.4, zb - 2);
  for (const s of [-1, 1]) put(cyl(0.05, 0.05, H - 0.2, iron, 6), s * (W / 2 + 0.06), H / 2, wallZ - 0.4);
  shadowed(g, true, true);
  return { group: g, panes };
}

/** The yacht club: two white floors with long windows, a colonnade with a deck on it, portholes at the ends. */
export function makeClubhouse(W: number, D: number) {
  const g = new THREE.Group(), put = adder(g), panes: Pane[] = [];
  const white = M(0xf4f1e8, 0.8), blue = M(0x284c75, 0.55, 0.1), pale = M(0xe0dad0, 0.85), stone = M(0xb9b0a0, 0.92), steel = M(0xb8bfc6, 0.35, 0.7), deck = M(0xa97b4c, 0.75), H = 5.9, z = -D / 2;
  put(box(W, H, D, white), 0, H / 2, 0);
  put(box(W + 0.12, 0.5, D + 0.12, stone), 0, 0.25, 0);
  put(box(W + 0.08, 0.2, D + 0.08, blue), 0, 3.2, 0);
  put(box(W + 1.0, 0.16, D + 1.0, white), 0, H + 0.08, 0);
  put(box(W + 1.04, 0.1, D + 1.04, blue), 0, H + 0.2, 0);
  const strip = (x: number, zz: number, ry: number, len: number, y: number, h: number, n: number, seed: number) => panes.push(...glazing(g, { x, z: zz, ry, len, y, h, n, seed, frame: blue }));
  // The front: the bar behind glass below, the lounge opening onto the deck above.
  strip(-6.2, z, Math.PI, 8, 1.75, 2.2, 6, 1); strip(6.2, z, Math.PI, 8, 1.75, 2.2, 6, 2);
  strip(0, z, Math.PI, 2.6, 1.4, 2.6, 2, 3);
  strip(0, z, Math.PI, 19, 4.45, 1.9, 13, 4);
  // The street side, with the back door, and the ends.
  strip(-6, D / 2, 0, 7.2, 2, 1.3, 5, 5); strip(6, D / 2, 0, 7.2, 2, 1.3, 5, 6); strip(0, D / 2, 0, 19, 4.6, 1.3, 13, 7);
  put(box(1.9, 2.6, 0.14, pale), 0, 1.3, D / 2 + 0.04); put(box(1.6, 2.4, 0.1, blue), 0, 1.22, D / 2 + 0.1);
  for (const s of [-1, 1]) {
    const k = Math.min(1, D / 9.5);
    strip(s * W / 2, 0.6 * k, s * Math.PI / 2, 5.4 * k, 4.5, 1.6, D > 8 ? 4 : 2, 8);
    for (const u of [-2.6 * k, 0, 2.6 * k]) {
      const ring = put(new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.09, 8, 28), blue), s * (W / 2 + 0.03), 1.95, u); ring.rotation.y = Math.PI / 2;
      const pane = put(cyl(0.5, 0.5, 0.04, M(0x24323c, 0.1, 0.3), 24), s * (W / 2 + 0.01), 1.95, u); pane.rotation.z = Math.PI / 2;
    }
  }
  // The colonnade and the deck over it, railed like a ship.
  const cz = z - 0.95;
  put(box(W, 0.22, 1.9, white), 0, 3.2, cz); put(box(W - 0.1, 0.05, 1.8, deck), 0, 3.33, cz); put(box(W + 0.04, 0.12, 0.06, blue), 0, 3.24, z - 1.92);
  for (let i = 0; i < 7; i++) { const x = -W / 2 + 0.4 + i * ((W - 0.8) / 6); put(cyl(0.11, 0.13, 3.1, white, 12), x, 1.55, z - 1.65); put(box(0.36, 0.1, 0.36, pale), x, 0.05, z - 1.65); put(box(0.32, 0.1, 0.32, pale), x, 3.05, z - 1.65); }
  const rail = (a: THREE.Vector3, b: THREE.Vector3) => { for (const y of [0.35, 0.65, 1.0]) g.add(rod(V(a.x, a.y + y, a.z), V(b.x, b.y + y, b.z), y > 0.9 ? 0.03 : 0.014, steel, 5)); const n = Math.max(1, Math.round(a.distanceTo(b) / 1.5)); for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); g.add(rod(p, V(p.x, p.y + 1.0, p.z), 0.022, steel, 5)); } };
  rail(V(-W / 2 + 0.08, 3.35, z - 1.8), V(W / 2 - 0.08, 3.35, z - 1.8));
  for (const s of [-1, 1]) rail(V(s * (W / 2 - 0.08), 3.35, z - 1.8), V(s * (W / 2 - 0.08), 3.35, z));
  // On the roof: a glazed watch room and a mast with its yard and stays.
  put(box(5, 2.0, 3.6, white), 5.5, H + 1.2, 0.4);
  for (const [px, pz, ry, len] of [[5.5, -1.4, Math.PI, 4.8], [5.5, 2.2, 0, 4.8], [3, 0.4, -Math.PI / 2, 3.4], [8, 0.4, Math.PI / 2, 3.4]] as const) strip(px, pz, ry, len, H + 1.45, 1.0, 4, 9);
  put(box(5.8, 0.14, 4.4, blue), 5.5, H + 2.27, 0.4);
  put(cyl(0.05, 0.08, 5.6, white, 8), 0, H + 2.9, -0.5); put(box(2.6, 0.06, 0.06, white), 0, H + 4.3, -0.5);
  for (const s of [-1, 1]) g.add(rod(V(0, H + 5.5, -0.5), V(s * 2.2, H + 0.25, 0.8), 0.012, steel, 4));
  put(box(1.2, 0.7, 0.03, blue), 0.68, H + 5.2, -0.5); put(box(1.2, 0.16, 0.04, white), 0.68, H + 5.2, -0.5);
  shadowed(g, true, true);
  return { group: g, panes };
}

/** What dresses Màgica's front (z 0 is its wall): glazing in two bands, panel joints, colored screens, the entrance. */
export function makeMagicaFront(W: number, H: number, entryX: number) {
  const g = new THREE.Group(), put = adder(g), panes: Pane[] = [];
  const joint = M(0xcfcdc6, 0.7), pale = M(0xf4f1ea, 0.6), dark = M(0x2c343f, 0.45, 0.4), red = M(0xc02c26, 0.55), conc = M(0xb9b4aa, 0.9), steel = M(0xb8bfc6, 0.35, 0.7);
  const free = (x: number) => Math.abs(x - entryX) > 8;
  for (let x = -W / 2; x <= W / 2; x += 3.25) if (free(x)) put(box(0.07, H - 6, 0.06, joint), x, (H + 6) / 2, -0.02);
  for (const y of [8.6, 11.4]) put(box(W, 0.07, 0.06, joint), 0, y, -0.02);
  put(box(W + 0.4, 0.5, 0.5, pale), 0, H, -0.1); put(box(W, 1.0, 0.14, conc), 0, 0.5, -0.05); put(box(W, 0.3, 1.4, dark), 0, 5.95, -0.65);
  for (const [a, b] of [[-W / 2 + 0.6, entryX - 7.4], [entryX + 7.4, W / 2 - 0.6]]) panes.push(...glazing(g, { x: (a + b) / 2, z: -0.1, ry: Math.PI, len: b - a, y: 3.4, h: 4.6, n: Math.round((b - a) / 2.6), seed: 4, frame: dark }));
  for (let x = -W / 2 + 4; x < W / 2; x += 6.5) if (free(x)) put(cyl(0.09, 0.09, 5.8, steel, 8), x, 2.9, -1.25);
  // Posters: flat shapes, no words.
  const cols = [0xffb020, 0x1fc9b7, 0xe5487a, 0x8bcb3c, 0x3d73c7];
  let i = 0;
  for (let x = -W / 2 + 6; x < W / 2 - 4; x += 9.75) {
    if (Math.abs(x - entryX) < 11) continue;
    const c = cols[i % 5], d = cols[(i + 2) % 5];
    put(box(5.4, 5.6, 0.16, dark), x, 10.2, -0.08); put(box(5.1, 5.3, 0.1, M(c, 0.7)), x, 10.2, -0.16);
    const disc = put(cyl(1.3 + (i % 3) * 0.3, 1.3 + (i % 3) * 0.3, 0.04, M(d, 0.7), 32), x + (i % 2 ? 0.7 : -0.6), 10.6, -0.23); disc.rotation.x = Math.PI / 2;
    const bar = put(box(5.0, 0.5, 0.05, pale), x, 8.5, -0.24); bar.scale.x = 0.8;
    i++;
  }
  // The entrance: a glazed screen set in the red block, under a canopy.
  const z = -3.52;
  panes.push(...glazing(g, { x: entryX, z, ry: Math.PI, len: 11, y: 3.0, h: 5.4, n: 7, seed: 3, frame: dark }));
  put(box(13, 0.4, 3.2, red), entryX, 6.1, z - 1.5); put(box(12.6, 0.06, 3.0, pale), entryX, 5.88, z - 1.5);
  for (const s of [-1, 1]) put(cyl(0.12, 0.12, 5.9, steel, 10), entryX + s * 5.8, 2.95, z - 2.7);
  shadowed(g, true, true);
  return { group: g, panes };
}

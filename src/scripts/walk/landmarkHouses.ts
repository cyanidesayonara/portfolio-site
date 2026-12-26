/*
  Four buildings that stand alone and are seen from every side: the Torre Arnús and the farmhouse in
  Can Solei park, the yacht club in the port, and the Màgica shopping center. Each is built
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

/** The Torre Arnús: the side of its square body, how far the porch stands out, and floor heights. */
const TORRE = { body: 11.2, porch: 2.4, floor1: 4.2, floor2: 7.7, attic: 9.4 } as const;

/**
  Ca l'Arnús, the banker's house in the park: a square neoclassical block of two floors and an
  attic under a hipped roof with a glazed lantern, a porch on four columns with a terrace on it,
  and lower terraced wings whose arches are walled up. `W` by `D` holds all of it; front at -z.
*/
export function makeTorreArnus(W: number, D: number) {
  const g = new THREE.Group(), put = adder(g), panes: Pane[] = [];
  const wall = M(0xe6d6b4, 0.88), fill = M(0xd8c6a0, 0.92), stone = M(0xefe8d6, 0.84), tile = M(0xb2563a, 0.9), floor = M(0xb8694a, 0.9), green = M(0x4d6b55, 0.8), wood = M(0x5c3d26, 0.75), base = M(0xa99f8e, 0.92);
  const S = TORRE.body, F1 = TORRE.floor1, F2 = TORRE.floor2, H = TORRE.attic, zc = D / 2 - S / 2 - 0.2, front = zc - S / 2, wing = (W - S) / 2;
  put(box(S, H, S, wall), 0, H / 2, zc);
  put(box(S + 0.16, 0.6, S + 0.16, base), 0, 0.3, zc);
  for (const [y, t, o] of [[F1, 0.24, 0.24], [F2, 0.26, 0.36], [H - 0.02, 0.3, 0.7], [H - 0.28, 0.2, 0.36]] as const) put(box(S + o, t, S + o, stone), 0, y, zc);
  // Flat pilasters at the corners.
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(box(0.7, F2 - 0.6, 0.7, stone), x * (S / 2 - 0.27), (F2 + 0.6) / 2, zc + z * (S / 2 - 0.27));
  put(tileRoof(S + 1.1, S + 1.1, 2.3, tile), 0, H + 0.13, zc);
  // The lantern over the stairwell.
  const LY = H + 1.75;
  put(box(2.3, 1.5, 2.3, stone), 0, LY + 0.35, zc);
  for (let i = 0; i < 4; i++) {
    const ry = (i * Math.PI) / 2;
    windowAt(g, panes, Math.sin(ry) * 1.15, LY + 0.62, zc + Math.cos(ry) * 1.15, ry, 1.5, 0.7, stone, null, 5 + i);
  }
  put(tileRoof(2.9, 2.9, 0.8, tile), 0, LY + 1.12, zc);
  let seed = 1;
  const face = (ry: number, skip: (i: number, y: number) => boolean) => {
    const c = Math.cos(ry), s = Math.sin(ry), n = 5;
    for (let i = 0; i < n; i++) for (const [k, [y, w, h]] of ([[2.2, 1.1, 2.0], [5.8, 1.05, 1.9], [8.5, 0.85, 0.75]] as const).entries()) {
      if (skip(i, k)) continue;
      const u = -S / 2 + 1.25 + i * ((S - 2.5) / (n - 1));
      windowAt(g, panes, u * c + (S / 2) * s, y, zc - u * s + (S / 2) * c, ry, w, h, stone, k < 2 ? green : null, seed++);
      if (k === 1) { const lintel = put(box(w + 0.6, 0.12, 0.34, stone), u * c + (S / 2 + 0.1) * s, y + h / 2 + 0.3, zc - u * s + (S / 2 + 0.1) * c); lintel.rotation.y = ry; }
    }
  };
  face(Math.PI, (i, k) => k === 0 && i === 2);
  face(0, () => false);
  for (const s of [-1, 1]) face(s * Math.PI / 2, (i, k) => k === 0 && i > 0 && i < 4);
  // The porch: four columns, a beam and a balustrade round the terrace over it.
  const PW = 8.6, PD = TORRE.porch, pz = front - PD;
  put(box(PW + 0.4, 0.14, PD + 0.2, base), 0, 0.07, front - PD / 2 + 0.1);
  for (let i = 0; i < 4; i++) {
    const x = -PW / 2 + 0.4 + i * ((PW - 0.8) / 3);
    put(box(0.62, 0.2, 0.62, stone), x, 0.24, pz + 0.4);
    put(cyl(0.21, 0.26, F1 - 0.8, stone, 14), x, 0.34 + (F1 - 0.8) / 2, pz + 0.4);
    put(cyl(0.32, 0.22, 0.14, stone, 14), x, F1 - 0.4, pz + 0.4);
    put(box(0.64, 0.12, 0.64, stone), x, F1 - 0.27, pz + 0.4);
  }
  put(box(PW, 0.42, PD, stone), 0, F1, front - PD / 2);
  put(box(PW - 0.3, 0.03, PD - 0.3, floor), 0, F1 + 0.22, front - PD / 2);
  balustrade(g, -PW / 2 + 0.14, pz + 0.16, PW / 2 - 0.14, pz + 0.16, F1 + 0.2, stone);
  for (const s of [-1, 1]) balustrade(g, s * (PW / 2 - 0.14), pz + 0.16, s * (PW / 2 - 0.14), front - 0.12, F1 + 0.2, stone);
  put(box(2.1, 3.1, 0.12, stone), 0, 1.65, front - 0.05);
  for (const s of [-1, 1]) { put(box(0.8, 2.7, 0.1, wood), s * 0.42, 1.49, front - 0.1); for (const y of [0.85, 2.1]) put(box(0.52, 0.9, 0.04, M(0x6f4b30, 0.75)), s * 0.42, y, front - 0.16); }
  // The wings: arches filled in with a paler wall, and a tiled terrace on top.
  const WL = 8.4, arch = (r: number, h: number): [number, number][] => {
    const p: [number, number][] = [[-r, 0], [r, 0]];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; p.push([Math.cos(a) * r, h - r + Math.sin(a) * r]); }
    return p;
  };
  for (const s of [-1, 1]) {
    const x = s * (S / 2 + wing / 2 - 0.1), out = s * (S / 2 + wing - 0.2);
    put(box(wing, F1 - 0.2, WL, wall), x, (F1 - 0.2) / 2, zc);
    put(box(wing + 0.1, 0.6, WL + 0.1, base), x, 0.3, zc);
    put(box(wing + 0.16, 0.22, WL + 0.2, stone), x, F1 - 0.2, zc);
    put(box(wing - 0.3, 0.03, WL - 0.3, floor), x, F1 - 0.08, zc);
    for (const k of [-1, 0, 1]) {
      put(new THREE.Mesh(slab(arch(1.12, 3.2), 0.12, 0), stone), out, 0.35, zc + k * 2.7).rotation.y = Math.PI / 2;
      put(new THREE.Mesh(slab(arch(0.92, 2.95), 0.18, 0), fill), out, 0.35, zc + k * 2.7).rotation.y = Math.PI / 2;
    }
    balustrade(g, out - s * 0.05, zc - WL / 2 + 0.1, out - s * 0.05, zc + WL / 2 - 0.1, F1 - 0.1, stone);
    for (const k of [-1, 1]) balustrade(g, s * (S / 2 + 0.1), zc + k * (WL / 2 - 0.1), out - s * 0.05, zc + k * (WL / 2 - 0.1), F1 - 0.1, stone);
  }
  shadowed(g, true, true);
  return { group: g, panes };
}

/** The old farmhouse: whitewash over stone, a gable roof along x, a round-arched doorway. */
export function makeFarmhouse(W: number, D: number) {
  const g = new THREE.Group(), put = adder(g), panes: Pane[] = [];
  const white = M(0xf1ece0, 0.9), stone = M(0xcdbb98, 0.92), tile = M(0xad5a3c, 0.92), green = M(0x4a6e58, 0.8), wood = M(0x5c3d26, 0.78), H = 6, R = 3;
  put(new THREE.Mesh(slab([[-D / 2, 0], [D / 2, 0], [D / 2, H], [0, H + R], [-D / 2, H]], W, 0).rotateY(Math.PI / 2), white), 0, 0, 0);
  put(tileRoof(W + 1.2, D + 1.4, R + 0.3, tile, true), 0, H - 0.26, 0);
  for (const s of [-1, 1]) for (const k of [-1, 1]) g.add(rod(V(s * (W / 2 + 0.55), H - 0.36, k * (D / 2 + 0.66)), V(s * (W / 2 + 0.55), H + R - 0.05, 0), 0.09, wood, 5));
  // Bare stone at the foot and the corners.
  put(box(W + 0.1, 0.6, D + 0.1, stone), 0, 0.3, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 8; i++) put(box(i % 2 ? 0.5 : 0.8, 0.44, i % 2 ? 0.8 : 0.5, stone), x * (W / 2 - (i % 2 ? 0.2 : 0.35)), 0.9 + i * 0.66, z * (D / 2 - (i % 2 ? 0.35 : 0.2)));
  // The doorway: wedge stones fanned round an arch.
  const z = -D / 2, r = 1.15, sp = 1.7;
  const leaf: [number, number][] = [[-r, 0], [r, 0]];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; leaf.push([Math.cos(a) * r, sp + Math.sin(a) * r]); }
  put(new THREE.Mesh(slab(leaf, 0.14, 0), wood), 0, 0, z - 0.02);
  put(box(0.05, 2.7, 0.06, M(0x3a2618, 0.8)), 0, 1.35, z - 0.09);
  for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9) * Math.PI, v = put(box(0.62, 0.58, i % 2 ? 0.2 : 0.26, stone), Math.cos(a) * (r + 0.3), sp + Math.sin(a) * (r + 0.3), z - 0.06); v.rotation.z = a; }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) put(box(i % 2 ? 0.42 : 0.6, 0.54, 0.24, stone), s * (r + (i % 2 ? 0.21 : 0.3)), 0.29 + i * 0.56, z - 0.06);
  let seed = 2;
  for (const x of [-6.4, -3.6, 3.6, 6.4]) { windowAt(g, panes, x, 4.4, z, Math.PI, 1, 1.4, stone, green, seed++); if (Math.abs(x) > 5) windowAt(g, panes, x, 1.7, z, Math.PI, 0.9, 1.1, stone, null, seed++); }
  windowAt(g, panes, 0, 4.5, z, Math.PI, 1.2, 1.6, stone, green, seed++);
  for (const x of [-6, -2, 2, 6]) for (const y of [1.8, 4.4]) windowAt(g, panes, x, y, D / 2, 0, 0.95, 1.2, stone, y > 3 ? green : null, seed++);
  for (const s of [-1, 1]) { for (const u of [-3.6, 0, 3.6]) windowAt(g, panes, s * W / 2, 4.2, u, s * Math.PI / 2, 0.95, 1.3, stone, green, seed++); windowAt(g, panes, s * W / 2, 7.1, 0, s * Math.PI / 2, 0.7, 0.8, stone, null, seed++); }
  // Chimney with a little tiled hat, and a bench by the door.
  put(box(0.95, 2.2, 0.95, white), -W / 2 + 3, H + R - 0.2, 1.4);
  put(box(1.15, 0.12, 1.15, stone), -W / 2 + 3, H + R + 0.95, 1.4);
  put(tileRoof(1.2, 1.2, 0.4, tile), -W / 2 + 3, H + R + 1.2, 1.4);
  for (const [a, b] of [[-0.35, -0.35], [0.35, 0.35], [-0.35, 0.35], [0.35, -0.35]]) put(box(0.12, 0.25, 0.12, stone), -W / 2 + 3 + a, H + R + 1.1, 1.4 + b);
  put(box(2.2, 0.14, 0.5, stone), 3.0, 0.46, z - 0.35);
  for (const k of [-0.8, 0.8]) put(box(0.3, 0.4, 0.44, stone), 3.0 + k, 0.2, z - 0.33);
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
    strip(s * W / 2, 0.6, s * Math.PI / 2, 5.4, 4.5, 1.6, 4, 8);
    for (const u of [-2.6, 0, 2.6]) {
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

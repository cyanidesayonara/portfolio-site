/*
  Four buildings that stand alone and are seen from every side: the villa and the farmhouse in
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

/** The villa: ochre walls, stone corners, an arched porch with a terrace on it, and a corner tower at (-x, -z). */
export function makeVilla(W: number, D: number) {
  const g = new THREE.Group(), put = adder(g), panes: Pane[] = [];
  const ochre = M(0xdcb27a, 0.88), stone = M(0xe8dfc8, 0.85), tile = M(0xb2563a, 0.9), green = M(0x3f6b47, 0.8), wood = M(0x5c3d26, 0.75), base = M(0xa99f8e, 0.92), H = 7;
  put(box(W, H, D, ochre), 0, H / 2, 0);
  put(box(W + 0.16, 0.7, D + 0.16, base), 0, 0.35, 0);
  put(box(W + 0.2, 0.22, D + 0.2, stone), 0, 3.6, 0);
  put(box(W + 0.5, 0.26, D + 0.5, stone), 0, H - 0.05, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 9; i++) put(box(i % 2 ? 0.55 : 0.85, 0.36, i % 2 ? 0.85 : 0.55, stone), x * (W / 2 - (i % 2 ? 0.2 : 0.35)), 0.95 + i * 0.72, z * (D / 2 - (i % 2 ? 0.35 : 0.2)));
  put(tileRoof(W + 1.5, D + 1.5, 2.6, tile), 0, H + 0.08, 0);
  for (let x = -W / 2; x <= W / 2; x += 0.9) for (const s of [-1, 1]) put(box(0.12, 0.16, 0.5, wood), x, H - 0.02, s * (D / 2 + 0.42));
  let seed = 1;
  const row = (len: number, off: number, ry: number, n: number, skip: (i: number, up: boolean) => boolean) => {
    for (let i = 0; i < n; i++) for (const up of [false, true]) {
      if (skip(i, up)) continue;
      const u = -len / 2 + (i + 0.5) * (len / n);
      windowAt(g, panes, u * Math.cos(ry) + off * Math.sin(ry), up ? 5.3 : 2.1, -u * Math.sin(ry) + off * Math.cos(ry), ry, 1.05, up ? 1.7 : 1.9, stone, green, seed++);
    }
  };
  // Seen from the front, u runs the other way: the tower is at its far end.
  row(W, D / 2, Math.PI, 5, (i, up) => i === 4 || (i > 0 && i < 4 && !up));
  row(W, D / 2, 0, 5, () => false);
  row(D, W / 2, Math.PI / 2, 4, () => false);
  row(D, W / 2, -Math.PI / 2, 4, (i) => i === 0);
  // The porch: three arches in front, one at each side, and a terrace with a balustrade on top.
  const PW = 9, PD = 2.2, z = -D / 2 - PD;
  put(arcade(PW, 3.3, 3, 0.35, stone), 0, 0.12, z + 0.18);
  for (const s of [-1, 1]) put(arcade(PD, 3.3, 1, 0.3, stone), s * (PW / 2 - 0.15), 0.12, -D / 2 - PD / 2).rotation.y = Math.PI / 2;
  put(box(PW + 0.3, 0.24, PD + 0.2, stone), 0, 3.52, -D / 2 - PD / 2);
  put(box(PW + 0.6, 0.12, PD + 0.6, base), 0, 0.06, -D / 2 - PD / 2);
  balustrade(g, -PW / 2, z + 0.1, PW / 2, z + 0.1, 3.64, stone);
  for (const s of [-1, 1]) balustrade(g, s * PW / 2, z + 0.1, s * PW / 2, -D / 2 - 0.1, 3.64, stone);
  put(box(2.1, 2.8, 0.1, stone), 0, 1.5, -D / 2 - 0.05);
  for (const s of [-1, 1]) { put(box(0.8, 2.5, 0.1, wood), s * 0.42, 1.37, -D / 2 - 0.09); for (const y of [0.8, 1.9]) put(box(0.52, 0.8, 0.04, M(0x6f4b30, 0.75)), s * 0.42, y, -D / 2 - 0.15); }
  // The tower, a little proud of the corner.
  const T = 4.2, tx = -W / 2 + T / 2 - 0.15, tz = -D / 2 + T / 2 - 0.15, TH = 11.2;
  put(box(T, TH, T, ochre), tx, TH / 2, tz);
  for (const y of [3.6, 7.3]) put(box(T + 0.2, 0.22, T + 0.2, stone), tx, y, tz);
  put(box(T + 0.5, 0.3, T + 0.5, stone), tx, TH, tz);
  put(tileRoof(T + 1.1, T + 1.1, 2.2, tile), tx, TH + 0.14, tz);
  put(cyl(0.02, 0.03, 1.3, M(0x2a2f3d, 0.5, 0.5), 5), tx, TH + 2.9, tz);
  for (let i = 0; i < 4; i++) {
    const ry = i * Math.PI / 2;
    windowAt(g, panes, tx + Math.sin(ry) * T / 2, 9.4, tz + Math.cos(ry) * T / 2, ry, 1.2, 1.7, stone, null, 3 + i);
    if (i >= 2) for (const y of [2.1, 5.4]) windowAt(g, panes, tx + Math.sin(ry) * T / 2, y, tz + Math.cos(ry) * T / 2, ry, 0.9, 1.6, stone, green, 9 + i);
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

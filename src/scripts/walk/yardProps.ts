/*
  Bigger outdoor props that used to be plain boxes: the digger and skip at the street works,
  playground pieces, the skate park and flower beds. Each stands on y 0, built from the shared M()
  materials, so the scenery bake merges it.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { slab } from './clutter';
import { makeShrub } from './foliage';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  return o;
};
const put = <T extends THREE.Object3D>(g: THREE.Object3D, o: T, x: number, y: number, z: number) => {
  o.position.set(x, y, z);
  g.add(o);
  return o;
};
/** A steady pseudo-random number in 0..1. */
const h = (i: number) => { const v = Math.sin(i * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };

/** The digger's outline as circles for colliders: [x, z, radius, top], before it is turned. */
export const EXCAVATOR_ROUNDS: readonly (readonly [number, number, number, number])[] = [
  // The tracks and the deck between them, then the blade in front.
  ...[-1.15, 0, 1.15].flatMap((x) => [-0.8, 0.8].map((z) => [x, z, 0.62, 2.6] as const)), [0, 0, 0.9, 2.6],
  ...[-0.8, 0, 0.8].map((z) => [1.75, z, 0.42, 0.7] as const),
  // The house is turned by 0.5 on its tracks: the corners of its counterweight, and the bucket at the end of the arm.
  ...([[-1.15, -0.5, 0.6, 2.6], [-1.15, 0.5, 0.6, 2.6], [3.3, -0.42, 0.45, 1.6]] as const).map(([x, z, r, top]) =>
    [x * Math.cos(0.5) + z * Math.sin(0.5), z * Math.cos(0.5) - x * Math.sin(0.5), r, top] as const),
];

/** A small tracked digger, its arm folded down in front (+x). */
export function makeExcavator() {
  const g = new THREE.Group();
  const yel = M(0xe9a81a, 0.5, 0.15), dark = M(0x26282d, 0.75), steel = M(0x9aa0a6, 0.35, 0.7), glass = M(0x2c3a48, 0.12, 0.3), grey = M(0x4a4d52, 0.7, 0.2);
  // Tracks: a rounded belt with ribs, and the wheels showing in its side.
  for (const s of [-1, 1]) {
    const z = s * 1.0, R = 0.36, pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI; pts.push([1.25 + Math.cos(a) * R, R + Math.sin(a) * R]); }
    for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + (i / 10) * Math.PI; pts.push([-1.25 + Math.cos(a) * R, R + Math.sin(a) * R]); }
    g.add(mesh(slab(pts, 0.44, 0), dark, 0, 0, z));
    for (let i = 0; i < 15; i++) { const x = -1.3 + i * 0.186; put(g, box(0.06, 0.03, 0.48, grey), x, R * 2 + 0.01, z); }
    for (const x of [-1.25, -0.62, 0, 0.62, 1.25]) {
      const w = cyl(Math.abs(x) > 1 ? 0.25 : 0.15, Math.abs(x) > 1 ? 0.25 : 0.15, 0.05, grey, 14);
      w.rotation.x = Math.PI / 2;
      put(g, w, x, Math.abs(x) > 1 ? R : 0.22, z + s * 0.23);
    }
  }
  put(g, box(1.7, 0.3, 1.6, grey), 0, 0.5, 0);
  g.add(mesh(slab([[-0.05, 0.08], [0.12, 0.06], [0.02, 0.32], [0.1, 0.6], [-0.05, 0.6]], 2.3, 0.01), yel, 1.9, 0, 0));
  for (const z of [-0.5, 0.5]) g.add(rod(V(0.8, 0.45, z), V(1.86, 0.34, z), 0.05, yel));
  put(g, cyl(0.62, 0.62, 0.14, dark, 20), 0, 0.76, 0);

  const house = new THREE.Group();
  house.position.y = 0.84;
  house.rotation.y = 0.5;
  g.add(house);
  // Engine cover with a rounded counterweight at the back.
  house.add(mesh(slab([[-1.55, 0.15], [-1.62, 0.6], [-1.5, 0.98], [-1.2, 1.08], [-0.25, 1.08], [-0.25, 0], [-1.3, 0]], 2.0, 0.06), yel));
  house.add(mesh(slab([[-1.6, 0], [-1.66, 0.42], [-1.1, 0.42], [-1.1, 0]], 2.06, 0.04), dark));
  put(house, box(1.3, 0.16, 1.9, grey), 0.3, 0.08, 0);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) put(house, box(0.52, 0.035, 0.02, dark), -0.85, 0.58 + i * 0.075, s * 1.005);
  put(house, cyl(0.05, 0.05, 0.4, dark, 8), -0.75, 1.26, -0.6);
  // Cab: dark glass inside a yellow frame, with a roof and a seat side door.
  const cz = 0.48;
  house.add(mesh(slab([[-0.2, 0.18], [0.78, 0.18], [0.9, 0.8], [0.72, 1.72], [-0.2, 1.72]], 0.92, 0.01), glass, 0, 0, cz));
  house.add(mesh(slab([[-0.28, 1.7], [0.8, 1.7], [0.74, 1.82], [-0.28, 1.84]], 1.06, 0.03), yel, 0, 0, cz));
  for (const s of [-1, 1]) {
    const z = cz + s * 0.47;
    house.add(rod(V(-0.2, 0.15, z), V(-0.2, 1.74, z), 0.04, yel), rod(V(0.35, 0.15, z), V(0.35, 1.74, z), 0.028, yel));
    house.add(rod(V(0.78, 0.15, z), V(0.9, 0.8, z), 0.04, yel), rod(V(0.9, 0.8, z), V(0.73, 1.74, z), 0.04, yel));
    put(house, box(1.0, 0.36, 0.03, yel), 0.3, 0.33, z);
  }
  // Arm: a bent boom, the stick and a toothed bucket resting near the ground.
  const az = -0.42;
  house.add(mesh(slab([[0.45, 0.25], [0.75, 0.2], [1.5, 1.6], [2.75, 1.95], [2.75, 2.15], [1.35, 2.0]], 0.26, 0.02), yel, 0, 0, az));
  house.add(mesh(slab([[2.45, 2.42], [2.78, 2.34], [3.4, 0.55], [3.25, 0.5], [2.62, 1.9]], 0.2, 0.02), yel, 0, 0, az));
  for (const s of [-1, 1]) house.add(rod(V(0.95, 0.2, az + s * 0.2), V(1.25, 0.95, az + s * 0.2), 0.055, dark), rod(V(1.25, 0.95, az + s * 0.2), V(1.55, 1.7, az + s * 0.2), 0.03, steel));
  house.add(rod(V(1.4, 2.12, az), V(2.0, 2.3, az), 0.06, dark), rod(V(2.0, 2.3, az), V(2.5, 2.4, az), 0.032, steel));
  house.add(rod(V(2.85, 2.1, az), V(3.15, 1.35, az), 0.05, dark), rod(V(3.15, 1.35, az), V(3.48, 0.62, az), 0.028, steel));
  house.add(mesh(slab([[3.2, 0.62], [3.6, 0.6], [3.72, 0.2], [3.55, -0.18], [3.15, -0.38], [2.8, -0.3], [3.2, -0.2], [3.45, 0.05], [3.4, 0.4]], 0.62, 0.01), grey, 0, 0, az));
  for (let i = 0; i < 4; i++) put(house, box(0.16, 0.05, 0.07, steel), 2.76, -0.31, az - 0.24 + i * 0.16);
  // Hazard stripes on the counterweight.
  for (let i = 0; i < 6; i++) put(house, box(0.02, 0.2, 0.15, i % 2 ? dark : M(0xf0eee6, 0.6)), -1.665, 0.24, -0.75 + i * 0.3);
  shadowed(g);
  return g;
}

/** A builder's skip: sloped ends, ribbed sides, a rim, and a load of rubble and planks. */
export function makeSkip(color = 0xeba81f) {
  const g = new THREE.Group();
  const paint = M(color, 0.65, 0.2), inside = M(0x4b4236, 0.95);
  g.add(mesh(slab([[-1.35, 0.06], [1.35, 0.06], [1.95, 1.1], [-1.95, 1.1]], 1.66, 0.01), paint));
  put(g, box(3.8, 0.02, 1.5, inside), 0, 1.115, 0);
  for (const s of [-1, 1]) {
    put(g, box(4.0, 0.09, 0.09, paint), 0, 1.13, s * 0.84);
    put(g, box(0.09, 0.09, 1.76, paint), s * 1.96, 1.13, 0);
    for (const x of [-1.05, -0.35, 0.35, 1.05]) put(g, box(0.09, 1.02, 0.07, paint), x, 0.6, s * 0.85);
    for (const x of [-0.9, 0.9]) { const lug = cyl(0.06, 0.06, 0.16, M(0x55585c, 0.5, 0.5), 8); lug.rotation.x = Math.PI / 2; put(g, lug, x, 0.86, s * 0.95); }
    put(g, box(2.4, 0.08, 0.14, M(0x33353a, 0.8)), 0, 0.04, s * 0.6);
  }
  const cols = [0x9c6249, 0xa9a196, 0xb8ada0, 0x8f5a44, 0x857c70];
  for (let i = 0; i < 26; i++) {
    const s = 0.16 + h(i) * 0.24, x = (h(i + 40) - 0.5) * 3.3, z = (h(i + 80) - 0.5) * 1.25;
    const o = box(s * 1.5, s * 0.8, s, M(cols[i % 5], 0.95));
    o.rotation.set(h(i + 7) * 1.2, h(i + 11) * 3, h(i + 17) * 1.2);
    put(g, o, x, 1.12 + (1 - Math.abs(x) / 1.9) * 0.22 * h(i + 3), z);
  }
  for (let i = 0; i < 3; i++) g.add(rod(V(-1.4 + i * 0.3, 1.2, -0.5 + i * 0.3), V(0.7 + i * 0.5, 1.62 - i * 0.08, 0.1 + i * 0.2), 0.045, M(0xa8845a, 0.9), 4));
  shadowed(g);
  return g;
}

/** Climbing tower with a peaked roof, a ladder (-x) and a slide with raised sides (+x). 1.6 m square. */
export function makePlayTower(post = 0x3d73c7, roof = 0xffb020, chute = 0xe5487a) {
  const g = new THREE.Group();
  const P = M(post, 0.5), W = M(0xa67c4e, 0.85), S = M(chute, 0.35), T = M(roof, 0.55), DECK = 1.35, H = 2.65, a = 0.75;
  for (const x of [-a, a]) for (const z of [-a, a]) put(g, cyl(0.055, 0.055, H, P, 10), x, H / 2, z);
  put(g, box(a * 2 + 0.1, 0.09, a * 2 + 0.1, W), 0, DECK, 0);
  // Side panels with a round window, and rails above them.
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape([[-a, 0], [a, 0], [a, 0.62], [-a, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)));
    sh.holes.push(new THREE.Path().absarc(0, 0.32, 0.19, 0, Math.PI * 2, true));
    g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false, curveSegments: 18 }), T, 0, DECK + 0.08, s * a - 0.02));
    g.add(rod(V(-a, DECK + 0.78, s * a), V(a, DECK + 0.78, s * a), 0.025, P));
    // The roof's two slopes.
    const slope = box(a * 2 + 0.4, 0.05, 1.12, S);
    slope.rotation.x = s * 0.62;
    put(g, slope, 0, H + 0.27, s * 0.44);
  }
  for (const s of [-1, 1]) {
    const tri = new THREE.Shape([[-a, 0], [a, 0], [0, 0.6]].map(([x, y]) => new THREE.Vector2(x, y)));
    const end = mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.04, bevelEnabled: false }), T, s * (a - 0.02), H - 0.02, 0);
    end.rotation.y = Math.PI / 2;
    g.add(end);
  }
  // Ladder.
  for (const z of [-0.26, 0.26]) g.add(rod(V(-a - 0.55, 0, z), V(-a, DECK + 0.6, z), 0.03, P));
  for (let i = 1; i <= 5; i++) { const t = (i * 0.25) / (DECK + 0.6); g.add(rod(V(-a - 0.55 * (1 - t), i * 0.25, -0.26), V(-a - 0.55 * (1 - t), i * 0.25, 0.26), 0.025, W)); }
  // Slide: a bed that levels out at the bottom, between two lips.
  const line: [number, number][] = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; line.push([a + t * 2.5, DECK * (0.5 + 0.5 * Math.cos(Math.min(1, t * 1.08) * Math.PI)) * 0.86 + 0.2]); }
  const strip = (up: number, down: number): [number, number][] => [...line.map(([x, y]) => [x, y + up] as [number, number]), ...[...line].reverse().map(([x, y]) => [x, y - down] as [number, number])];
  g.add(mesh(slab(strip(0, 0.05), 0.56, 0), S));
  for (const s of [-1, 1]) g.add(mesh(slab(strip(0.16, 0.05), 0.05, 0), S, 0, 0, s * 0.29));
  for (const s of [-1, 1]) g.add(rod(V(a + 2.2, 0, s * 0.24), V(a + 2.2, 0.24, s * 0.24), 0.03, P));
  shadowed(g);
  return g;
}

/** Two-seat swing frame along x, 5.2 m long. */
export function makeSwings(col = 0x2f6f9e) {
  const g = new THREE.Group();
  const F = M(col, 0.45, 0.1), C = M(0x9aa0a6, 0.4, 0.6), R = M(0x1f2024, 0.8), H = 2.4;
  for (const x of [-2.6, 2.6]) for (const s of [-1, 1]) g.add(rod(V(x, 0, s * 0.85), V(x * 0.96, H, 0), 0.05, F, 10));
  g.add(rod(V(-2.6, H, 0), V(2.6, H, 0), 0.055, F, 10));
  for (const [x, lean] of [[-1.2, 0.05], [1.2, -0.12]]) {
    const dz = Math.sin(lean) * 1.9, y = H - Math.cos(lean) * 1.9;
    for (const s of [-1, 1]) g.add(rod(V(x + s * 0.22, H, 0), V(x + s * 0.22, y, dz), 0.01, C, 4));
    g.add(mesh(slab([[-0.27, 0.05], [-0.2, 0], [0.2, 0], [0.27, 0.05], [0.27, 0.08], [0.2, 0.035], [-0.2, 0.035], [-0.27, 0.08]], 0.2, 0), R, x, y - 0.03, dz));
  }
  shadowed(g);
  return g;
}

/** A dog-shaped spring rider facing +x. */
export function makeSpringRider(col: number) {
  const g = new THREE.Group();
  const C = M(col, 0.45), D = M(0x26282d, 0.6), pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2 * 5; pts.push(V(Math.cos(a) * 0.11, 0.03 + (i / 60) * 0.36, Math.sin(a) * 0.11)); }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, 0.018, 5), D));
  const side: [number, number][] = [[-0.42, 0.42], [-0.28, 0.4], [-0.24, 0.52], [0.16, 0.52], [0.2, 0.4], [0.34, 0.42], [0.34, 0.78], [0.56, 0.82], [0.58, 0.94], [0.44, 1.04], [0.36, 1.16], [0.28, 1.04], [0.16, 0.8], [-0.3, 0.76], [-0.46, 0.96], [-0.52, 0.92], [-0.42, 0.7]];
  for (const s of [-1, 1]) g.add(mesh(slab(side, 0.04, 0.008), C, 0, 0, s * 0.13));
  put(g, box(0.4, 0.05, 0.3, D), -0.04, 0.74, 0);
  g.add(rod(V(0.24, 0.88, -0.28), V(0.24, 0.88, 0.28), 0.018, D), rod(V(0.02, 0.5, -0.28), V(0.02, 0.5, 0.28), 0.018, D));
  shadowed(g);
  return g;
}

/** A concrete quarter pipe `w` wide: the curve faces -z, its platform and rail stand at the back (z 0). */
export function makeQuarterPipe(w: number) {
  const g = new THREE.Group();
  const conc = M(0xb9b6af, 0.7), steel = M(0x8d949b, 0.3, 0.8), H = 1.5, R = 2.3, DECK = 0.95;
  const run = Math.sqrt(R * R - (R - H) ** 2), pts: [number, number][] = [[0, 0], [0, H], [DECK, H]];
  for (let i = 14; i >= 0; i--) { const a = Math.asin(run / R) * (i / 14); pts.push([DECK + run - Math.sin(a) * R, R - Math.cos(a) * R]); }
  g.add(mesh(slab(pts, w, 0).rotateY(Math.PI / 2), conc));
  g.add(rod(V(-w / 2, H, -DECK), V(w / 2, H, -DECK), 0.035, steel, 8));
  // Guard rail behind the platform.
  for (const y of [0.5, 1.0]) g.add(rod(V(-w / 2, H + y, -0.05), V(w / 2, H + y, -0.05), 0.025, steel));
  for (let i = 0; i <= 8; i++) { const x = -w / 2 + (i / 8) * w; g.add(rod(V(x, H, -0.05), V(x, H + 1, -0.05), 0.025, steel)); }
  shadowed(g);
  return g;
}

/** A low grind rail along x, and a ledge with a steel edge. */
export function makeGrindRail(len = 4) {
  const g = new THREE.Group(), steel = M(0xd9862b, 0.4, 0.4);
  g.add(rod(V(-len / 2, 0.42, 0), V(len / 2, 0.42, 0), 0.04, steel, 10));
  for (const x of [-len / 2 + 0.25, 0, len / 2 - 0.25]) g.add(rod(V(x, 0, 0), V(x, 0.42, 0), 0.03, steel));
  shadowed(g);
  return g;
}
export function makeSkateLedge(len = 3.2) {
  const g = new THREE.Group();
  put(g, box(len, 0.42, 0.7, M(0xb9b6af, 0.75)), 0, 0.21, 0);
  for (const s of [-1, 1]) put(g, box(len, 0.05, 0.05, M(0x8d949b, 0.3, 0.8)), 0, 0.4, s * 0.335);
  shadowed(g);
  return g;
}

/** A flower bed `w` by `d` meters: stone edge, dark soil, low shrubs with blooms. */
export function makeFlowerBed(w: number, d: number, seed = 1) {
  const g = new THREE.Group(), stone = M(0xc8bfa8, 0.9);
  for (const s of [-1, 1]) { put(g, box(w, 0.24, 0.14, stone), 0, 0.12, s * (d / 2 - 0.07)); put(g, box(0.14, 0.24, d - 0.28, stone), s * (w / 2 - 0.07), 0.12, 0); }
  put(g, box(w - 0.28, 0.18, d - 0.28, M(0x4d3a2b, 0.98)), 0, 0.09, 0);
  const cols = [0xe5487a, 0xffc93c, 0xf4f1ea, 0xa56bd6], nx = Math.max(2, Math.round((w - 0.4) / 0.55)), nz = Math.max(1, Math.round((d - 0.4) / 0.6));
  for (let i = 0; i < nx * nz; i++) {
    const k = i + seed * 31, x = ((i % nx) + 0.5 - nx / 2) * ((w - 0.4) / nx) + (h(k) - 0.5) * 0.12, z = (Math.floor(i / nx) + 0.5 - nz / 2) * ((d - 0.4) / nz) + (h(k + 50) - 0.5) * 0.12;
    const bush = makeShrub(k, 0.3, 0.24);
    bush.rotation.y = h(k + 9) * 6;
    put(g, bush, x, 0.32, z);
    for (let j = 0; j < 6; j++) {
      const a = j * 1.05 + h(k + j), rr = j === 0 ? 0 : 0.17 + h(k * 3 + j) * 0.08;
      put(g, sphere(0.045, M(cols[k % 4], 0.65), 6, 4), x + Math.cos(a) * rr, 0.55 - rr * 0.45, z + Math.sin(a) * rr);
    }
  }
  shadowed(g);
  return g;
}

/** A clump of reeds and bulrushes standing in shallow water. */
export function makeReeds(n: number) {
  const g = new THREE.Group(), leaf = M(0x5f7f3a, 0.85), dry = M(0x8f9a52, 0.85), rush = M(0x5a3a22, 0.95);
  for (let i = 0; i < n; i++) {
    const a = h(i) * 6.28, r = Math.sqrt(h(i + 40)) * 0.75, tall = 0.8 + h(i + 80) * 0.9, lean = 0.12 + h(i + 120) * 0.22;
    const from = V(Math.cos(a) * r, 0, Math.sin(a) * r), to = V(Math.cos(a) * (r + lean), tall, Math.sin(a) * (r + lean));
    g.add(rod(from, to, 0.014, i % 4 ? leaf : dry, 4));
    if (i % 5 === 0) { const b = cyl(0.03, 0.03, 0.2, rush, 6); put(g, b, to.x, to.y, to.z); }
  }
  shadowed(g);
  return g;
}

/** A duck sitting on the water (y 0), facing +x: a mallard drake or a brown hen. */
export function makeDuck(drake: boolean) {
  const g = new THREE.Group(), body = M(drake ? 0xa9a49a : 0x8a6a48, 0.85), breast = M(drake ? 0x5a3826 : 0x7a5b3c, 0.85), head = M(drake ? 0x1f5a3c : 0x8a6a48, 0.5), bill = M(0xd9a02c, 0.6), dark = M(0x2a2622, 0.8);
  put(g, sphere(0.16, body, 12, 8), -0.02, 0.05, 0).scale.set(1.45, 0.72, 0.9);
  put(g, sphere(0.12, breast, 10, 8), 0.15, 0.06, 0).scale.set(1, 0.85, 0.95);
  for (const s of [-1, 1]) { put(g, sphere(0.12, drake ? M(0x7d6f60, 0.85) : breast, 8, 6), -0.05, 0.09, s * 0.09).scale.set(1.5, 0.6, 0.5); put(g, sphere(0.01, dark, 5, 4), 0.27, 0.3, s * 0.05); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), dark); tail.rotation.z = 1.25; put(g, tail, -0.27, 0.12, 0);
  g.add(rod(V(0.17, 0.1, 0), V(0.22, 0.26, 0), 0.042, head, 8));
  if (drake) put(g, cyl(0.046, 0.048, 0.02, M(0xf4f1ea, 0.7), 10), 0.19, 0.17, 0);
  put(g, sphere(0.065, head, 10, 8), 0.24, 0.29, 0).scale.set(1.15, 1, 0.9);
  put(g, box(0.09, 0.02, 0.05, bill), 0.34, 0.275, 0);
  shadowed(g);
  return g;
}

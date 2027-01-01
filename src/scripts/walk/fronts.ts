/*
  What people leave out in front of the houses: a fruit stand, buckets of flowers, chairs by the door, a bike
  chained up, an old mattress for the council to fetch. Where each stands is data: tools/front-spots.mjs picks
  the spots in the running game and writes data/fronts.json.

  Those of a street or two are one mesh in plain colors, on the material all baked things share (bake.ts), so
  they are one draw call and get dirty like the rest of the street.
*/
import * as THREE from 'three';
import raw from './data/fronts.json';
import { vcMaterial } from './bake';
import { FRONTS, FRONT_SIZE, type FrontKind, type FrontSpot } from './frontsGeom';
import type { InstanceSink } from './layout';
import type { BoxCollider } from './level';
import { spotHash } from './shopTrades';

const SPOTS = raw as unknown as FrontSpot[];

type Shape = 'box' | 'cyl' | 'rod' | 'pot' | 'ball' | 'bead' | 'cone' | 'wheel';
let shapes: Record<Shape, THREE.BufferGeometry> | undefined;
/** Everything is put together from these, one unit in size. */
const makeShapes = (): Record<Shape, THREE.BufferGeometry> => ({
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8).toNonIndexed(),
  rod: new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1, true).toNonIndexed(),
  pot: new THREE.CylinderGeometry(0.5, 0.36, 1, 10).toNonIndexed(),
  ball: new THREE.SphereGeometry(0.5, 6, 4).toNonIndexed(),
  bead: new THREE.SphereGeometry(0.5, 5, 3).toNonIndexed(), // Fruit and petals, by the dozen.
  cone: new THREE.ConeGeometry(0.5, 1, 6).toNonIndexed(),
  wheel: new THREE.TorusGeometry(0.32, 0.02, 3, 18).toNonIndexed(),
});

const P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), N = new THREE.Matrix3(), C = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** Collects the parts of a district's things: x along the wall, y up, z out of it, from the middle of the thing. */
class Heap {
  pos: number[] = []; nor: number[] = []; col: number[] = [];
  private spot = new THREE.Matrix4(); private part = new THREE.Matrix4();
  at(x: number, y: number, z: number, ry: number, lean = 0) {
    this.spot.compose(P.set(x, y, z), Q.setFromEuler(E.set(lean, ry, 0, 'YXZ')), S.set(1, 1, 1));
  }
  private write(shape: Shape, color: number) {
    const g = (shapes ??= makeShapes())[shape], p = g.attributes.position, n = g.attributes.normal;
    this.part.premultiply(this.spot);
    N.getNormalMatrix(this.part); C.setHex(color);
    for (let i = 0; i < p.count; i++) {
      P.fromBufferAttribute(p, i).applyMatrix4(this.part); this.pos.push(P.x, P.y, P.z);
      P.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.nor.push(P.x, P.y, P.z);
      this.col.push(C.r, C.g, C.b);
    }
  }
  put(shape: Shape, color: number, [x, y, z]: readonly number[], [sx, sy, sz]: readonly number[], [rx, ry, rz]: readonly number[] = [0, 0, 0]) {
    this.part.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'XYZ')), S.set(sx, sy, sz));
    this.write(shape, color);
  }
  rod(color: number, a: readonly number[], b: readonly number[], d: number) {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = dir.length();
    this.part.compose(P.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q.setFromUnitVectors(UP, dir.normalize()), S.set(d, len, d));
    this.write('rod', color);
  }
}

const WOOD = [0xb58a56, 0xa87c4a, 0xc39a66], STEEL = 0x8c9196, DARK = 0x26282b, LEAF = [0x4c7a35, 0x3d6a33, 0x6a8f45], CLAY = 0xb5623d;
const of = <T>(list: readonly T[], v: number): T => list[Math.floor((v - Math.floor(v)) * list.length) % list.length];

/** An open crate, its floor at y, tipped forward by `tip`. */
function crate(h: Heap, x: number, y: number, z: number, w: number, d: number, tall: number, color: number, tip = 0) {
  const c = Math.cos(tip), s = Math.sin(tip), at = (u: number, v: number, q: number): [number, number, number] => [x + u, y + v * c - q * s, z + q * c + v * s];
  h.put('box', color, at(0, 0.01, 0), [w, 0.02, d], [tip, 0, 0]);
  for (const k of [-1, 1]) { h.put('box', color, at((k * w) / 2, tall / 2, 0), [0.015, tall, d], [tip, 0, 0]); h.put('box', color, at(0, tall / 2, (k * d) / 2), [w, tall, 0.015], [tip, 0, 0]); }
  return at;
}
function chair(h: Heap, x: number, z: number, color: number, y = 0, legs = true) {
  const w = 0.42;
  h.put('box', color, [x, y + 0.45, z], [w, 0.035, 0.42]);
  h.put('box', color, [x, y + 0.8, z - 0.2], [w, 0.1, 0.025], [-0.08, 0, 0]); h.put('box', color, [x, y + 0.64, z - 0.19], [w, 0.06, 0.025], [-0.08, 0, 0]);
  for (const a of [-1, 1]) { h.rod(color, [x + a * 0.19, y + 0.45, z - 0.19], [x + a * 0.19, y + 0.86, z - 0.21], 0.03); if (legs) for (const b of [-1, 1]) h.rod(color, [x + a * 0.19, y, z + b * 0.19], [x + a * 0.18, y + 0.45, z + b * 0.18], 0.03); }
}

const BUILD: Record<FrontKind, (h: Heap, v: (i: number) => number) => void> = {
  fruit: (h, v) => {
    const FRUIT = [0xe0861c, 0xe6c436, 0xc2301f, 0x8fae34, 0x5b2c55, 0xb18a58, 0x5f8f38, 0xd8552e];
    h.put('box', 0x5f4a33, [0, 0.22, -0.16], [1.5, 0.44, 0.34]); h.put('box', 0x5f4a33, [0, 0.08, 0.16], [1.5, 0.16, 0.3]);
    for (const row of [0, 1]) for (let i = 0; i < 3; i++) {
      const at = crate(h, (i - 1) * 0.51, row ? 0.52 : 0.22, row ? -0.17 : 0.2, 0.48, 0.32, 0.1, of(WOOD, v(i + row * 3)), 0.32), color = of(FRUIT, v(20) + (i + row * 3) / 8);
      for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) h.put('bead', color, at((a - 1.5) * 0.112, 0.085 + 0.02 * v(a + b * 4 + i), (b - 0.5) * 0.13), [0.12, 0.115, 0.12]);
      if (v(30 + i + row) < 0.6) { const [x, y, z] = at(0.1, 0.17, -0.13); h.put('box', 0xf2efe2, [x, y, z], [0.11, 0.08, 0.006]); }
    }
  },
  water: (h, v) => {
    for (const [x, n] of [[-0.3, 2 + Math.floor(v(1) * 2)], [0.02, 1 + Math.floor(v(2) * 2)]] as const) for (let k = 0; k < n; k++) {
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) {
        h.put('cyl', 0xa9c6d2, [x + (a - 1) * 0.095, 0.1 + k * 0.255, (b - 0.5) * 0.1], [0.092, 0.2, 0.092]); h.put('cyl', 0x2f6fb0, [x + (a - 1) * 0.095, 0.225 + k * 0.255, (b - 0.5) * 0.1], [0.035, 0.04, 0.035]);
      }
      h.put('box', 0xd8e2e4, [x, 0.1 + k * 0.255, 0], [0.285, 0.07, 0.2]);
    }
    crate(h, 0.33, 0, 0.02, 0.3, 0.42, 0.26, of([0x2f6b46, 0xb5352b, 0x2c5b93], v(3)));
  },
  flowers: (h, v) => {
    const BLOOM = [0xd63a4c, 0xf0c23a, 0xf3efe4, 0xe58ab0, 0x8a5cc0, 0xea7a2c];
    for (const [i, [x, y, z]] of [[-0.48, 0.16, -0.14], [-0.16, 0.16, -0.16], [0.16, 0.16, -0.14], [0.47, 0.16, -0.15], [-0.33, 0, 0.16], [0.02, 0, 0.18], [0.36, 0, 0.16]].entries()) {
      h.put('pot', of([0x6f7a80, 0x2b2e33, 0xb9c0c2], v(i)), [x, y + 0.13, z], [0.24, 0.26, 0.24]); h.put('cone', of(LEAF, v(i + 9)), [x, y + 0.34, z], [0.26, 0.3, 0.26], [Math.PI, 0, 0]);
      const c = of(BLOOM, v(40) + i / 6);
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + i, d = k ? 0.09 : 0; h.put('bead', c, [x + Math.cos(a) * d, y + 0.48 + 0.05 * v(k + i * 6), z + Math.sin(a) * d], [0.085, 0.07, 0.085]); }
    }
    h.put('box', 0x6a5238, [0, 0.08, -0.17], [1.26, 0.16, 0.3]);
  },
  bar: (h, v) => {
    const c = of([0xb5352b, 0x2c5b93, 0xd9a326], v(1)), n = 2 + Math.floor(v(2) * 2);
    for (let k = 0; k < n; k++) {
      h.put('box', c, [-0.47, 0.14 + k * 0.29, -0.04], [0.42, 0.27, 0.34]); h.put('box', DARK, [-0.47, 0.19 + k * 0.29, -0.04], [0.16, 0.06, 0.345]);
      if (k === n - 1) for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) h.put('cyl', 0x3b4a25, [-0.62 + a * 0.1, 0.3 + k * 0.29, -0.14 + b * 0.1], [0.035, 0.1, 0.035]);
    }
    h.put('cyl', STEEL, [-0.02, 0.26, -0.06], [0.36, 0.52, 0.36]); for (const y of [0.13, 0.39]) h.put('cyl', 0x767b80, [-0.02, y, -0.06], [0.38, 0.03, 0.38]);
    for (let k = 0; k < 4; k++) chair(h, 0.46, 0.02, 0xa9aeb2, k * 0.085, k === 0);
  },
  books: (h, v) => {
    const SPINE = [0x8d2f2a, 0x2f4f7a, 0xd9c9a0, 0x3e6b4a, 0xc98a2c, 0x5a3b63, 0xe8e2d0, 0x23272e];
    for (const a of [-1, 1]) { h.put('box', WOOD[1], [a * 0.55, 0.52, 0], [0.03, 0.8, 0.4]); for (const b of [-1, 1]) h.put('cyl', DARK, [a * 0.5, 0.06, b * 0.15], [0.12, 0.03, 0.12], [Math.PI / 2, 0, 0]); }
    for (const [r, y] of [0.2, 0.62].entries()) {
      h.put('box', WOOD[1], [0, y, 0], [1.1, 0.025, 0.4]); h.put('box', WOOD[1], [0, y + 0.06, 0.2], [1.1, 0.12, 0.02]);
      for (let x = -0.5, i = 0; x < 0.5; i++) { const w = 0.028 + 0.03 * v(i + r * 20), t = 0.2 + 0.09 * v(i + r * 20 + 50); h.put('box', of(SPINE, v(i + r * 20 + 90)), [x + w / 2, y + t / 2 + 0.012, -0.02], [w * 0.92, t, 0.17 + 0.1 * v(i + 7)]); x += w; }
    }
  },
  clothes: (h, v) => {
    const CLOTH = [0x2f4a78, 0xb5433a, 0xe8e0cf, 0x6b7a4a, 0x22262c, 0xd9a24a, 0x8fa9b8, 0x9a5f7a];
    for (const a of [-1, 1]) { h.rod(STEEL, [a * 0.64, 0.06, 0], [a * 0.64, 1.42, 0], 0.03); h.rod(STEEL, [a * 0.64, 0.05, -0.24], [a * 0.64, 0.05, 0.24], 0.035); }
    h.rod(STEEL, [-0.66, 1.42, 0], [0.66, 1.42, 0], 0.03); h.rod(STEEL, [-0.64, 0.12, 0], [0.64, 0.12, 0], 0.025);
    for (let i = 0; i < 11; i++) {
      const x = -0.54 + i * 0.108, t = 0.55 + 0.4 * v(i), c = of(CLOTH, v(i + 20));
      h.put('box', c, [x, 1.34 - t / 2, 0], [0.05, t, 0.34 + 0.06 * v(i + 40)], [0, 0.12 * (v(i + 60) - 0.5), 0]); h.rod(STEEL, [x, 1.34, 0], [x, 1.43, 0], 0.01);
    }
  },
  hardware: (h, v) => {
    for (const a of [-1, 1]) h.rod(0xb9bec2, [-0.36 + a * 0.19, 0, 0.16], [-0.36 + a * 0.16, 1.86, -0.27], 0.045);
    for (let k = 1; k < 7; k++) { const t = k / 7; h.rod(0xb9bec2, [-0.55 + t * 0.03, 1.86 * t, 0.16 - 0.43 * t], [-0.17 - t * 0.03, 1.86 * t, 0.16 - 0.43 * t], 0.03); }
    for (let k = 0; k < 4; k++) h.put('pot', of([0x23262a, 0x3a6ea5, 0xb5352b], v(2)), [0.08, 0.14 + k * 0.05, 0], [0.32, 0.28, 0.32]);
    h.put('pot', STEEL, [0.42, 0.17, -0.06], [0.28, 0.34, 0.28]);
    for (let i = 0; i < 5; i++) { const a = i * 1.26, c = Math.cos(a) * 0.07, s = Math.sin(a) * 0.07; h.rod(of([0xc99f62, 0xb5352b, 0x3a6ea5], i / 3), [0.42 + c * 0.6, 0.1, -0.06 + s * 0.6], [0.42 + c * 1.5, 1.2 + 0.12 * v(i), -0.08 + s * 1.5], 0.025); h.put('box', 0xc9b07a, [0.42 + c * 1.6, 1.26 + 0.12 * v(i), -0.08 + s * 1.6], [0.13, 0.13, 0.05], [0, a, 0]); }
  },
  fish: (h, v) => {
    for (const [x, n, z] of [[-0.22, 3 + Math.floor(v(1) * 2), -0.06], [0.24, 1 + Math.floor(v(2) * 2), 0]] as const) for (let k = 0; k < n; k++) {
      const q = (v(k + x * 9) - 0.5) * 0.04; h.put('box', 0xeef1f0, [x + q, 0.08 + k * 0.165, z], [0.44, 0.15, 0.48], [0, q * 2, 0]); h.put('box', 0x3d7fae, [x + q, 0.08 + k * 0.165, z], [0.445, 0.035, 0.485], [0, q * 2, 0]);
    }
  },
  pets: (h, v) => {
    const bag = (x: number, y: number, c: number, s: number) => { h.put('box', c, [x, y + 0.07, -0.08], [0.46, 0.13, 0.3], [0, s, 0]); h.put('box', 0xf1ead8, [x, y + 0.138, -0.08], [0.2, 0.006, 0.16], [0, s, 0]); };
    for (let k = 0; k < 3 + Math.floor(v(1) * 2); k++) bag(-0.26, k * 0.135, of([0xb5433a, 0x2f6b8f, 0xd9a326, 0x4c7a35], v(k + 3)), (v(k) - 0.5) * 0.16);
    // Water for whoever passes by.
    h.put('pot', STEEL, [0.3, 0.05, 0.02], [0.34, 0.1, 0.34], [Math.PI, 0, 0]); h.put('cyl', 0x7fa9b5, [0.3, 0.1, 0.02], [0.24, 0.012, 0.24]);
  },
  chairs: (h, v) => {
    const c = of([0xf0eee6, 0x8a5a34, 0xf0eee6, 0x3d5f4a], v(1));
    chair(h, -0.38, -0.04, c); chair(h, 0.36, 0.0, v(2) < 0.6 ? c : 0xa87c4a);
    if (v(3) < 0.5) h.put('box', of([0xb5433a, 0x2f4a78, 0xd9a326], v(4)), [-0.38, 0.49, -0.03], [0.36, 0.05, 0.36]);
    h.rod(0xc99f62, [0.02, 0.05, -0.2], [0.04, 0.88, -0.3], 0.025); h.put('box', 0x8f6b3a, [0.02, 0.09, -0.18], [0.24, 0.16, 0.05]);
  },
  pots: (h, v) => {
    for (const [i, [x, s]] of [[-0.42, 0.36], [0.0, 0.3], [0.38, 0.34]].entries()) {
      const tin = v(i + 1) < 0.25, c = tin ? of([0xd9a326, 0x3a6ea5], v(i + 5)) : CLAY;
      if (tin) h.put('box', c, [x, 0.16, 0], [0.24, 0.32, 0.22]); else { h.put('pot', c, [x, s * 0.42, 0], [s, s * 0.84, s]); h.put('cyl', c, [x, s * 0.84, 0], [s * 1.08, 0.04, s * 1.08]); }
      const top = tin ? 0.32 : s * 0.84, g = of(LEAF, v(i + 10)), what = v(i + 14);
      if (what < 0.4) { // A geranium.
        for (let k = 0; k < 5; k++) { const a = k * 1.26; h.put('ball', g, [x + Math.cos(a) * 0.08, top + 0.1 + 0.04 * (k % 2), Math.sin(a) * 0.08], [0.2, 0.17, 0.2]); }
        for (let k = 0; k < 6; k++) { const a = k * 1.05; h.put('bead', of([0xd02f3a, 0xe58ab0, 0xf0eee6], v(i + 20)), [x + Math.cos(a) * 0.11, top + 0.2 + 0.04 * v(k), Math.sin(a) * 0.09], [0.07, 0.06, 0.07]); }
      } else if (what < 0.7) for (let k = 0; k < 7; k++) { const a = k * 0.9, l = 0.3 + 0.18 * v(k + i); h.put('cone', g, [x + Math.cos(a) * 0.05, top + l / 2, Math.sin(a) * 0.05], [0.06, l, 0.03], [Math.sin(a) * 0.22, a, -Math.cos(a) * 0.22]); }
      else { h.rod(0x6b5136, [x, top, 0], [x, top + 0.22, 0], 0.03); for (let k = 0; k < 4; k++) h.put('ball', g, [x + Math.cos(k * 1.57) * 0.07, top + 0.3 + 0.05 * (k % 2), Math.sin(k * 1.57) * 0.07], [0.2, 0.2, 0.2]); }
    }
  },
  bike: (h, v) => {
    const c = of([0x2f5d8c, 0xb5352b, 0x3e6b4a, 0xe0dccf, 0x2a2d31, 0xd9a326], v(1)), R = 0.34, A = [-0.52, R], B = [0.52, R];
    const J = { crank: [-0.08, 0.3], seat: [-0.24, 0.82], head: [0.36, 0.84], bar: [0.33, 0.98] };
    for (const [x, y] of [A, B]) { h.put('wheel', DARK, [x, y, 0], [1, 1, 1]); h.put('cyl', STEEL, [x, y, 0], [0.06, 0.09, 0.06], [Math.PI / 2, 0, 0]); for (let k = 0; k < 4; k++) { const a = k * 0.785; h.rod(STEEL, [x - Math.cos(a) * 0.31, y - Math.sin(a) * 0.31, 0], [x + Math.cos(a) * 0.31, y + Math.sin(a) * 0.31, 0], 0.006); } }
    const tube = (a: number[], b: number[], d = 0.034, color = c) => h.rod(color, [a[0], a[1], 0], [b[0], b[1], 0], d);
    tube(J.crank, J.seat); tube(J.crank, [0.37, 0.72]); tube([-0.2, 0.7], [0.365, 0.78]); tube(A, J.crank, 0.022); tube(A, [-0.21, 0.72], 0.02); tube(B, J.bar, 0.032);
    h.put('box', DARK, [-0.26, 0.86, 0], [0.26, 0.05, 0.14]); h.rod(STEEL, [0.33, 0.98, -0.25], [0.33, 0.98, 0.25], 0.025);
    h.put('cyl', DARK, [-0.08, 0.3, 0.04], [0.17, 0.015, 0.17], [Math.PI / 2, 0, 0]);
    // The chain through the back wheel, and a basket on some.
    h.put('wheel', of([0xd9a326, 0x2f5d8c, 0xb5352b], v(2)), [-0.33, 0.42, 0], [0.42, 0.42, 1.2], [0, 1.2, 0]);
    if (v(3) < 0.5) crate(h, 0.5, 0.78, 0, 0.26, 0.32, 0.2, 0x8a6b42);
  },
  junk: (h, v) => {
    h.put('box', 0xd9d3c4, [-0.28, 0.84, -0.17], [1.22, 1.64, 0.17], [-0.13, 0, 0]);
    for (let k = -2; k < 3; k++) h.put('box', 0x8fa3b5, [-0.28 + k * 0.24, 0.84, -0.166], [0.05, 1.645, 0.176], [-0.13, 0, 0]);
    h.put('box', 0x8a5a34, [0.62, 0.3, -0.06], [0.52, 0.6, 0.42]); for (const y of [0.15, 0.34]) { h.put('box', 0x9b6a40, [0.62, y, 0.155], [0.46, 0.15, 0.02]); h.put('ball', 0xc9a24a, [0.62, y, 0.175], [0.035, 0.035, 0.035]); }
    if (v(1) < 0.6) { h.put('box', 0x2b2d31, [0.62, 0.79, -0.08], [0.48, 0.38, 0.34]); h.put('box', 0x56636b, [0.58, 0.8, 0.095], [0.33, 0.27, 0.012]); }
    else { h.put('pot', 0xe8dcc0, [0.62, 0.9, -0.06], [0.34, 0.24, 0.34], [Math.PI, 0, 0]); h.rod(0x8a6b42, [0.62, 0.6, -0.06], [0.62, 0.8, -0.06], 0.04); }
    h.put('box', 0xb58a56, [-0.5, 0.15, 0.17], [0.42, 0.3, 0.32], [0, 0.2, 0]);
  },
};

/** Things this close together (m) are one mesh, and are not drawn from further than REACH off. */
const CELL = 48, REACH = 65;

/** A district's things, and what one bumps into. Two to a step. */
export function* emitFronts(inst: InstanceSink, boxes: BoxCollider[], id: string, y: number): Generator<string, void, void> {
  const cells = new Map<string, FrontSpot[]>();
  for (const s of SPOTS) {
    if (s[4] !== id) continue;
    const key = `${Math.floor(s[1] / CELL)} ${Math.floor(s[2] / CELL)}`;
    cells.set(key, [...(cells.get(key) ?? []), s]);
  }
  for (const [key, mine] of cells) {
    // From the middle of them, which is where the instance stands.
    const cx = mine.reduce((a, s) => a + s[1], 0) / mine.length, cz = mine.reduce((a, s) => a + s[2], 0) / mine.length, h = new Heap();
    for (const [i, [k, x, z, ry]] of mine.entries()) {
      const kind = FRONTS[k], [hx, hz, top] = FRONT_SIZE[kind];
      h.at(x - cx, 0, z - cz, ry, kind === 'bike' ? -0.1 : 0);
      BUILD[kind](h, (n) => spotHash(x, z, 120 + n));
      const turned = Math.abs(Math.sin(ry)) > 0.5, ex = turned ? hz : hx, ez = turned ? hx : hz;
      boxes.push({ x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez, top: y + top, kind: 'front', district: id });
      if (i % 2) yield 'Buildings';
    }
    const g = new THREE.BufferGeometry();
    for (const [name, list] of [['position', h.pos], ['normal', h.nor], ['color', h.col]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    g.userData.reach = REACH;
    yield 'Buildings';
    inst.add(`fronts-${id} ${key}`, g, vcMaterial(THREE.FrontSide, false), new THREE.Matrix4().makeTranslation(cx, y, cz));
  }
}

/*
  The marble legionary outside the Museu at the foot of Dalt de la Vila, on a square pedestal in the middle of a
  Roman mosaic: weight on one leg, a pilum upright in the right hand, the left resting on a tall
  shield. An exhibit the school trip gathers around (schoolTrip.ts). It faces +z.
*/
import * as THREE from 'three';
import { addBody } from './solid';
import { M, box, cyl, sphere, rod, shadowed } from './models';
import { bakeStatic } from './bake';
import { limb } from './dimoni';

export const PLINTH_H = 0.12;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The mosaic in its travertine ring: small tiles laid in circles, a wave border around a star. */
export function buildMedallion() {
  const g = new THREE.Group();
  const disk = cyl(2.28, 2.36, PLINTH_H, M(0xd6cbb4, 0.85), 48);
  disk.position.y = PLINTH_H / 2;
  g.add(disk);
  const C = { black: 0x2b2a2e, cream: 0xe9dfc8, blue: 0x3a5f8a, red: 0xa8482f, gold: 0xcf9f43 };
  const pos: number[] = [], col: number[] = [], c = new THREE.Color();
  const step = 0.088, y = PLINTH_H + 0.006;
  for (let r = 0.5; r < 2.12; r += step) {
    const n = Math.round((Math.PI * 2 * (r + step / 2)) / 0.1);
    for (let i = 0; i < n; i++) {
      const a0 = ((i + 0.07) / n) * Math.PI * 2, a1 = ((i + 0.93) / n) * Math.PI * 2, a = (a0 + a1) / 2, r0 = r + 0.006, r1 = r + step - 0.006;
      const star = Math.abs(((a / (Math.PI * 2)) * 8) % 1 - 0.5) * 2;
      const hex = r > 1.97 ? C.black : r > 1.84 ? C.cream
        : r > 1.3 ? (Math.sin(a * 11 + (r - 1.3) * 7) > 0 ? C.blue : C.cream)
          : r > 1.2 ? C.black : star > (r - 0.45) / 0.8 ? (star > (r - 0.2) / 0.8 ? C.gold : C.red) : C.cream;
      c.set(hex).multiplyScalar(0.86 + 0.28 * Math.abs(Math.sin(i * 12.9 + r * 311)));
      const p = [[r0, a0], [r0, a1], [r1, a1], [r1, a0]].map(([q, t]) => [Math.cos(t) * q, y, Math.sin(t) * q]);
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...p[k]); col.push(c.r, c.g, c.b); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  shadowed(g, true, true);
  const mosaic = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  mosaic.receiveShadow = true;
  g.add(mosaic);
  return g;
}

/** The statue on its pedestal, standing on y 0. */
export function buildLegionary() {
  const root = new THREE.Group(), g = new THREE.Group();
  const marble = M(0xe4ddcd, 0.7), shade = M(0xc9c0ad, 0.8), worn = M(0xb5ac99, 0.88), bronze = M(0x8a6f3c, 0.5, 0.5);
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const ball = (r: number, m: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => { const b = put(sphere(r, m, 16, 12), x, y, z); b.scale.set(sx, sy, sz); return b; };
  // ---- Pedestal ----
  const P = 0.72;
  put(box(1.12, 0.12, 1.0, worn), 0, 0.06, 0); put(box(1.0, 0.06, 0.88, shade), 0, 0.15, 0);
  put(box(0.9, 0.44, 0.78, marble), 0, 0.4, 0); put(box(1.02, 0.1, 0.9, shade), 0, P - 0.05, 0);
  put(box(0.56, 0.2, 0.02, bronze), 0, 0.42, 0.395);
  for (const [i, w] of [0.4, 0.3].entries()) put(box(w, 0.022, 0.01, marble), 0, 0.455 - i * 0.06, 0.408);

  // ---- The figure, built from its own feet up ----
  const f = P;
  const at = (x: number, y: number, z: number) => [x, y + f, z] as const;
  // Legs: the right one carries the weight, the left knee is eased forward. Greaves and sandals.
  g.add(limb([at(-0.11, 1.0, 0), at(-0.135, 0.76, 0.03), at(-0.14, 0.52, 0.02), at(-0.14, 0.34, -0.02), at(-0.14, 0.07, -0.01)], [0.125, 0.115, 0.08, 0.082, 0.05], marble, 12, 20));
  g.add(limb([at(0.12, 1.0, 0.0), at(0.17, 0.77, 0.09), at(0.19, 0.53, 0.12), at(0.2, 0.34, 0.05), at(0.21, 0.07, 0.03)], [0.125, 0.115, 0.08, 0.082, 0.05], marble, 12, 20));
  for (const [x, z, t] of [[-0.14, 0.0, -0.12], [0.21, 0.04, 0.35]] as const) {
    const s = Math.sin(t), c = Math.cos(t);
    g.add(limb([at(x - s * 0.07, 0.05, z - c * 0.07), at(x + s * 0.06, 0.06, z + c * 0.06), at(x + s * 0.19, 0.035, z + c * 0.19)], [0.05, 0.058, 0.04], marble, 10, 10));
    for (const y of [0.09, 0.15, 0.21]) { const b = put(new THREE.Mesh(new THREE.TorusGeometry(0.056 + y * 0.03, 0.011, 5, 14), shade), x, f + y, z - 0.012); b.rotation.x = Math.PI / 2; }
  }
  // The stump that carved figures need behind the standing leg.
  g.add(limb([at(-0.17, 0.0, -0.18), at(-0.16, 0.25, -0.17), at(-0.13, 0.55, -0.12)], [0.12, 0.1, 0.07], worn, 9, 10));
  // Tunic below, two rows of leather strips over it, belt, and the muscled cuirass.
  put(cyl(0.21, 0.29, 0.34, shade, 22), 0, f + 0.83, 0.01).scale.z = 0.82;
  for (const [n, rr, y, h] of [[18, 0.262, 0.86, 0.27], [16, 0.232, 0.98, 0.16]] as const) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, s = put(box(0.074, h, 0.022, i % 2 ? marble : shade), Math.sin(a) * rr, f + y, Math.cos(a) * rr * 0.84);
    s.rotation.set(-0.1, a, 0, 'YXZ');
    put(sphere(0.016, bronze, 6, 4), Math.sin(a) * (rr + 0.022), f + y - h * 0.38, Math.cos(a) * (rr + 0.022) * 0.84);
  }
  const lathe = new THREE.Mesh(new THREE.LatheGeometry([[0.2, 0], [0.212, 0.05], [0.208, 0.14], [0.232, 0.27], [0.262, 0.4], [0.25, 0.5], [0.16, 0.58], [0.08, 0.61]].map(([x, y]) => new THREE.Vector2(x, y)), 28), marble);
  put(lathe, 0, f + 1.02, 0).scale.z = 0.72;
  const belt = put(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.024, 7, 28), shade), 0, f + 1.06, 0); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.74;
  for (const s of [-1, 1]) {
    ball(0.13, marble, s * 0.098, f + 1.43, 0.105, 0.95, 0.62, 0.5);
    for (let k = 0; k < 3; k++) ball(0.062, marble, s * 0.046, f + 1.3 - k * 0.075, 0.13 - k * 0.002, 0.85, 0.66, 0.36);
    ball(0.115, marble, s * 0.255, f + 1.5, 0, 1, 0.92, 0.95);
    // Shoulder straps and the strips hanging over each arm.
    g.add(limb([at(s * 0.15, 1.6, -0.1), at(s * 0.16, 1.63, 0.02), at(s * 0.13, 1.5, 0.16)], [0.035, 0.04, 0.03], shade, 8, 10));
    for (let k = -2; k <= 2; k++) { const b = put(box(0.02, 0.15, 0.055, k % 2 ? marble : shade), s * 0.36, f + 1.42, k * 0.056); b.rotation.z = s * 0.22; }
  }
  ball(0.035, bronze, 0, f + 1.5, 0.15, 1, 1, 0.5);
  // Arms: the right hand grips the upright pilum, the left rests on the rim of the shield.
  g.add(limb([at(-0.28, 1.5, 0), at(-0.4, 1.3, -0.03), at(-0.43, 1.16, 0.02), at(-0.46, 1.27, 0.17), at(-0.47, 1.36, 0.28)], [0.085, 0.072, 0.058, 0.055, 0.036], marble, 10, 20));
  g.add(limb([at(0.28, 1.5, 0), at(0.38, 1.3, 0.0), at(0.42, 1.18, 0.05), at(0.43, 1.12, 0.18), at(0.42, 1.09, 0.28)], [0.085, 0.072, 0.056, 0.052, 0.034], marble, 10, 20));
  const pz = 0.33, px = -0.48;
  ball(0.052, marble, px + 0.012, f + 1.385, pz - 0.02, 0.9, 1, 1);
  for (let k = 0; k < 4; k++) g.add(limb([at(px + 0.04, 1.345 + k * 0.027, pz - 0.03), at(px + 0.035, 1.345 + k * 0.027, pz + 0.035), at(px - 0.03, 1.345 + k * 0.027, pz + 0.035)], [0.014, 0.015, 0.011], marble, 6, 6));
  g.add(rod(V(px, f, pz), V(px, f + 1.62, pz), 0.021, worn, 8)); put(cyl(0.03, 0.036, 0.13, worn, 8), px, f + 1.6, pz);
  g.add(rod(V(px, f + 1.62, pz), V(px, f + 2.2, pz), 0.011, bronze, 6)); put(cyl(0, 0.026, 0.12, bronze, 4), px, f + 2.25, pz);
  ball(0.05, marble, 0.42, f + 1.1, 0.32, 1, 0.7, 1.1);
  for (let k = 0; k < 4; k++) g.add(limb([at(0.385 + k * 0.024, 1.11, 0.35), at(0.385 + k * 0.024, 1.1, 0.4), at(0.385 + k * 0.024, 1.05, 0.405)], [0.014, 0.014, 0.01], marble, 6, 6));
  // The shield: a curved board with a raised rim, a boss, and wings and lightning carved on it.
  const R = 0.62, zc = 0.38 - R, half = 0.42, board = (r: number, h: number, th: number, m: THREE.Material, y: number, y1 = 0) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14, 1, true, -th, th * 2), m); return put(s, 0.42, f + y + y1, zc); };
  const face = M(0xd8d0bd, 0.75, 0, { side: THREE.DoubleSide });
  board(R, 1.06, half, face, 0.55); board(R - 0.03, 1.06, half, face, 0.55);
  for (const y of [0.03, 1.07]) { const t = put(new THREE.Mesh(new THREE.TorusGeometry(R - 0.012, 0.022, 6, 18, half * 2), shade), 0.42, f + y, zc); t.rotation.set(Math.PI / 2, 0, Math.PI / 2 - half, 'XYZ'); }
  const on = (a: number, y: number, out = 0.008) => V(0.42 + Math.sin(a) * (R + out), f + y, zc + Math.cos(a) * (R + out));
  for (const s of [-1, 1]) {
    g.add(rod(on(s * half, 0.03, -0.012), on(s * half, 1.07, -0.012), 0.022, shade, 6));
    for (let k = 0; k < 4; k++) g.add(rod(on(s * 0.08, 0.55), on(s * (0.34 - k * 0.03), 0.62 + k * 0.07), 0.012, marble, 5), rod(on(s * 0.08, 0.55), on(s * (0.34 - k * 0.03), 0.48 - k * 0.07), 0.012, marble, 5));
    g.add(rod(on(0, 0.55 + s * 0.1), on(0.05, 0.55 + s * 0.26), 0.013, marble, 5), rod(on(0.05, 0.55 + s * 0.26), on(-0.04, 0.55 + s * 0.3), 0.013, marble, 5), rod(on(-0.04, 0.55 + s * 0.3), on(0, 0.55 + s * 0.44), 0.013, marble, 5));
  }
  ball(0.075, bronze, 0.42, f + 0.55, zc + R + 0.005, 1, 1, 0.7);
  // The cloak: gathered on the shoulders, falling behind in folds.
  const cols = 28, rows = 10, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = i / cols - 0.5, v = j / rows, w = 0.62 + v * 0.16, fold = Math.sin(u * 34 + v * 1.2) * 0.022 * (0.4 + v);
    pos.push(u * w, f + 1.6 - v * 1.2 - Math.abs(u) * 0.1 * (1 - v), -0.17 - 0.07 * Math.sin(v * 2.6) - fold + Math.pow(Math.abs(u) * 2, 3) * 0.13 * (1 - v * 0.5));
    if (i < cols && j < rows) { const a = j * (cols + 1) + i, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cloth.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  cloth.setIndex(idx); cloth.computeVertexNormals();
  g.add(new THREE.Mesh(cloth, face));
  g.add(limb([at(-0.24, 1.57, -0.1), at(-0.12, 1.63, 0.07), at(0.04, 1.62, 0.12), at(0.17, 1.62, 0.04), at(0.27, 1.57, -0.1)], [0.03, 0.04, 0.034, 0.04, 0.03], shade, 9, 18));
  // ---- Head: turned a little toward the door, in a crested helmet ----
  g.add(limb([at(0, 1.58, -0.01), at(0, 1.74, 0.0)], [0.085, 0.074], marble));
  const h = new THREE.Group();
  const hp = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => { o.position.set(x, y, z); o.scale.set(sx, sy, sz); h.add(o); return o; };
  hp(sphere(0.105, marble, 20, 16), 0, 0.02, 0, 0.88, 1.1, 1); hp(sphere(0.07, marble, 14, 10), 0, -0.065, 0.035, 0.92, 0.72, 0.95);
  h.add(limb([[0, 0.035, 0.094], [0, 0.0, 0.112], [0, -0.022, 0.122], [0, -0.032, 0.1]], [0.012, 0.014, 0.018, 0.01], marble, 8, 10));
  for (const s of [-1, 1]) {
    h.add(limb([[s * 0.012, 0.037, 0.103], [s * 0.04, 0.045, 0.097], [s * 0.072, 0.034, 0.074]], [0.011, 0.012, 0.008], marble, 7, 8));
    hp(sphere(0.016, shade, 10, 8), s * 0.036, 0.018, 0.09, 1.15, 0.8, 0.6);
    const ck = hp(sphere(0.07, shade, 12, 10), s * 0.086, -0.035, 0.03, 0.22, 1.1, 0.72); ck.rotation.y = -s * 0.25;
  }
  hp(sphere(0.022, marble, 10, 8), 0, -0.058, 0.099, 1.3, 0.35, 0.6); hp(sphere(0.022, marble, 10, 8), 0, -0.072, 0.097, 1.1, 0.4, 0.6);
  hp(new THREE.Mesh(new THREE.SphereGeometry(0.128, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), shade), 0, 0.052, -0.004, 0.93, 1, 1.04);
  const band = hp(new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.012, 6, 26), marble), 0, 0.056, -0.002); band.rotation.x = Math.PI / 2; band.scale.set(0.94, 1.05, 1);
  const peak = hp(box(0.17, 0.014, 0.05, marble), 0, 0.068, 0.13); peak.rotation.x = 0.25;
  const guard = hp(box(0.2, 0.014, 0.1, shade), 0, -0.05, -0.13); guard.rotation.x = 0.35;
  for (let k = 0; k < 17; k++) { const a = 0.12 + (k / 16) * 2.35, b = hp(box(0.036, 0.11, 0.022, k % 2 ? marble : shade), 0, 0.055 + Math.sin(a + 0.35) * 0.185, Math.cos(a + 0.35) * 0.19); b.rotation.x = Math.PI / 2 - (a + 0.35); }
  h.position.set(0, f + 1.8, 0.015); h.scale.setScalar(1.14); h.rotation.y = -0.3; g.add(h);
  shadowed(g, true, true);
  bakeStatic(g, 0, false);
  root.add(g);
  root.scale.setScalar(1.22);
  addBody(root, { x0: 0, x1: 0, r: 0.55, top: 3 });
  return { root };
}

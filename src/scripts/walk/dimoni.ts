/*
  El Dimoni: the giant devil the town builds on the beach for the Cremada. A papier-mâché figure on
  a bonfire of logs and pallets: goat legs, a round belly, bat wings, curling horns and a big grin.
  It faces +x. `figure` is the part that shakes and sinks as it burns (game3d.ts, dimoniBoss.ts).
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { slab } from './clutter';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type P3 = readonly [number, number, number];

/** A smooth limb through `pts`, as thick as `radii` says along the way, with rounded ends. */
export function limb(pts: readonly P3[], radii: readonly number[], m: THREE.Material, around = 12, along = 18) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
  const { normals, binormals } = curve.computeFrenetFrames(along, false);
  const pos: number[] = [], idx: number[] = [], c = new THREE.Vector3(), last = radii.length - 1;
  for (let i = 0; i <= along; i++) {
    const t = i / along, k = Math.min(last - 1, Math.floor(t * last)), f = t * last - k, s = f * f * (3 - 2 * f);
    // The last few rings close over the end.
    const end = Math.min(1, Math.min(i, along - i) / 1.6), r = (radii[k] + (radii[k + 1] - radii[k]) * s) * Math.sqrt(1 - (1 - end) ** 2);
    curve.getPoint(t, c);
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r, n = normals[i], b = binormals[i];
      pos.push(c.x + n.x * x + b.x * y, c.y + n.y * x + b.y * y, c.z + n.z * x + b.z * y);
      if (i < along) { const p = i * around + j, q = i * around + (j + 1) % around; idx.push(p, q, p + around, q, q + around, p + around); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

export function makeDimoni() {
  const g = new THREE.Group();
  const red = M(0xc22f26, 0.62), deep = M(0x8e1f1c, 0.7), fur = M(0x5a1f1a, 0.9), dark = M(0x211718, 0.65), cream = M(0xf1dfb8, 0.6), gold = M(0xe0a22e, 0.4, 0.3), wood = M(0x8a6a4a, 0.9), pale = M(0xb59468, 0.9), eyeM = M(0xf7e9a0, 0.3), belly = M(0xdb7a3a, 0.65);
  // ---- The bonfire: leaning logs in two rings, pallets, and brushwood ----
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, out = i % 2 ? 2.0 : 1.65, top = i % 2 ? 1.25 : 1.6, k = Math.sin(i * 7.3) * 0.12;
    g.add(rod(V(Math.cos(a) * out, 0, Math.sin(a) * out), V(Math.cos(a + k) * 0.45, top, Math.sin(a + k) * 0.45), 0.09 + (i % 3) * 0.025, i % 4 === 1 ? pale : wood, 7));
  }
  for (const [a, tilt] of [[0.5, 0.95], [2.5, 0.85], [4.4, 1.0]] as const) {
    const pal = new THREE.Group();
    for (let i = 0; i < 6; i++) { const b = box(1.15, 0.03, 0.13, pale); b.position.set(0, 0.09, -0.42 + i * 0.168); pal.add(b); }
    for (const x of [-0.5, 0, 0.5]) { const b = box(0.09, 0.1, 1.0, wood); b.position.set(x, 0.02, 0); pal.add(b); }
    pal.rotation.set(0, -a, tilt * -1); pal.rotation.order = 'YXZ';
    pal.position.set(Math.cos(a) * 1.55, 0.62, Math.sin(a) * 1.55);
    g.add(pal);
  }
  const deckTop = cyl(0.75, 0.85, 0.12, pale, 10); deckTop.position.y = 1.5; g.add(deckTop);

  const f = new THREE.Group();
  f.position.y = 1.3;
  g.add(f);
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); f.add(o); return o; };
  const ball = (r: number, m: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => { const b = put(sphere(r, m, 18, 14), x, y, z); b.scale.set(sx, sy, sz); return b; };
  // ---- Legs: goat's haunches, hocks and hooves, planted wide ----
  for (const s of [-1, 1]) {
    f.add(limb([[-0.02, 1.35, s * 0.3], [0.2, 0.95, s * 0.52], [-0.12, 0.62, s * 0.55], [0.1, 0.26, s * 0.55]], [0.34, 0.31, 0.17, 0.13], fur));
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, t = put(cyl(0, 0.07, 0.26, fur, 5), 0.08 + Math.cos(a) * 0.12, 0.36, s * 0.55 + Math.sin(a) * 0.12); t.rotation.set(Math.PI + Math.sin(a) * 0.35, 0, Math.cos(a) * -0.35); }
    for (const k of [-1, 1]) { const h = put(cyl(0.09, 0.14, 0.2, dark, 10), 0.17, 0.27, s * 0.55 + k * 0.075); h.scale.x = 1.4; }
  }
  // ---- Body: a belly over the haunches, chest and shoulders ----
  f.add(limb([[-0.05, 1.05, 0], [0.06, 1.6, 0], [0, 2.1, 0], [-0.04, 2.55, 0], [0.02, 2.85, 0]], [0.52, 0.72, 0.66, 0.5, 0.26], red, 24, 20));
  ball(0.6, belly, 0.36, 1.66, 0, 0.8, 1.02, 0.94);
  for (const y of [1.36, 1.56, 1.76, 1.96]) { const w = Math.sqrt(1 - ((y - 1.66) / 0.62) ** 2); const c = put(new THREE.Mesh(new THREE.TorusGeometry(0.485 * w, 0.018, 5, 18, 2.2), M(0xb55f2c, 0.7)), 0.36, y, 0); c.rotation.set(Math.PI / 2, 0, -1.1); }
  put(sphere(0.045, deep, 8, 6), 0.84, 1.66, 0);
  for (const s of [-1, 1]) ball(0.27, red, 0.2, 2.42, s * 0.23, 0.75, 0.7, 1);
  // A rope belt with a big knot.
  const belt = put(new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 8, 32), gold), 0.0, 1.2, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(1.08, 1, 1);
  // ---- Arms: the right one holds up the fork, the left hand reaches out, claws open ----
  const hand = (x: number, y: number, z: number, dir: number) => {
    ball(0.17, red, x, y, z, 1, 1.1, 0.8);
    for (let c = 0; c < 4; c++) {
      const u = (c - 1.5) * 0.11, up = 0.1 + Math.cos(u * 4) * 0.08;
      f.add(limb([[x + 0.05, y + up * 0.5, z + u * dir], [x + 0.2, y + up + 0.08, z + u * 1.4 * dir], [x + 0.3, y + up, z + u * 1.6 * dir]], [0.06, 0.05, 0.035], red, 7, 7));
      f.add(limb([[x + 0.28, y + up + 0.01, z + u * 1.6 * dir], [x + 0.36, y + up - 0.05, z + u * 1.65 * dir], [x + 0.38, y + up - 0.14, z + u * 1.65 * dir]], [0.038, 0.025, 0.004], dark, 6, 6));
    }
  };
  f.add(limb([[0, 2.5, 0.42], [0.05, 2.28, 0.86], [0.38, 2.34, 1.16], [0.55, 2.62, 1.38]], [0.25, 0.2, 0.16, 0.12], red));
  ball(0.17, red, 0.6, 2.7, 1.4, 1, 1.1, 0.95);
  for (let c = 0; c < 4; c++) f.add(limb([[0.52, 2.58 + c * 0.085, 1.32], [0.72, 2.58 + c * 0.085, 1.36], [0.7, 2.58 + c * 0.085, 1.5]], [0.05, 0.05, 0.035], red, 7, 7));
  f.add(limb([[0, 2.5, -0.42], [0.02, 2.2, -0.9], [0.4, 2.35, -1.15], [0.72, 2.72, -1.22]], [0.25, 0.2, 0.16, 0.12], red));
  hand(0.78, 2.84, -1.23, -1);
  // The fork: a turned shaft and three barbed tines.
  f.add(rod(V(0.62, 0.35, 1.4), V(0.62, 4.15, 1.4), 0.05, dark, 8));
  put(sphere(0.09, gold, 10, 8), 0.62, 4.12, 1.4);
  f.add(limb([[0.62, 4.62, 1.08], [0.62, 4.28, 1.1], [0.62, 4.17, 1.4], [0.62, 4.28, 1.7], [0.62, 4.62, 1.72]], [0.04, 0.045, 0.05, 0.045, 0.04], gold, 8, 20));
  f.add(rod(V(0.62, 4.15, 1.4), V(0.62, 4.7, 1.4), 0.04, gold, 8));
  for (const [z, y] of [[1.08, 4.66], [1.4, 4.78], [1.72, 4.66]]) { const t = put(cyl(0, 0.1, 0.26, gold, 4), 0.62, y, z); t.scale.x = 0.4; }
  // ---- Head: brow, cheeks, hooked nose, a grin full of teeth, goatee, ears ----
  f.add(limb([[0.0, 2.7, 0], [0.04, 2.95, 0]], [0.25, 0.24], red));
  ball(0.52, red, 0.06, 3.28, 0, 1, 1.06, 0.98); ball(0.36, red, 0.24, 2.98, 0, 1.02, 0.72, 1.02);
  for (const s of [-1, 1]) {
    ball(0.17, belly, 0.45, 3.12, s * 0.24, 0.7, 0.8, 1);
    ball(0.125, eyeM, 0.48, 3.38, s * 0.19, 0.7, 0.85, 1.1); ball(0.05, dark, 0.565, 3.37, s * 0.18, 0.5, 1.5, 0.7);
    // Heavy brows slanting down to the nose.
    f.add(limb([[0.6, 3.42, s * 0.05], [0.56, 3.55, s * 0.2], [0.36, 3.72, s * 0.4]], [0.05, 0.075, 0.02], dark, 8, 10));
    f.add(limb([[0.02, 3.3, s * 0.46], [-0.06, 3.42, s * 0.68], [-0.16, 3.62, s * 0.9]], [0.13, 0.11, 0.01], red, 8, 10));
    f.add(limb([[0.07, 3.31, s * 0.49], [0.0, 3.42, s * 0.67], [-0.1, 3.56, s * 0.82]], [0.07, 0.06, 0.01], deep, 6, 8));
    // Horns: out, up and curling in, ringed near the root.
    const horn: P3[] = [[0.08, 3.66, s * 0.26], [0.05, 3.95, s * 0.5], [0.0, 4.32, s * 0.6], [0.1, 4.66, s * 0.46], [0.26, 4.82, s * 0.32]];
    f.add(limb(horn, [0.15, 0.135, 0.1, 0.055, 0.008], cream, 12, 22));
    const hc = new THREE.CatmullRomCurve3(horn.map((p) => V(...p)));
    for (let i = 1; i < 6; i++) { const t = i * 0.09, r = put(new THREE.Mesh(new THREE.TorusGeometry(0.15 - i * 0.008, 0.016, 5, 16), pale), 0, 0, 0); hc.getPoint(t, r.position); r.lookAt(r.position.clone().add(hc.getTangent(t))); }
  }
  f.add(limb([[0.5, 3.45, 0], [0.68, 3.3, 0], [0.78, 3.14, 0], [0.7, 3.04, 0]], [0.07, 0.1, 0.085, 0.02], red, 10, 14));
  // The mouth: a dark crescent with teeth along both lips and two fangs.
  const at = (u: number): P3 => [0.57 - 0.22 * u * u, 2.93 + 0.16 * u * u, u * 0.36];
  f.add(limb([at(-1), at(-0.5), at(0), at(0.5), at(1)], [0.02, 0.085, 0.11, 0.085, 0.02], dark, 10, 18));
  for (let i = -3; i <= 3; i++) {
    const p = at(i / 4), fang = Math.abs(i) === 2;
    const up = put(cyl(0.042, 0, fang ? 0.17 : 0.09, cream, 5), p[0] + 0.09, p[1] + (fang ? 0.0 : 0.045), p[2]); up.rotation.z = -0.1;
    if (i % 2 === 0 && !fang) put(cyl(0, 0.035, 0.07, cream, 5), p[0] + 0.085, p[1] - 0.05, p[2] + 0.04);
  }
  f.add(limb([[0.5, 2.8, 0], [0.62, 2.62, 0], [0.6, 2.4, 0], [0.7, 2.26, 0]], [0.13, 0.12, 0.07, 0.005], dark, 9, 14));
  // A mane down the back of the neck.
  for (let i = 0; i < 9; i++) { const t = i / 8; const h = put(cyl(0, 0.11, 0.42, dark, 6), -0.3 - Math.sin(t * 2.4) * 0.22, 3.72 - t * 1.0, (i % 2 ? 0.07 : -0.07)); h.rotation.z = 0.7 + t * 0.9; }
  // ---- Bat wings on ribs ----
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    const tips: [number, number][] = [[1.95, 1.15], [2.05, 0.2], [1.55, -0.45], [0.85, -0.75]];
    const pts: [number, number][] = [[0, 0.25], [0.95, 1.2]];
    tips.forEach(([x, y], i) => { pts.push([x, y]); const n = tips[i + 1] ?? [0, -0.55]; pts.push([(x + n[0]) / 2 * 0.86, (y + n[1]) / 2 * 0.86 + 0.08]); });
    pts.push([0, -0.5]);
    w.add(new THREE.Mesh(slab(pts, 0.035, 0), deep));
    w.add(limb([[0, 0.25, 0], [0.5, 0.8, 0], [0.95, 1.2, 0]], [0.09, 0.075, 0.06], dark, 8, 8));
    for (const [x, y] of tips) w.add(limb([[0.95, 1.2, 0], [(0.95 + x) / 2 + 0.12, (1.2 + y) / 2 + 0.1, 0], [x, y, 0]], [0.055, 0.04, 0.012], dark, 7, 9));
    const claw = cyl(0, 0.06, 0.24, cream, 6); claw.position.set(0.95, 1.36, 0); w.add(claw);
    w.position.set(-0.42, 2.35, s * 0.2);
    // Swept back and out to each side.
    w.rotation.y = s > 0 ? -2.05 : 2.05; w.rotation.order = 'YXZ';
    w.rotation.x = s * 0.05;
    f.add(w);
  }
  // ---- Tail: down, out behind and up to a barbed tip ----
  f.add(limb([[-0.42, 1.2, 0], [-0.95, 0.75, 0.1], [-1.5, 0.95, 0.3], [-1.6, 1.55, 0.35], [-1.35, 1.95, 0.25]], [0.15, 0.1, 0.075, 0.06, 0.045], red, 10, 24));
  const tip = put(new THREE.Mesh(slab([[0, 0.42], [-0.22, -0.02], [-0.06, 0.05], [0, -0.05], [0.06, 0.05], [0.22, -0.02]], 0.07, 0), dark), -1.27, 2.0, 0.22); tip.rotation.z = -0.5;
  // Seams where the painted paper shells were joined.
  for (const y of [2.05, 2.62]) { const r = y > 2.3 ? 0.44 : 0.69, t = put(new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 4, 32), deep), -0.01, y, 0); t.rotation.x = Math.PI / 2; }
  shadowed(g);
  return { group: g, figure: f };
}

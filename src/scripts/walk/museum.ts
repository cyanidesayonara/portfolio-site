/*
  The Museu on Dalt de la Vila: a dressed-stone ground floor with the finds on show behind glass,
  plaster and tall windows above, a loggia under the eaves and a tiled roof. Built around the origin
  with its front toward -z; returns its window panes (canalParts.ts `Pane`).
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import type { Pane } from './canalParts';
import { arcade, tileRoof, windowAt } from './landmarkHouses';
import { limb } from './dimoni';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A Baetulo wine amphora, `h` tall, standing on its point in an iron ring. */
export function makeAmphora(h: number, clay: THREE.Material, iron: THREE.Material) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.035, 0.02], [0.04, 0.1], [0.1, 0.26], [0.145, 0.45], [0.14, 0.6], [0.09, 0.7], [0.05, 0.75], [0.046, 0.92], [0.066, 0.95], [0.066, 1.0], [0.04, 1.0]].map(([x, y]) => new THREE.Vector2(x * h, y * h)), 18), clay));
  for (const s of [-1, 1]) g.add(limb([[s * 0.055 * h, 0.92 * h, 0], [s * 0.12 * h, 0.9 * h, 0], [s * 0.13 * h, 0.75 * h, 0], [s * 0.11 * h, 0.64 * h, 0]], [0.018 * h, 0.017 * h, 0.017 * h, 0.018 * h], clay, 7, 10));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105 * h, 0.012 * h, 5, 18), iron); ring.rotation.x = Math.PI / 2; ring.position.y = 0.22 * h; g.add(ring);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; g.add(rod(V(Math.cos(a) * 0.105 * h, 0.22 * h, Math.sin(a) * 0.105 * h), V(Math.cos(a) * 0.15 * h, 0, Math.sin(a) * 0.15 * h), 0.01 * h, iron, 5)); }
  return g;
}

export function* makeMuseum(W: number, D: number, doorX: number, lamp: THREE.Material, iron: THREE.Material) {
  const g = new THREE.Group(), panes: Pane[] = [];
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const wall = M(0xe0c293, 0.9), stone = M(0xd9cdb2, 0.88), joint = M(0xbdb094, 0.92), pale = M(0xefe8d8, 0.86), tile = M(0xb2563a, 0.9), wood = M(0x5c3d26, 0.75), clay = M(0xb8693f, 0.85), red = M(0x9c3b2a, 0.85);
  const zF = -D / 2, G = 4.3, H = 9.4, T = 0.4, back = zF + 2.2;
  yield;
  // ---- Ground floor front: ashlar with a doorway and two show windows cut through ----
  const s = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(W / 2, G), new THREE.Vector2(-W / 2, G)]);
  const shows = [doorX - 2.75, doorX + 2.75], sw = 0.8, r = 1.05, spring = 2.35;
  const hole = (x: number, w: number, y0: number, y1: number, arch: boolean) => { const h = new THREE.Path(); h.moveTo(x - w, y0); h.lineTo(x - w, y1); if (arch) h.absarc(x, y1, w, Math.PI, 0, true); else h.lineTo(x + w, y1); h.lineTo(x + w, y0); h.closePath(); s.holes.push(h); };
  hole(doorX, r, 0.001, spring, true);
  for (const x of shows) hole(x, sw, 0.75, 3.05, false);
  put(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 18 }), stone), 0, 0, zF);
  // Joints between the courses, kept clear of the openings.
  const clear = (y: number) => {
    const cuts = [...(y < spring + r + 0.3 ? [[doorX - r - 0.36, doorX + r + 0.36]] : []), ...(y > 0.5 && y < 3.3 ? shows.map((x) => [x - sw - 0.22, x + sw + 0.22]) : [])].sort((a, b) => a[0] - b[0]);
    const out: [number, number][] = []; let x = -W / 2;
    for (const [a, b] of cuts) { if (a > x) out.push([x, a]); x = Math.max(x, b); }
    if (x < W / 2) out.push([x, W / 2]);
    return out;
  };
  for (let i = 1; i < 9; i++) for (const [a, b] of clear(i * 0.47)) {
    put(box(b - a, 0.025, 0.02, joint), (a + b) / 2, i * 0.47, zF - 0.004);
    for (let x = Math.ceil((a + W / 2) / 0.95) * 0.95 - W / 2 + (i % 2) * 0.47; x < b - 0.1; x += 0.95) if (x > a + 0.1) put(box(0.022, 0.45, 0.02, joint), x, i * 0.47 - 0.235, zF - 0.004);
  }
  // Wedge stones around the arch, a keystone, jambs.
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI, v = put(box(0.4, 0.37, i % 2 ? 0.14 : 0.18, pale), doorX + Math.cos(a) * (r + 0.2), spring + Math.sin(a) * (r + 0.2), zF); v.rotation.z = a; }
  put(box(0.3, 0.6, 0.26, pale), doorX, spring + r + 0.27, zF - 0.02);
  for (const k of [-1, 1]) { for (let i = 0; i < 5; i++) put(box(i % 2 ? 0.3 : 0.42, 0.46, 0.14, i % 2 ? pale : stone), doorX + k * (r + 0.17), 0.24 + i * 0.47, zF); put(box(0.72, 0.2, 0.7, pale), doorX + k * (r + 0.12), 0.1, zF - 0.2); }
  // The oak doors stand open, folded back against the reveal.
  for (const k of [-1, 1]) { const d = put(box(0.95, 2.3, 0.08, wood), doorX + k * (r - 0.06), 1.17, zF + T + 0.42); d.rotation.y = k * 1.45; for (const y of [0.6, 1.5]) for (const q of [-0.22, 0.22]) { const b = put(box(0.06, 0.6, 0.34, M(0x70492c, 0.75)), doorX + k * (r - 0.12), y, zF + T + 0.42 + q); b.rotation.y = k * -0.12; } }
  put(box(2.4, 0.09, 0.5, pale), doorX, 0.03, zF - 0.1);

  yield;
  // ---- Inside: a warm hall, amphorae, a column and a mosaic panel ----
  const glow = M(0xe6d9bf, 0.85, 0, { emissive: 0xe6c890, emissiveIntensity: 0.2 }), iz = (zF + T + back) / 2, ID = back - zF - T;
  put(box(W - 0.4, G, 0.06, glow), 0, G / 2, back - 0.04); put(box(W - 0.4, 0.05, ID, joint), 0, 0.02, iz); put(box(W - 0.4, 0.1, ID, glow), 0, G - 0.1, iz);
  for (const x of shows) {
    for (const k of [-1, 1]) put(box(0.16, 2.6, 0.16, pale), x + k * (sw + 0.08), 1.9, zF);
    put(box(sw * 2 + 0.5, 0.2, 0.2, pale), x, 3.14, zF); put(box(sw * 2 + 0.6, 0.13, 0.36, pale), x, 0.68, zF - 0.06);
    put(box(0.05, 2.3, 0.05, iron), x, 1.9, zF + 0.2); put(box(sw * 2, 0.05, 0.05, iron), x, 2.5, zF + 0.2);
    put(box(sw * 2, 0.7, 0.8, red), x, 0.4, zF + T + 0.55);
    put(sphere(0.07, lamp, 8, 6), x, 3.5, iz); put(cyl(0.05, 0.12, 0.12, iron, 10), x, 3.58, iz);
  }
  const a = shows[0], b = shows[1], zs = zF + T + 0.5;
  for (const [dx, h] of [[-0.45, 1.15], [0.02, 1.4], [0.48, 1.0]] as const) put(makeAmphora(h, clay, iron), a + dx, 0.75, zs + dx * 0.2);
  // A broken fluted column and a carved head in the other window.
  put(cyl(0.17, 0.19, 0.95, pale, 14), b - 0.35, 1.22, zs); for (let i = 0; i < 12; i++) { const q = (i / 12) * Math.PI * 2; put(cyl(0.02, 0.022, 0.93, stone, 5), b - 0.35 + Math.cos(q) * 0.178, 1.22, zs + Math.sin(q) * 0.178); }
  put(cyl(0.24, 0.18, 0.1, pale, 14), b - 0.35, 1.74, zs); put(box(0.34, 0.5, 0.34, pale), b + 0.35, 1.0, zs);
  const head = put(sphere(0.15, pale, 16, 12), b + 0.35, 1.58, zs); head.scale.set(0.85, 1.15, 0.95); put(cyl(0.07, 0.1, 0.2, pale, 10), b + 0.35, 1.36, zs); for (let i = 0; i < 9; i++) { const q = (i / 9) * Math.PI * 2; put(sphere(0.05, stone, 7, 5), b + 0.35 + Math.cos(q) * 0.11, 1.69, zs + Math.sin(q) * 0.12); }
  put(box(0.03, 0.2, 0.05, pale), b + 0.35, 1.57, zs - 0.15).scale.y = 0.4;
  // On the back wall past the doorway: a mosaic panel of tiles.
  const mc = [M(0x3a5f8a, 0.6), M(0xe9dfc8, 0.6), M(0xa8482f, 0.6), M(0xcf9f43, 0.6)];
  for (let i = 0; i < 14; i++) for (let k = 0; k < 14; k++) { const u = i - 6.5, v = k - 6.5, q = Math.hypot(u, v), e = Math.max(Math.abs(u), Math.abs(v)) > 6; put(box(0.1, 0.1, 0.02, mc[e ? 0 : q < 1.8 ? 3 : q < 3.4 ? 1 : q < 4.8 ? ((Math.atan2(v, u) * 8) / Math.PI + 16) % 2 < 1 ? 2 : 0 : 1]), doorX + u * 0.112, 1.85 + v * 0.112, back - 0.08); }

  yield;
  // ---- The rest: body, first floor, loggia, roof ----
  put(box(W, G, D - (back - zF), stone), 0, G / 2, (back + D / 2) / 2);
  for (const k of [-1, 1]) put(box(0.25, G, back - zF - T, stone), k * (W / 2 - 0.125), G / 2, iz);
  put(box(W, H - G, D, wall), 0, G + (H - G) / 2, 0);
  put(box(W + 0.24, 0.2, D + 0.24, pale), 0, G + 0.06, 0); put(box(W + 0.14, 0.12, D + 0.14, pale), 0, 7.55, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 7; i++) put(box(i % 2 ? 0.5 : 0.8, 0.4, i % 2 ? 0.8 : 0.5, pale), x * (W / 2 - (i % 2 ? 0.2 : 0.35)), 4.62 + i * 0.44, z * (D / 2 - (i % 2 ? 0.35 : 0.2)));
  let seed = 1;
  const shutter = M(0x3f5f4f, 0.8);
  for (const x of [-5, -2.3, doorX - 2.75, doorX, doorX + 2.75]) windowAt(g, panes, x, 5.95, zF, Math.PI, 0.95, 1.75, pale, null, seed++);
  yield;
  for (const ry of [Math.PI / 2, -Math.PI / 2]) for (const u of [-4.2, 0, 4.2]) windowAt(g, panes, Math.sin(ry) * W / 2, 5.95, u, ry, 1.0, 1.75, pale, shutter, seed++);
  for (const u of [-4.2, 0, 4.2]) windowAt(g, panes, u, 5.95, D / 2, 0, 1.0, 1.75, pale, shutter, seed++);
  yield;
  // Loggia: small arches with a shadowed gallery behind them.
  const dark = M(0x4a3c30, 0.95);
  for (const [ry, len] of [[Math.PI, W], [Math.PI / 2, D], [-Math.PI / 2, D], [0, W]] as const) {
    const off = (Math.abs(Math.sin(ry)) > 0.5 ? W : D) / 2;
    const back = put(box(len - 1.2, 1.3, 0.04, dark), Math.sin(ry) * (off + 0.015), 8.4, Math.cos(ry) * (off + 0.015)); back.rotation.y = ry;
    const arches = put(arcade(len - 0.6, 1.62, 11, 0.14, wall), Math.sin(ry) * (off + 0.08), 7.6, Math.cos(ry) * (off + 0.08)); arches.rotation.y = ry;
    yield;
  }
  put(box(W + 0.5, 0.2, D + 0.5, pale), 0, H - 0.05, 0);
  for (let x = -W / 2 - 0.2; x <= W / 2 + 0.3; x += 0.6) for (const k of [-1, 1]) put(box(0.12, 0.16, 0.6, wood), x, H + 0.1, k * (D / 2 + 0.45));
  for (let z = -D / 2; z <= D / 2; z += 0.6) for (const k of [-1, 1]) put(box(0.6, 0.16, 0.12, wood), k * (W / 2 + 0.45), H + 0.1, z);
  put(tileRoof(W + 1.6, D + 1.6, 2.7, tile), 0, H + 0.18, 0);

  yield;
  // ---- Two cloth banners with an amphora on each, on iron brackets ----
  for (const k of [-1, 1]) {
    const x = doorX + k * 1.38, z = zF - 0.42;
    g.add(rod(V(x, 7.25, zF), V(x, 7.25, zF - 0.85), 0.025, iron, 6)); g.add(rod(V(x, 4.75, zF), V(x, 4.75, zF - 0.85), 0.018, iron, 6));
    put(box(0.02, 2.4, 0.72, k < 0 ? red : M(0x2f5578, 0.85)), x, 6.0, z);
    for (const q of [-1, 1]) for (const [y, h, w] of [[6.55, 0.12, 0.16], [6.4, 0.2, 0.09], [6.15, 0.34, 0.3], [5.9, 0.24, 0.2], [5.7, 0.2, 0.08]] as const) put(box(0.01, h, w, pale), x + q * 0.012, y, z);
  }
  // Lanterns either side of the door.
  for (const k of [-1, 1]) { const x = doorX + k * (r + 0.62); g.add(rod(V(x, 3.55, zF), V(x, 3.55, zF - 0.34), 0.02, iron, 5)); put(box(0.18, 0.3, 0.18, lamp as THREE.MeshStandardMaterial), x, 3.3, zF - 0.34); put(cyl(0.03, 0.17, 0.12, iron, 4), x, 3.5, zF - 0.34).rotation.y = Math.PI / 4; put(box(0.21, 0.04, 0.21, iron), x, 3.13, zF - 0.34); }
  shadowed(g, true, true);
  return { group: g, panes };
}

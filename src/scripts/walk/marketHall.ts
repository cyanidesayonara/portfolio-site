/*
  The market hall on Plaça del Mercat, after photos of the real Mercat Maignon (Pere Falqués, about
  1889; closed since 2015, open here): rough brick over a darker brick ground floor, both ends under
  one long curved gable, and between brick piers a square window with rings and spokes over the door
  and a wide white-barred one on each side. The piers end in blocks of pinkish cast stone with
  a medallion. Green awnings shade the openings, which look in on the stalls.
  Built around the origin with its front toward -z; returns its window panes (canalParts.ts `Pane`).
  Also the awnings and the heaped produce of the stalls outside.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { type Pane } from './canalParts';
import { brick, wallUV } from './brickwork';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const adder = (g: THREE.Object3D) => <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };

/** Height of the gable's skyline at x: one long shallow curve, 11.3 m in the middle and 8.6 at the ends. */
const RADIUS = (14 * 14 + 2.7 * 2.7) / (2 * 2.7);
const skyline = (x: number) => 11.3 - RADIUS + Math.sqrt(RADIUS * RADIUS - x * x);

/** A heap of fruit, vegetables or flowers in a wooden crate `w` by `d`, tilted toward -z. */
export function makeProduce(w: number, d: number, colors: readonly number[], size = 0.075) {
  const g = new THREE.Group(), put = adder(g), wood = M(0xa9814f, 0.85);
  put(box(w, 0.05, d, wood), 0, 0.03, 0);
  for (const s of [-1, 1]) { put(box(w, 0.16, 0.025, wood), 0, 0.09, s * d / 2); put(box(0.025, 0.16, d, wood), s * w / 2, 0.09, 0); }
  const nx = Math.max(2, Math.floor(w / (size * 1.9))), nz = Math.max(2, Math.floor(d / (size * 1.9)));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const j = Math.sin(i * 12.9 + k * 78.2), u = (i + 0.5) / nx - 0.5, v = (k + 0.5) / nz - 0.5;
    const heap = 0.1 * (1 - 3.2 * (u * u + v * v));
    put(sphere(size, M(colors[(i + k * 2) % colors.length], 0.6), size < 0.07 ? 6 : 7, size < 0.07 ? 4 : 5), u * w * 0.92 + j * 0.012, 0.14 + heap + j * 0.012, v * d * 0.92);
  }
  g.rotation.x = -0.16;
  return g;
}

/** A striped awning over a stall, `w` wide and `d` deep, sloping down toward -z, with a scalloped edge. */
export function makeStallAwning(w: number, d: number, color: number) {
  const g = new THREE.Group(), put = adder(g), n = Math.round(w / 0.44), s = w / n, white = M(0xf4f1ea, 0.85), col = M(color, 0.85), iron = M(0x3d3d45, 0.6);
  const tilt = 0.2, L = d / Math.cos(tilt), drop = Math.sin(tilt) * L;
  const lobe = new THREE.CylinderGeometry(s / 2, s / 2, 0.025, 12, 1, false, -Math.PI / 2, Math.PI);
  for (let i = 0; i < n; i++) {
    const m = i % 2 ? white : col, x = -w / 2 + (i + 0.5) * s;
    put(box(s, 0.03, L, m), x, 0, 0).rotation.x = -tilt;
    put(box(s, 0.16, 0.025, m), x, -drop / 2 - 0.08, -d / 2);
    put(new THREE.Mesh(lobe, m), x, -drop / 2 - 0.16, -d / 2).rotation.x = Math.PI / 2;
  }
  for (const x of [-w / 2 + 0.04, 0, w / 2 - 0.04]) g.add(rod(V(x, drop / 2 - 0.04, d / 2), V(x, -drop / 2 - 0.04, -d / 2), 0.02, iron, 6));
  return g;
}

export function* makeMarketHall(W: number, D: number, lamp: THREE.Material, iron: THREE.Material) {
  const g = new THREE.Group(), put = adder(g), panes: Pane[] = [];
  const upper = brick('#ad6a45', '#94694d', 0xf0dccc), lower = brick('#874a38', '#74503f', 0xe6d2c6), stone = M(0xd8b196, 0.9), ledge = M(0xb9a48e, 0.95), dark = M(0x5a2a26, 0.7), bar = M(0xe9e6df, 0.6), red = M(0x8c3a34, 0.65), green = M(0x1f7a66, 0.8), roof = M(0xcdc5b6, 0.95);
  const base = M(0xb3a68f, 0.92), tile = M(0xb2563a, 0.9), glaze = M(0x2e7f78, 0.35), ochre = M(0xd9a441, 0.4), wood = M(0x5c3d26, 0.75);
  const zF = -D / 2, T = 0.42, zIn = zF + 3.6, LEDGE = 4.7, SILL = 5.3, HEAD = 8.05;
  const PIERS = [-13.2, -3.4, 3.4, 13.2], pierW = (x: number) => (Math.abs(x) > 10 ? 1.6 : 1.3);
  const wide: [number, number][] = [[-12.1, -4.4], [4.4, 12.1]], doors = [{ x: 0, r: 1.8, h: 3.5 }, { x: -7.6, r: 2.3, h: 3.05 }, { x: 7.6, r: 2.3, h: 3.05 }];
  const brickBox = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
    const b = box(w, h, d, m); b.position.set(x, y, z); parent.add(b);
    b.geometry = b.geometry.clone(); return wallUV(b);
  };

  yield;
  // ---- Both ends: a gable wall with its openings cut through, built facing -z and turned for the back ----
  const end = (front: boolean) => {
    const f = new THREE.Group(), at = adder(f);
    f.rotation.y = front ? 0 : Math.PI;
    const toWorld = (x: number, y: number, z: number, w: number, h: number, lit: boolean) => panes.push(front ? { x, y, z, ry: Math.PI, w, h, lit } : { x: -x, y, z: -z, ry: 0, w, h, lit });
    const rect = (x0: number, x1: number, y0: number, y1: number) => { const h = new THREE.Path(); h.moveTo(x0, y0); h.lineTo(x0, y1); h.lineTo(x1, y1); h.lineTo(x1, y0); h.closePath(); return h; };
    const low = new THREE.Shape([[-W / 2, 0], [W / 2, 0], [W / 2, LEDGE], [-W / 2, LEDGE]].map(([x, y]) => new THREE.Vector2(x, y)));
    if (front) for (const d of doors) low.holes.push(rect(d.x - d.r, d.x + d.r, 0.001, d.h));
    at(wallUV(new THREE.Mesh(new THREE.ExtrudeGeometry(low, { depth: T, bevelEnabled: false }), lower)), 0, 0, zF);
    const high = new THREE.Shape();
    high.moveTo(-W / 2, LEDGE); high.lineTo(W / 2, LEDGE);
    for (let i = 0; i <= 40; i++) { const x = W / 2 - (i / 40) * W; high.lineTo(x, skyline(x)); }
    high.closePath();
    for (const [a, b] of wide) high.holes.push(rect(a, b, SILL, HEAD));
    high.holes.push(rect(-2.4, 2.4, SILL, HEAD + 0.35));
    const vent = new THREE.Path(); vent.moveTo(-0.55, 9.3); vent.lineTo(-0.55, 9.9); vent.absarc(0, 9.9, 0.55, Math.PI, 0, true); vent.lineTo(0.55, 9.3); vent.closePath();
    high.holes.push(vent);
    at(wallUV(new THREE.Mesh(new THREE.ExtrudeGeometry(high, { depth: T, bevelEnabled: false, curveSegments: 10 }), upper)), 0, 0, zF);
    at(box(1.2, 1.3, 0.05, dark), 0, 9.9, zF + 0.3);

    // The wide windows: white bars, a cast-stone sill, a row of upright bricks under it, a red scalloped blind box.
    for (const [a, b] of wide) {
      const w = b - a, cx = (a + b) / 2, h = HEAD - SILL;
      toWorld(cx, (SILL + HEAD) / 2, zF + 0.3, w, h, !front || a > 0);
      for (let i = 0; i <= 8; i++) at(box(0.06, h, 0.06, bar), a + (i / 8) * w, (SILL + HEAD) / 2, zF + 0.22);
      for (let i = 0; i <= 4; i++) at(box(w, 0.06, 0.06, bar), cx, SILL + (i / 4) * h, zF + 0.22);
      at(box(w + 0.1, 0.16, 0.2, stone), cx, SILL - 0.06, zF - 0.03);
      for (let x = a + 0.1; x < b; x += 0.28) at(box(0.13, 0.34, 0.08, red), x, SILL - 0.33, zF - 0.02);
      at(box(w, 0.12, 0.16, red), cx, HEAD + 0.02, zF - 0.04);
      for (let x = a + 0.16; x < b; x += 0.32) at(box(0.24, 0.12, 0.03, red), x, HEAD - 0.08, zF - 0.1);
    }
    // The square one over the door: two rings, and spokes out to the frame.
    const cy = 6.75, wh = HEAD + 0.35 - SILL;
    toWorld(0, SILL + wh / 2, zF + 0.32, 4.8, wh, true);
    at(cyl(0.72, 0.72, 0.05, M(0xc9ced0, 0.5), 28), 0, cy, zF + 0.25).rotation.x = Math.PI / 2;
    for (const [r, t] of [[0.75, 0.06], [1.5, 0.035], [2.1, 0.045]] as const) at(new THREE.Mesh(new THREE.TorusGeometry(r, t, 5, 36, r > 2 ? Math.PI : Math.PI * 2), red), 0, r > 2 ? cy - 0.55 : cy, zF + 0.22);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), far = Math.min(2.4 / Math.max(1e-6, Math.abs(c)), (n >= 0 ? SILL + wh - cy : cy - SILL) / Math.max(1e-6, Math.abs(n)));
      f.add(rod(V(c * 0.75, cy + n * 0.75, zF + 0.22), V(c * far, cy + n * far, zF + 0.22), 0.028, red, 5));
    }
    for (const x of [-2.4, 2.4]) at(box(0.07, wh, 0.08, red), x, SILL + wh / 2, zF + 0.2);
    for (const y of [SILL, SILL + wh]) at(box(4.8, 0.07, 0.08, red), 0, y, zF + 0.2);

    // Piers, each with a cast-stone foot on the ledge, a capital, and a block with a medallion over the gable's edge.
    for (const x of PIERS) {
      const w = pierW(x), top = skyline(Math.min(Math.abs(x), 13.4)) + 0.55;
      at(wallUV(new THREE.Mesh(new THREE.BoxGeometry(w, HEAD - LEDGE, 0.3), upper)), x, (LEDGE + HEAD) / 2, zF - 0.12);
      at(box(w + 0.35, 0.62, 0.55, stone), x, LEDGE + 0.42, zF - 0.16);
      at(box(w + 0.12, 0.5, 0.44, stone), x, HEAD + 0.12, zF - 0.14);
      at(wallUV(new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, top - HEAD, 0.3), upper)), x, (top + HEAD) / 2 - 0.2, zF - 0.1);
      at(box(w * 0.92, 1.25, 0.56, stone), x, top - 0.6, zF - 0.02);
      at(cyl(0.44, 0.44, 0.12, stone, 24), x, top - 0.62, zF - 0.3).rotation.x = Math.PI / 2;
      at(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 24), ledge), x, top - 0.62, zF - 0.36);
      for (let k = 0; k < 6; k++) at(sphere(0.07, ledge, 6, 5), x + Math.cos(k * 1.047) * 0.2, top - 0.62 + Math.sin(k * 1.047) * 0.2, zF - 0.36);
      at(wallUV(new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, LEDGE - 0.1, 0.16), lower)), x, LEDGE / 2, zF - 0.07);
      at(wallUV(new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.7, 0.3), lower)), x, 0.35, zF - 0.09);
    }
    // The weathered ledge between the floors, and the coping along the curve.
    at(box(W + 0.9, 0.16, 0.8, ledge), 0, LEDGE, zF - 0.1);
    at(box(W + 0.5, 0.12, 0.5, ledge), 0, LEDGE - 0.14, zF - 0.05);
    for (let i = 0; i < 28; i++) {
      const a = -W / 2 + (i / 28) * W, b = -W / 2 + ((i + 1) / 28) * W, ya = skyline(a), yb = skyline(b);
      at(box(Math.hypot(b - a, yb - ya) + 0.05, 0.14, T + 0.24, ledge), (a + b) / 2, (ya + yb) / 2 + 0.05, zF + T / 2 - 0.05).rotation.z = Math.atan2(yb - ya, b - a);
      at(box(Math.hypot(b - a, yb - ya) + 0.02, 0.1, 0.12, upper), (a + b) / 2, (ya + yb) / 2 - 0.32, zF - 0.04).rotation.z = Math.atan2(yb - ya, b - a);
    }
    g.add(f);
  };
  end(true);
  yield;
  end(false);

  yield;
  // ---- The doorways: folding iron gates pushed back, a fretted band over the middle one, green awnings ----
  for (const d of doors) {
    const z = zF + 0.24, mid = d.x === 0;
    put(box(d.r * 2, 0.12, 0.14, dark), d.x, d.h - 0.06, z);
    for (const k of [-1, 1]) {
      put(box(0.1, d.h, 0.14, dark), d.x + k * (d.r - 0.05), d.h / 2, z);
      if (mid) for (let i = 0; i < 6; i++) put(box(0.05, d.h - 0.7, 0.05, dark), d.x + k * (d.r - 0.16 - i * 0.075), (d.h - 0.7) / 2, z + (i % 2) * 0.08);
    }
    if (mid) {
      put(box(d.r * 2, 0.05, 0.08, dark), 0, d.h - 0.62, z);
      for (let i = 0; i < 9; i++) { const x = -d.r + 0.2 + i * 0.4; put(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 4, 12), dark), x, d.h - 0.36, z); }
    }
    const aw = d.r * 2 + 0.7, ad = mid ? 1.5 : 1.9, tilt = 0.42, top = d.h + 0.42;
    const cloth = put(box(aw, 0.03, ad / Math.cos(tilt), green), d.x, top - Math.tan(tilt) * ad / 2, zF - 0.1 - ad / 2);
    cloth.rotation.x = -tilt;
    const low = top - Math.tan(tilt) * ad;
    for (let i = 0, n = Math.round(aw / 0.4); i < n; i++) put(cyl(0.2, 0.2, 0.025, green, 10), d.x - aw / 2 + (i + 0.5) * (aw / n), low - 0.02, zF - 0.1 - ad).rotation.x = Math.PI / 2;
    for (const k of [-1, 1]) g.add(rod(V(d.x + k * (aw / 2 - 0.06), top - 0.75, zF - 0.06), V(d.x + k * (aw / 2 - 0.06), low + 0.02, zF - 0.08 - ad), 0.02, bar, 5));
    put(cyl(0.05, 0.05, aw, bar, 8), d.x, top + 0.04, zF - 0.14).rotation.z = Math.PI / 2;
  }
  // Counters heaped with produce stand in the side doorways.
  const wares = [[0xd9382c, 0xe05a34], [0xf0a321, 0xf2b84a], [0x7aa23c, 0x5f8a34], [0xe9d24e, 0xf0c93a], [0x6b2f5c, 0x51264a]];
  for (const [q, x] of [-7.6, 7.6].entries()) {
    put(box(3.0, 0.75, 0.9, wood), x, 0.38, zF + 0.75); put(box(3.1, 0.06, 1.0, ledge), x, 0.79, zF + 0.72);
    for (let i = 0; i < 4; i++) put(makeProduce(0.66, 0.8, wares[(i + q * 2) % 5]), x - 1.1 + i * 0.73, 0.88, zF + 0.72);
  }

  yield;
  // ---- Inside: tiled back wall, lit from above, with stalls along it ----
  const glow = (c: number, k: number) => M(c, 0.7, 0, { emissive: c, emissiveIntensity: k });
  const inner = glow(0xe9e2d0, 0.16), IW = W - 0.8, ID = zIn - zF - T, iz = (zF + T + zIn) / 2;
  put(box(IW, 4.9, 0.06, inner), 0, 2.45, zIn - 0.05);
  put(box(IW, 1.1, 0.04, glaze), 0, 0.55, zIn - 0.1); put(box(IW, 0.08, 0.05, ochre), 0, 1.14, zIn - 0.1);
  put(box(IW, 0.04, ID, base), 0, 0.02, iz); put(box(IW, 0.1, ID, inner), 0, 4.85, iz);
  for (const [q, x] of [-7.2, -2.4, 0, 2.4, 7.2].entries()) {
    put(box(2.1, 0.9, 0.7, q % 2 ? green : wood), x, 0.45, zIn - 0.65); put(box(2.2, 0.06, 0.8, ledge), x, 0.92, zIn - 0.67);
    for (let i = 0; i < 3; i++) put(makeProduce(0.6, 0.6, wares[(i * 2 + q) % 5], 0.09), x - 0.68 + i * 0.68, 1.0, zIn - 0.68);
    put(box(2.2, 0.36, 0.05, [glaze, ochre, tile][q % 3]), x, 2.75, zIn - 0.2);
    // Hams and strings of peppers on a rail.
    for (let i = 0; i < 5; i++) { const m = put(cyl(0.05, 0.09, 0.34, M(q % 2 ? 0x8a3b26 : 0xb8322a, 0.7), 7), x - 0.8 + i * 0.4, 2.3, zIn - 0.35); m.rotation.z = Math.sin(i * 4) * 0.1; }
  }
  for (const x of [-7, -1.2, 1.2, 7]) { put(cyl(0.012, 0.012, 1.0, iron, 4), x, 4.3, iz); put(cyl(0.06, 0.26, 0.18, green, 14), x, 3.8, iz); put(sphere(0.1, lamp, 10, 8), x, 3.69, iz); }

  yield;
  // ---- The hall behind: side walls of brick with a barred window in every bay, under deep eaves ----
  const eave = skyline(W / 2) - 0.12, L = D - T * 2, bays = 4, bw = L / bays;
  brickBox(W - 0.1, LEDGE, D / 2 - T - zIn, lower, 0, LEDGE / 2, (zIn + D / 2 - T) / 2);
  brickBox(W - 0.1, eave - 4.9, L, upper, 0, 4.9 + (eave - 4.9) / 2, 0);
  for (const k of [-1, 1]) {
    brickBox(0.4, 4.9, ID, lower, k * (W / 2 - 0.2), 2.45, iz);
    put(box(0.8, 0.16, D + 0.9, ledge), k * (W / 2 + 0.05), LEDGE, 0);
    for (let i = 0; i <= bays; i++) {
      const z = -L / 2 + i * bw, zp = i === 0 ? z + 0.35 : i === bays ? z - 0.35 : z;
      brickBox(0.3, eave - LEDGE, 0.8, upper, k * (W / 2 + 0.06), (eave + LEDGE) / 2, zp);
      put(box(0.44, 0.44, 0.95, stone), k * (W / 2 + 0.1), HEAD - 0.1, zp);
      put(box(0.6, 0.6, 1.0, stone), k * (W / 2 + 0.12), LEDGE + 0.36, zp);
      if (i === bays) continue;
      const zc = z + bw / 2, w = bw - 1.0, h = HEAD - SILL - 0.25, y = SILL + h / 2;
      panes.push({ x: k * (W / 2 - 0.03), y, z: zc, ry: k * Math.PI / 2, w, h, lit: (i + (k > 0 ? 1 : 0)) % 3 !== 0 });
      for (let j = 0; j <= 4; j++) put(box(0.05, h, 0.05, bar), k * (W / 2 + 0.03), y, zc - w / 2 + (j / 4) * w);
      for (let j = 0; j <= 3; j++) put(box(0.05, 0.05, w, bar), k * (W / 2 + 0.03), y - h / 2 + (j / 3) * h, zc);
      put(box(0.2, 0.14, w + 0.1, stone), k * (W / 2 + 0.04), SILL - 0.06, zc);
    }
    put(box(0.12, 0.14, D, red), k * (W / 2 + 0.5), eave + 0.02, 0);
  }
  // The roof follows the gables: pale sheeting in one long curve, a little proud of the walls at the sides.
  const rs = new THREE.Shape(), out = W / 2 + 0.6, ry = (x: number) => skyline(Math.min(Math.abs(x), 14)) - (Math.abs(x) > 14 ? (Math.abs(x) - 14) * 0.4 : 0);
  rs.moveTo(-out, ry(out) - 0.16);
  for (let i = 0; i <= 44; i++) { const x = -out + (i / 44) * out * 2; rs.lineTo(x, ry(x) - 0.04); }
  for (let i = 0; i <= 44; i++) { const x = out - (i / 44) * out * 2; rs.lineTo(x, ry(x) - 0.16); }
  put(new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: L, bevelEnabled: false }), roof), 0, 0, -L / 2);

  shadowed(g, true, true);
  return { group: g, panes };
}

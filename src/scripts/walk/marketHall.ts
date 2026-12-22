/*
  The market hall on Plaça del Mercat, in the manner of the 1920s Catalan municipal markets: a
  plastered front with stone pilasters under a curved gable, three round-headed doorways looking in
  on the stalls, an iron and glass canopy, round windows, and a tiled roof with a glazed lantern.
  Built around the origin with its front toward -z; returns its window panes (canalParts.ts `Pane`).
  Also the awnings and the heaped produce of the stalls outside.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { glazing, type Pane } from './canalParts';
import { tileRoof, windowAt } from './landmarkHouses';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const adder = (g: THREE.Object3D) => <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };

/** Height of the front's skyline at x: a round gable, two sweeps down, a low swell and end piers. */
function skyline(x: number) {
  const a = Math.abs(x);
  if (a < 2.3) return 11.1 + Math.sqrt(Math.max(0, 2.3 * 2.3 - a * a)) * 0.5;
  if (a < 6.2) { const t = (a - 2.3) / 3.9; return 10.75 - 1.35 * Math.sin(t * Math.PI / 2); }
  if (a < 12.7) return 9.4 + 0.55 * Math.sin((a - 6.2) / 6.5 * Math.PI);
  return 9.9;
}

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
  const cream = M(0xe8c48c, 0.9), stone = M(0xf0e9da, 0.88), base = M(0xb3a68f, 0.92), tile = M(0xb2563a, 0.9), green = M(0x2f5d4a, 0.7), glaze = M(0x2e7f78, 0.35), ochre = M(0xd9a441, 0.4), wood = M(0x5c3d26, 0.75);
  const H = 8.4, zF = -D / 2, T = 0.42, zIn = zF + 3.6;

  yield;
  // ---- The front: one wall with its openings cut through ----
  const s = new THREE.Shape();
  s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0);
  for (let i = 0; i <= 112; i++) { const x = W / 2 - (i / 112) * W; s.lineTo(x, skyline(x)); }
  s.closePath();
  type Arch = { x: number; r: number; spring: number; foot: number };
  const doors: Arch[] = [{ x: 0, r: 1.85, spring: 2.55, foot: 0.001 }, { x: -7, r: 1.55, spring: 2.45, foot: 0.001 }, { x: 7, r: 1.55, spring: 2.45, foot: 0.001 }];
  const tall: Arch[] = [{ x: -11.8, r: 0.6, spring: 4.1, foot: 1.7 }, { x: 11.8, r: 0.6, spring: 4.1, foot: 1.7 }];
  const rounds: [number, number][] = [[0, 1.3], [-7, 1.05], [7, 1.05]], roundY = 7.0;
  for (const a of [...doors, ...tall]) {
    const h = new THREE.Path();
    h.moveTo(a.x - a.r, a.foot); h.lineTo(a.x - a.r, a.spring); h.absarc(a.x, a.spring, a.r, Math.PI, 0, true); h.lineTo(a.x + a.r, a.foot); h.closePath();
    s.holes.push(h);
  }
  for (const [x, r] of rounds) { const h = new THREE.Path(); h.absarc(x, roundY, r, 0, Math.PI * 2, true); s.holes.push(h); }
  put(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 20 }), cream), 0, 0, zF);

  yield;
  // Stone round every opening, each arch with a keystone.
  const surround = (a: Arch, w: number) => {
    put(new THREE.Mesh(new THREE.TorusGeometry(a.r + w / 2, w / 2, 4, 28, Math.PI), stone), a.x, a.spring, zF);
    for (const k of [-1, 1]) put(box(w, a.spring - a.foot, w * 0.75, stone), a.x + k * (a.r + w / 2), (a.spring + a.foot) / 2, zF);
    put(box(w * 1.3, w * 1.9, w * 1.3, stone), a.x, a.spring + a.r + w * 0.6, zF - 0.03);
  };
  for (const a of doors) surround(a, 0.3);
  for (const a of tall) {
    surround(a, 0.2);
    put(box(a.r * 2 + 0.7, 0.14, 0.34, stone), a.x, a.foot - 0.07, zF - 0.06);
    panes.push({ x: a.x, y: (a.foot + a.spring + a.r) / 2, z: zF + 0.3, ry: Math.PI, w: a.r * 2, h: a.spring + a.r - a.foot, lit: true });
    put(box(0.06, a.spring + a.r - a.foot, 0.06, green), a.x, (a.foot + a.spring + a.r) / 2, zF + 0.2);
    for (const y of [2.6, 3.4, a.spring]) put(box(a.r * 2, 0.05, 0.05, green), a.x, y, zF + 0.2);
  }
  for (const [x, r] of rounds) {
    put(new THREE.Mesh(new THREE.TorusGeometry(r + 0.12, 0.15, 6, 36), stone), x, roundY, zF);
    put(new THREE.Mesh(new THREE.TorusGeometry(r * 0.42, 0.035, 5, 24), green), x, roundY, zF + 0.2);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; g.add(rod(V(x + Math.cos(a) * r * 0.42, roundY + Math.sin(a) * r * 0.42, zF + 0.2), V(x + Math.cos(a) * r, roundY + Math.sin(a) * r, zF + 0.2), 0.028, green, 5)); }
    panes.push({ x, y: roundY, z: zF + 0.3, ry: Math.PI, w: r * 2, h: r * 2, lit: true });
    // A garland of glazed tiles over each.
    for (let i = 0; i <= 10; i++) { const a = 0.35 + (i / 10) * (Math.PI - 0.7), t = put(box(0.17, 0.17, 0.05, i % 2 ? ochre : glaze), x + Math.cos(a) * (r + 0.42), roundY + Math.sin(a) * (r + 0.42), zF - 0.02); t.rotation.z = a; }
  }

  yield;
  // Plinth, pilasters, cornice and the glazed tile frieze under it.
  const solid: [number, number][] = [[-W / 2, -8.85], [-5.15, -2.15], [2.15, 5.15], [8.85, W / 2]];
  for (const [a, b] of solid) put(box(b - a, 0.9, 0.12, base), (a + b) / 2, 0.45, zF - 0.05);
  for (const x of [-W / 2 + 0.4, -9.9, -4.1, 4.1, 9.9, W / 2 - 0.4]) {
    put(box(0.8, H - 0.9, 0.2, stone), x, 0.9 + (H - 0.9) / 2, zF - 0.06);
    put(box(1.0, 0.98, 0.3, base), x, 0.49, zF - 0.08);
    put(box(1.0, 0.16, 0.34, stone), x, H - 0.75, zF - 0.1);
    put(box(0.42, 0.42, 0.06, glaze), x, H - 1.25, zF - 0.17).rotation.z = Math.PI / 4;
  }
  for (const [y, h, d] of [[H - 0.02, 0.16, 0.34], [H + 0.14, 0.18, 0.56], [H + 0.29, 0.1, 0.72]] as const) put(box(W + d, h, d, stone), 0, y, zF);
  for (let x = -W / 2 + 0.3; x < W / 2; x += 0.62) put(box(0.18, 0.16, 0.3, stone), x, H - 0.16, zF - 0.1);
  yield;
  // Coping along the skyline, finials on the piers.
  for (let i = 0; i < 80; i++) {
    const a = -W / 2 + (i / 80) * W, b = -W / 2 + ((i + 1) / 80) * W, ya = skyline(a), yb = skyline(b), c = put(box(Math.hypot(b - a, yb - ya) + 0.05, 0.16, T + 0.26, stone), (a + b) / 2, (ya + yb) / 2 + 0.06, zF + T / 2);
    c.rotation.z = Math.atan2(yb - ya, b - a);
  }
  for (const x of [-13.35, 13.35]) { put(cyl(0.3, 0.42, 0.3, stone, 14), x, 10.2, zF + T / 2); put(sphere(0.34, stone, 16, 12), x, 10.62, zF + T / 2); put(cyl(0, 0.12, 0.3, stone, 10), x, 11.05, zF + T / 2); }
  put(cyl(0.02, 0.035, 2.4, iron, 6), 0, 13.4, zF + T / 2);
  // The clock in the gable, in a ring of tiles.
  const cy = 10.35;
  put(cyl(1.0, 1.0, 0.1, stone, 36), 0, cy, zF - 0.02).rotation.x = Math.PI / 2;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, t = put(box(0.14, 0.17, 0.05, i % 2 ? glaze : ochre), Math.cos(a) * 0.88, cy + Math.sin(a) * 0.88, zF - 0.08); t.rotation.z = a; }
  put(cyl(0.72, 0.72, 0.1, iron, 32), 0, cy, zF - 0.06).rotation.x = Math.PI / 2;
  put(cyl(0.65, 0.65, 0.06, M(0xf8f5ec, 0.7), 32), 0, cy, zF - 0.1).rotation.x = Math.PI / 2;
  const dark = M(0x1f2228, 0.5);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, t = put(box(0.035, i % 3 ? 0.08 : 0.15, 0.02, dark), Math.sin(a) * 0.55, cy + Math.cos(a) * 0.55, zF - 0.135); t.rotation.z = -a; }
  // Ten past ten, read from the square: +x is on the reader's left.
  for (const [a, l, w] of [[1.05, 0.34, 0.05], [-1.05, 0.5, 0.035]] as const) put(box(w, l, 0.02, dark), Math.sin(a) * l / 2, cy + Math.cos(a) * l / 2, zF - 0.15).rotation.z = -a;

  yield;
  // ---- Doors: timber leaves below, open bars above, a fan of bars in each arch ----
  for (const a of doors) {
    const z = zF + 0.24, side = a.x !== 0;
    put(box(a.r * 2, 0.1, 0.1, green), a.x, a.spring, z);
    for (let i = 1; i < 8; i++) { const t = (i / 8) * Math.PI; g.add(rod(V(a.x + Math.cos(t) * a.r * 0.3, a.spring + Math.sin(t) * a.r * 0.3, z), V(a.x + Math.cos(t) * a.r, a.spring + Math.sin(t) * a.r, z), 0.024, green, 5)); }
    put(new THREE.Mesh(new THREE.TorusGeometry(a.r * 0.3, 0.03, 5, 16, Math.PI), green), a.x, a.spring, z);
    if (side) continue;
    const lw = (a.r * 2) / 4;
    for (let i = 0; i < 4; i++) {
      const x = a.x - a.r + (i + 0.5) * lw;
      put(box(lw - 0.05, 0.95, 0.07, green), x, 0.5, z); put(box(lw - 0.3, 0.6, 0.04, wood), x, 0.5, z - 0.03);
      for (const k of [-1, 1]) put(box(0.07, a.spring, 0.07, green), x + k * (lw / 2 - 0.05), a.spring / 2, z);
      put(box(lw - 0.1, 0.05, 0.05, green), x, 1.75, z);
      if (i === 1 || i === 2) put(cyl(0.02, 0.02, 0.5, ochre, 6), x + (i === 1 ? 1 : -1) * (lw / 2 - 0.05), 1.2, z - 0.07);
    }
  }
  // Counters heaped with produce stand in the side doorways.
  const wares = [[0xd9382c, 0xe05a34], [0xf0a321, 0xf2b84a], [0x7aa23c, 0x5f8a34], [0xe9d24e, 0xf0c93a], [0x6b2f5c, 0x51264a]];
  for (const [q, x] of [-7, 7].entries()) {
    put(box(3.0, 0.75, 0.9, wood), x, 0.38, zF + 0.75); put(box(3.1, 0.06, 1.0, stone), x, 0.79, zF + 0.72);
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
    put(box(2.1, 0.9, 0.7, q % 2 ? green : wood), x, 0.45, zIn - 0.65); put(box(2.2, 0.06, 0.8, stone), x, 0.92, zIn - 0.67);
    for (let i = 0; i < 3; i++) put(makeProduce(0.6, 0.6, wares[(i * 2 + q) % 5], 0.09), x - 0.68 + i * 0.68, 1.0, zIn - 0.68);
    put(box(2.2, 0.36, 0.05, [glaze, ochre, tile][q % 3]), x, 2.75, zIn - 0.2);
    // Hams and strings of peppers on a rail.
    for (let i = 0; i < 5; i++) { const m = put(cyl(0.05, 0.09, 0.34, M(q % 2 ? 0x8a3b26 : 0xb8322a, 0.7), 7), x - 0.8 + i * 0.4, 2.3, zIn - 0.35); m.rotation.z = Math.sin(i * 4) * 0.1; }
  }
  for (const x of [-7, -1.2, 1.2, 7]) { put(cyl(0.012, 0.012, 1.0, iron, 4), x, 4.3, iz); put(cyl(0.06, 0.26, 0.18, green, 14), x, 3.8, iz); put(sphere(0.1, lamp, 10, 8), x, 3.69, iz); }

  yield;
  // ---- The hall behind, its roof and lantern ----
  put(box(W, H, D / 2 - zIn, cream), 0, H / 2, (zIn + D / 2) / 2);
  put(box(W, H - 4.9, zIn - zF - T, cream), 0, 4.9 + (H - 4.9) / 2, iz);
  for (const k of [-1, 1]) { put(box(0.4, 4.9, ID, cream), k * (W / 2 - 0.2), 2.45, iz); put(box(0.12, 0.9, D, base), k * W / 2, 0.45, 0); put(box(0.5, 0.3, D + 0.3, stone), k * W / 2, H + 0.05, 0); }
  put(box(W, 0.9, 0.12, base), 0, 0.45, D / 2); put(box(W + 0.4, 0.3, 0.5, stone), 0, H + 0.05, D / 2);
  put(tileRoof(W + 0.6, D + 0.2, 2.3, tile), 0, H + 0.22, 0.3);
  const LW = 14, LD = 3, ly = H + 2.0;
  put(box(LW, 1.3, LD, cream), 0, ly + 0.3, 0.3);
  for (const ry of [0, Math.PI]) panes.push(...glazing(g, { x: 0, z: 0.3 + (ry ? -1 : 1) * (LD / 2 + 0.03), ry, len: LW - 0.5, y: ly + 0.5, h: 0.7, n: 12, seed: 3, frame: green }));
  put(tileRoof(LW + 0.8, LD + 0.9, 0.9, tile), 0, ly + 0.95, 0.3);
  let seed = 2;
  for (const k of [-1, 1]) for (const z of [-3.6, 0, 3.6]) windowAt(g, panes, k * W / 2, 7.55, z, k * Math.PI / 2, 1.5, 0.8, stone, null, seed++);
  for (let i = 0; i < 7; i++) windowAt(g, panes, -11.4 + i * 3.8, 7.55, D / 2, 0, 1.5, 0.8, stone, null, seed++);

  yield;
  // ---- The canopy: iron ribs, ground glass, a fretted edge, hung on tie rods ----
  const CW = 6.6, CD = 2.5, y0 = 4.75, y1 = 4.5, glass = M(0xb9d3cf, 0.25, 0.05);
  const pane = put(box(CW, 0.03, CD, glass), 0, (y0 + y1) / 2 + 0.05, zF - CD / 2);
  pane.rotation.x = -Math.atan2(y0 - y1, CD);
  for (let i = 0; i <= 8; i++) { const x = -CW / 2 + (i / 8) * CW; g.add(rod(V(x, y0, zF), V(x, y1, zF - CD), 0.035, iron, 6)); }
  put(box(CW + 0.1, 0.16, 0.06, iron), 0, y1, zF - CD);
  for (let i = 0; i < 22; i++) { const x = -CW / 2 + ((i + 0.5) / 22) * CW; put(cyl(0.1, 0.0, 0.2, iron, 4), x, y1 - 0.17, zF - CD).scale.z = 0.25; }
  for (const x of [-CW / 2, CW / 2]) {
    put(box(0.06, 0.12, CD, iron), x, (y0 + y1) / 2, zF - CD / 2).rotation.x = -Math.atan2(y0 - y1, CD);
    // A scrolled bracket under each end, and a tie from the wall above.
    put(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.035, 6, 18, Math.PI / 2), iron), x, y0 - 1.0, zF - 0.98).rotation.y = -Math.PI / 2;
    put(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 5, 18), iron), x, y0 - 0.34, zF - 0.32).rotation.y = Math.PI / 2;
    g.add(rod(V(x, 6.4, zF), V(x, y1 + 0.05, zF - CD + 0.1), 0.022, iron, 6)); put(cyl(0.12, 0.12, 0.08, iron, 12), x, 6.4, zF - 0.1).rotation.x = Math.PI / 2;
  }
  for (const x of [-2.4, 2.4]) { put(cyl(0.015, 0.015, 0.4, iron, 4), x, 4.32, zF - 1.3); put(sphere(0.17, lamp, 14, 10), x, 4.02, zF - 1.3); }
  shadowed(g, true, true);
  return { group: g, panes };
}

/*
  Casa de la Vila, the town hall, on the Montgat side of Plaça de la Vila. After photos of the real
  one (1877, Francesc de Paula Villar): cream ashlar under a low gable with a stepped parapet, three
  round-headed doorways with iron gates, a tall arched window on a balcony between two branched
  lamps, triple windows above, the city's arms and a clock in the gable, a rough column with a
  leafy capital at each corner, and two clipped cypresses out front. It stands on a layout block
  marked `landmark`, `w` wide and `d` deep. Built facing +z with the front's foot at z 0; its
  neighbors cover both sides.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { type Pane } from './canalParts';
import { wallUV } from './brickwork';
import { makeShrub } from './foliage';
import { signTexture } from './textures';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const EAVES = 15.9, PEAK = 17.4;

interface Arch { x: number; r: number; foot: number; spring: number }

/** A clipped cypress: a dark green finger `h` tall. */
export function makeClippedCypress(h: number) {
  const g = new THREE.Group(), trunk = cyl(0.07, 0.09, 0.7, M(0x6b5a45, 0.9), 7);
  trunk.position.y = 0.35;
  const n = Math.round(h / 0.62);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), s = makeShrub(i, 0.44, 0.62, 'leaves');
    s.position.y = 0.95 + t * (h - 1.6);
    s.rotation.y = i * 1.7;
    s.scale.setScalar(1 - Math.max(0, t - 0.72) * 1.1 - Math.max(0, 0.14 - t) * 1.6);
    g.add(s);
  }
  const grate = cyl(0.55, 0.55, 0.02, M(0x4a4a49, 0.7, 0.3), 24);
  grate.position.y = 0.012;
  g.add(trunk, grate);
  return g;
}

export function* makeTownHall(w: number, d: number, wall: THREE.Material, lamp: THREE.Material, iron: THREE.Material) {
  const g = new THREE.Group(), panes: Pane[] = [];
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const trim = M(0xe6dcc6, 0.85), rough = M(0xe9e2d2, 0.97), wood = M(0x4a2622, 0.65), dark = M(0x1c2126, 0.6), bronze = M(0x6d6a5a, 0.6, 0.3), hw = w / 2, T = 0.4;
  const roofline = (x: number) => EAVES + (PEAK - EAVES) * (1 - Math.abs(x) / hw);

  // ---- The front, one wall with its openings cut through ----
  const doors: Arch[] = [-6, 0, 6].map((x) => ({ x, r: 1.5, foot: 0.001, spring: 2.95 }));
  const main: Arch = { x: 0, r: 1.5, foot: 6.05, spring: 9.6 };
  const sides: Arch[] = [-6, 6].map((x) => ({ x, r: 0.8, foot: 6.2, spring: 8.4 }));
  const triples: Arch[] = [-6, 6].flatMap((c) => [-1.2, 0, 1.2].map((k) => ({ x: c + k, r: 0.4, foot: 11.55, spring: 12.45 })));
  const vents: Arch[] = [-5.7, 5.7].map((x) => ({ x, r: 0.36, foot: 14.4, spring: 14.75 }));
  const arches = [...doors, main, ...sides, ...triples, ...vents];
  const s = new THREE.Shape();
  s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, EAVES); s.lineTo(0, PEAK); s.lineTo(-hw, EAVES); s.closePath();
  for (const a of arches) {
    const h = new THREE.Path();
    h.moveTo(a.x - a.r, a.foot); h.lineTo(a.x - a.r, a.spring); h.absarc(a.x, a.spring, a.r, Math.PI, 0, true); h.lineTo(a.x + a.r, a.foot); h.closePath();
    s.holes.push(h);
  }
  put(wallUV(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 14 }), wall), 6), 0, 0, -T);
  yield;

  // Hood molds: a raised band over each arch, running on level at the springing between them.
  const hood = (a: Arch, t: number, gap: number, out = 0.1) => {
    put(new THREE.Mesh(new THREE.TorusGeometry(a.r + gap, t, 5, 22, Math.PI), trim), a.x, a.spring, out * 0.5);
  };
  for (const a of doors) hood(a, 0.13, 0.42);
  for (const [a, b] of [[-hw, -7.95], [-4.05, -1.95], [1.95, 4.05], [7.95, hw]]) put(box(b - a, 0.2, 0.16, trim), (a + b) / 2, 2.95, 0.05);
  hood(main, 0.12, 0.45);
  for (const [a, b] of [[-hw, -1.95], [1.95, hw]]) put(box(b - a, 0.2, 0.16, trim), (a + b) / 2, 9.95, 0.05);
  for (const a of sides) { hood(a, 0.08, 0.34); put(box(0.3, 0.12, 0.12, trim), a.x - a.r - 0.42, a.spring - 0.02, 0.04); put(box(0.3, 0.12, 0.12, trim), a.x + a.r + 0.42, a.spring - 0.02, 0.04); }
  for (const a of triples) hood(a, 0.05, 0.2, 0.06);
  for (const c of [-6, 6]) put(box(3.9, 0.14, 0.2, trim), c, 11.45, 0.06);
  for (const y of [5.55, 13.55]) put(box(w, 0.16, 0.16, trim), 0, y, 0.05);
  put(box(w, 0.55, 0.12, M(0xb9ae9c, 0.95)), 0, 0.27, 0.03);
  for (const x of [-4.05, -1.95, 1.95, 4.05]) put(box(0.16, 0.55, 0.14, trim), x, 0.28, 0.05);
  // Ashlar joints, a shade darker than the wall.
  const joint = M(0xd9cdb6, 0.95);
  for (let y = 1.0; y < 15; y += 0.78) {
    const cut = arches.filter((a) => y > a.foot - 0.1 && y < a.spring + a.r + 0.6).map((a) => [a.x - a.r - 0.55, a.x + a.r + 0.55]).sort((p, q) => p[0] - q[0]);
    let x = -hw + 0.7;
    for (const [a, b] of [...cut, [hw - 0.7, hw]]) { if (a - x > 0.4) put(box(a - x, 0.02, 0.012, joint), (a + x) / 2, y, 0.004); x = Math.max(x, b); }
  }

  yield;
  // Corner columns of rough stone, each with a leafy capital.
  for (const k of [-1, 1]) {
    put(cyl(0.5, 0.56, 13.6, rough, 14), k * (hw - 0.42), 6.8, -0.06);
    for (let i = 0; i < 17; i++) put(cyl(0.535 - i * 0.002, 0.545 - i * 0.002, 0.1, trim, 14), k * (hw - 0.42), 0.9 + i * 0.78, -0.06);
    put(cyl(0.72, 0.48, 1.0, bronze, 12), k * (hw - 0.42), 14.05, -0.06);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; put(sphere(0.2, bronze, 7, 5), k * (hw - 0.42) + Math.cos(a) * 0.62, 14.3 + (i % 2) * 0.16, -0.06 + Math.sin(a) * 0.62); }
    put(box(1.5, 0.2, 1.3, trim), k * (hw - 0.45), 14.66, -0.06);
  }
  // The gable's cornice on blocks, and the stepped parapet behind it.
  const len = Math.hypot(hw, PEAK - EAVES), slope = Math.atan2(PEAK - EAVES, hw);
  for (const k of [-1, 1]) {
    for (const [dy, h, z] of [[-0.12, 0.16, 0.12], [0.08, 0.22, 0.24], [0.26, 0.14, 0.36]] as const) put(box(len + 0.24, h, z * 2, trim), k * hw / 2, (EAVES + PEAK) / 2 + dy, z * 0.5).rotation.z = -k * slope;
    for (let i = 0; i < 15; i++) { const x = k * (0.35 + i * 0.58); put(box(0.2, 0.2, 0.3, trim), x, roofline(x) - 0.3, 0.14).rotation.z = -k * slope; }
  }
  for (const [a, b, y] of [[0, 3.4, 18.1], [3.4, 6.4, 17.65], [6.4, hw, 17.0]] as const) for (const k of [-1, 1]) {
    put(wallUV(new THREE.Mesh(new THREE.BoxGeometry(b - a, y - 15.6, 0.4), wall), 6), k * (a + b) / 2, (y + 15.6) / 2, -T - 0.2);
    put(box(b - a + 0.1, 0.12, 0.56, trim), k * (a + b) / 2, y + 0.04, -T - 0.2);
  }
  for (const k of [-1, 1]) {
    for (const y of [17.45, 17.85]) g.add(rod(V(k * 6.6, y, -T - 0.2), V(k * (hw - 0.3), y, -T - 0.2), 0.02, iron, 5));
    for (const x of [6.6, 7.7, hw - 0.3]) g.add(rod(V(k * x, 17.0, -T - 0.2), V(k * x, 17.85, -T - 0.2), 0.02, iron, 5));
  }

  yield;
  // ---- Doors: a dark porch behind iron gates with a fan above ----
  const porch = M(0xcfc4ae, 0.95);
  for (const a of doors) {
    put(box(a.r * 2 + 0.6, 4.7, 0.1, porch), a.x, 2.35, -T - 1.5);
    put(box(1.7, 3.1, 0.1, wood), a.x, 1.55, -T - 1.42);
    put(box(0.06, 3.1, 0.04, dark), a.x, 1.55, -T - 1.36);
    for (const k of [-1, 1]) put(box(0.1, 4.7, 1.5, porch), a.x + k * (a.r + 0.25), 2.35, -T - 0.75);
    put(box(a.r * 2 + 0.6, 0.1, 1.5, porch), a.x, 4.6, -T - 0.75);
    const z = -0.22;
    for (let i = 0; i <= 20; i++) put(box(0.028, a.spring, 0.028, iron), a.x - a.r + 0.06 + i * ((a.r * 2 - 0.12) / 20), a.spring / 2, z);
    for (const y of [0.12, 0.75, a.spring]) put(box(a.r * 2, 0.06, 0.05, iron), a.x, y, z);
    put(box(0.07, a.spring, 0.06, iron), a.x, a.spring / 2, z);
    for (let i = 0; i < 6; i++) put(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 4, 12), iron), a.x - 1.2 + i * 0.48, 0.44, z);
    for (let i = 1; i < 10; i++) { const t = (i / 10) * Math.PI; g.add(rod(V(a.x + Math.cos(t) * 0.4, a.spring + Math.sin(t) * 0.4, z), V(a.x + Math.cos(t) * a.r, a.spring + Math.sin(t) * a.r, z), 0.018, iron, 4)); }
    put(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.025, 4, 14, Math.PI), iron), a.x, a.spring, z);
  }

  // ---- Windows: panes set back in each opening, dark red frames ----
  for (const [i, a] of [main, ...sides, ...triples, ...vents].entries()) {
    const top = a.spring + a.r, h = top - a.foot, z = -0.22, big = a.r > 0.6;
    panes.push({ x: a.x, y: a.foot + h / 2, z: z - 0.1, ry: 0, w: a.r * 2, h, lit: i < 3 || i % 3 === 0 });
    if (!big) { if (a.r > 0.38) put(box(0.04, h, 0.05, trim), a.x, a.foot + h / 2, z); continue; }
    for (const k of a === main ? [-1, -0.33, 0.33, 1] : [-1, 0, 1]) put(box(0.1, a.spring - a.foot, 0.08, wood), a.x + k * (a.r - 0.04), (a.foot + a.spring) / 2, z);
    put(box(a.r * 2, a === main ? 0.5 : 0.12, 0.09, wood), a.x, a.spring - 0.2, z);
    put(box(a.r * 2, 0.8, 0.07, wood), a.x, a.foot + 0.4, z);
    put(new THREE.Mesh(new THREE.TorusGeometry(a.r - 0.05, 0.06, 5, 20, Math.PI), wood), a.x, a.spring, z);
    // A low iron rail across the side windows.
    if (a !== main) for (let j = 0; j <= 10; j++) put(box(0.022, 0.85, 0.022, iron), a.x - a.r + (j / 10) * a.r * 2, a.foot + 0.42, -0.04);
  }

  yield;
  // ---- The balcony on four consoles, with a branched lamp at each end ----
  const BW = 7.4, BD = 1.15, by = 5.95;
  put(box(BW, 0.2, BD, trim), 0, by, BD / 2);
  put(box(BW - 0.3, 0.12, BD - 0.15, trim), 0, by - 0.16, BD / 2 - 0.05);
  for (const x of [-3.3, 3.3]) { put(box(0.34, 0.5, 0.8, trim), x, by - 0.44, 0.38); put(box(0.34, 0.4, 0.4, trim), x, by - 0.86, 0.18); }
  for (const y of [0.22, 1.12]) { put(box(BW - 0.1, 0.05, 0.05, iron), 0, by + y, BD - 0.08); for (const k of [-1, 1]) put(box(0.05, 0.05, BD - 0.1, iron), k * (BW / 2 - 0.06), by + y, BD / 2); }
  for (let i = 0; i <= 46; i++) put(box(0.02, 1.0, 0.02, iron), -BW / 2 + 0.06 + (i / 46) * (BW - 0.12), by + 0.62, BD - 0.08);
  for (let i = 0; i < 12; i++) put(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 4, 12), iron), -BW / 2 + 0.36 + i * 0.61, by + 0.5, BD - 0.06);
  for (const x of [-3.35, 3.35]) {
    const z = BD - 0.2, y = by + 0.1;
    put(cyl(0.09, 0.16, 0.7, iron, 9), x, y + 0.35, z); put(cyl(0.045, 0.07, 1.7, iron, 8), x, y + 1.5, z); put(sphere(0.1, iron, 8, 6), x, y + 0.85, z);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4, bx = x + Math.cos(a) * 0.36, bz = z + Math.sin(a) * 0.36;
      g.add(rod(V(x, y + 1.95, z), V(bx, y + 2.2, bz), 0.025, iron, 5)); put(sphere(0.13, lamp, 10, 8), bx, y + 2.38, bz);
    }
    put(sphere(0.14, lamp, 10, 8), x, y + 2.72, z); put(cyl(0.04, 0.06, 0.4, iron, 6), x, y + 2.4, z);
  }

  yield;
  // ---- The gable: name plate, the arms in a wreath, the clock ----
  put(box(2.5, 0.72, 0.1, trim), 0, 12.95, 0.05);
  const plate = put(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshStandardMaterial({ map: signTexture('CASA DE LA VILA', '', '#efe7d6', { bg: '#efe7d6', fg: '#6b5f4c', aspect: 4.4 }), roughness: 0.9 })), 0, 12.95, 0.115);
  plate.userData.noShadow = true;
  const red = M(0xb23a34, 0.6), gold = M(0xd9b24a, 0.5), blue = M(0x2f5f9a, 0.6), white = M(0xf4f1ea, 0.6), leaf = M(0x5b7a52, 0.8), arms = 14.55;
  for (let i = 0; i < 6; i++) { put(box(0.13, 0.8 - Math.abs(i - 2.5) * 0.06, 0.05, i % 2 ? gold : red), -0.33 + i * 0.132, arms + 0.02, 0.05); }
  for (const [qx, qy] of [[-0.2, -0.2], [0.2, 0.22]]) for (let j = 0; j < 3; j++) put(box(0.38, 0.11, 0.03, j % 2 ? white : blue), qx, arms + qy + (j - 1) * 0.115, 0.075);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; if (Math.abs(a - Math.PI / 2) < 0.4) continue; put(sphere(0.09, leaf, 6, 4), Math.cos(a) * 0.68, arms + Math.sin(a) * 0.68, 0.04).scale.set(1, 0.7, 0.5); }
  for (let i = 0; i < 5; i++) put(box(0.07, 0.2, 0.05, gold), -0.24 + i * 0.12, arms + 0.6, 0.06);
  put(box(0.6, 0.07, 0.06, gold), 0, arms + 0.49, 0.06);
  const cy = 15.75;
  put(cyl(0.52, 0.52, 0.1, dark, 28), 0, cy, 0.03).rotation.x = Math.PI / 2;
  put(cyl(0.46, 0.46, 0.12, white, 28), 0, cy, 0.035).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(box(0.03, i % 3 ? 0.07 : 0.12, 0.012, dark), Math.sin(a) * 0.37, cy + Math.cos(a) * 0.37, 0.1).rotation.z = -a; }
  g.add(rod(V(0, cy, 0.11), V(-0.2, cy + 0.12, 0.11), 0.022, dark, 4), rod(V(0, cy, 0.115), V(0.29, cy + 0.17, 0.115), 0.016, dark, 4));

  // ---- Four flags on the parapet, hanging a little to one side ----
  const flags: THREE.Material[][] = [[blue, white, blue, white], [red, gold, gold, red], [gold, red, gold, red, gold, red, gold, red, gold], [blue]];
  for (const [i, bands] of flags.entries()) {
    const x = [-2.4, -1.2, 1.2, 2.4][i], z = -T - 0.2;
    g.add(rod(V(x, 18.1, z), V(x, 21.1, z), 0.035, white, 6)); put(sphere(0.07, gold, 7, 5), x, 21.14, z);
    const bh = 0.78 / bands.length;
    for (const [j, m] of bands.entries()) for (let k = 0; k < 4; k++) put(box(0.3, bh, 0.02, m), x + 0.19 + k * 0.28, 20.9 - (j + 0.5) * bh - k * k * 0.035, z + Math.sin(k * 1.6 + i) * 0.05).rotation.set(0, Math.cos(k * 1.6 + i) * 0.3, -0.08 - k * 0.07);
  }

  yield;
  // ---- The rest of the house: plain cream walls and a flat roof behind the parapet ----
  const bh = 16.4, bd = d - T - 1.6;
  put(wallUV(new THREE.Mesh(new THREE.BoxGeometry(w, bh, bd), wall), 6), 0, bh / 2, -T - 1.6 - bd / 2);
  put(wallUV(new THREE.Mesh(new THREE.BoxGeometry(w, bh - 4.7, 1.55), wall), 6), 0, 4.7 + (bh - 4.7) / 2, -T - 0.82);
  put(box(w, 0.08, d - T, M(0xb5663f, 0.95)), 0, bh + 0.04, -T - (d - T) / 2);
  for (const k of [-1, 1]) {
    put(box(0.4, 4.7, 1.55, wall), k * (hw - 0.2), 2.35, -T - 0.82);
    put(box(0.3, 0.9, d - T, wall), k * (hw - 0.15), bh + 0.4, -T - (d - T) / 2);
    put(box(0.42, 0.1, d - T, trim), k * (hw - 0.15), bh + 0.88, -T - (d - T) / 2);
  }
  put(box(w, 0.9, 0.3, wall), 0, bh + 0.4, -d + 0.15);
  put(box(4.2, 1.9, 3.4, M(0xe3ddd0, 0.9)), 3.2, bh + 0.95, -d * 0.6);
  shadowed(g, true, true);
  return { group: g, panes };
}

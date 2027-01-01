/*
  Landmarks around Pep Ventura, after photos of the real ones:
  - Casa Agustí: a low brick house with white battlements, a round lookout turret at the corner, palms,
    and a brick fence with fans of iron rods.
  - Casa Antoni Lleal: gray cut stone with a pointed door, a stepped gable and a glazed bay at the
    corner under a slate spire.
  - Mercat Torner: iron and frosted glass under a long curved gable, brown panels of cast ornament in
    its corners, a painted wall below.
  Each is built around the middle of its front at z 0, facing -z, with its lot behind it. They stand on
  layout blocks marked `landmark`.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { makeDatePalm } from './props';
import { makeShrub } from './foliage';
import { brick, wallUV } from './brickwork';
import { put } from './civicKit';
import type { Pane } from './canalParts';
import { masonryTextures, paintTexture } from './textures';
import { patchMasonry } from './wear';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const own = <T extends THREE.Mesh>(m: T): T => { m.geometry = m.geometry.clone(); return m; };

export function* makeCasaAgusti(W: number, D: number, iron: THREE.Material) {
  const g = new THREE.Group(), panes: Pane[] = [];
  const wall = brick('#b98552', '#a08a6a', 0xf6e6d2), pier = wall, white = M(0xeee6d6, 0.9), dark = M(0x2a2e33, 0.4, 0.2), green = M(0x3d4f44, 0.75), earth = M(0x8c7455, 0.96), cap = M(0xa56c46, 0.92), tile = M(0xa85a3c, 0.9);
  const bx = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => wallUV(put(g, own(box(w, h, d, m)), x, y, z));
  const zW = 4.2, H = 4.3, X0 = -W / 2 + 3.2, X1 = W / 2 - 0.4, tx = X0, tz = zW + 0.5, R = 1.75;
  put(g, box(W, 0.06, D, earth), 0, 0.03, D / 2);
  // ---- The house: brick, then a white band with round vents, then battlements capped in brick ----
  bx(X1 - X0, H, D - zW, wall, (X0 + X1) / 2, H / 2, (zW + D) / 2);
  put(g, box(X1 - X0 + 0.16, 0.16, D - zW + 0.16, cap), (X0 + X1) / 2, H + 0.02, (zW + D) / 2);
  put(g, box(X1 - X0 + 0.02, 1.0, D - zW + 0.02, white), (X0 + X1) / 2, H + 0.6, (zW + D) / 2);
  put(g, box(X1 - X0 - 0.7, 0.1, D - zW - 0.7, tile), (X0 + X1) / 2, H + 1.12, (zW + D) / 2);
  const n = Math.round((X1 - X0) / 1.7), pitch = (X1 - X0) / n;
  for (let i = 0; i < n; i++) {
    const x = X0 + (i + 0.5) * pitch;
    if (i > 0) { put(g, box(0.86, 0.72, 0.34, white), x, H + 1.46, zW + 0.17); put(g, box(0.96, 0.12, 0.44, cap), x, H + 1.88, zW + 0.17); for (const s of [-1, 1]) put(g, box(0.09, 0.72, 0.36, cap), x + s * 0.44, H + 1.46, zW + 0.17); }
    if (i > 1) {
      const u = x - pitch / 2, vent = put(g, cyl(0.2, 0.2, 0.06, cap, 14), u, H + 0.66, zW - 0.03); vent.rotation.x = Math.PI / 2;
      const hole = put(g, cyl(0.12, 0.12, 0.07, dark, 12), u, H + 0.66, zW - 0.04); hole.rotation.x = Math.PI / 2;
      // Scrolls of ironwork in the gaps.
      for (const s of [-1, 1]) { const c = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 5, 14), iron), u + s * 0.17, H + 1.42, zW + 0.17); c.scale.y = 1.5; }
      g.add(rod(V(u - 0.38, H + 1.7, zW + 0.17), V(u + 0.38, H + 1.7, zW + 0.17), 0.018, iron, 5));
    }
  }
  yield;
  // Windows and the door, in brick surrounds under slightly arched heads.
  for (const [i, x] of [X0 + 4.1, X0 + 6.7, X0 + 11.4, X0 + 13.4].entries()) if (x < X1 - 0.8) {
    put(g, box(1.2, 2.1, 0.1, cap), x, 2.0, zW - 0.02); put(g, box(1.5, 0.2, 0.22, cap), x, 3.12, zW - 0.05); put(g, box(1.3, 0.12, 0.3, white), x, 0.95, zW - 0.08);
    panes.push({ x, y: 2.0, z: zW - 0.09, ry: Math.PI, w: 0.9, h: 1.8, lit: i !== 1 });
    for (let k = -2; k <= 2; k++) g.add(rod(V(x + k * 0.2, 1.05, zW - 0.2), V(x + k * 0.2, 2.95, zW - 0.2), 0.013, iron, 4));
  }
  const dx = X0 + 9;
  put(g, box(1.7, 2.8, 0.12, white), dx, 1.4, zW - 0.02); put(g, box(1.3, 2.5, 0.16, green), dx, 1.25, zW - 0.04); put(g, box(0.03, 2.4, 0.18, dark), dx, 1.25, zW - 0.045); put(g, box(1.9, 0.14, 0.6, white), dx, 0.07, zW - 0.3);
  yield;
  // ---- The turret: brick, a white band, eight brick piers round an open lookout, a battlement crown ----
  const ring = (r0: number, r1: number, h: number, m: THREE.Material, y: number, sides = 24) => put(g, new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, sides), m), tx, y + h / 2, tz);
  const round = (r: number, h: number, y: number) => {
    const m = ring(r, r, h, wall, y); m.geometry = m.geometry.clone();
    const uv = m.geometry.attributes.uv, nr = m.geometry.attributes.normal;
    for (let i = 0; i < uv.count; i++) if (Math.abs(nr.getY(i)) < 0.5) uv.setXY(i, uv.getX(i) * Math.round((2 * Math.PI * r) / 1.1), (uv.getY(i) * h) / 1.1);
  };
  round(R, 4.1, 0); ring(R + 0.12, R + 0.12, 0.16, cap, 4.1); ring(R + 0.02, R + 0.02, 1.15, white, 4.26); ring(R + 0.1, R + 0.1, 0.14, cap, 5.41);
  ring(R - 0.55, R - 0.55, 2.75, dark, 5.55, 16);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, p = put(g, own(box(0.42, 2.6, 0.42, wall)), tx + Math.sin(a) * (R - 0.2), 6.85, tz + Math.cos(a) * (R - 0.2), a); wallUV(p);
    const b = (i / 8) * Math.PI * 2, bxx = tx + Math.sin(b) * (R - 0.22), bz = tz + Math.cos(b) * (R - 0.22);
    // A low parapet of crossed bricks between the piers.
    for (const s of [-1, 1]) { const q = put(g, box(0.95, 0.09, 0.08, cap), bxx, 5.88, bz, b); q.rotation.order = 'YXZ'; q.rotation.z = s * 0.6; }
    put(g, box(1.0, 0.1, 0.16, cap), bxx, 6.2, bz, b);
  }
  for (let i = 0; i < 4; i++) ring(R - 0.05 + i * 0.12, R + 0.07 + i * 0.12, 0.15, i % 2 ? cap : pier, 8.15 + i * 0.15);
  ring(R + 0.34, R + 0.34, 0.5, wall, 8.75); ring(R + 0.42, R + 0.42, 0.1, cap, 9.25);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, x = tx + Math.sin(a) * (R + 0.18), z = tz + Math.cos(a) * (R + 0.18); wallUV(put(g, own(box(0.72, 0.68, 0.34, pier)), x, 9.62, z, a)); put(g, box(0.8, 0.1, 0.42, cap), x, 10.0, z, a); }
  for (const [y, r] of [[9.55, R + 0.2], [9.85, R + 0.2]] as const) { const t = put(g, new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 5, 32), iron), tx, y, tz); t.rotation.x = Math.PI / 2; }
  yield;
  // ---- The fence: a brick foot, piers with stepped caps, and between them fans of iron rods ----
  const bays = 5, bay = W / bays;
  bx(W, 0.55, 0.36, pier, 0, 0.275, 0.2); put(g, box(W, 0.08, 0.44, cap), 0, 0.59, 0.2);
  for (let i = 0; i <= bays; i++) {
    const x = Math.max(-W / 2 + 0.25, Math.min(W / 2 - 0.25, -W / 2 + i * bay));
    bx(0.46, 2.3, 0.46, pier, x, 1.15, 0.24);
    for (const [k, w] of [0.56, 0.68, 0.52].entries()) put(g, box(w, 0.11, w, cap), x, 2.33 + k * 0.11, 0.24);
    if (i === bays) break;
    const a = x + 0.24, b = -W / 2 + (i + 1) * bay - 0.24, z = 0.2, w = b - a;
    g.add(rod(V(a, 1.95, z), V(b, 1.95, z), 0.02, iron, 5));
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      g.add(rod(V(a + w * (0.36 + t * 0.28), 0.62, z), V(a + w * t, 1.95 + Math.sin(t * Math.PI) * 0.35, z), 0.013, iron, 4));
      if (k % 2) g.add(rod(V(a + w * t, 0.62, z + 0.02), V(a + w * (t < 0.5 ? 0.06 : 0.94), 1.9, z + 0.02), 0.011, iron, 4));
    }
    yield;
  }
  // Round the corner by the turret, the same fence runs back along the garden's side.
  {
    const x = -W / 2 + 0.2, n = 3, bay = (D - 0.7) / n;
    bx(0.36, 0.55, D - 0.5, pier, x, 0.275, D / 2 + 0.25); put(g, box(0.44, 0.08, D - 0.5, cap), x, 0.59, D / 2 + 0.25);
    for (let i = 1; i <= n; i++) {
      const b = 0.24 + i * bay, a = b - bay;
      bx(0.46, 2.3, 0.46, pier, x, 1.15, b); for (const [k, w] of [0.56, 0.68, 0.52].entries()) put(g, box(w, 0.11, w, cap), x, 2.33 + k * 0.11, b);
      g.add(rod(V(x, 1.95, a), V(x, 1.95, b), 0.02, iron, 5));
      for (let k = 1; k < 12; k++) { const t = k / 12; g.add(rod(V(x, 0.62, a + bay * (0.36 + t * 0.28)), V(x, 1.95 + Math.sin(t * Math.PI) * 0.35, a + bay * t), 0.013, iron, 4)); }
    }
    yield;
  }
  shadowed(g, true, true);
  // ---- Garden: two old palms and massed shrubs ----
  for (const [i, x, z, h] of [[0, -W / 2 + 1.3, 1.9, 6.6], [1, X0 + 5.4, 2.3, 8.4]] as const) { put(g, makeDatePalm(60 + i, h).group, x, 0, z, i * 2); yield; }
  for (let i = 0; i < 12; i++) if (i !== 7) put(g, makeShrub(80 + i, 0.75, 0.62, 'leaves'), -W / 2 + 1.4 + i * ((W - 2.6) / 11), 0.6, 1.25 + (i % 3) * 0.45, i * 1.3);
  return { group: g, panes };
}

let cut: THREE.MeshStandardMaterial | undefined;
function cutStone() {
  if (!cut) { const t = masonryTextures('#bcb6a2'); cut = patchMasonry(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1 })); }
  return cut;
}

export function* makeCasaLleal(W: number, D: number, iron: THREE.Material) {
  const g = new THREE.Group(), panes: Pane[] = [];
  const stone = cutStone(), trim = M(0xcfc4a8, 0.88), gray = M(0xa9a9a2, 0.9), green = M(0x4f7d70, 0.7), greenD = M(0x3d6459, 0.72), pink = M(0xc98f7e, 0.85), cream = M(0xe6dbc3, 0.88), slate = M(0x737a82, 0.75), tile = M(0xa85a3c, 0.9);
  const wall = (w: number, h: number, d: number, x: number, y: number, z: number) => wallUV(put(g, own(box(w, h, d, stone)), x, y, z), 2.4);
  const H = 7.1, GX = W / 2 - 1.75;
  wall(W, H, D - 0.1, 0, H / 2, D / 2 + 0.05);
  // The right bay rises to a stepped gable, a little proud of the rest.
  wall(3.5, H + 1.6, 1.2, GX, (H + 1.6) / 2, 0.5);
  for (const [k, w] of [2.8, 2.1, 1.4, 0.7].entries()) { wall(w, 0.32, 0.5, GX, H + 1.76 + k * 0.32, 0.2); put(g, box(w + 0.16, 0.09, 0.6, trim), GX, H + 1.95 + k * 0.32, 0.2); }
  put(g, box(3.66, 0.1, 1.3, trim), GX, H + 1.62, 0.5);
  // A lancet in the gable.
  const lancet = (w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h - w * 1.7); s.quadraticCurveTo(w, h - w * 0.5, 0, h); s.quadraticCurveTo(-w, h - w * 0.5, -w, h - w * 1.7); s.closePath(); return s; };
  const face = (s: THREE.Shape, depth: number, m: THREE.Material, x: number, y: number, z: number) => put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 }), m), x, y, z);
  face(lancet(0.36, 1.25), 0.1, trim, GX, 7.4, -0.16); for (let i = -1; i <= 1; i++) put(g, box(0.07, 0.85, 0.06, greenD), GX + i * 0.16, 7.9, -0.17);
  // A frieze of pink scrollwork under a tiled roof.
  const fx0 = -W / 2, fx1 = GX - 1.75, fw = fx1 - fx0;
  put(g, box(fw, 0.62, 0.06, cream), (fx0 + fx1) / 2, H - 0.35, 0.02); put(g, box(fw + 0.1, 0.12, 0.4, trim), (fx0 + fx1) / 2, H + 0.02, 0.1);
  for (let x = fx0 + 1.6; x < fx1 - 0.2; x += 0.36) { const t = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 5, 10, 4.6), pink), x, H - 0.35, -0.01); t.rotation.z = x * 5; }
  const roof = put(g, box(fw, 0.12, D * 0.55, tile), (fx0 + fx1) / 2, H + 0.75, D * 0.29); roof.rotation.x = -0.24;
  yield;
  // ---- Ground floor: a pointed door between two barred windows. First floor: tall green shutters on balconies ----
  const dX = 0.3;
  face(lancet(1.2, 3.5), 0.16, gray, dX, 0, -0.13); face(lancet(0.86, 3.05), 0.1, green, dX, 0, -0.17); put(g, box(0.04, 2.7, 0.04, greenD), dX, 1.35, -0.18); put(g, box(1.6, 0.16, 0.05, trim), dX, 2.05, -0.18);
  const winX = [-3.1, GX];
  for (const x of winX) {
    put(g, box(1.3, 2.3, 0.1, trim), x, 1.75, -0.02); panes.push({ x, y: 1.75, z: -0.09, ry: Math.PI, w: 1.05, h: 2.05, lit: x > 0 });
    for (let k = -3; k <= 3; k++) g.add(rod(V(x + k * 0.17, 0.72, -0.2), V(x + k * 0.17, 2.8, -0.2), 0.014, iron, 4));
    for (const y of [0.75, 1.75, 2.75]) g.add(rod(V(x - 0.6, y, -0.2), V(x + 0.6, y, -0.2), 0.016, iron, 4));
  }
  put(g, box(W, 0.14, 0.14, trim), 0, 3.72, -0.03);
  const doors = [-2.6, 0.5, GX];
  for (const [i, x] of doors.entries()) {
    put(g, box(1.3, 2.5, 0.1, i === 2 ? trim : cream), x, 5.15, -0.02); put(g, box(1.02, 2.2, 0.12, green), x, 5.0, -0.03); put(g, box(1.5, 0.34, 0.12, pink), x, 6.24, -0.04);
    for (const s of [-1, 1]) for (let k = 0; k < 8; k++) put(g, box(0.4, 0.05, 0.04, greenD), x + s * 0.25, 4.3 + k * 0.2, -0.1);
  }
  const balcony = (x0: number, x1: number) => {
    put(g, box(x1 - x0, 0.14, 0.85, trim), (x0 + x1) / 2, 3.86, -0.42);
    for (let x = x0 + 0.4; x < x1; x += 1.3) put(g, box(0.18, 0.34, 0.5, trim), x, 3.64, -0.25);
    for (const y of [4.0, 4.85]) { g.add(rod(V(x0 + 0.05, y, -0.8), V(x1 - 0.05, y, -0.8), 0.022, iron, 5)); for (const x of [x0 + 0.05, x1 - 0.05]) g.add(rod(V(x, y, -0.8), V(x, y, 0), 0.022, iron, 5)); }
    for (let x = x0 + 0.05; x <= x1 - 0.04; x += 0.15) g.add(rod(V(x, 3.93, -0.8), V(x, 4.85, -0.8), 0.011, iron, 4));
  };
  balcony(-3.7, 1.5); balcony(GX - 1.05, GX + 1.05);
  yield;
  // ---- The bay on the corner: a corbel swelling from the wall, a glazed eight-sided lantern, a slate spire ----
  const cx = -W / 2 + 0.35, cz = 0.35, oct = (r0: number, r1: number, h: number, m: THREE.Material, y: number) => { const c = put(g, new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 8).toNonIndexed(), m), cx, y + h / 2, cz, Math.PI / 8); c.geometry.computeVertexNormals(); return c; };
  for (const [y, h, a, b] of [[2.2, 0.6, 0.12, 0.34], [2.8, 0.55, 0.34, 0.72], [3.35, 0.4, 0.72, 1.12], [3.75, 0.16, 1.24, 1.24], [3.91, 0.5, 1.08, 1.08]]) oct(a, b, h, trim, y);
  oct(0.94, 0.94, 2.7, cream, 4.35);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, r = 1.05 * Math.cos(Math.PI / 8), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
    panes.push({ x, y: 5.6, z, ry: a, w: 0.5, h: 2.0, lit: i % 3 > 0 });
    put(g, box(0.62, 0.3, 0.05, pink), x, 6.85, z, a); put(g, box(0.05, 2.0, 0.06, trim), x + Math.sin(a) * 0.02, 5.6, z + Math.cos(a) * 0.02, a);
    const b = a + Math.PI / 8; put(g, box(0.2, 2.75, 0.2, trim), cx + Math.sin(b) * 1.04, 5.7, cz + Math.cos(b) * 1.04, b);
  }
  oct(1.16, 1.34, 0.18, trim, 7.05); oct(1.62, 0.95, 0.5, slate, 7.23); oct(0.96, 0.05, 2.9, slate, 7.72);
  g.add(rod(V(cx, 10.5, cz), V(cx, 11.8, cz), 0.025, iron, 5)); put(g, sphere(0.09, slate, 8, 6), cx, 10.7, cz);
  shadowed(g, true, true);
  return { group: g, panes };
}

let ornament: THREE.MeshStandardMaterial | undefined;
/** Brown cast panels with raised pale flowers in frames; one repeat is 1.7 m square. */
function castPanels() {
  if (!ornament) {
    const t = paintTexture((c, w, h) => {
      c.fillStyle = '#a5795c'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#dcb892'; c.lineWidth = 5; c.strokeRect(0, 0, w, h); c.lineWidth = 2; c.strokeRect(12, 12, w - 24, h - 24);
      c.lineWidth = 5; c.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        c.save(); c.translate(w / 2, h / 2); c.rotate((i * Math.PI) / 4);
        c.beginPath(); c.ellipse(0, -w * 0.09, w * 0.03, w * 0.07, 0, 0, Math.PI * 2); c.fillStyle = '#dcb892'; c.fill();
        c.beginPath(); c.arc(w * 0.06, -w * 0.26, w * 0.055, 0.4, 5); c.stroke();
        c.restore();
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    ornament = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 });
  }
  return ornament;
}
let garden: THREE.MeshStandardMaterial | undefined;
/** The painted wall: vegetables growing over yellow and pale blue. One repeat is 9 m by 2.7 m. */
function paintedWall() {
  if (!garden) {
    const t = paintTexture((c, w, h) => {
      c.fillStyle = '#e9ddc0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9a93c'; c.fillRect(0, h * 0.18, w, h * 0.42); c.fillStyle = '#9fc3c4'; c.fillRect(0, 0, w, h * 0.12);
      const fruit = ['#b8322f', '#c9542a', '#7a2f5c', '#d98a2b', '#8c2f2a'];
      for (let i = 0; i < 16; i++) {
        const x = ((i + 0.5) / 16) * w, k = (i * 7) % 5;
        c.strokeStyle = i % 2 ? '#3f6b34' : '#54803a'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, h); c.bezierCurveTo(x - 20, h * 0.7, x + 24, h * 0.4, x + ((i % 3) - 1) * 14, h * 0.12); c.stroke();
        for (let j = 0; j < 6; j++) { c.fillStyle = ['#4c7a38', '#6d9a45', '#35602f'][(i + j) % 3]; c.save(); c.translate(x + (j % 2 ? 18 : -18), h * (0.2 + j * 0.13)); c.rotate(j % 2 ? 0.7 : -0.7); c.beginPath(); c.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
        c.fillStyle = fruit[k];
        for (let j = 0; j < 3; j++) { c.beginPath(); c.ellipse(x + ((j * 13 + i * 5) % 30) - 12, h * (0.35 + j * 0.18), k === 2 ? 8 : 10, k === 2 ? 17 : 10, 0.3, 0, Math.PI * 2); c.fill(); }
      }
    }, 1024, 256);
    t.wrapS = THREE.RepeatWrapping;
    garden = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
  }
  return garden;
}

export function* makeMercatTorner(W: number, D: number) {
  const g = new THREE.Group();
  const iron = M(0x36424c, 0.55, 0.45), glass = M(0xa9c6cc, 0.28, 0.1), glassD = M(0x86a8b2, 0.28, 0.1), granite = M(0x8b847a, 0.95), teal = M(0x3f9a86, 0.75), roofM = M(0x9a958a, 0.8, 0.2), pale = M(0xddd5c4, 0.9), dark = M(0x23282d, 0.5, 0.3);
  const h = W / 2, BASE = 2.7, SILL = 4.1, EAVE = 6.4, RISE = 9.7, PEAK = 11.9, zI = 0.35;
  /** The long curve of the roof at x, and the raised lantern over the middle. */
  const curve = (x: number) => { const t = Math.abs(x) / h; return EAVE + (RISE - EAVE) * (1 - t) ** 0.9 * (1 + t * 0.55); };
  const LX = 4.6, LS = 10.1;
  const lantern = (x: number) => LS + (PEAK - LS) * (1 - Math.abs(x) / LX);
  // Body: the base, the glazed hall behind and its roofs.
  put(g, box(W, SILL, D - 0.4, pale), 0, SILL / 2, D / 2 + 0.1);
  const outline = (inset: number) => { const s = new THREE.Shape(); s.moveTo(-h + inset, SILL - 0.1); for (let i = 0; i <= 28; i++) { const x = -h + (i / 28) * W; s.lineTo(x * (1 - inset / h), curve(x) - inset * 0.6); } s.lineTo(h - inset, SILL - 0.1); s.closePath(); return s; };
  put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(outline(0.15), { depth: D - zI - 0.3, bevelEnabled: false }), glassD), 0, 0, zI);
  for (let i = 0; i < 28; i++) {
    const x0 = -h + (i / 28) * W, x1 = x0 + W / 28, y0 = curve(x0), y1 = curve(x1), len = Math.hypot(x1 - x0, y1 - y0);
    const s = put(g, box(len + 0.04, 0.14, D + 0.5, roofM), (x0 + x1) / 2, (y0 + y1) / 2 + 0.05, D / 2 - 0.25); s.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    const e = put(g, box(len + 0.05, 0.3, 0.14, iron), (x0 + x1) / 2, (y0 + y1) / 2 - 0.02, -0.5); e.rotation.z = s.rotation.z;
  }
  const ls = new THREE.Shape(); ls.moveTo(-LX + 0.3, 8.6); ls.lineTo(-LX + 0.3, LS); ls.lineTo(0, PEAK - 0.12); ls.lineTo(LX - 0.3, LS); ls.lineTo(LX - 0.3, 8.6); ls.closePath();
  put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(ls, { depth: D - 1.2, bevelEnabled: false }), glassD), 0, 0, 0.3);
  for (const k of [-1, 1]) {
    const len = Math.hypot(LX, PEAK - LS), a = Math.atan2(PEAK - LS, LX);
    for (const [d, z, m, t] of [[D - 0.2, D / 2 - 0.3, roofM, 0.12], [0.14, -0.42, iron, 0.28]] as const) { const s = put(g, box(len + 0.1, t, d, m), k * LX / 2, (LS + PEAK) / 2 + 0.05, z); s.rotation.z = -k * a; }
    for (let i = 0; i < 4; i++) { const x = k * (0.55 + i * 1.12), y = lantern(x) - 0.35; const c = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 5, 14, Math.PI), iron), x, y - 0.35, 0.22); c.scale.y = 1.05; g.add(rod(V(x + 0.55, y - 1.4, 0.22), V(x + 0.55, y - 0.2, 0.22), 0.05, iron, 5)); }
  }
  yield;
  // ---- The great window: a flat arch from the sill, glass behind iron bars, ornament in the corners ----
  const A = h - 1.5, B = 5.0, archY = (x: number) => SILL + 0.35 + B * Math.sqrt(Math.max(0, 1 - (x / A) ** 2)) ** 0.82;
  const corner = new THREE.Shape(); corner.moveTo(-h + 0.35, SILL); for (let i = 0; i <= 28; i++) { const x = -h + 0.35 + (i / 28) * (W - 0.7); corner.lineTo(x, curve(x) - 0.2); } corner.lineTo(h - 0.35, SILL); corner.closePath();
  const hole = new THREE.Path(); hole.moveTo(-A, SILL + 0.35); for (let i = 1; i < 40; i++) { const x = -A * Math.cos((i / 40) * Math.PI); hole.lineTo(x, archY(x)); } hole.lineTo(A, SILL + 0.35); hole.closePath(); corner.holes.push(hole);
  const orn = put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(corner, { depth: 0.18, bevelEnabled: false }), castPanels()), 0, 0, 0.06);
  { const p = orn.geometry.attributes.position, uv = orn.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(x, y + 9); uv.setXY(i, (a * 16) / 1.7, Math.hypot(x, y + 9) / 1.7); } }
  const archGlass = new THREE.Shape(); archGlass.moveTo(-A, SILL + 0.35); for (let i = 1; i < 40; i++) { const x = -A * Math.cos((i / 40) * Math.PI); archGlass.lineTo(x, archY(x)); } archGlass.lineTo(A, SILL + 0.35); archGlass.closePath();
  const ag = put(g, new THREE.Mesh(new THREE.ShapeGeometry(archGlass), glass), 0, 0, 0.2, Math.PI);
  ag.castShadow = false;
  // The band of square lights over the arch, and the arch's own iron rim.
  let prev: THREE.Vector3 | null = null, prevO: THREE.Vector3 | null = null;
  for (let i = 0; i <= 26; i++) {
    const a = Math.PI * (1 - i / 26), x = A * Math.cos(a), y = SILL + 0.35 + (archY(x) - SILL - 0.35), p = V(x, y, 0), o = V(x * 1.075, Math.min(curve(x * 1.075) - 0.25, y + 0.55), 0);
    if (prev && prevO) { g.add(rod(prev, p, 0.075, iron, 6), rod(prevO, o, 0.05, iron, 5)); if (i > 4 && i < 23) { const mx = (prev.x + p.x + o.x + prevO.x) / 4, my = (prev.y + p.y + o.y + prevO.y) / 4, q = put(g, box(p.distanceTo(prev), 0.5, 0.05, glass), mx, my, 0.03); q.rotation.z = Math.atan2(p.y - prev.y, p.x - prev.x); } }
    if (i > 3 && i < 24) g.add(rod(p, o, 0.03, iron, 4));
    prev = p; prevO = o;
  }
  yield;
  const bars: [number, number][] = []; for (let x = -A + 0.9; x < A - 0.5; x += 0.86) bars.push([x, archY(x)]);
  for (const [x, y] of bars) g.add(rod(V(x, SILL + 0.35, 0.1), V(x, y, 0.1), 0.028, iron, 4));
  for (const y of [5.3, 6.3, 7.3]) { const w = A * Math.sqrt(Math.max(0, 1 - ((y - SILL - 0.35) / B) ** 2.4)); g.add(rod(V(-w, y, 0.1), V(w, y, 0.1), y === 7.3 ? 0.055 : 0.028, iron, 5)); }
  // Heavy posts carry a fan in the middle and a small one either side.
  for (const x of [-5.4, -2.7, 2.7, 5.4]) g.add(rod(V(x, SILL + 0.35, 0.02), V(x, Math.abs(x) < 3 ? 7.4 : archY(x), 0.02), 0.075, iron, 6));
  for (const [x, y, r] of [[0, 7.3, 2.0], [-4.05, 7.0, 1.2], [4.05, 7.0, 1.2]]) for (const [q, t] of [[1, 0.06], [0.66, 0.035], [0.33, 0.035]]) { const c = put(g, new THREE.Mesh(new THREE.TorusGeometry(r * q, t, 5, 24, Math.PI), iron), x, y, 0.03); c.scale.y = r > 1.5 ? 0.9 : 0.85; }
  for (const [x, y, r] of [[0, 7.3, 2.0], [-4.05, 7.0, 1.2], [4.05, 7.0, 1.2]]) for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; g.add(rod(V(x, y, 0.03), V(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.87, 0.03), 0.025, iron, 4)); }
  yield;
  // ---- Below: a lean-to of glass, a green gutter, the painted wall, granite corners, doors in the middle ----
  const lean = put(g, box(W - 0.6, 0.06, 1.0, glass), 0, 3.55, -0.2); lean.rotation.x = -1.05;
  for (let x = -h + 0.5; x <= h - 0.4; x += 0.95) g.add(rod(V(x, 3.98, 0.0), V(x, 3.1, -0.48), 0.028, iron, 4));
  put(g, box(W + 0.3, 0.16, 0.9, teal), 0, BASE + 0.32, -0.35); put(g, box(W - 0.2, 0.12, 0.5, iron), 0, 4.12, 0.0);
  for (const k of [-1, 1]) {
    const w = h - 1.5 - 1.7, wall = put(g, new THREE.Mesh(new THREE.PlaneGeometry(w, BASE - 0.1), paintedWall()), k * (1.7 + w / 2), (BASE - 0.1) / 2 + 0.05, -0.02, Math.PI);
    const uv = wall.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * w) / 9 + (k > 0 ? 0 : 0.4));
    put(g, box(1.5, BASE + 0.25, 0.5, granite), k * (h - 0.75), (BASE + 0.25) / 2, 0.1);
    for (let j = 0; j < 5; j++) put(g, box(j % 2 ? 0.9 : 1.3, 0.46, 0.1, j % 2 ? roofM : granite), k * (h - 0.8), 0.3 + j * 0.52, -0.2);
    put(g, box(0.5, BASE + 0.25, 0.4, granite), k * 1.45, (BASE + 0.25) / 2, 0);
    // Fluted iron columns at the corners, with a leafy head.
    put(g, cyl(0.17, 0.2, EAVE - SILL + 0.6, iron, 10), k * (h - 0.2), (EAVE + SILL + 0.6) / 2 - 0.3, -0.12); put(g, cyl(0.34, 0.2, 0.4, iron, 10), k * (h - 0.2), EAVE - 0.35, -0.12); put(g, box(0.62, 0.14, 0.62, iron), k * (h - 0.2), EAVE - 0.1, -0.12);
    const doorL = put(g, box(1.15, 2.3, 0.08, dark), k * 0.62, 1.2, 0.0); void doorL;
    for (let j = 0; j < 6; j++) g.add(rod(V(k * (0.14 + j * 0.18), 0.1, -0.06), V(k * (0.14 + j * 0.18), 2.3, -0.06), 0.016, iron, 4));
  }
  // The long sides: frosted glass between iron columns, over the pale base.
  for (const k of [-1, 1]) {
    for (let z = 0.4; z <= D; z += (D - 0.6) / 6) put(g, cyl(0.14, 0.16, EAVE - SILL + 0.2, iron, 8), k * (h - 0.05), (EAVE + SILL) / 2, z);
    for (let z = 1.2; z < D - 0.3; z += 0.82) g.add(rod(V(k * (h - 0.13), SILL, z), V(k * (h - 0.13), EAVE - 0.1, z), 0.022, iron, 4));
    for (const y of [SILL + 0.05, (SILL + EAVE) / 2]) g.add(rod(V(k * (h - 0.12), y, 0.3), V(k * (h - 0.12), y, D - 0.2), 0.04, iron, 4));
    put(g, box(0.6, 0.14, D, teal), k * (h + 0.1), BASE + 0.3, D / 2);
  }
  shadowed(g, true, true);
  // Flat against the walls: a shadow of their own would only cost a draw.
  g.traverse((o) => { const m = (o as THREE.Mesh).material; if (m === castPanels() || m === paintedWall() || m === glass) o.castShadow = false; });
  return { group: g };
}

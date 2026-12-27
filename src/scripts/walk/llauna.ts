/*
  La Llauna, the old tinplate packaging works (Joan Amigó, 1906-09), after photos of both fronts:
  - inland, toward the square with the chimney: walls of rough and smooth blocks laid checkerwise, a
    band of narrow lights, and a rose plaster top floor under three round gables, each with its trade
    in raised letters, stone lyres between them;
  - toward the sea, a lower pale front of three bays with wide small-paned windows, round mosaics
    between them and bands of blue and white tile.
  Built around the middle of its inland front at z 0, facing -z, with the lot behind it (z 0..D). The
  owner's name on the real building's side is left out.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { put } from './civicKit';
import { wallUV } from './brickwork';
import type { Pane } from './canalParts';
import { lumaBumpTexture, paintTexture } from './textures';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const own = <T extends THREE.Mesh>(m: T): T => { m.geometry = m.geometry.clone(); return m; };

/** How tall the inland front stands: what the layout block is marked with. */
export const LLAUNA_H = 13.6;
const TRADES = ['LITOGRAFIA', 'HOJALATERIA', 'EMBALAJES'];

let blockM: THREE.MeshStandardMaterial | undefined;
/** Courses 0.35 m high, every other block smooth and pale, the rest rough and golden. One repeat is 2.8 m. */
function checkerStone() {
  if (!blockM) {
    const t = paintTexture((c, w, h) => {
      // Each course is rough blocks with a smaller smooth one between, set half a step along from the last.
      const rows = 8, bh = h / rows, step = w / 2, small = step * 0.42;
      let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      c.fillStyle = '#8f7a4e'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < rows; y++) for (let x = -2; x < 6; x++) {
        const smooth = x % 2 === 0, x0 = Math.floor(x / 2) * step + (smooth ? 0 : small) + (y % 2) * (step / 2) + 2, y0 = y * bh + 2, W = (smooth ? small : step - small) - 4, H = bh - 4;
        c.fillStyle = smooth ? '#dccfa8' : ['#c0a468', '#b89b60', '#c8ad72'][(y * 3 + (Math.floor(x / 2) + 2)) % 2 + (y % 2)];
        c.fillRect(x0, y0, W, H);
        if (smooth) continue;
        for (let k = 0; k < 120; k++) { c.fillStyle = r() < 0.5 ? 'rgba(92,72,38,0.28)' : 'rgba(255,238,196,0.3)'; c.fillRect(x0 + r() * (W - 9), y0 + r() * (H - 5), 3 + r() * 7, 2 + r() * 3); }
      }
    }, 512, 512);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    blockM = new THREE.MeshStandardMaterial({ map: t, bumpMap: lumaBumpTexture(t, 1.7), bumpScale: 2.2, roughness: 0.95 });
  }
  return blockM;
}

let lettersM: THREE.MeshStandardMaterial | undefined;
/** The three trades in one sheet, a line each, cut out round the letters. */
function letterMat() {
  if (!lettersM) {
    const t = paintTexture((c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = '#efe3c2'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `600 ${Math.round(h / 3.9)}px "Avenir Next", "Century Gothic", Futura, "Trebuchet MS", sans-serif`;
      TRADES.forEach((word, i) => { const step = w / (word.length + 1); [...word].forEach((ch, k) => c.fillText(ch, step * (k + 1), (h * (i + 0.52)) / 3)); });
    }, 1024, 384);
    lettersM = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.85 });
  }
  return lettersM;
}

let mosaicM: THREE.MeshStandardMaterial | undefined;
/** Two round mosaics side by side: a sailing ship on blue, and a chimneyed works on gold. */
function mosaicMat() {
  if (!mosaicM) {
    const t = paintTexture((c, w, h) => {
      const R = h / 2;
      const disc = (x: number, ground: string, rim: string) => { c.fillStyle = rim; c.beginPath(); c.arc(x, R, R, 0, 7); c.fill(); c.fillStyle = ground; c.beginPath(); c.arc(x, R, R * 0.8, 0, 7); c.fill(); };
      c.fillStyle = '#d9ccaa'; c.fillRect(0, 0, w, h);
      disc(R, '#6fa3bd', '#8d3f2b'); disc(R * 3, '#d8a03f', '#2f6f7c');
      c.fillStyle = '#2f6284'; c.fillRect(R * 0.4, R * 1.25, R * 1.2, R * 0.25);
      c.fillStyle = '#f0e6cd'; for (const [x, s] of [[0.72, 0.5], [1.05, 0.72]]) { c.beginPath(); c.moveTo(R * x, R * (1.12 - s)); c.quadraticCurveTo(R * (x + 0.42), R * 0.9, R * x, R * 1.12); c.fill(); }
      c.fillStyle = '#7a3b26'; c.beginPath(); c.moveTo(R * 0.5, R * 1.14); c.lineTo(R * 1.52, R * 1.14); c.lineTo(R * 1.34, R * 1.32); c.lineTo(R * 0.66, R * 1.32); c.fill();
      c.fillStyle = '#9c3f2b'; c.fillRect(R * 2.5, R, R * 0.95, R * 0.42); c.fillRect(R * 3.2, R * 0.42, R * 0.13, R * 0.6);
      c.fillStyle = '#f0e6cd'; for (let i = 0; i < 4; i++) c.fillRect(R * (2.58 + i * 0.22), R * 1.12, R * 0.1, R * 0.16);
      c.strokeStyle = '#efe6d2'; c.lineWidth = R * 0.07; c.beginPath(); c.moveTo(R * 3.27, R * 0.38); c.quadraticCurveTo(R * 3.05, R * 0.24, R * 2.7, R * 0.42); c.stroke();
      // Grout between the little tiles.
      c.strokeStyle = 'rgba(70,58,44,0.32)'; c.lineWidth = 1; for (let i = 0; i < w; i += 7) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); if (i < h) { c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }
    }, 512, 256);
    mosaicM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 });
  }
  return mosaicM;
}

export function* makeLlauna(W: number, D: number, iron: THREE.Material) {
  const g = new THREE.Group(), panes: Pane[] = [], stone = checkerStone();
  const cream = M(0xd9c897, 0.9), gold = M(0xc3a76a, 0.92), rose = M(0xb67f62, 0.92), pale = M(0xd9ccaa, 0.92), paleT = M(0xe6dcc0, 0.88), dark = M(0x23262b, 0.45, 0.2), white = M(0xe9e6de, 0.7), roofM = M(0x9a5f49, 0.92), blue = M(0x4f8fae, 0.5);
  const bays = 3, bay = W / bays, F = D * 0.58;
  const block = (w: number, h: number, d: number, x: number, y: number, z: number) => wallUV(put(g, own(box(w, h, d, stone)), x, y, z), 2.8);

  // ---- The tall part: blocks to the scrolled band, then the lights, then plaster ----
  block(W, 7.4, F, 0, 3.7, F / 2);
  put(g, box(W, 2.6, F - 0.3, rose), 0, 8.7, F / 2 + 0.15);
  put(g, box(W, 1.6, F - 0.05, rose), 0, 10.8, F / 2 + 0.03);
  put(g, box(W - 0.4, 0.12, F - 0.6, roofM), 0, 11.66, F / 2 + 0.3);
  put(g, box(W + 0.12, 0.34, 0.5, cream), 0, 0.17, 0.12);
  put(g, box(W + 0.1, 0.14, 0.4, gold), 0, 3.75, 0.05);
  put(g, box(W + 0.16, 0.42, 0.5, cream), 0, 7.5, 0.06); put(g, box(W + 0.24, 0.1, 0.62, gold), 0, 7.76, 0.06);
  for (let x = -W / 2 + 0.55; x < W / 2 - 0.4; x += 0.42) { const t = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 4, 9, 4.9), gold), x, 7.5, -0.21); t.rotation.z = x * 3; }
  // The scrolled band ends in a big volute at either corner.
  for (const s of [-1, 1]) for (const [r, t] of [[0.42, 0.075], [0.24, 0.06], [0.08, 0.06]]) put(g, new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 18), cream), s * (W / 2 - 0.45), 7.42, -0.22);
  yield;
  // Narrow lights in a row between little columns, and round bosses over them.
  const n = 30, pitch = (W - 0.6) / n;
  put(g, box(W - 0.3, 1.5, 0.08, dark), 0, 8.58, 0.27);
  for (let i = 0; i <= n; i++) { const x = -W / 2 + 0.3 + i * pitch; put(g, box(0.2, 1.52, 0.34, cream), x, 8.58, 0.14); if (i < n) panes.push({ x: x + pitch / 2, y: 8.58, z: 0.2, ry: Math.PI, w: pitch - 0.24, h: 1.36, lit: i % 5 !== 2 && i % 7 !== 3 }); }
  put(g, box(W + 0.06, 0.12, 0.5, gold), 0, 7.86, 0.16); put(g, box(W + 0.1, 0.26, 0.42, cream), 0, 9.44, 0.12);
  for (let x = -W / 2 + 0.4; x < W / 2 - 0.2; x += 0.74) put(g, sphere(0.15, cream, 8, 6), x, 9.74, -0.02);
  yield;

  // ---- Three round gables with a wide low window and the trade over it ----
  const top = (u: number) => 11.85 + (LLAUNA_H - 11.85) * Math.sqrt(Math.max(0, 1 - (u / (bay / 2 + 0.55)) ** 2));
  const hw = bay / 2 - 0.42;
  const letters: number[] = [], lp: number[] = [], ln: number[] = [];
  for (let b = 0; b < bays; b++) {
    const cx = W / 2 - (b + 0.5) * bay; // Read from in front (from -z), the first word is on the left.
    const s = new THREE.Shape(); s.moveTo(-hw, 10); for (let i = 0; i <= 18; i++) { const u = -hw + (i / 18) * hw * 2; s.lineTo(u, top(u)); } s.lineTo(hw, 10); s.closePath();
    put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false }), rose), cx, 0, -0.04);
    for (let i = 0; i < 14; i++) { const u0 = -hw + (i / 14) * hw * 2, u1 = u0 + hw / 7, y0 = top(u0), y1 = top(u1), c = put(g, box(Math.hypot(u1 - u0, y1 - y0) + 0.05, 0.13, 0.72, cream), cx + (u0 + u1) / 2, (y0 + y1) / 2 + 0.04, 0.18); c.rotation.z = Math.atan2(y1 - y0, u1 - u0); }
    // The window: a low arch in three lights.
    const w = 1.35, arch = new THREE.Shape(); arch.moveTo(-w, 0); arch.lineTo(w, 0); arch.lineTo(w, 0.72); arch.quadraticCurveTo(0, 1.42, -w, 0.72); arch.closePath();
    const rim = put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(arch, { depth: 0.1, bevelEnabled: false }), cream), cx, 10.16, -0.12); rim.scale.set(1.1, 1.12, 1); rim.position.y = 10.1;
    put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(arch, { depth: 0.1, bevelEnabled: false }), dark), cx, 10.17, -0.15);
    for (const k of [-1, 0, 1]) panes.push({ x: cx + k * 0.86, y: 10.56, z: -0.17, ry: Math.PI, w: 0.78, h: 0.72, lit: (b + k) % 2 === 0 });
    for (const k of [-0.5, 0.5]) put(g, box(0.09, 1.06, 0.05, white), cx + k * 0.9, 10.7, -0.19);
    put(g, box(2 * w, 0.06, 0.05, white), cx, 10.95, -0.19); put(g, box(3.1, 0.12, 0.34, cream), cx, 10.08, -0.1);
    // The word, bent along the gable.
    const m = 14, half = hw * 0.86;
    for (let i = 0; i < m; i++) {
      const P = [i, i + 1].map((k) => { const f = k / m, u = -half + f * half * 2; return { f, x: cx - u, hi: top(u) - 0.3, lo: top(u) - 0.98 }; });
      const v1 = 1 - b / bays, v0 = 1 - (b + 1) / bays;
      for (const [q, up] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] as const) { const a = P[q]; lp.push(a.x, up ? a.hi : a.lo, -0.075); letters.push(a.f, up ? v1 : v0); ln.push(0, 0, -1); }
    }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(letters, 2));
  // Wound to face -z: check once, and turn the triangles if they face the wall.
  { const a = V(lp[0], lp[1], lp[2]), b = V(lp[3], lp[4], lp[5]), c = V(lp[6], lp[7], lp[8]); if (b.sub(a).cross(c.sub(a)).z > 0) { const ix = Array.from({ length: lp.length / 3 }, (_, i) => (i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i)); lg.setIndex(ix); } }
  yield;
  // Stone lyres between the gables, tied to the windows by three bars; plain blocks at the corners.
  for (let i = 0; i <= bays; i++) {
    const x = -W / 2 + i * bay, end = i === 0 || i === bays, px = end ? x - Math.sign(x) * 0.42 : x;
    put(g, box(0.84, 2.1, 0.56, rose), px, 10.9, 0.2); put(g, box(0.92, 0.72, 0.66, cream), px, 12.1, 0.16); put(g, box(1.02, 0.1, 0.76, gold), px, 12.5, 0.16);
    put(g, box(0.4, 0.4, 0.06, gold), px, 12.1, -0.18, 0).rotation.z = Math.PI / 4;
    if (end) continue;
    for (const s of [-1, 1]) {
      const a = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 6, 14, Math.PI), cream), x, 10.62, -0.12); if (s < 0) a.rotation.z = Math.PI;
      g.add(rod(V(x + s * 0.36, 10.6, -0.12), V(x + s * 0.5, 11.55, -0.12), 0.07, cream, 6), rod(V(x + s * 0.12, 10.25, -0.12), V(x + s * 0.12, 11.5, -0.12), 0.035, cream, 5));
      put(g, sphere(0.13, cream, 8, 6), x + s * 0.52, 11.62, -0.1);
      for (let k = 0; k < 3; k++) put(g, box(0.8 - k * 0.14, 0.07, 0.1, cream), x + s * 0.98, 10.5 + k * 0.2, -0.08);
    }
    put(g, box(0.34, 0.55, 0.2, cream), x, 10.0, -0.08);
  }
  yield;

  // ---- Below: barred openings on the street, and a window with side lights in every bay above ----
  for (let b = 0; b < bays; b++) {
    const cx = -W / 2 + (b + 0.5) * bay, door = b === 1;
    for (const k of [-1, 0, 1]) {
      const x = cx + k * 1.95, w = 1.12, isDoor = door && k === 0, h = isDoor ? 3.0 : 2.1, y = isDoor ? 1.5 : 1.95;
      put(g, box(w + 0.3, h + 0.2, 0.1, cream), x, y + 0.05, -0.02); put(g, box(w + 0.5, 0.26, 0.2, gold), x, y + h / 2 + 0.2, -0.04);
      put(g, box(w, h, 0.1, dark), x, y, -0.05);
      if (isDoor) { put(g, box(w - 0.1, 2.1, 0.06, M(0x8b9299, 0.6, 0.2)), x, 1.08, -0.1); continue; }
      panes.push({ x, y, z: -0.11, ry: Math.PI, w: w - 0.1, h: h - 0.12, lit: (b * 3 + k) % 2 === 0 });
      for (let i = -3; i <= 3; i++) g.add(rod(V(x + i * 0.16, y - h / 2 + 0.05, -0.17), V(x + i * 0.16, y + h / 2 - 0.05, -0.17), 0.014, iron, 4));
      for (const v of [-0.7, 0, 0.7]) g.add(rod(V(x - w / 2, y + v, -0.17), V(x + w / 2, y + v, -0.17), 0.015, iron, 4));
      put(g, box(w + 0.3, 0.1, 0.26, cream), x, y - h / 2 - 0.06, -0.08);
    }
    put(g, box(3.3, 0.24, 0.26, cream), cx, 6.42, -0.06); put(g, box(3.1, 0.12, 0.28, cream), cx, 4.52, -0.08);
    for (const [dx, w] of [[0, 1.3], [-1.16, 0.5], [1.16, 0.5]]) { put(g, box(w + 0.1, 1.8, 0.08, dark), cx + dx, 5.44, -0.02); panes.push({ x: cx + dx, y: 5.44, z: -0.08, ry: Math.PI, w, h: 1.66, lit: b !== 1 }); }
    for (const s of [-1, 1]) for (const dx of [0.78, 1.52]) { put(g, box(0.2, 1.8, 0.24, cream), cx + s * dx, 5.44, -0.06); put(g, cyl(0.15, 0.15, 0.06, gold, 10), cx + s * dx, 6.42, -0.21).rotation.x = Math.PI / 2; }
    yield;
  }

  // ---- The lower half behind, and its front toward the sea ----
  const H2 = 8.4, zB = D, B0 = F, rear = (o: THREE.Object3D, x: number, y: number, out: number, ry = 0) => put(g, o, x, y, zB + out, ry);
  put(g, box(W, H2, D - B0, pale), 0, H2 / 2, (B0 + D) / 2);
  put(g, box(W - 0.3, 0.1, D - B0 - 0.4, roofM), 0, H2 + 0.04, (B0 + D) / 2);
  for (const x of [-5, 5]) put(g, box(4.4, 0.9, 2.0, paleT), x, H2 + 0.45, (B0 + D) / 2 - 1);
  rear(box(W + 0.1, 0.4, 0.2, paleT), 0, 0.2, 0.04); rear(box(W + 0.08, 0.14, 0.2, paleT), 0, 3.5, 0.05);
  const rTop = (u: number) => H2 + 0.05 + 1.15 * Math.sqrt(Math.max(0, 1 - (u / (bay / 2 + 0.2)) ** 2));
  for (let b = 0; b < bays; b++) {
    const cx = -W / 2 + (b + 0.5) * bay, w = bay / 2 - 0.35, s = new THREE.Shape(); s.moveTo(-w, H2 - 0.3); for (let i = 0; i <= 14; i++) { const u = -w + (i / 14) * w * 2; s.lineTo(u, rTop(u)); } s.lineTo(w, H2 - 0.3); s.closePath();
    put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }), pale), cx, 0, zB - 0.36);
    for (let i = 0; i < 12; i++) { const u0 = -w + (i / 12) * w * 2, u1 = u0 + w / 6, y0 = rTop(u0), y1 = rTop(u1), c = rear(box(Math.hypot(u1 - u0, y1 - y0) + 0.04, 0.12, 0.55, paleT), cx + (u0 + u1) / 2, (y0 + y1) / 2 + 0.03, -0.18) as THREE.Mesh; c.rotation.z = Math.atan2(y1 - y0, u1 - u0); }
    // The wide window, small panes in dark iron, under a raised arch.
    const ww = 4.2, wy = 5.75, wh = 2.2;
    rear(box(ww + 0.3, wh + 0.26, 0.08, paleT), cx, wy, 0.03); rear(box(ww, wh, 0.08, dark), cx, wy, 0.05);
    for (let i = 0; i < 4; i++) panes.push({ x: cx - ww / 2 + (i + 0.5) * (ww / 4), y: wy, z: zB + 0.1, ry: 0, w: ww / 4 - 0.06, h: wh - 0.1, lit: (b + i) % 3 !== 0 });
    for (let i = 0; i <= 12; i++) g.add(rod(V(cx - ww / 2 + (i / 12) * ww, wy - wh / 2, zB + 0.13), V(cx - ww / 2 + (i / 12) * ww, wy + wh / 2, zB + 0.13), i % 3 ? 0.016 : 0.035, iron, 4));
    for (let i = 1; i < 5; i++) g.add(rod(V(cx - ww / 2, wy - wh / 2 + (i / 5) * wh, zB + 0.13), V(cx + ww / 2, wy - wh / 2 + (i / 5) * wh, zB + 0.13), 0.016, iron, 4));
    let prev: THREE.Vector3 | null = null;
    for (let i = 0; i <= 12; i++) { const a = Math.PI * (i / 12), p = V(cx - Math.cos(a) * (ww / 2 + 0.32), wy + wh / 2 - 0.25 + Math.sin(a) * 1.05, zB + 0.08); if (prev) g.add(rod(prev, p, 0.07, paleT, 5)); prev = p; }
    // Tiles in a chequered band under the sill.
    for (let i = 0; i < 14; i++) rear(box(ww / 14, 0.16, 0.05, i % 2 ? blue : paleT), cx - ww / 2 + (i + 0.5) * (ww / 14), wy - wh / 2 - 0.32, 0.03);
    rear(box(ww + 0.4, 0.1, 0.24, paleT), cx, wy - wh / 2 - 0.16, 0.08);
    // Ground floor: a wide barred opening in the middle bay, pairs of narrow ones beside it.
    for (const [dx, bw] of b === 1 ? [[0, 2.5]] : [[-1.1, 1.1], [1.1, 1.1]]) {
      rear(box(bw + 0.24, 2.0, 0.08, paleT), cx + dx, 1.75, 0.02); rear(box(bw, 1.8, 0.08, dark), cx + dx, 1.72, 0.05); rear(box(bw + 0.3, 0.1, 0.2, paleT), cx + dx, 0.78, 0.08);
      for (let i = 0; i <= Math.round(bw / 0.17); i++) { const x = cx + dx - bw / 2 + (i / Math.round(bw / 0.17)) * bw; g.add(rod(V(x, 0.85, zB + 0.13), V(x, 2.6, zB + 0.13), 0.013, iron, 4)); }
    }
    yield;
  }
  // Piers between the bays carry the round mosaics; at the ends, red bosses one above another.
  const disc = (x: number, y: number, r: number, k: number) => { const c = new THREE.CircleGeometry(r, 24), uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + k) / 2); rear(new THREE.Mesh(c, mosaicMat()), x, y, 0.15); rear(new THREE.Mesh(new THREE.TorusGeometry(r + 0.04, 0.07, 6, 24), paleT), x, y, 0.13); };
  for (let i = 0; i <= bays; i++) {
    const x = -W / 2 + i * bay, end = i === 0 || i === bays, px = end ? x - Math.sign(x) * 0.3 : x;
    rear(box(end ? 0.6 : 0.7, H2 + 0.7, 0.26, pale), px, (H2 + 0.7) / 2, 0); rear(box(0.86, 0.14, 0.5, paleT), px, H2 + 0.76, -0.05);
    if (end) for (let k = 0; k < 5; k++) { const c = rear(cyl(0.14, 0.14, 0.06, M(0xa5462f, 0.55), 12), px, 3.9 + k * 0.85, 0.15) as THREE.Mesh; c.rotation.x = Math.PI / 2; }
    else { disc(px, 6.0, 0.66, i - 1); for (const s of [-1, 1]) rear(box(0.09, 2.3, 0.08, paleT), px + s * 0.22, 7.9 - 0.3, 0.15); }
  }
  disc(0, 3.02, 0.36, 0);
  shadowed(g, true, true);
  const words = new THREE.Mesh(lg, letterMat());
  words.receiveShadow = true;
  g.add(words);
  return { group: g, panes };
}

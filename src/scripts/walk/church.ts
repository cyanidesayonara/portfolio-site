/*
  The hilltop church's front, roof and bell tower (hill.ts builds the nave's walls and sides).
  Everything is placed from the middle of the nave's front at ground level, the front facing -z.
  Plain stonework on purpose: no saints, no reliefs, no town name.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed } from './models';
import { slab } from './clutter';
import { arcade, tileRoof } from './landmarkHouses';

type P2 = [number, number];

/** The rose window's glass; game3d.ts lights it from inside after dark. */
export const CHURCH_GLASS = new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0 });
CHURCH_GLASS.userData.noFade = true;

/** Stained glass: rings of colored quarries in leading, darker toward the rim. */
function roseTexture() {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!, cols = ['#23488f', '#8e2a35', '#2f7a8c', '#c98a2b', '#3d5fa8', '#6a3f86'];
  g.fillStyle = '#10131c'; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2);
  const rings: [number, number, number][] = [[20, 62, 12], [62, 118, 24], [118, 176, 24], [176, 250, 36]];
  rings.forEach(([r0, r1, n], k) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      g.beginPath(); g.arc(0, 0, r1, a0, a1); g.arc(0, 0, r0, a1, a0, true); g.closePath();
      g.fillStyle = cols[(i * (k + 1) + k * 2) % cols.length]; g.fill();
      g.strokeStyle = '#10131c'; g.lineWidth = 4; g.stroke();
    }
  });
  g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fillStyle = '#e0b04a'; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Points of an arch outline: up one side, round the top, down the other. */
function arch(r: number, spring: number, n = 20): P2[] {
  const p: P2[] = [[-r, 0]];
  for (let i = 0; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; p.push([Math.cos(a) * r, spring + Math.sin(a) * r]); }
  p.push([r, 0]);
  return p;
}

/** A flat arched band between radii r0 and r1, `d` deep behind z 0. */
function archBand(r0: number, r1: number, spring: number, d: number, m: THREE.Material) {
  return new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([...arch(r1, spring), ...arch(r0, spring).reverse()].map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }), m);
}

export interface ChurchSizes {
  /** Nave: half its width, its depth, and the height of its walls. */
  halfW: number; depth: number; wallH: number;
  /** Tower: its middle and size, and the top of its square shaft. */
  tx: number; tz: number; tw: number; td: number; shaftH: number;
}

export function* makeChurch(S: ChurchSizes, iron: THREE.Material, lamp: THREE.Material) {
  const g = new THREE.Group();
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const ochre = M(0xd2a66a, 0.92), trim = M(0xe8dfc8, 0.86), pale = M(0xf2ebe0, 0.84), stone = M(0xdfd3ba, 0.9), shade = M(0xb9ab90, 0.92), tile = M(0xb2563a, 0.9), wood = M(0x4a3120, 0.75), stud = M(0x2a2a2c, 0.5, 0.6);
  const H = S.wallH, W = S.halfW;

  yield;
  // ---- Roof and gable ----
  const rise = 3.4;
  put(tileRoof(S.depth + 0.3, W * 2 + 0.7, rise + 0.2, tile, true), 0, H + 0.42, S.depth / 2 + 0.25).rotation.y = Math.PI / 2;
  put(new THREE.Mesh(slab([[-W, 0], [W, 0], [0, rise]], 0.5, 0), ochre), 0, H + 0.4, 0.2);
  const e = W + 0.3, dy = rise + 0.35, len = Math.hypot(e, dy);
  for (const s of [-1, 1]) for (const [h, d, up] of [[0.34, 0.75, 0], [0.16, 1.0, 0.24]] as const) {
    const b = put(box(len + 0.1, h, d, trim), s * e / 2, H + 0.45 + dy / 2 + up, 0.1);
    b.rotation.z = -s * Math.atan2(dy, e);
  }
  put(box(W * 2 + 0.5, 0.5, 0.7, trim), 0, H + 0.15, 0); put(box(W * 2 + 0.7, 0.16, 0.95, pale), 0, H + 0.46, 0);
  for (let x = -W + 0.4; x < W; x += 0.62) if (x < S.tx - S.tw / 2) put(box(0.22, 0.26, 0.26, trim), x, H - 0.2, -0.28);
  // An oculus in the gable, and the cross on its peak.
  const oc = put(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.13, 8, 28), pale), 0, H + 1.7, -0.08); oc.scale.z = 0.8;
  put(cyl(0.6, 0.6, 0.06, M(0x26303f, 0.25, 0.1), 24), 0, H + 1.7, -0.06).rotation.x = Math.PI / 2;
  put(box(0.7, 0.5, 0.7, trim), 0, H + rise + 1.0, 0.1);
  put(box(0.2, 1.7, 0.2, trim), 0, H + rise + 2.0, 0.1); put(box(1.0, 0.2, 0.2, trim), 0, H + rise + 2.2, 0.1);

  yield;
  // ---- The front: plinth, pilasters with bases and capitals, a string course ----
  const left = S.tx - S.tw / 2;
  put(box(W - 2.9, 1.1, 0.16, shade), -(W + 2.9) / 2, 0.55, -0.08); put(box(left - 2.9, 1.1, 0.16, shade), (left + 2.9) / 2, 0.55, -0.08);
  for (const x of [-W + 0.35, -4.1, 4.1]) {
    put(box(0.8, H, 0.26, trim), x, H / 2, -0.13);
    put(box(1.05, 1.3, 0.42, shade), x, 0.65, -0.2); put(box(0.98, 0.16, 0.36, trim), x, 1.38, -0.17);
    for (const [y, w] of [[H - 0.95, 0.94], [H - 0.7, 1.05], [H - 0.42, 1.18]] as const) put(box(w, 0.2, w * 0.36, pale), x, y, -0.17);
  }
  put(box(W + left, 0.26, 0.34, trim), (left - W) / 2, 6.95, -0.12); put(box(W + left, 0.1, 0.46, pale), (left - W) / 2, 7.13, -0.15);

  yield;
  // ---- The doorway: three stepped arches on columns ----
  const spring = 3.2;
  [[1.55, 1.95, 0.22], [1.93, 2.35, 0.42], [2.33, 2.8, 0.62]].forEach(([r0, r1, d], k) => put(archBand(r0, r1, spring, d, k === 1 ? trim : pale), 0, 0.18, -d));
  for (const s of [-1, 1]) for (const [x, z] of [[1.95, -0.44], [2.36, -0.64]] as const) {
    put(cyl(0.13, 0.14, spring - 0.6, pale, 12), s * x, 0.18 + spring / 2, z); put(cyl(0.21, 0.14, 0.3, trim, 12), s * x, 0.03 + spring, z);
    put(box(0.44, 0.12, 0.44, pale), s * x, 0.22 + spring, z); put(cyl(0.18, 0.22, 0.24, trim, 12), s * x, 0.3, z);
  }
  // Voussoir joints in the outer arch, a keystone, and a little gabled hood.
  for (let i = 1; i < 14; i++) { const a = (i / 14) * Math.PI, j = put(box(0.45, 0.03, 0.02, shade), Math.cos(a) * 2.565, 0.18 + spring + Math.sin(a) * 2.565, -0.625); j.rotation.z = a; }
  put(new THREE.Mesh(slab([[-0.2, 0], [0.2, 0], [0.3, 0.72], [-0.3, 0.72]], 0.84, 0), trim), 0, spring + 2.42, -0.34);
  put(new THREE.Mesh(slab(arch(1.56, spring), 0.1, 0), wood), 0, 0.18, -0.06);
  put(box(3.1, 0.2, 0.2, trim), 0, 0.18 + spring, -0.12); // the bar under the arch's fan
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; g.add(rod(new THREE.Vector3(0, spring + 0.28, -0.13), new THREE.Vector3(Math.cos(a) * 1.5, spring + 0.18 + Math.sin(a) * 1.5, -0.13), 0.035, stud, 5)); }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) put(new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), stud), s * (0.2 + i * 0.38), 0.5 + j * 0.42, -0.12);
    for (const y of [0.75, 2.75]) put(box(1.3, 0.09, 0.03, stud), s * 0.8, y, -0.13);
    const ring = put(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 16), stud), s * 0.24, 1.55, -0.17); ring.rotation.x = 0.15;
  }
  put(box(0.05, spring, 0.06, stud), 0, 0.18 + spring / 2, -0.13);
  put(box(5.6, 0.18, 1.0, pale), 0, 0.09, -0.5);

  yield;
  // ---- The rose window: stone tracery over stained glass ----
  CHURCH_GLASS.map ??= roseTexture(); CHURCH_GLASS.emissiveMap = CHURCH_GLASS.map;
  const ry = 10.2, R = 1.75;
  const glass = put(new THREE.Mesh(new THREE.CircleGeometry(R, 48).rotateY(Math.PI), CHURCH_GLASS), 0, ry, -0.05);
  glass.userData.baked = true;
  const tr = new THREE.Shape().absarc(0, 0, R + 0.02, 0, Math.PI * 2);
  const hole = (x: number, y: number, r: number) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); tr.holes.push(p); };
  hole(0, 0, 0.3);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, at = (r: number, b: number) => new THREE.Vector2(Math.cos(a + b) * r, Math.sin(a + b) * r);
    hole(Math.cos(a) * 1.46, Math.sin(a) * 1.46, 0.26);
    tr.holes.push(new THREE.Path([at(0.46, -0.13), at(1.12, -0.2), at(1.17, 0), at(1.12, 0.2), at(0.46, 0.13)]));
  }
  put(new THREE.Mesh(new THREE.ExtrudeGeometry(tr, { depth: 0.12, bevelEnabled: false, curveSegments: 14 }), pale), 0, ry, -0.2);
  for (const [r, t, z] of [[R + 0.1, 0.17, -0.16], [R + 0.38, 0.12, -0.1]] as const) put(new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 48), t > 0.15 ? pale : trim), 0, ry, z);

  yield;
  // ---- The tower ----
  const { tx, tz, tw, td, shaftH: TH } = S, f = tz - td / 2;
  put(box(tw, TH, td, stone), tx, TH / 2, tz);
  put(box(tw + 0.24, 1.6, td + 0.24, shade), tx, 0.8, tz); put(box(tw + 0.3, 0.14, td + 0.3, trim), tx, 1.66, tz);
  for (const y of [7.1, 13.4]) { put(box(tw + 0.24, 0.24, td + 0.24, trim), tx, y, tz); put(box(tw + 0.38, 0.1, td + 0.38, pale), tx, y + 0.16, tz); }
  put(box(tw + 0.5, 0.3, td + 0.5, trim), tx, TH, tz); put(box(tw + 0.8, 0.16, td + 0.8, pale), tx, TH + 0.22, tz);
  // Corner stones, long and short, and coursing between them.
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 28; i++) {
    const y = 2.0 + i * 0.6;
    if (y > TH - 0.4) break;
    put(box(i % 2 ? 0.6 : 0.95, 0.54, i % 2 ? 0.95 : 0.6, trim), tx + x * (tw / 2 - (i % 2 ? 0.26 : 0.435)), y, tz + z * (td / 2 - (i % 2 ? 0.435 : 0.26)));
  }
  for (let y = 2.3; y < TH - 0.4; y += 0.6) put(box(tw + 0.02, 0.03, td + 0.02, shade), tx, y, tz);
  // Slit windows up the stairs, and a small door at the foot.
  for (const y of [4.4, 10.2]) { put(box(0.95, 2.0, 0.1, pale), tx, y, f - 0.03); put(box(0.42, 1.5, 0.1, M(0x1d2433, 0.6)), tx, y, f - 0.06); put(box(1.15, 0.14, 0.26, pale), tx, y - 1.05, f - 0.1); }
  // The clock.
  const cy = 16;
  put(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.13, 8, 40), pale), tx, cy, f - 0.06);
  put(cyl(1.14, 1.14, 0.12, M(0xf4efe4, 0.7), 40), tx, cy, f - 0.03).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, t = put(box(0.05, i % 3 ? 0.14 : 0.26, 0.02, stud), tx + Math.sin(a) * 0.93, cy + Math.cos(a) * 0.93, f - 0.1); t.rotation.z = -a; }
  for (const [l, w, a] of [[0.55, 0.09, 0.95], [0.82, 0.06, -0.6]] as const) { const h = put(box(w, l, 0.03, stud), tx + Math.sin(a) * l * 0.4, cy + Math.cos(a) * l * 0.4, f - 0.12); h.rotation.z = -a; }
  put(cyl(0.07, 0.07, 0.06, stud, 10), tx, cy, f - 0.12).rotation.x = Math.PI / 2;

  // The belfry: eight arches round a bell, lit from below at night.
  const by = TH + 0.3, bh = 5.2, ir = Math.min(tw, td) / 2 - 0.05, side = 2 * ir * Math.tan(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), v = a + Math.PI / 8;
    const w = put(arcade(side, bh, 1, 0.34, stone), tx + s * (ir - 0.17), by, tz + c * (ir - 0.17)); w.rotation.y = a;
    const rail = put(box(side - 0.4, 0.95, 0.16, trim), tx + s * (ir - 0.2), by + 0.47, tz + c * (ir - 0.2)); rail.rotation.y = a;
    const sill = put(box(side - 0.3, 0.1, 0.3, pale), tx + s * (ir - 0.2), by + 0.98, tz + c * (ir - 0.2)); sill.rotation.y = a;
    const p = put(cyl(0.2, 0.22, bh, trim, 8), tx + Math.sin(v) * (ir / Math.cos(Math.PI / 8) - 0.1), by + bh / 2, tz + Math.cos(v) * (ir / Math.cos(Math.PI / 8) - 0.1)); p.rotation.y = v;
  }
  const oct = (r: number, h: number, y: number, m: THREE.Material, r1 = r) => { const o = put(new THREE.Mesh(new THREE.CylinderGeometry(r1, r, h, 8), m), tx, y, tz); o.rotation.y = Math.PI / 8; return o; };
  oct(ir + 0.35, 0.24, by + bh + 0.1, trim); oct(ir + 0.6, 0.16, by + bh + 0.3, pale);
  const bronze = M(0x7a6238, 0.35, 0.75);
  put(new THREE.Mesh(new THREE.LatheGeometry(([[0.02, 1.25], [0.32, 1.2], [0.42, 0.95], [0.48, 0.5], [0.66, 0.12], [0.78, 0]] as P2[]).map(([x, y]) => new THREE.Vector2(x, y)), 24), bronze), tx, by + 2.1, tz);
  put(cyl(0.1, 0.1, 0.24, stud, 8), tx, by + 2.1, tz); put(box(0.22, 0.26, ir * 1.9, wood), tx, by + 3.5, tz);
  put(cyl(0.45, 0.6, 0.3, lamp, 12), tx, by + 1.1, tz).userData.dynamic = true;
  put(cyl(1.7, 1.7, 0.1, lamp, 16), tx, by + bh - 0.06, tz).userData.dynamic = true;
  // The terrace over it, railed, then the lantern and the ribbed, tiled cupola.
  const ty = by + bh + 0.38, rr = ir + 0.3;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + Math.PI / 24; put(cyl(0.05, 0.08, 0.7, pale, 6), tx + Math.sin(a) * rr, ty + 0.35, tz + Math.cos(a) * rr); }
  const top = put(new THREE.Mesh(new THREE.TorusGeometry(rr, 0.1, 6, 32), trim), tx, ty + 0.72, tz); top.rotation.x = Math.PI / 2;
  oct(1.6, 2.2, ty + 1.1, stone, 1.5); oct(1.85, 0.2, ty + 2.25, trim);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, o = put(box(0.5, 1.2, 0.08, M(0x1d2433, 0.6)), tx + Math.sin(a) * 1.43, ty + 1.25, tz + Math.cos(a) * 1.43); o.rotation.y = a; }
  put(new THREE.Mesh(new THREE.SphereGeometry(1.7, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0xa33c2e, 0.5, 0.1)), tx, ty + 2.33, tz);
  for (let i = 0; i < 8; i++) { const r = put(new THREE.Mesh(new THREE.TorusGeometry(1.71, 0.06, 6, 14, Math.PI / 2), trim), tx, ty + 2.33, tz); r.rotation.y = (i / 8) * Math.PI * 2 + Math.PI / 8; }
  put(cyl(0.16, 0.24, 0.4, trim, 8), tx, ty + 4.15, tz);
  put(box(0.09, 1.4, 0.09, iron), tx, ty + 5.0, tz); put(box(0.8, 0.09, 0.09, iron), tx, ty + 5.3, tz);
  shadowed(g, true, true);
  return g;
}

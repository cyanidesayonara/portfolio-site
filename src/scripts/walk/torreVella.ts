/*
  Torre Vella on Dalt de la Vila, after photos: the old lords' house beside the church, in ochre
  render lined out as blocks with white trim. A long wing with a battlemented parapet and triple
  lancet windows, a taller tower house at one end under deep eaves, a gabled roof behind, and a low
  garden wall with railings in front. Built around the middle of its lot's front at z 0, facing -z;
  returns its window panes (canalParts.ts `Pane`).
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed } from './models';
import { makeShrub } from './foliage';
import { wallUV } from './brickwork';
import { put } from './civicKit';
import type { Pane } from './canalParts';
import { paintTexture } from './textures';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

let render: THREE.MeshStandardMaterial | undefined;
/** Ochre render scored with the joints of make-believe blocks; one repeat is 2.4 m by 1.6 m. */
function ochre() {
  if (!render) {
    const t = paintTexture((g, w, h) => {
      g.fillStyle = '#d6a05a'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) {
        g.fillStyle = `rgba(${(x + y * 3) % 2 ? '255,225,170' : '150,95,35'},0.07)`;
        g.fillRect((x + (y % 2) / 2) * (w / 2), y * (h / 4), w / 2, h / 4);
        g.fillStyle = 'rgba(140,92,40,0.55)';
        g.fillRect((x + (y % 2) / 2) * (w / 2), y * (h / 4), 2, h / 4);
        g.fillRect(0, y * (h / 4), w, 2);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    render = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 });
  }
  return render;
}

export function* makeTorreVella(W: number, D: number, iron: THREE.Material) {
  const g = new THREE.Group(), panes: Pane[] = [];
  const wall = ochre(), white = M(0xeee5d2, 0.9), side = M(0xe9dcc0, 0.92), tile = M(0xa85a3c, 0.9), wood = M(0x4a3526, 0.8), dark = M(0x2a2e33, 0.4, 0.2), low = M(0xcf9152, 0.92), red = M(0x9c2f2f, 0.8);
  const F = 1.8, TW = 5, FL = 3.1, H = 7.5, TH = 11.4;
  /** Meters from the front's left end, as you face it. */
  const X = (u: number) => W / 2 - u;
  const block = (u0: number, u1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material) => {
    const b = put(g, box(u1 - u0, y1 - y0, z1 - z0, m), X((u0 + u1) / 2), (y0 + y1) / 2, (z0 + z1) / 2);
    if (m === wall) { b.geometry = b.geometry.clone(); wallUV(b, 2.4); const uv = b.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 1.5); }
    return b;
  };
  // ---- The wing, its plain side, the tower house and the gabled roof behind ----
  block(0.35, W - TW, 0, H, F, F + 5, wall);
  block(0, 0.4, 0, H + 0.1, F - 0.05, D, side);
  block(0.4, W, 0, H - 0.3, F + 5, D, side);
  block(W - TW, W, 0, TH, F - 0.03, F + 6.5, wall);
  for (const u of [W - TW, W - 0.35]) block(u, u + 0.35, FL, TH, F - 0.08, F + 0.2, white);
  // String courses at the first floor and under the parapet, and white corners.
  block(0, W, FL - 0.1, FL + 0.12, F - 0.1, F + 0.1, white);
  block(0, W, H - 0.55, H - 0.35, F - 0.12, F + 0.1, white);
  // Battlements, each merlon with a stepped white cap.
  for (let u = 0.45; u < W - TW - 0.4; u += 0.95) {
    block(u, u + 0.55, H, H + 0.55, F, F + 0.35, wall);
    block(u - 0.06, u + 0.61, H + 0.55, H + 0.67, F - 0.05, F + 0.4, white);
    block(u + 0.12, u + 0.43, H + 0.67, H + 0.79, F, F + 0.35, white);
  }
  block(0.35, W - TW, H - 0.04, H + 0.06, F - 0.06, F + 0.4, white);
  yield;
  const hip = (w: number, d: number, h: number, ridge: number) => {
    const [a, b, r] = [w / 2, d / 2, ridge / 2], P = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-r, h, 0], [r, h, 0]];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([4, 5, 1, 4, 1, 0, 5, 2, 1, 5, 4, 3, 5, 3, 2, 4, 0, 3].flatMap((i) => P[i]), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(36).fill(0), 2));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, tile);
  };
  put(g, hip(TW + 1.4, 7.9, 1.2, 1.2), X(W - TW / 2), TH + 0.16, F + 3.2);
  block(W - TW - 0.7, W + 0.7, TH, TH + 0.16, F - 0.75, F + 7.15, wood);
  put(g, hip(W - TW + 0.4, D - F - 4.9, 1.9, W - TW - 0.6), X((W - TW) / 2), H - 0.3, (F + 5 + D) / 2);
  yield;
  // ---- Windows: a white surround, a dark sash, balusters under the tall ones ----
  const sash = (u: number, y: number, w: number, h: number, z = F, lit = false) => {
    put(g, box(w + 0.44, h + 0.5, 0.12, white), X(u), y + 0.03, z - 0.03);
    panes.push({ x: X(u), y, z: z - 0.1, ry: Math.PI, w, h, lit });
    put(g, box(0.05, h, 0.05, dark), X(u), y, z - 0.11);
  };
  const tall = (u: number, z: number, lit: boolean) => {
    sash(u, 5.1, 1.0, 1.6, z, lit);
    put(g, box(1.44, 0.72, 0.14, white), X(u), 3.85, z - 0.03); put(g, box(1.2, 0.5, 0.02, dark), X(u), 3.87, z - 0.105);
    for (let k = -3; k <= 3; k++) put(g, cyl(0.045, 0.06, 0.5, white, 7), X(u) + k * 0.17, 3.87, z - 0.13);
    put(g, box(1.5, 0.08, 0.24, white), X(u), 4.16, z - 0.08);
  };
  const lancets = (u: number, y: number, n: number, h: number, z: number) => {
    const w = n * 0.42 + 0.44;
    put(g, box(w, h + 0.75, 0.14, white), X(u), y + h / 2 + 0.1, z - 0.03);
    for (let i = 0; i < n; i++) {
      const x = X(u) + (i - (n - 1) / 2) * 0.42;
      panes.push({ x, y: y + h / 2 - 0.12, z: z - 0.115, ry: Math.PI, w: 0.3, h: h - 0.24, lit: false });
      const top = put(g, cyl(0.15, 0.15, 0.03, dark, 14), x, y + h - 0.22, z - 0.1); top.rotation.x = Math.PI / 2;
      for (const s of [-0.09, 0, 0.09]) { const o = put(g, cyl(0.055, 0.055, 0.03, dark, 8), x + s, y + h + (s ? 0.02 : 0.1), z - 0.1); o.rotation.x = Math.PI / 2; }
      if (i) put(g, cyl(0.035, 0.035, h - 0.25, white, 7), x - 0.21, y + h / 2 - 0.1, z - 0.15);
    }
    put(g, box(w + 0.1, 0.1, 0.22, white), X(u), y - 0.2, z - 0.08);
  };
  tall(1.55, F, true); lancets(4.0, 3.85, 3, 2.3, F); lancets(7.5, 3.85, 3, 2.3, F);
  const shield = new THREE.Shape(); shield.moveTo(-0.26, 0.3); shield.lineTo(0.26, 0.3); shield.lineTo(0.26, -0.05); shield.quadraticCurveTo(0.24, -0.28, 0, -0.38); shield.quadraticCurveTo(-0.24, -0.28, -0.26, -0.05); shield.closePath();
  put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(shield, { depth: 0.06, bevelEnabled: false }), red), X(5.75), 5.5, F - 0.07);
  const tz = F - 0.03, tu = W - TW / 2;
  tall(tu, tz, false); lancets(tu, 8.0, 1, 1.35, tz); sash(tu, 10.4, 0.6, 0.6, tz);
  yield;
  // ---- Ground floor: a small barred window and two arched doors in white surrounds ----
  sash(1.55, 1.75, 0.8, 1.0);
  for (let k = -2; k <= 2; k++) g.add(rod(V(X(1.55) + k * 0.16, 1.2, F - 0.18), V(X(1.55) + k * 0.16, 2.3, F - 0.18), 0.012, iron, 4));
  const arch = (w: number, h: number) => { const s = new THREE.Shape(), r = w * 0.75; s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h - r); s.quadraticCurveTo(w * 0.95, h, 0, h); s.quadraticCurveTo(-w * 0.95, h, -w, h - r); s.closePath(); return s; };
  for (const u of [4.0, 7.5]) for (const [w, h, z, m] of [[0.95, 2.55, 0.1, white], [0.66, 2.2, 0.13, wood]] as const) put(g, new THREE.Mesh(new THREE.ExtrudeGeometry(arch(w, h), { depth: 0.12, bevelEnabled: false, curveSegments: 8 }), m), X(u), 0, F - z);
  sash(tu, 1.75, 0.7, 0.9, tz);
  // The side toward the slope: two rows of plain windows.
  for (const z of [F + 2.4, F + 6, F + 9.6]) for (const y of [1.8, 5.2]) {
    put(g, box(0.1, 1.7, 1.2, white), W / 2 + 0.02, y, z);
    panes.push({ x: W / 2 + 0.08, y, z, ry: Math.PI / 2, w: 0.85, h: 1.35, lit: y > 5 && z > 8 });
  }
  yield;
  // ---- The garden wall, its railing and clipped shrubs ----
  block(0, W, 0, 0.72, 0, 0.22, low); block(0, W, 0.72, 0.8, -0.03, 0.25, white);
  block(0, 0.22, 0, 0.72, 0.2, F, low);
  for (const y of [0.98, 1.62]) g.add(rod(V(X(0.1), y, 0.11), V(X(W - 0.1), y, 0.11), 0.017, iron, 5));
  for (let u = 0.12; u < W; u += 0.2) g.add(rod(V(X(u), 0.8, 0.11), V(X(u), 1.72, 0.11), 0.01, iron, 4));
  shadowed(g, true, true);
  for (const [i, u] of [0.8, 2.5, 5.6, 9.1, 10.6, 13].entries()) put(g, makeShrub(150 + i, 0.34, 0.75, 'cypress'), X(u), 0.8, 0.95, i);
  return { group: g, panes };
}

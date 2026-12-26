/*
  The Museu at the foot of Dalt de la Vila, after photos of the town's museum: a quarter drum of cream
  stone panels on the street corner, with narrow slots for windows, a glazed gallery behind columns at
  the top, and a dark glass entrance under a canopy that comes to a point over the corner, looking in
  on the finds. A few stories shorter than the real one. Built around the middle of the drum's circle
  with the corner toward -z; returns its window panes (canalParts.ts `Pane`).
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import type { Pane } from './canalParts';
import { limb } from './dimoni';
import { paintTexture } from './textures';
import { CANOPY_TIP } from './museumGeom';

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

let cladding: THREE.MeshStandardMaterial | undefined;
/** Cream stone panels in level courses; one repeat is 2.4 m by 1.8 m. */
function panels() {
  if (!cladding) {
    const t = paintTexture((g, w, h) => {
      const tone = ['#e6ddc9', '#e1d7c1', '#eae2d0', '#ddd3bd'];
      for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) {
        g.fillStyle = tone[(x * 3 + y * 5 + 8) % 4];
        g.fillRect((x + (y % 2) / 2) * (w / 2), y * (h / 4), w / 2, h / 4);
        g.fillStyle = '#c3b8a1';
        g.fillRect((x + (y % 2) / 2) * (w / 2), y * (h / 4), 2, h / 4);
        g.fillRect((x + (y % 2) / 2) * (w / 2), y * (h / 4), w / 2, 2);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    cladding = new THREE.MeshStandardMaterial({ map: t, roughness: 0.86 });
  }
  return cladding;
}

let lettering: THREE.MeshStandardMaterial | undefined;
/** The museum's name in blue on the canopy's edge. */
function nameBoard() {
  if (!lettering) lettering = new THREE.MeshStandardMaterial({ roughness: 0.6, map: paintTexture((g, w, h) => {
    g.fillStyle = '#4b4440'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f6fc0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${h * 0.62}px 'Inter Variable', 'Inter', system-ui, sans-serif`;
    g.fillText('MUSEU DE BADALONA', w / 2, h / 2, w * 0.92);
  }, 1024, 90) });
  return lettering;
}

export function* makeMuseum(R: number, lamp: THREE.Material, iron: THREE.Material) {
  const g = new THREE.Group(), panes: Pane[] = [];
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const stone = panels(), pale = M(0xefe8d8, 0.86), slot = M(0x20262c, 0.35, 0.2), frame = M(0xb9b4a8, 0.5, 0.4), fascia = M(0x4b4440, 0.6), dark = M(0x2a2f36, 0.45, 0.3);
  const clay = M(0xb8693f, 0.85), plinth = M(0xd9cdb2, 0.88), red = M(0x9c3b2a, 0.85), floor = M(0xbdb094, 0.92), warm = lamp as THREE.MeshStandardMaterial;
  const zF = -R, PHI = Math.PI / 4;
  const G = 3.5, ROWS = 5, PITCH = 1.95, WALL = G + 0.5 + ROWS * PITCH, TOP = WALL + 2.7, OPEN = PHI * 0.72;
  const zBack = zF + 4.6;
  /** Put something on the arc at angle `a`, `out` meters proud of it, facing outward. */
  const on = <T extends THREE.Object3D>(o: T, a: number, y: number, out = 0) => put(o, Math.sin(a) * (R + out), y, -Math.cos(a) * (R + out), Math.PI - a);
  /** A wedge of the drum between two angles, `r` out from the middle, extruded from y0 to y1. */
  const drum = (a0: number, a1: number, y0: number, y1: number, r = R, mat: THREE.Material = stone) => {
    const s = new THREE.Shape(), n = 20;
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
    s.lineTo(0, 0); s.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2), mat);
    m.position.y = y0;
    // Lay the panels along the curve, not across it.
    m.updateMatrix(); m.geometry.applyMatrix4(m.matrix); m.position.set(0, 0, 0);
    const p = m.geometry.attributes.position, q = m.geometry.attributes.normal, uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x, z);
      if (Math.abs(q.getY(i)) > 0.5) { uv.setXY(i, x / 2.4, z / 1.8); continue; }
      const curve = d > r * 0.99 && (q.getX(i) * x + q.getZ(i) * z) / d > 0.5;
      uv.setXY(i, (curve ? Math.atan2(x, -z) * r : d) / 2.4, y / 1.8);
      if (curve) q.setXYZ(i, x / d, 0, z / d); // Smooth the curve's facets.
    }
    g.add(m);
    return m;
  };

  yield;
  // ---- The drum: closed walls over the entrance, level courses, slots in pairs ----
  drum(-PHI, PHI, G, WALL);
  drum(-PHI, PHI, 0, G, -zBack / Math.cos(PHI) - 0.05, plinth);
  for (const k of [-1, 1]) drum(k < 0 ? -PHI : OPEN, k < 0 ? -OPEN : PHI, WALL, TOP);
  drum(-OPEN, OPEN, WALL, TOP, R - 3.2, pale);
  for (let i = 0; i < ROWS; i++) {
    const y = G + 1.25 + i * PITCH;
    for (const [k, f] of [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].entries()) {
      const a = f * PHI;
      for (const d of [0, 0.42]) { on(box(1.0, 0.26, 0.1, frame), a, y + d, 0.0); on(box(0.92, 0.18, 0.12, slot), a, y + d, 0.01); }
      if ((k * 3 + i * 5) % 7 < 2) panes.push({ x: Math.sin(a) * (R + 0.075), y: y, z: -Math.cos(a) * (R + 0.075), ry: Math.PI - a, w: 0.9, h: 0.16, lit: true });
    }
    // The flat side toward the hill's lower terrace.
    for (const t of [3, 6.4, 9.6]) for (const d of [0, 0.42]) put(box(1.0, 0.18, 0.12, slot), -Math.SQRT1_2 * t, y + d, -Math.SQRT1_2 * t, PHI);
    yield;
  }

  // ---- The top floor: a glazed gallery set back behind columns, under a thin roof ----
  const bays = 6, gR = R - 0.9;
  drum(-OPEN, OPEN, WALL, WALL + 0.06, R - 0.05, pale);
  for (let i = 0; i < bays; i++) {
    const a = -OPEN + ((i + 0.5) / bays) * OPEN * 2, w = 2 * gR * Math.sin(OPEN / bays);
    const x = Math.sin(a) * gR, z = -Math.cos(a) * gR;
    panes.push({ x, y: (WALL + TOP) / 2 - 0.05, z, ry: Math.PI - a, w: w - 0.06, h: TOP - WALL - 0.3, lit: i % 3 !== 1 });
    for (const u of [-0.25, 0.25]) put(box(0.05, TOP - WALL - 0.2, 0.06, frame), x + Math.cos(a) * u * w, (WALL + TOP) / 2, z + Math.sin(a) * u * w, Math.PI - a);
    put(box(w, 0.05, 0.06, frame), x, WALL + 1.75, z, Math.PI - a);
  }
  for (let i = 0; i <= bays; i++) on(box(0.26, TOP - WALL, 0.42, pale), -OPEN + (i / bays) * OPEN * 2, (WALL + TOP) / 2, -0.3);
  drum(-PHI, PHI, TOP, TOP + 0.32, R + 0.12, pale);
  put(box(3.4, 1.1, 2.6, plinth), 0, TOP + 0.85, -4.6);
  yield;

  // ---- The entrance: a dark glass front under a pointed canopy, looking in on the finds ----
  const n = 9, glass = new THREE.MeshStandardMaterial({ color: 0x9fb4b4, roughness: 0.08, transparent: true, opacity: 0.26, depthWrite: false });
  const lights: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = -PHI + ((i + 0.5) / n) * PHI * 2, w = 2 * R * Math.sin(PHI / n), door = i === (n - 1) / 2;
    on(box(w + 0.05, 0.14, 0.3, dark), a, 0.07, -0.12);
    if (!door) {
      const [p, q] = [a - PHI / n, a + PHI / n].map((k) => [Math.sin(k) * (R - 0.1), -Math.cos(k) * (R - 0.1)]);
      lights.push(p[0], 0.12, p[1], p[0], 2.72, p[1], q[0], 2.72, q[1], p[0], 0.12, p[1], q[0], 2.72, q[1], q[0], 0.12, q[1]);
    }
    else for (const k of [-1, 1]) { const leaf = on(box(0.06, 2.3, 0.8, dark), a + (k * w * 0.46) / R, 1.25, -0.55); leaf.rotation.y += k * 0.12; }
    on(box(w + 0.05, 0.08, 0.1, dark), a, 2.7, -0.1);
  }
  for (let i = 0; i <= n; i++) on(box(0.12, 2.8, 0.16, dark), -PHI + (i / n) * PHI * 2, 1.4, -0.08);
  // All the lights as one mesh.
  const lit = new THREE.BufferGeometry(); lit.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3)); lit.computeVertexNormals();
  g.add(new THREE.Mesh(lit, glass));
  // The canopy: two straight edges from the drum's flanks to a point over the corner, on one post.
  const A = 0.6, tip = -CANOPY_TIP, ex = Math.sin(A) * R, ez = -Math.cos(A) * R, s = new THREE.Shape();
  s.moveTo(-ex, -ez); s.lineTo(0, -tip); s.lineTo(ex, -ez); s.lineTo(0, R - 0.6); s.closePath();
  put(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false }).rotateX(-Math.PI / 2), fascia), 0, 2.85, 0);
  const el = Math.hypot(ex, ez - tip), turn = Math.atan2(ez - tip, ex);
  for (const k of [-1, 1]) put(new THREE.Mesh(new THREE.PlaneGeometry(el * 0.8, 0.66), nameBoard()), k * (ex / 2 + 0.02), 3.2, (ez + tip) / 2 - 0.03, Math.PI + k * -turn);
  // A plain band carries its line round the rest of the drum.
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) on(box(1.0, 0.7, 0.2, fascia), k * (A + (i + 0.5) * ((PHI - A) / 3)), 3.2, 0.02);
  put(cyl(0.09, 0.09, 2.85, M(0x2f6fc0, 0.5, 0.2), 12), 0, 1.425, tip + 0.7);
  put(box(2.4, 0.03, 0.12, warm), 0, 2.835, zF - 0.9);
  yield;
  // Inside: a pale floor, a warm back wall, amphorae, a fluted column and a carved head on plinths.
  drum(-PHI, PHI, 0.01, 0.06, R - 0.12, floor); put(box(-zBack * 2 + 0.6, G, 0.06, pale), 0, G / 2, zBack - 0.04);
  for (const k of [-1, 1]) on(box(0.2, G, 5, plinth), k * (PHI - 0.012), G / 2, -2.55);
  for (const x of [-4, 0, 3.6]) { put(box(1.6, 0.04, 0.12, warm), x, 2.74, zF + 3.2); }
  const zs = zF + 2.9, a = -3.4, b = 3.4;
  put(box(1.9, 0.7, 0.8, red), a, 0.4, zs); put(box(1.7, 0.7, 0.8, red), b, 0.4, zs - 0.7);
  for (const [dx, h] of [[-0.55, 1.15], [0.02, 1.4], [0.58, 1.0]] as const) put(makeAmphora(h, clay, iron), a + dx, 0.75, zs + dx * 0.2);
  const zb = zs - 0.7;
  put(cyl(0.17, 0.19, 0.95, pale, 14), b - 0.4, 1.22, zb); for (let i = 0; i < 12; i++) { const q = (i / 12) * Math.PI * 2; put(cyl(0.02, 0.022, 0.93, plinth, 5), b - 0.4 + Math.cos(q) * 0.178, 1.22, zb + Math.sin(q) * 0.178); }
  put(cyl(0.24, 0.18, 0.1, pale, 14), b - 0.4, 1.74, zb); put(box(0.34, 0.5, 0.34, pale), b + 0.4, 1.0, zb);
  const head = put(sphere(0.15, pale, 16, 12), b + 0.4, 1.58, zb); head.scale.set(0.85, 1.15, 0.95); put(cyl(0.07, 0.1, 0.2, pale, 10), b + 0.4, 1.36, zb); for (let i = 0; i < 9; i++) { const q = (i / 9) * Math.PI * 2; put(sphere(0.05, plinth, 7, 5), b + 0.4 + Math.cos(q) * 0.11, 1.69, zb + Math.sin(q) * 0.12); }
  put(box(0.03, 0.2, 0.05, pale), b + 0.4, 1.57, zb - 0.15).scale.y = 0.4;
  yield;
  // On the back wall past the doorway: a mosaic panel of tiles.
  const mc = [M(0x3a5f8a, 0.6), M(0xe9dfc8, 0.6), M(0xa8482f, 0.6), M(0xcf9f43, 0.6)];
  for (let i = 0; i < 14; i++) for (let k = 0; k < 14; k++) { const u = i - 6.5, v = k - 6.5, q = Math.hypot(u, v), e = Math.max(Math.abs(u), Math.abs(v)) > 6; put(box(0.1, 0.1, 0.02, mc[e ? 0 : q < 1.8 ? 3 : q < 3.4 ? 1 : q < 4.8 ? ((Math.atan2(v, u) * 8) / Math.PI + 16) % 2 < 1 ? 2 : 0 : 1]), u * 0.112, 1.75 + v * 0.112, zBack - 0.08); }
  shadowed(g, true, true);
  g.traverse((o) => { if ((o as THREE.Mesh).material === glass) o.castShadow = false; });
  return { group: g, panes };
}

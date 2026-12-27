/*
  Plaça de la Vila's own buildings and furniture (vilaGeom.ts has the places), after walking videos:
  the bank's barred ground floor, the round-cornered sausage bar on the corner of Carrer del Mar, the
  white modern block on its arcade, the brick-red hall across the road, and the tall posts, black
  benches, drums and square bollards. The fronts are drawn for `emitStreetFront` (carrerMar.ts) out
  of boxes and instanced windows; the rest is one group, baked with the square. The bar, the hall
  and every shop here have made-up names.
*/
import * as THREE from 'three';
import type { FrontTools, LooseBoard } from './carrerMar';
import { bakeStatic } from './bake';
import { put } from './civicKit';
import { M, box, cyl, makeBench, rod, shadowed, sphere } from './models';
import { ARCADE_OUT, ARCADE_PILLAR, BAR_RAIL, MASTS, MAST_H, MAST_R, SAUSAGE_BAR, VILA_BENCHES, VILA_BINS, VILA_BOLLARDS, VILA_SIGNAL } from './vilaGeom';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const IRON = 0x23262b;

/** A tall window behind a grille, in a frame of stone. */
function barredWindow(T: FrontTools, s: number, w: number) {
  const { put: box, glass, trim } = T;
  box(s - w / 2 - 0.2, s + w / 2 + 0.2, 1.05, 1.27, 0, 0.32, trim);
  box(s - w / 2 - 0.2, s + w / 2 + 0.2, 3.62, 3.86, 0, 0.3, trim);
  glass(s, 2.45, w / 1.1, 1.18, 0.02);
  const n = Math.max(3, Math.round(w / 0.24));
  for (let i = 0; i <= n; i++) { const x = s - w / 2 + (w * i) / n; box(x - 0.018, x + 0.018, 1.27, 3.62, 0.14, 0.18, IRON); }
  for (const y of [1.6, 2.45, 3.3]) box(s - w / 2, s + w / 2, y - 0.025, y + 0.025, 0.13, 0.19, IRON);
}

export function emitVilaGround(kind: 'bank' | 'bar' | 'hall' | 'modern', T: FrontTools) {
  const { put: box, glass, bay, a0, a1, h, trim, color } = T, W = a1 - a0;
  if (kind === 'bank') {
    // Pale blocks of stone on a gray plinth, flat piers between the windows, the door in the middle of the long side.
    const n = Math.max(1, Math.round((W - 0.6) / 3)), p = (W - 0.6) / n, door = W > 10 ? n - 2 : -1;
    box(a0 - 0.02, a1 + 0.02, 0, 0.85, 0, 0.2, 0xa39c8e);
    for (let i = 0; i <= n; i++) {
      const s = a0 + 0.3 + p * i;
      box(s - 0.32, s + 0.32, 0.85, 3.95, 0, 0.13, color);
      box(s - 0.24, s + 0.24, 4.35, h - 0.5, 0, 0.1, trim);
    }
    box(a0, a1, 3.95, 4.38, 0, 0.36, trim);
    for (let i = 0; i < n; i++) {
      const s = a0 + 0.3 + p * (i + 0.5);
      if (i !== door) { barredWindow(T, s, 1.35); continue; }
      box(s - 1.05, s - 0.72, 0, 3.3, 0, 0.36, trim);
      box(s + 0.72, s + 1.05, 0, 3.3, 0, 0.36, trim);
      box(s - 1.2, s + 1.2, 3.3, 3.62, 0, 0.48, trim);
      box(s - 0.8, s + 0.8, 3.62, 3.9, 0, 0.42, color);
      box(s - 0.72, s + 0.72, 0.1, 3.3, 0.2, 0.22, 0x2e4a3c);
      box(s - 0.02, s + 0.02, 0.1, 3.3, 0.22, 0.24, 0x1d3027);
      for (const e of [-0.36, 0.36]) for (const y of [0.4, 1.35, 2.3]) box(s + e - 0.24, s + e + 0.24, y, y + 0.75, 0.22, 0.25, 0x3a5b4a);
      box(s - 0.95, s + 0.95, 0, 0.12, 0.2, 0.7, 0xb8b1a2);
    }
  } else if (kind === 'bar') {
    // White plaster over a gray granite foot; the frame, canopy and drum are in `buildVila`.
    const c = (SAUSAGE_BAR.x0 + 0.8 + SAUSAGE_BAR.x1 - 2.4) / 2, w = 3.9;
    for (const [s0, s1] of [[SAUSAGE_BAR.x0, c - w / 2], [c + w / 2, a1]]) {
      box(s0, s1, 0, 1, 0, 0.22, 0x6d6664);
      box(s0, s1, 1, 3, 0, 0.14, 0xf3efe6);
    }
    box(c - w / 2, c + w / 2, 2.62, 3, 0, 0.12, 0xf3efe6);
    bay('shop', c, w / 0.82, 'bar');
    for (let i = 0; i <= 5; i++) { const s = c - w / 2 + (w * i) / 5; box(s - 0.045, s + 0.045, 0, 2.62, 0.04, 0.12, 0x6b3f22); }
    box(c - w / 2, c + w / 2, 0.98, 1.06, 0.04, 0.3, 0x6b3f22);
    // The bazaar next door.
    const b0 = a0 + 0.15, b1 = SAUSAGE_BAR.x0 - 0.15;
    box(b0, b1, 2.8, 3.95, 0, 0.2, 0xc3202b);
    for (const [s0, s1] of [[b0, b0 + 0.25], [b1 - 0.25, b1]]) box(s0, s1, 0, 2.8, 0, 0.16, 0xd9d6d0);
    bay('shop', (b0 + b1) / 2, (b1 - b0 - 0.5) / 0.82, 'pets');
  } else if (kind === 'hall') {
    // One color from foot to eaves: a pair of timber doors under a round arch, and a framed bill beside them.
    const s = a0 + W * 0.6, dark = 0x5a3622;
    box(a0, a1, 0, 0.5, 0, 0.07, trim);
    box(s - 0.95, s + 0.95, 0, 2.35, 0, 0.1, trim);
    box(s - 0.78, s + 0.78, 0.04, 2.2, 0.1, 0.13, dark);
    for (const e of [-0.39, 0.39]) { box(s + e - 0.3, s + e + 0.3, 1.2, 2.1, 0.13, 0.15, 0x2a2724); box(s + e - 0.3, s + e + 0.3, 0.2, 1.05, 0.13, 0.16, 0x74492e); }
    box(s - 0.02, s + 0.02, 0.04, 2.2, 0.13, 0.17, 0x2f1d13);
    for (let i = 0; i < 6; i++) { // The arch over them, in steps too fine to see from the square.
      const y = 2.2 + i * 0.14, half = 0.78 * Math.sqrt(1 - (i / 6) ** 2);
      box(s - half - 0.16, s + half + 0.16, y, y + 0.14, 0, 0.1, trim); box(s - half, s + half, y, y + 0.14, 0.1, 0.13, i % 2 ? dark : 0x74492e);
    }
    const q = a0 + 0.72;
    box(q - 0.5, q + 0.5, 1.05, 2.5, 0.02, 0.1, 0xb23a34);
    box(q - 0.42, q + 0.42, 1.13, 2.42, 0.1, 0.12, 0xe8e0cc);
    box(q - 0.34, q + 0.34, 1.9, 2.3, 0.12, 0.13, 0x33539a);
    box(q - 0.34, q + 0.34, 1.25, 1.75, 0.12, 0.13, 0xd9a13a);
    glass(a1 - 0.45, 2.1, 0.4, 0.5);
  }
}

/** The white block: a dark ground floor behind pillars, and three floors of tall windows, slatted balconies and shaded loggias over it. */
export function emitVilaModern(T: FrontTools) {
  const { put: box, glass, bay, post, a0, a1, h, floors } = T, O = ARCADE_OUT, white = 0xf4f2ec, shade = 0xd9d6cd, G = 3.65;
  const n = Math.round((a1 - a0) / ARCADE_PILLAR.step), p = (a1 - a0) / n;
  box(a0, a1, 0, G, 0, 0.03, 0x2b2c30);
  box(a0, a1, G, h + 0.55, 0, O, white);
  box(a0, a1, h + 0.55, h + 0.68, -0.1, O + 0.12, shade);
  for (let i = 0; i <= n; i++) {
    const s = Math.min(a1 - 0.25, Math.max(a0 + 0.25, a0 + p * i));
    box(s - 0.15, s + 0.15, 0, G, ARCADE_PILLAR.out - 0.15, ARCADE_PILLAR.out + 0.15, 0xe6e3da);
    post(s, ARCADE_PILLAR.out, ARCADE_PILLAR.half, G);
  }
  const trades = ['books', 'hair', undefined, 'bar', 'bar', 'clothes'] as const;
  for (let i = 0; i < n; i++) {
    const s = a0 + p * (i + 0.5), t = trades[i % trades.length];
    bay(t ? 'shop' : 'closed', s, (p - 0.6) / 0.82, t, 0.02);
    box(s - p / 2 + 0.1, s + p / 2 - 0.1, 2.85, 3.3, 0.03, 0.1, i % 2 ? 0x3a2f2a : 0x232428);
  }
  for (let fl = 0; fl < floors; fl++) {
    const lo = 4.2 + fl * 3.05;
    box(a0, a1, lo - 0.14, lo - 0.02, O, O + 0.05, shade);
    for (let i = 0; i < n; i++) {
      const s = a0 + p * (i + 0.5), k = (i + fl) % 3;
      if (k === 2) {
        // A loggia: a dark opening with an iron rail across it.
        box(s - 1.2, s + 1.2, lo + 0.05, lo + 2.35, O, O + 0.02, 0x3b3d40);
        glass(s + 0.45, lo + 1.1, 0.8, 0.95, O - 0.02);
        for (let q = 0; q <= 10; q++) box(s - 1.2 + q * 0.24 - 0.012, s - 1.2 + q * 0.24 + 0.012, lo + 0.05, lo + 0.95, O + 0.06, O + 0.09, IRON);
        box(s - 1.22, s + 1.22, lo + 0.93, lo + 0.98, O + 0.05, O + 0.1, IRON);
        if (fl === 1) box(s - 1.2, s + 1.2, lo + 1.5, lo + 2.35, O + 0.04, O + 0.12, 0x5f7a52);
        continue;
      }
      // Two tall windows in one white frame, with a blind half down behind some of them.
      box(s - 1.28, s + 1.28, lo + 2.32, lo + 2.42, O, O + 0.12, shade);
      for (const e of [-0.6, 0.6]) glass(s + e, lo + 1.2, 1.0, 1.1, O + 0.02);
      for (const e of [-1.2, 0, 1.2]) box(s + e - 0.05, s + e + 0.05, lo + 0.1, lo + 2.32, O, O + 0.11, white);
      box(s - 1.2, s + 1.2, lo + 1.72, lo + 1.78, O, O + 0.1, white);
      if (k === 1 && fl) box(s - 1.15, s + 1.15, lo + 1.45, lo + 2.32, O + 0.06, O + 0.1, 0xb0483c);
      // The balcony's front is four white slats.
      box(s - 1.5, s + 1.5, lo - 0.02, lo + 0.12, O, O + 0.8, white);
      for (let q = 0; q < 4; q++) box(s - 1.5, s + 1.5, lo + 0.27 + q * 0.21, lo + 0.39 + q * 0.21, O + 0.74, O + 0.79, white);
      for (const e of [-1.5, 1.44]) for (let q = 0; q < 4; q++) box(s + e, s + e + 0.05, lo + 0.27 + q * 0.21, lo + 0.39 + q * 0.21, O, O + 0.76, shade);
    }
  }
}

const DRUM = { x: SAUSAGE_BAR.x1 - 0.75, z: SAUSAGE_BAR.z - 0.75, r: 1.75, y0: 3, y1: 4.25 };
/** The bar's boards, the arcade café's and the bazaar's, for `makeMarSigns`. */
export function vilaBoards(squareX: number): LooseBoard[] {
  const arc = 1.95;
  return [
    { text: 'FRANKFURTS', board: '#1c1b1c', ink: '#e3cf6a', font: 'square', geo: new THREE.PlaneGeometry(6, 1.02), x: (SAUSAGE_BAR.x0 + SAUSAGE_BAR.x1 - 2.6) / 2, y: 3.56, z: SAUSAGE_BAR.z + 0.605 },
    { text: 'Cal Salsitxó', board: '#4a3228', ink: '#e9c98f', font: 'serif', geo: new THREE.CylinderGeometry(DRUM.r + 0.012, DRUM.r + 0.012, 0.66, 18, 1, true, Math.PI / 4 - arc / 2, arc), x: DRUM.x, y: 3.63, z: DRUM.z },
    { text: 'Basar Tot a Mitges', board: '#f4f1ea', ink: '#c3202b', geo: new THREE.PlaneGeometry(4.4, 0.8), x: (SAUSAGE_BAR.x0 - 20) / 2, y: 3.38, z: SAUSAGE_BAR.z + 0.215 },
    { text: 'Cafè Mitja Llum', board: '#2b2c30', ink: '#f0dfb4', font: 'serif', geo: new THREE.PlaneGeometry(3.4, 0.62), x: squareX + ARCADE_OUT + 0.03, y: 3.62, z: 128.8, ry: Math.PI / 2 },
  ];
}
/** Where the bills go round the posts, for `makeMarSigns`. */
export const vilaBills = MASTS.map(([x, z]) => [x, z, MAST_R + 0.014] as const);

export interface VilaCtx {
  groundY: number;
  lampGlass: THREE.Material;
  addBox: (b: { x0: number; x1: number; z0: number; z1: number; top: number; kind: string }) => void;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
}

/** A tall gray tube with a pair of floodlights on a short crossbar. */
function makeMast(lampGlass: THREE.Material, turn: number) {
  const g = new THREE.Group(), gray = M(0x6f7475, 0.8, 0.15), dark = M(0x3a3f44, 0.5, 0.4);
  put(g, cyl(MAST_R * 0.8, MAST_R, MAST_H, gray, 14), 0, MAST_H / 2, 0);
  put(g, cyl(MAST_R + 0.1, MAST_R + 0.13, 0.1, gray, 14), 0, 0.05, 0);
  const top = new THREE.Group();
  top.position.y = MAST_H - 0.25; top.rotation.y = turn;
  put(top, box(1.5, 0.07, 0.07, dark), 0, 0, 0);
  for (const e of [-0.6, 0.6]) {
    const head = put(top, box(0.46, 0.34, 0.16, dark), e, 0.02, 0.16); head.rotation.x = 0.7;
    const pane = put(top, box(0.38, 0.26, 0.03, lampGlass), e, -0.04, 0.235); pane.rotation.x = 0.7;
  }
  g.add(top);
  return g;
}

export function buildVila(root: THREE.Object3D, ctx: VilaCtx): void {
  const { groundY: Y, addBox, addCircle } = ctx, all = new THREE.Group(), clear = new THREE.Group();
  all.name = 'placaDeLaVila';
  all.position.y = clear.position.y = Y;

  // ---- The sausage bar's curved frame, sloping canopy and round corner ----
  // Merged on its own first, about a point on the square: it straddles the district's edge at z 101.
  const bar = new THREE.Group(), about = V((SAUSAGE_BAR.x0 + SAUSAGE_BAR.x1) / 2, 0, SAUSAGE_BAR.z + 3);
  let g = new THREE.Group();
  g.position.copy(about).negate();
  bar.add(g);
  const B = SAUSAGE_BAR, z = B.z + 0.17, brown = M(0x6b3a24, 0.6), black = M(0x1c1b1c, 0.55), cx = (B.x0 + 0.8 + B.x1 - 2.4) / 2;
  // The frame bows: narrow at the head, widest at the shoulders, drawn in again toward the foot.
  const half = [[2.25, 0], [2.3, 0.7], [2.75, 1.5], [2.82, 2.2], [2.5, 2.72], [1.6, 2.86], [0, 2.9]];
  const outline = [...half.map(([x, y]) => V(cx - x, y, z)), ...half.slice(0, -1).reverse().map(([x, y]) => V(cx + x, y, z))];
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline, false, 'catmullrom', 0.4), 44, 0.075, 6), brown));
  const cw = B.x1 - 0.9 - B.x0, cc = B.x0 + cw / 2;
  put(g, box(cw, 1.1, 0.58, black), cc, 3.55, B.z + 0.3);
  for (const y of [3.0, 4.12]) put(g, box(cw + 0.1, 0.1, 0.68, brown), cc, y, B.z + 0.33);
  put(g, cyl(DRUM.r, DRUM.r, DRUM.y1 - DRUM.y0, M(0x4a3228, 0.6), 28), DRUM.x, (DRUM.y0 + DRUM.y1) / 2, DRUM.z);
  for (const y of [DRUM.y0, DRUM.y1]) put(g, cyl(DRUM.r + 0.06, DRUM.r + 0.06, 0.1, brown, 28), DRUM.x, y, DRUM.z);
  put(g, cyl(1.27, 1.27, 2, M(0xf3efe6, 0.85), 24), DRUM.x, 2, DRUM.z);
  put(g, cyl(1.33, 1.33, 1, M(0x6d6664, 0.7), 24), DRUM.x, 0.5, DRUM.z);
  addCircle(DRUM.x, DRUM.z, 1.33, Y + 4.2, 'pillar', false, false);
  // A menu in its frame on the round corner, and the red lamps either side of it.
  const menu = put(g, box(0.62, 0.9, 0.06, brown), DRUM.x + 0.9, 1.95, DRUM.z + 0.9); menu.rotation.y = Math.PI / 4;
  const sheet = put(g, box(0.48, 0.76, 0.02, M(0x26272b, 0.5)), DRUM.x + 0.925, 1.95, DRUM.z + 0.925); sheet.rotation.y = Math.PI / 4;
  for (const a of [0.2, 1.37]) put(g, box(0.14, 0.2, 0.14, M(0xc3202b, 0.5)), DRUM.x + Math.sin(a) * 1.3, 2.6, DRUM.z + Math.cos(a) * 1.3);
  // Low glass in front, on steel posts.
  const R = BAR_RAIL, steel = M(0xaab0b4, 0.35, 0.6), pane = M(0x98c8d8, 0.14, 0.2, { transparent: true, opacity: 0.34 }), n = 3, w = (R.x1 - R.x0) / n;
  for (let i = 0; i <= n; i++) put(g, box(0.05, 1.02, 0.05, steel), R.x0 + w * i, 0.51, R.z);
  g.add(rod(V(R.x0, 1.03, R.z), V(R.x1, 1.03, R.z), 0.025, steel, 6));
  // One sheet: the posts hide where the panes would meet.
  put(clear, box(R.x1 - R.x0, 0.82, 0.02, pane), (R.x0 + R.x1) / 2, 0.53, R.z);
  addBox({ x0: R.x0, x1: R.x1, z0: R.z - 0.05, z1: R.z + 0.05, top: Y + 1.05, kind: 'rail' });

  shadowed(bar);
  bakeStatic(bar, 0, false);
  bar.position.copy(about);
  all.add(bar);

  // ---- Posts, benches, drums ----
  g = new THREE.Group();
  all.add(g);
  for (const [i, [x, mz]] of MASTS.entries()) {
    const m = makeMast(ctx.lampGlass, x < 0 ? 0.5 + i * 0.3 : -0.6 - i * 0.2);
    m.position.set(x, 0, mz); g.add(m);
    addCircle(x, mz, MAST_R, Y + MAST_H, 'lamp', true, true);
  }
  for (const b of VILA_BENCHES) {
    const o = makeBench(0x2c2723); o.position.set(b.x, 0, b.z); o.rotation.y = b.facing === '+x' ? Math.PI / 2 : -Math.PI / 2; g.add(o);
    addBox({ x0: b.x - 0.5, x1: b.x + 0.5, z0: b.z - 0.9, z1: b.z + 0.9, top: Y + 0.5, kind: 'bench' });
  }
  const drum = M(0x24262a, 0.55, 0.3);
  for (const [x, bz] of VILA_BINS) {
    put(g, cyl(0.27, 0.25, 0.86, drum, 14), x, 0.45, bz); put(g, cyl(0.285, 0.285, 0.06, drum, 14), x, 0.88, bz); put(g, cyl(0.2, 0.2, 0.02, M(0x0c0d0f, 0.9), 12), x, 0.905, bz);
    addCircle(x, bz, 0.29, Y + 0.92, 'bin', true, false);
  }

  // ---- The road's square posts, with their pale sloping caps, and its traffic light ----
  const post = M(0x2e3236, 0.6, 0.3), cap = M(0xb9bcbc, 0.6);
  for (const [x, bz] of VILA_BOLLARDS) {
    put(g, box(0.19, 0.84, 0.19, post), x, 0.42, bz);
    put(g, box(0.195, 0.05, 0.21, cap), x, 0.86, bz).rotation.x = bz < 158 ? 0.22 : -0.22;
    addCircle(x, bz, 0.13, Y + 0.88, 'bollard', true, true);
  }
  const [sx, sz] = VILA_SIGNAL;
  put(g, cyl(0.06, 0.07, 3.3, post, 10), sx, 1.65, sz);
  for (const [y, s] of [[3.0, 1], [1.75, 0.7]]) {
    put(g, box(0.26 * s, 0.84 * s, 0.24 * s, post), sx - 0.2, y, sz);
    [0xd63a2e, 0x4a3b1c, 0x1d4030].forEach((c, i) => put(g, sphere(0.085 * s, M(c, 0.4), 10, 6), sx - 0.2 - 0.1 * s, y + (0.26 - i * 0.26) * s, sz));
  }
  addCircle(sx, sz, 0.09, Y + 3.3, 'pole', true, true);

  shadowed(g);
  root.add(all, clear);
}

/*
  Carrer de Francesc Layret's own fronts and furniture (layretGeom.ts has the places), after walking
  videos: the dark red glass block, the stone office block with its blank wall, the yellow house with
  the wood-fronted shop on its round corner, the brown stone building with round-topped openings, the
  florist beside a blue-tiled archway, the hanging lamps, green posts, bus stop, kiosk and rainbow
  zebra. The fronts are drawn for `emitStreetFront` (carrerMar.ts); the rest is one group, baked with
  the square. Every shop here has a made-up name.
*/
import * as THREE from 'three';
import type { FrontTools, LooseBoard } from './carrerMar';
import { avenueAsphalt, roadLines } from './avenue';
import { put, type GroundFn } from './civicKit';
import { makeShrub } from './foliage';
import { M, box, cyl, rod, shadowed } from './models';
import { roadRibbon } from './pompeuFabra';
import { makeCar } from './vehicles';
import { FLEET, carBox } from './carModels';
import {
  BUS_POST, FLORIST_POTS, GREEN_POSTS, LAYRET, LAYRET_ASPHALT, LAYRET_KIOSK, LAYRET_LAMPS, LAYRET_LAMP_ARM, LAYRET_LAMP_H, LAYRET_LANES,
  LAYRET_SIGNALS, LAYRET_SIGNS, LAYRET_VAN, LAYRET_Z, LAYRET_ZEBRA, RAINBOW, WOOD_CORNER, LAYRET_WIDE,
} from './layretGeom';

export type LayretKind = 'glass' | 'office' | 'wood' | 'arches' | 'florist' | 'tiles';
export const isLayret = (k: string | undefined): k is LayretKind => !!k && ['glass', 'office', 'wood', 'arches', 'florist', 'tiles'].includes(k);
/** These draw the whole front, not only its ground floor. */
export const isWhole = (k: LayretKind) => k === 'glass' || k === 'office' || k === 'arches';

/** A round top over an opening, in steps too fine to see from the street: rows of boxes from `y` up. */
function roundTop(T: FrontTools, s: number, y: number, half: number, frame: number, out: number, stone: number, fill: number) {
  const rows = (R: number, o0: number, o1: number, c: number) => {
    const n = 16, dy = R / n;
    for (let i = 0; i < n; i++) { const w = R * Math.sqrt(1 - ((i + 0.5) / n) ** 2); T.put(s - w, s + w, y + i * dy, y + (i + 1) * dy, o0, o1, c); }
  };
  rows(half + frame, 0, out, stone); rows(half, out, out + 0.02, fill);
}

export function emitLayret(kind: LayretKind, T: FrontTools) {
  const { put: b, glass, bay, a0, a1, h, floors, color, trim } = T, W = a1 - a0, mid = (a0 + a1) / 2;
  if (kind === 'glass') {
    // Dark red steel and glass between brown stone piers, with a band of stone at each floor.
    const red = 0x7e2a26, stone = 0x8d6852, n = 4, p = (W - 1.4) / n;
    b(a0, a1, 0, h, 0, 0.04, 0x4a2622);
    for (const [s0, s1] of [[a0, a0 + 0.7], [a1 - 0.7, a1]]) b(s0, s1, 0, h + 0.5, 0, 0.36, stone);
    b(a0 + 0.7, a1 - 0.7, 2.95, 3.95, 0, 0.3, 0x24436f);
    b(a0 + 0.7, a1 - 0.7, 2.82, 2.95, 0, 0.34, 0xb23a33);
    for (let i = 0; i <= n; i++) { const s = a0 + 0.7 + p * i; b(s - 0.06, s + 0.06, 0, h - 0.2, 0, 0.2, red); }
    for (let i = 0; i < n; i++) {
      const s = a0 + 0.7 + p * (i + 0.5);
      glass(s, 1.45, (p - 0.14) / 1.1, 1.3); b(s - p / 2, s + p / 2, 0, 0.14, 0, 0.18, red);
      for (let fl = 0; fl < floors; fl++) {
        const y = 4.2 + fl * 3.05;
        glass(s, y + 1.55, (p - 0.14) / 1.1, 1.05);
        b(s - p / 2, s + p / 2, y + 2.6, y + 2.68, 0, 0.16, red); b(s - p / 2, s + p / 2, y + 1.0, y + 1.06, 0, 0.14, red);
      }
    }
    for (let fl = 0; fl < floors; fl++) b(a0 + 0.7, a1 - 0.7, 4.0 + fl * 3.05, 4.62 + fl * 3.05, 0, 0.26, stone);
    b(a0, a1, h - 0.3, h + 0.5, 0, 0.4, stone);
  } else if (kind === 'office') {
    // Slabs of pale brown stone: a blank wall by the lane, a deep recess with the doors, and strips of window over it.
    const joint = 0xa78668, r0 = a0 + 0.7, r1 = a0 + 4.6, dark = 0x33271f;
    b(a0, a1, 0, h + 0.6, 0, 0.1, color);
    for (let y = 1.02; y < h; y += 1.02) b(a0, a1, y - 0.014, y + 0.014, 0.1, 0.108, joint);
    for (let s = a0 + 1.35; s < a1 - 0.2; s += 1.35) b(s - 0.014, s + 0.014, 0, h + 0.6, 0.1, 0.108, joint);
    b(a0, a1, 0, 0.5, 0, 0.16, 0x8f7258);
    // Piers stand out either side of the recess, so what is between them lies back.
    for (const [s0, s1] of [[a0, r0], [r1, r1 + 0.5]]) b(s0, s1, 0, h + 0.6, 0.1, 0.62, trim);
    b(a0, r1 + 0.5, 6.6, 7.4, 0.1, 0.62, trim);
    b(r0, r1, 0, 6.6, 0.1, 0.12, dark);
    for (const e of [-0.62, 0.62]) {
      const s = (r0 + r1) / 2 + e;
      b(s - 0.58, s + 0.58, 0.12, 2.75, 0.12, 0.16, 0x5b3a26);
      b(s + (e < 0 ? 0.4 : -0.46), s + (e < 0 ? 0.46 : -0.4), 1.0, 1.35, 0.16, 0.22, 0xb59a5c);
    }
    b(r0, r1, 0, 0.12, 0.12, 0.6, 0xb9a78f);
    b(r0, r1, 2.85, 3.1, 0.12, 0.5, trim);
    glass((r0 + r1) / 2, 4.8, (r1 - r0 - 0.4) / 1.1, 1.5, 0.14);
    for (let i = 1; i < 4; i++) { const s = r0 + ((r1 - r0) * i) / 4; b(s - 0.05, s + 0.05, 3.1, 6.6, 0.12, 0.24, 0x5b3a26); }
    for (let fl = 1; fl < floors; fl++) {
      const y = 4.2 + fl * 3.05 + 1.6;
      if (y < 7.6) continue;
      for (const s of [r0 + 0.95, r1 - 0.95]) { b(s - 0.72, s + 0.72, y - 1.02, y + 1.02, 0.1, 0.14, dark); glass(s, y, 1.2, 0.95, 0.15); }
      b(r1 + 1.6, a1 - 0.6, y - 0.3, y + 0.42, 0.1, 0.12, dark);
      glass((r1 + 1 + a1) / 2, y + 0.06, (a1 - r1 - 2.3) / 1.1, 0.32, 0.13);
    }
    b(a0, a1, h + 0.6, h + 0.78, -0.1, 0.7, trim);
  } else if (kind === 'arches') {
    // Two tall storeys of dark openings between square piers, and a row of round-topped ones above them.
    const n = Math.max(2, Math.round(W / 1.95)), p = W / n, dark = 0x3a2a22, top = 4.2 + floors * 3.05;
    b(a0, a1, 0, h + 0.5, 0, 0.05, color);
    for (let i = 0; i <= n; i++) {
      const s = Math.min(a1 - 0.24, Math.max(a0 + 0.24, a0 + p * i));
      b(s - 0.24, s + 0.24, 0, top - 2.4, 0, 0.5, color);
      b(s - 0.28, s + 0.28, 0, 0.6, 0, 0.56, trim);
    }
    for (let i = 0; i < n; i++) {
      const s = a0 + p * (i + 0.5), w = p / 2 - 0.24;
      b(s - w, s + w, 0, 6.2, 0.05, 0.08, dark);
      glass(s, 4.75, (w * 2 - 0.2) / 1.1, 1.1, 0.09);
      if (i % 2) for (let q = 0; q < 16; q++) b(s - w + 0.08, s + w - 0.08, 0.1 + q * 0.19, 0.24 + q * 0.19, 0.08, 0.14, 0x7a5a44);
      else { glass(s, 1.6, (w * 2 - 0.2) / 1.1, 1.35, 0.09); b(s - w, s + w, 1.02, 1.1, 0.08, 0.2, 0x5b3a26); }
      b(s - w, s + w, 3.25, 3.6, 0.05, 0.42, color);
      const y = 7.15;
      b(s - w - 0.02, s + w + 0.02, y, top - 1.5, 0.05, 0.3, trim); b(s - w + 0.16, s + w - 0.16, y + 0.12, top - 1.5, 0.3, 0.32, dark);
      glass(s, (y + top - 1.5) / 2, (w * 2 - 0.42) / 1.1, (top - 1.7 - y) / 2, 0.33);
      roundTop(T, s, top - 1.5, w - 0.16, 0.18, 0.3, trim, dark);
    }
    b(a0, a1, 6.2, 7.05, 0, 0.56, color); b(a0, a1, 7.05, 7.16, 0, 0.66, trim);
    b(a0, a1, h - 0.1, h + 0.5, 0, 0.5, trim);
  } else if (kind === 'wood') {
    // Old brown wood from the pavement to the first floor, crowded windows, and a board with big pale letters (`layretBoards`).
    const wood = 0x3d2a1e, light = 0x5a4030, s0 = Math.max(a0, WOOD_CORNER.x), n = 3, p = (a1 - s0 - 0.3) / n;
    b(a0 + 0.3, a1 - 0.05, 2.75, 4.0, 0, 0.3, wood);
    b(a0 + 0.3, a1, 4.0, 4.14, 0, 0.46, light); b(a0 + 0.3, a1, 2.68, 2.78, 0, 0.36, light);
    for (let i = 0; i <= n; i++) { const s = s0 + 0.15 + p * i; b(s - 0.13, s + 0.13, 0, 2.7, 0, 0.26, wood); b(s - 0.05, s + 0.05, 0.6, 2.6, 0.26, 0.3, light); }
    b(s0, a1, 0, 0.55, 0, 0.24, wood);
    for (let i = 0; i < n; i++) {
      const s = s0 + 0.15 + p * (i + 0.5);
      if (i === 1) { bay('door', s, p - 0.2, undefined, 0.08); continue; }
      bay('shop', s, (p - 0.2) / 0.82, 'hardware', 0.02);
    }
  } else if (kind === 'florist') {
    // The flower shop, and beside it a round archway in blue tiles with its shutter down.
    const d = a1 - 1.35, blue = 0x2b5796, stone = 0x9a958a, s1 = d - 1.3;
    b(a0 + 0.06, a1 - 0.06, 0, 4.0, 0, 0.1, stone);
    b(a0 + 0.2, s1, 2.8, 3.9, 0.1, 0.16, 0xb9b3a4);
    bay('shop', (a0 + s1) / 2 + 0.05, (s1 - a0 - 0.5) / 0.82, 'flowers', 0.06);
    b(d - 1.05, d + 1.05, 0, 2.3, 0.1, 0.17, blue); roundTop(T, d, 2.3, 0.8, 0.25, 0.17, blue, 0x20242a);
    b(d - 0.8, d + 0.8, 0.02, 2.3, 0.17, 0.19, 0x20242a);
    for (let i = 0; i < 13; i++) b(d - 0.8, d + 0.8, 0.08 + i * 0.17, 0.2 + i * 0.17, 0.19, 0.205, 0x59616a);
    for (let y = 0.23; y < 2.3; y += 0.23) for (const e of [-1, 1]) b(d + e * 0.925 - 0.12, d + e * 0.925 + 0.12, y - 0.012, y + 0.012, 0.17, 0.176, 0x9db7d8);
  } else {
    // Dark brown tiles with pale joints, and a purple shutter.
    const dark = 0x3a2c2c, joint = 0x5b4a4a, d = a0 + 1.45, violet = 0x6f4a8c;
    b(a0, a1, 0, 4.0, 0, 0.12, dark);
    for (let y = 0.6; y < 4; y += 0.6) b(a0, a1, y - 0.01, y + 0.01, 0.12, 0.126, joint);
    for (let s = a0 + 0.55; s < a1; s += 0.55) b(s - 0.01, s + 0.01, 0, 4, 0.12, 0.126, joint);
    b(d - 1.2, d + 1.2, 0, 3.1, 0.12, 0.2, 0x8b6aa8);
    for (let i = 0; i < 17; i++) b(d - 1.05, d + 1.05, 0.1 + i * 0.165, 0.225 + i * 0.165, 0.2, 0.23, violet);
    // Along a wide front, shop windows in violet frames past the shutter.
    const n = Math.floor((a1 - d - 1.6) / 3);
    for (let i = 0; i < n; i++) {
      const s = d + 1.6 + ((a1 - d - 1.6) * (i + 0.5)) / n;
      b(s - 1.2, s + 1.2, 0.55, 2.95, 0.12, 0.2, 0x8b6aa8);
      T.glass(s, 1.75, 2.0, 1.02, 0.21);
    }
    b(mid - W / 2, mid + W / 2, 4.0, 4.15, 0, 0.3, trim);
  }
}

/** A sheet whose words run up it, as on the banners that hang from the lamps. */
const upright = (w: number, tall: number) => new THREE.PlaneGeometry(tall, w).rotateZ(Math.PI / 2);
const SIGN_ROWS = [['Platja', '#f1efe8', '#2b2d31'], ['Estació', '#f1efe8', '#2b2d31'], ['Port de Badalona', '#f1efe8', '#2b2d31'], ['Dalt de la Vila', '#7a4a2a', '#f7f2e6'], ['Pl. Pompeu Fabra', '#f1efe8', '#2b2d31']] as const;
/** Names away from the row of shop boards, for `makeMarSigns`. */
export function layretBoards(): LooseBoard[] {
  const z = LAYRET.z1, S = Math.PI, out: LooseBoard[] = [], K = WOOD_CORNER;
  const wood = { board: '#3d2a1e', ink: '#efe2c4', font: 'caps' as const, text: 'Potset' };
  out.push({ ...wood, geo: new THREE.PlaneGeometry(3.6, 0.92), x: 21.95, y: 3.38, z: LAYRET_WIDE.front - 0.31, ry: S });
  out.push({ ...wood, geo: new THREE.CylinderGeometry(K.r + 0.36, K.r + 0.36, 0.92, 18, 1, true, -1.15, 2.3), x: K.x, y: 3.38, z: K.z, ry: Math.PI + Math.PI / 4 });
  out.push({ text: 'Assegurances Bon Vent', board: '#24436f', ink: '#f2f4f7', geo: new THREE.PlaneGeometry(5, 0.86), x: 4.2, y: 3.46, z: z - 0.31, ry: S });
  out.push({ text: 'Flors Quatre Fulles', board: '#b9b3a4', ink: '#2f5a3a', font: 'script', geo: new THREE.PlaneGeometry(2.3, 0.44), x: 28.45, y: 3.36, z: LAYRET.z0 + 0.17 });
  for (const [i, [x, lz]] of LAYRET_LAMPS.entries()) for (const e of [-1, 1]) {
    const black = (i + (e > 0 ? 1 : 0)) % 2;
    for (const t of [0, 1]) out.push({ text: black ? 'TARDOR DE TEATRE' : 'FESTA MAJOR', board: black ? '#1d1e22' : '#ece8de', ink: black ? '#f0ece0' : '#a8322b', font: 'caps', geo: upright(0.56, 1.5), x: x + (t ? -0.014 : 0.014), y: 4.3, z: lz + e * 0.42, ry: t ? -Math.PI / 2 : Math.PI / 2 });
  }
  const [px, pz] = LAYRET_SIGNS;
  for (const [i, [text, board, ink]] of SIGN_ROWS.entries()) for (const t of [0, 1]) out.push({ text, board, ink, geo: new THREE.PlaneGeometry(1.5, 0.27), x: px + (t ? 0.032 : -0.032), y: 3.65 - i * 0.31, z: pz + 0.86, ry: t ? Math.PI / 2 : -Math.PI / 2 });
  for (const t of [0, 1]) out.push({ text: 'Bus  4 min', board: '#1b1c1f', ink: '#f2a531', geo: new THREE.PlaneGeometry(0.86, 0.3), x: BUS_POST[0] + (t ? 0.066 : -0.066), y: 2.62, z: BUS_POST[1] - 0.42, ry: t ? Math.PI / 2 : -Math.PI / 2 });
  return out;
}

export interface LayretCtx {
  groundY: number;
  ground: GroundFn;
  paving: THREE.Material; pavingTile: number;
  lampGlass: THREE.Material;
  addBox: (b: { x0: number; x1: number; z0: number; z1: number; top: number; kind: string }) => void;
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => void;
}

/** A tall square post, a level arm, and a round lamp like a hat hanging from its end. */
function makeArmLamp(glass: THREE.Material, side: 1 | -1) {
  const g = new THREE.Group(), steel = M(0x565c60, 0.55, 0.4), H = LAYRET_LAMP_H, A = LAYRET_LAMP_ARM * side;
  put(g, box(0.17, H, 0.17, steel), 0, H / 2, 0);
  put(g, box(0.3, 0.05, 0.3, steel), 0, 0.03, 0);
  put(g, box(0.07, 0.07, LAYRET_LAMP_ARM + 0.5, steel), 0, H - 0.16, A / 2 - side * 0.05);
  g.add(rod(new THREE.Vector3(0, H - 0.9, 0), new THREE.Vector3(0, H - 0.2, A * 0.42), 0.022, steel, 5));
  put(g, cyl(0.03, 0.03, 0.3, steel, 6), 0, H - 0.32, A);
  put(g, cyl(0.12, 0.36, 0.22, steel, 16), 0, H - 0.55, A);
  put(g, cyl(0.3, 0.26, 0.09, glass, 14), 0, H - 0.69, A);
  for (const y of [3.52, 5.08]) put(g, box(0.035, 0.035, 1.5, steel), 0, y, 0);
  for (const e of [-0.42, 0.42]) put(g, box(0.02, 1.5, 0.56, steel), 0, 4.3, e);
  return g;
}

/** A closed kiosk of green slats under a pyramid roof. */
function makeSlatKiosk(half: number) {
  const g = new THREE.Group(), green = M(0x1f5a4c, 0.6, 0.15), deep = M(0x16443a, 0.7), roof = M(0x5f7471, 0.6, 0.25);
  put(g, box(half * 2, 2.5, half * 2, deep), 0, 1.3, 0);
  put(g, box(half * 2 + 0.14, 0.14, half * 2 + 0.14, M(0x8d9693, 0.85)), 0, 0.07, 0);
  for (let i = 0; i < 17; i++) put(g, box(half * 2 + 0.07, 0.085, half * 2 + 0.07, green), 0, 0.3 + i * 0.137, 0);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(g, box(0.12, 2.5, 0.12, green), x * half, 1.3, z * half);
  put(g, box(half * 2 + 0.62, 0.1, half * 2 + 0.62, green), 0, 2.6, 0);
  const top = put(g, new THREE.Mesh(new THREE.ConeGeometry((half + 0.3) * Math.SQRT2, 0.95, 4, 1), roof), 0, 3.12, 0); top.rotation.y = Math.PI / 4;
  put(g, cyl(0.05, 0.09, 0.28, roof, 8), 0, 3.68, 0);
  return g;
}

export function* buildLayret(root: THREE.Object3D, ctx: LayretCtx): Generator<void, void, void> {
  const { groundY: Y, addBox, addCircle } = ctx, all = new THREE.Group(), g = new THREE.Group();
  all.name = 'carrerFrancescLayret';
  all.position.y = Y;
  all.add(g);
  // ---- Paving from the road to the houses, up the two side streets and round the kiosk ----
  const pave = (x0: number, x1: number, z0: number, z1: number) => root.add(ctx.ground(x0, x1, z0, z1, Y, ctx.paving, ctx.pavingTile));
  const R = LAYRET_WIDE, E = R.half + 0.1;
  pave(LAYRET.x0, LAYRET_LANES[1].x0, 161, LAYRET.z1);
  pave(LAYRET_LANES[1].x0, LAYRET.x1, 161, R.front);
  for (const [i, l] of LAYRET_LANES.entries()) pave(l.x0, l.x1, i ? R.front : LAYRET.z1, 173);
  pave(35.5, LAYRET.x1, R.front, 169);
  // ---- Asphalt, its curbs and what is painted on it ----
  const tar = new THREE.Mesh(roadRibbon(LAYRET_ASPHALT, R.half, 0.013), avenueAsphalt());
  // The setts are drawn 1.9 m to the tile; the asphalt's grain is coarser.
  const uv = tar.geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.32, uv.getY(i) * 0.32);
  tar.receiveShadow = true;
  tar.userData.baked = true;
  all.add(tar);
  const curb = M(0xbdb7aa, 0.9), x0 = LAYRET_ASPHALT[LAYRET_ASPHALT.length - 1][0], x1 = 38.4;
  for (const s of [-1, 1]) { const c = put(g, box(x1 - x0, 0.1, 0.2, curb), (x0 + x1) / 2, 0.03, R.z + s * E); c.castShadow = false; }
  // Where the setts end the road widens toward the houses: a curb across the step.
  put(g, box(0.2, 0.1, R.z + E - LAYRET_Z - 1.9, curb), x0 - 0.1, 0.03, (R.z + E + LAYRET_Z + 1.9) / 2).castShadow = false;
  const L = roadLines(0.03);
  for (let q = -2.45; q <= 2.5; q += 0.98) L.line(LAYRET_ZEBRA.w, 0.48, LAYRET_ZEBRA.x, R.z + q);
  L.line(0.3, 5.6, LAYRET_ZEBRA.x + 2.1, R.z);
  // BUS, long in the way the buses go, toward the square; and the lane's line.
  const bus = (u: number, v: number, w: number, d: number) => L.line(w, d, 27.4 + v, R.z - R.half / 2 - u);
  const H = 2.2, t = 0.14;
  for (const [i, bars] of [
    [[-0.22, 0, 1, 0], [0, -0.5, 0, 1], [0, 0, 0, 1], [0, 0.5, 0, 1], [0.22, 0, 0.9, 0]], [[-0.22, 0, 1, 0], [0.22, 0, 1, 0], [0, 0.5, 0, 1]],
    [[0, -0.5, 0, 1], [0, 0, 0, 1], [0, 0.5, 0, 1], [-0.22, -0.25, 0.5, 0], [0.22, 0.25, 0.5, 0]],
  ].entries()) for (const [u, v, w, across] of bars) bus((i - 1) * 0.72 + u, v * H, across ? t * 1.6 : w * H, across ? 0.5 : t);
  for (let x = 24; x < 34.6; x += 2.4) L.line(1.3, 0.12, x, R.z);
  L.lay(all);
  // The rainbow zebra at the avenue, white between the colors.
  const hues = [0x3f74b8, 0xe9e6dc, 0xd9b23a, 0xe9e6dc, 0xc8483a, 0xe9e6dc, 0x4f9a5c];
  for (const [i, c] of hues.entries()) { const s = put(g, box(RAINBOW.w, 0.012, 0.8, M(c, 0.85)), RAINBOW.x, 0.024, R.z - 2.55 + i * 0.85); s.castShadow = false; }
  yield;

  // ---- The lettered shop's round corner ----
  const K = WOOD_CORNER, wood = M(0x3d2a1e, 0.7), trim = M(0x5a4030, 0.7), pane = M(0x26313c, 0.15, 0.3);
  put(g, cyl(K.r + 0.34, K.r + 0.34, 1.25, wood, 28), K.x, 3.38, K.z);
  for (const y of [2.73, 4.07]) put(g, cyl(K.r + 0.44, K.r + 0.44, 0.11, trim, 28), K.x, y, K.z);
  put(g, cyl(K.r, K.r, 2.7, wood, 24), K.x, 1.35, K.z);
  put(g, cyl(K.r + 0.02, K.r + 0.02, 1.7, pane, 24), K.x, 1.62, K.z);
  for (let i = 0; i < 6; i++) { const a = Math.PI + 0.1 + i * 0.32; put(g, box(0.09, 1.9, 0.09, trim), K.x + Math.sin(a) * (K.r + 0.03), 1.62, K.z + Math.cos(a) * (K.r + 0.03), a); }
  addCircle(K.x, K.z, K.r + 0.02, Y + 4.2, 'pillar', false, false);

  // ---- The kebab shop's white awning, sloping out over its door ----
  const cloth = put(g, box(3.9, 0.04, 1.35, M(0xe9e6de, 0.9)), -9.7, 2.72, LAYRET.z1 - 0.74); cloth.rotation.x = -0.36;
  put(g, box(3.9, 0.2, 0.03, M(0xe9e6de, 0.9)), -9.7, 2.39, LAYRET.z1 - 1.38);
  // ---- The florist's plants, on the pavement and on the wall ----
  const pot = M(0xa85a3c, 0.85), crate = M(0x8a6a4a, 0.9);
  for (const [i, [x, z]] of FLORIST_POTS.entries()) {
    put(g, i === 1 ? box(0.5, 0.36, 0.4, crate) : cyl(0.17, 0.12, 0.3, pot, 10), x, i === 1 ? 0.18 : 0.15, z); put(g, makeShrub(i + 3, 0.3, 0.36), x, 0.62, z);
    addCircle(x, z, 0.24, Y + 0.9, 'planter', true, false);
  }
  for (const [i, y] of [1.35, 2.05, 2.7].entries()) { put(g, box(0.36, 0.14, 0.18, pot), 27.28, y, LAYRET.z0 + 0.24); put(g, makeShrub(i + 11, 0.22, 0.2), 27.28, y + 0.18, LAYRET.z0 + 0.26); }
  yield;

  // ---- Lamps, posts, traffic lights ----
  for (const [x, z, s] of LAYRET_LAMPS) {
    put(g, makeArmLamp(ctx.lampGlass, s), x, 0, z);
    addCircle(x, z, 0.12, Y + LAYRET_LAMP_H, 'lamp', true, true);
  }
  const green = M(0x1f6b45, 0.55), band = M(0xe6e9e2, 0.6), dark = M(0x2e3236, 0.6, 0.3);
  for (const [x, z] of GREEN_POSTS) {
    put(g, cyl(0.05, 0.055, 0.8, green, 10), x, 0.42, z); put(g, cyl(0.09, 0.1, 0.05, green, 10), x, 0.03, z);
    for (const y of [0.6, 0.72]) put(g, cyl(0.053, 0.053, 0.05, band, 10), x, y, z);
    addCircle(x, z, 0.07, Y + 0.84, 'pole', true, false);
  }
  for (const [x, z] of LAYRET_SIGNALS) {
    put(g, cyl(0.06, 0.07, 3.3, dark, 10), x, 1.65, z);
    put(g, box(0.24, 0.84, 0.26, dark), x - 0.05, 2.95, z);
    for (const [i, c] of [0xd63a2e, 0x4a3b1c, 0x1d4030].entries()) put(g, cyl(0.085, 0.085, 0.06, M(c, 0.4), 12), x - 0.18, 3.21 - i * 0.26, z).rotation.z = Math.PI / 2;
    addCircle(x, z, 0.09, Y + 3.3, 'pole', true, true);
  }

  // ---- The bus stop's screen, the direction signs, the kiosk ----
  const [bx, bz] = BUS_POST, [sx, sz] = LAYRET_SIGNS, steel = M(0x8d9498, 0.45, 0.45);
  put(g, box(0.12, 2.95, 0.12, dark), bx, 1.47, bz);
  put(g, box(0.12, 0.52, 1.06, M(0xe0b02e, 0.5)), bx, 2.62, bz - 0.42);
  addCircle(bx, bz, 0.09, Y + 2.9, 'pole', true, true);
  put(g, cyl(0.055, 0.06, 3.95, steel, 10), sx, 1.97, sz);
  for (let i = 0; i < SIGN_ROWS.length; i++) put(g, box(0.05, 0.28, 1.54, steel), sx, 3.65 - i * 0.31, sz + 0.86);
  addCircle(sx, sz, 0.09, Y + 3.9, 'pole', true, true);
  const Q = LAYRET_KIOSK;
  put(g, makeSlatKiosk(Q.half), Q.x, 0, Q.z);
  addBox({ x0: Q.x - Q.half - 0.05, x1: Q.x + Q.half + 0.05, z0: Q.z - Q.half - 0.05, z1: Q.z + Q.half + 0.05, top: Y + 2.8, kind: 'kiosk' });
  yield;
  const V = LAYRET_VAN, VAN = FLEET.findIndex(([t]) => t === 'kombi');
  put(g, makeCar('car', VAN, false), V.x, 0.012, V.z, Math.PI);
  addBox(carBox(VAN, V.x, V.z, 'x', Y));
  shadowed(g);
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.position.y < 0.05 && m.geometry.type === 'BoxGeometry') m.castShadow = false; });
  root.add(all);
}

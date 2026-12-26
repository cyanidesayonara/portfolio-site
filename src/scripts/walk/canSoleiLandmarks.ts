/*
  Parc de Can Solei i Ca l'Arnús: the lake with its castle, iron footbridge and rockwork, the
  clock tower, the round gazebo, and the sandy square beside Can Solei. Where things stand and
  how big they are follows the ICGC 2025 aerial photo (canSoleiGeom.ts); the clock tower's look
  and place, and the castle's openings, are guesses. Everything is placed relative to y 0 inside
  `g`; the district bakes it. Own seeded generator, never the shared one.
*/
import * as THREE from 'three';
import { M, box, cyl, makePalm, rod, shadowed, sphere } from './models';
import { makeCanalBridge, type Pane } from './canalParts';
import { slab } from './clutter';
import { foliageMaterial, makeShrub } from './foliage';
import { tileRoof, windowAt } from './landmarkHouses';
import { makeDuck, makeReeds } from './yardProps';
import { masonryTextures, rng } from './textures';
import { put, type LandmarkCtx } from './civicKit';
import {
  CS_BANDSTAND, CS_BRIDGE, CS_CASTLE, CS_CLOCK, CS_GROTTO, CS_ROUND_BEDS, CS_ROUND_BED_R, CS_WALL,
  csLakeBoxes, csLakeOutline, csLakeSpan,
} from './canSoleiGeom';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** The water stands this far under the lawn. */
export const CS_WATER_Y = -0.42;
const STONE = () => M(0xd9cfb8, 0.88);

let palmTrunk: THREE.Material | undefined;
/** A palm whose trunk shares one material with every other palm here, so they merge. */
export function makeParkPalm(seed: number, height: number) {
  const { group } = makePalm(seed, height);
  group.traverse((o) => {
    const m = o as THREE.Mesh, mat = m.material as THREE.MeshStandardMaterial | undefined;
    if (mat?.map && mat !== foliageMaterial('frond')) m.material = palmTrunk ??= mat;
  });
  return group;
}

const rockGeo = new THREE.IcosahedronGeometry(1, 0);
const rocks = () => [M(0xb0a48c, 0.95), M(0x988c76, 0.95), M(0xc4b99f, 0.95)];

let stoneMat: THREE.MeshStandardMaterial | undefined;
function castleStone() {
  if (!stoneMat) {
    const t = masonryTextures('#cdbb9a');
    stoneMat = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1 });
  }
  return stoneMat;
}
/** A box whose stone courses keep one size on every face. */
function stoneBox(w: number, h: number, d: number, tile = 2.4) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, n = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const across = Math.abs(n.getX(i)) > 0.5 ? d : w, up = Math.abs(n.getY(i)) > 0.5 ? d : h;
    uv.setXY(i, (uv.getX(i) * across) / tile, (uv.getY(i) * up) / tile);
  }
  return shadowed(new THREE.Mesh(geo, castleStone()), true, true);
}
function stoneDrum(r: number, h: number, tile = 2.4) {
  const geo = new THREE.CylinderGeometry(r, r, h, 18), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round((r * Math.PI * 2) / tile), (uv.getY(i) * h) / tile);
  return shadowed(new THREE.Mesh(geo, castleStone()), true, true);
}

/** The lawn over `x0..x1`, `z0..z1` as one piece with the lake cut out of it. */
export function lakeLawn(x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) {
  const s = new THREE.Shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, -z)));
  s.holes.push(new THREE.Path(csLakeOutline().map(([x, z]) => new THREE.Vector2(x, -z))));
  const geo = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, y, 0), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

/** The water, the earth bank round it, the rocks on its edge, lilies, reeds and ducks. */
export function* buildCsLake(g: THREE.Object3D, ctx: LandmarkCtx, water: THREE.Material): Generator<void, void, void> {
  const shore = csLakeOutline(), rock = rocks(), r = rng(1859);
  const sheet = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(shore.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), water);
  const uv = sheet.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6);
  put(g, sheet, 0, CS_WATER_Y, 0);
  const pos: number[] = [];
  shore.forEach(([x, z], i) => {
    const [u, w] = shore[(i + 1) % shore.length];
    pos.push(x, 0.01, z, u, 0.01, w, x, -0.9, z, u, 0.01, w, u, -0.9, w, x, -0.9, z); // seen from the water
  });
  const bank = new THREE.BufferGeometry();
  bank.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bank.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  bank.computeVertexNormals();
  g.add(new THREE.Mesh(bank, M(0x6b5a42, 0.97)));
  yield;
  // Rocks along the shore, one every 0.75 m or so, left out where the footbridge lands.
  let run = 0, k = 0;
  for (let i = 0; i < shore.length; i++) {
    const a = shore[i], b = shore[(i + 1) % shore.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; run < len; run += 0.62 + r() * 0.3) {
      const t = run / len, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, s = 0.34 + r() * 0.24, turn = r() * 3;
      if (z > CS_BRIDGE.z0 - 0.5 && z < CS_BRIDGE.z1 + 0.5) continue;
      const m = put(g, new THREE.Mesh(rockGeo, rock[k++ % 3]), x + (r() - 0.5) * 0.2, -0.12 + r() * 0.1, z + (r() - 0.5) * 0.2);
      m.scale.set(s * 1.25, s * 0.85, s);
      m.rotation.set(r() * 3, turn, r() * 3);
    }
    run -= len;
  }
  yield;
  const pads = [M(0x427c3a, 0.85), M(0x35692e, 0.85)], lotus = M(0xf2a7ba, 0.6);
  for (const [i, [x, z, w]] of ([[-154.6, 236, 0.38], [-153.9, 236.8, 0.28], [-155.2, 237.2, 0.32], [-152.8, 243.4, 0.36], [-152.1, 242.7, 0.26], [-136.2, 234.4, 0.34], [-135.6, 235.1, 0.28], [-146.4, 232.4, 0.34]] as const).entries()) {
    put(g, cyl(w, w, 0.025, pads[i % 2], 10), x, CS_WATER_Y + 0.02, z);
    if (i % 3 === 0) put(g, cyl(0.04, 0.11, 0.09, lotus, 7), x + 0.05, CS_WATER_Y + 0.07, z);
  }
  for (const [z, side, n] of [[234, 0, 26], [239.6, 0, 18], [244.4, 1, 24], [232.6, 1, 20]] as const) {
    const x = csLakeSpan(z)![side] + (side ? -0.9 : 0.9);
    put(g, makeReeds(n), x, CS_WATER_Y - 0.05, z);
  }
  for (const [i, [x, z, ry]] of ([[-150.4, 234.6, 0.6], [-149.5, 235.5, 0.9], [-147.8, 244.6, 3.4]] as const).entries()) put(g, makeDuck(i !== 1), x, CS_WATER_Y + 0.01, z, ry);
  for (const b of csLakeBoxes()) ctx.addBox({ ...b, top: ctx.groundY + 0.45, kind: 'water' });
}

/** The iron footbridge, with a boarded deck level with the paths. */
export function buildCsBridge(g: THREE.Object3D, ctx: LandmarkCtx) {
  const B = CS_BRIDGE, len = B.x1 - B.x0, wid = B.z1 - B.z0, cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
  put(g, makeCanalBridge(len, wid), cx, 0, cz);
  const board = [M(0x9a7449, 0.86), M(0x8c6840, 0.88)], n = Math.round(len / 0.24);
  put(g, box(len, 0.05, wid - 0.1, M(0x5a4630, 0.92)), cx, 0.005, cz);
  for (let i = 0; i < n; i++) put(g, box(len / n - 0.02, 0.05, wid - 0.16, board[(i * 7) % 3 ? 0 : 1]), B.x0 + (i + 0.5) * (len / n), 0.02, cz);
  for (const z of [B.z0 + 0.08, B.z1 - 0.08]) ctx.addBox({ x0: B.x0 - 0.2, x1: B.x1 + 0.2, z0: z - 0.14, z1: z + 0.14, top: ctx.groundY + 1.05, kind: 'rail' });
}

const lancet = (w: number, h: number): [number, number][] => {
  const p: [number, number][] = [[-w / 2, 0], [w / 2, 0]];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; p.push([(Math.cos(a) * w) / 2, h - w / 2 + (Math.sin(a) * w) / 2]); }
  return p;
};

/**
  The lake castle: a square battlemented tower on a rocky islet, a round turret with a pointed
  roof at one corner, a landing stage toward the footbridge, and a lowered drawbridge to the
  Barcelona-side shore, shut by a gate. Nobody walks on it.
*/
export function buildCsCastle(g: THREE.Object3D, ctx: LandmarkCtx, panes: Pane[]) {
  const { x: X, z: Z, half: S } = CS_CASTLE, H = 8.2, r = rng(1904), rock = rocks();
  const stone = STONE(), dark = M(0x4a3524, 0.8), floor = M(0xb8694a, 0.9), iron = M(0x2f343b, 0.5, 0.5), slate = M(0x5c6470, 0.7);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, d = (S + 0.45) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), s = 0.5 + r() * 0.3;
    const m = put(g, new THREE.Mesh(rockGeo, rock[i % 3]), X + Math.cos(a) * d * 0.96, -0.35 + r() * 0.1, Z + Math.sin(a) * d * 0.96);
    m.scale.set(s * 1.2, s * 0.8, s);
    m.rotation.set(r() * 3, r() * 3, r() * 3);
  }
  put(g, box(S * 2 + 0.8, 1.0, S * 2 + 0.8, M(0x988c76, 0.95)), X, -0.45, Z);
  put(g, stoneBox(S * 2, H, S * 2), X, H / 2, Z);
  put(g, stoneBox(S * 2 + 0.3, 0.7, S * 2 + 0.3), X, 0.35, Z);
  for (const y of [3.4, H - 0.35]) put(g, box(S * 2 + 0.22, 0.18, S * 2 + 0.22, stone), X, y, Z);
  // Battlements on a row of small corbels, round a tiled terrace.
  const O = S + 0.24;
  put(g, box(O * 2, 0.26, O * 2, stone), X, H + 0.02, Z);
  put(g, box(O * 2 - 0.7, 0.03, O * 2 - 0.7, floor), X, H + 0.17, Z);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const u = -O + 0.22 + i * ((O * 2 - 0.44) / 8);
    put(g, box(0.2, 0.3, 0.26, stone), X + u, H - 0.2, Z + s * (S + 0.1));
    put(g, box(0.26, 0.3, 0.2, stone), X + s * (S + 0.1), H - 0.2, Z + u);
    put(g, stoneBox(i % 2 ? 0.62 : 0.42, i % 2 ? 0.42 : 1.0, 0.34), X + u, H + (i % 2 ? 0.34 : 0.63), Z + s * (O - 0.17));
    put(g, stoneBox(0.34, i % 2 ? 0.42 : 1.0, i % 2 ? 0.62 : 0.42), X + s * (O - 0.17), H + (i % 2 ? 0.34 : 0.63), Z + u);
  }
  // Windows: a narrow round-headed pair on each floor, over the door on the drawbridge side.
  for (let i = 0; i < 4; i++) {
    const ry = (i * Math.PI) / 2, c = Math.cos(ry), s = Math.sin(ry);
    const wall = (u: number, out: number): [number, number] => [X + u * c + (S + out) * s, Z - u * s + (S + out) * c];
    for (const u of [-0.85, 0.85]) {
      const [x, z] = wall(u, 0);
      windowAt(g, panes, x, 5.5, z, ry, 0.62, 1.7, stone, null, 3 + i);
      const [hx, hz] = wall(u, 0.03), head = put(g, new THREE.Mesh(slab(lancet(0.94, 0.55), 0.16, 0), stone), hx, 6.4, hz);
      head.rotation.y = ry;
    }
    if (i === 1 || i === 2) {
      const [x, z] = wall(0, 0.02), frame = put(g, new THREE.Mesh(slab(lancet(1.9, 2.75), 0.16, 0), stone), x, 0.05, z);
      frame.rotation.y = ry;
      const [dx, dz] = wall(0, 0.05), leaf = put(g, new THREE.Mesh(slab(lancet(1.42, 2.45), 0.18, 0), dark), dx, 0.05, dz);
      leaf.rotation.y = ry;
    } else {
      const [x, z] = wall(0, 0);
      windowAt(g, panes, x, 2.1, z, ry, 0.5, 1.2, stone, null, 8 + i);
    }
  }
  // The turret.
  const tx = X - S + 0.1, tz = Z - S + 0.1, TH = 10.6;
  put(g, stoneDrum(0.95, TH), tx, TH / 2 - 0.3, tz);
  for (const y of [3.4, H + 0.02, TH - 0.4]) put(g, cyl(1.06, 1.06, 0.2, stone, 18), tx, y, tz);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.24, 2.5, 18), slate);
  put(g, cone, tx, TH + 0.95, tz);
  put(g, cyl(0.02, 0.02, 0.9, iron, 5), tx, TH + 2.5, tz);
  put(g, box(0.5, 0.24, 0.03, M(0xc02c26, 0.6)), tx + 0.27, TH + 2.75, tz);
  for (const [a, y] of [[-2.4, 4.6], [-1.4, 7.0], [-2.4, 9.4], [-0.9, 9.4], [2.4, 9.4]] as const) {
    const slit = put(g, box(0.2, 0.8, 0.12, M(0x1d2228, 0.5)), tx + Math.cos(a) * 0.92, y, tz + Math.sin(a) * 0.92);
    slit.rotation.y = -a + Math.PI / 2;
  }
  // The landing stage, on the footbridge side: two steps down to the water and a mooring ring.
  put(g, box(2.4, 0.5, 1.1, stone), X + 0.5, -0.2, Z - S - 0.7);
  put(g, box(2.4, 0.3, 0.5, stone), X + 0.5, -0.36, Z - S - 1.45);
  for (const s of [-1, 1]) put(g, cyl(0.07, 0.09, 0.6, iron, 8), X + 0.5 + s * 1.05, 0.3, Z - S - 1.05);
  // The drawbridge: planks on two beams, chains up to the wall, and a gate at the shore end.
  const x0 = X + S, x1 = csLakeSpan(Z)![1] + 0.25, len = x1 - x0, plank = M(0x8a6a45, 0.86), n = Math.round(len / 0.26);
  for (const s of [-1, 1]) put(g, box(len, 0.16, 0.14, dark), (x0 + x1) / 2, -0.08, Z + s * 0.6);
  for (let i = 0; i < n; i++) put(g, box(len / n - 0.025, 0.06, 1.6, plank), x0 + (i + 0.5) * (len / n), 0.03, Z);
  for (const s of [-1, 1]) {
    g.add(rod(V(x0 + 0.02, 3.9, Z + s * 0.72), V(x0 + len * 0.62, 0.08, Z + s * 0.74), 0.025, iron, 5));
    put(g, cyl(0.05, 0.05, 1.25, iron, 8), x1 - 0.1, 0.62, Z + s * 0.78);
    put(g, sphere(0.08, iron, 8, 6), x1 - 0.1, 1.28, Z + s * 0.78);
  }
  for (let i = 0; i < 9; i++) put(g, cyl(0.016, 0.016, 1.0, iron, 5), x1 - 0.1, 0.58, Z - 0.68 + i * 0.17);
  for (const y of [0.14, 1.04]) put(g, box(0.04, 0.05, 1.5, iron), x1 - 0.1, y, Z);
  ctx.addBox({ x0: x1 - 0.25, x1: x1 + 0.3, z0: Z - 0.9, z1: Z + 0.9, top: ctx.groundY + 1.25, kind: 'gate' });
}

/** Artificial rockwork on the inland shore: a dark grotto mouth and a cascade beside it. */
export function* buildCsGrotto(g: THREE.Object3D, ctx: LandmarkCtx): Generator<void, void, void> {
  const G = CS_GROTTO, r = rng(77), rock = rocks(), cx = (G.x0 + G.x1) / 2, w = G.x1 - G.x0, d = G.z1 - G.z0;
  const mouth = cx - 1.7, fall = cx + 1.9;
  // A core keeps gaps between the rocks from showing daylight.
  put(g, box(w - 1.8, 2.0, d - 1.8, M(0x7d725e, 0.96)), cx, 0.9, (G.z0 + G.z1) / 2 + 0.3);
  put(g, box(4.4, 1.2, d - 2.6, M(0x7d725e, 0.96)), cx + 0.4, 2.4, (G.z0 + G.z1) / 2 + 0.5);
  let k = 0;
  for (let y = 0; y < 5; y++) {
    const inset = 0.55 + y * 0.42, x0 = G.x0 + inset, x1 = G.x1 - inset, z0 = G.z0 + 0.45 + y * 0.24, z1 = G.z1 - inset;
    const ring: [number, number][] = [];
    for (let x = x0; x <= x1; x += 1.05) ring.push([x, z0], [x, z1]);
    for (let z = z0 + 1; z < z1; z += 1.05) ring.push([x0, z], [x1, z]);
    if (y === 4) for (let x = x0 + 1; x < x1; x += 1.05) ring.push([x, (z0 + z1) / 2]);
    for (const [x, z] of ring) {
      const s = 0.5 + r() * 0.18, front = z < G.z0 + 1.8;
      const jx = (r() - 0.5) * 0.2, jy = r() * 0.2, turn: [number, number, number] = [r() * 3, r() * 3, r() * 3];
      if (front && ((y < 2 && Math.abs(x - mouth) < 1.15) || Math.abs(x - fall) < 0.75)) continue;
      const m = put(g, new THREE.Mesh(rockGeo, rock[k++ % 3]), x + jx, 0.3 + y * 0.66 + jy, z);
      m.scale.set(s * 1.25, s, s * 1.05);
      m.rotation.set(...turn);
    }
    yield;
  }
  const cave = put(g, new THREE.Mesh(slab(lancet(1.8, 1.75), 0.1, 0), M(0x14161a, 0.95)), mouth, -0.1, G.z0 + 0.82);
  cave.scale.z = 1.5;
  // The cascade falls in three steps to the water.
  const foam = M(0xe9f3f3, 0.35), wet = M(0xa9cdd3, 0.18), ledge = M(0x6d6453, 0.8);
  for (const [i, [y, h, z]] of ([[2.65, 0.95, 1.35], [1.7, 0.95, 0.95], [0.55, 1.5, 0.5]] as const).entries()) {
    put(g, box(1.5, h + 0.1, 0.5, ledge), fall, y, G.z0 + z + 0.32);
    for (let j = 0; j < 7; j++) put(g, box(0.15, h, 0.05 + (j % 3) * 0.02, j % 2 ? foam : wet), fall - 0.54 + j * 0.18, y, G.z0 + z + 0.04);
    put(g, box(1.25, 0.05, 0.44, i ? foam : wet), fall, y + h / 2, G.z0 + z + 0.26);
  }
  for (let j = 0; j < 7; j++) put(g, sphere(0.13 + r() * 0.08, foam, 7, 5), fall - 0.5 + j * 0.17, CS_WATER_Y + 0.02, G.z0 + 0.42 - r() * 0.25);
  for (const [i, [x, z]] of ([[G.x0 + 0.5, G.z0 + 1.4], [G.x1 - 0.5, G.z0 + 1.2], [cx, G.z1 - 0.7], [cx - 3.4, G.z1 - 0.6], [cx + 3.6, G.z1 - 0.8]] as const).entries()) put(g, makeShrub(20 + i, 0.62, 0.55), x, 0.7, z, i);
  for (const [i, x] of [cx - 1.6, cx + 0.6].entries()) put(g, makeShrub(30 + i, 0.6, 0.45), x, 3.35, G.z0 + 2.6, i * 2);
  ctx.addBox({ ...G, top: ctx.groundY + 3, kind: 'rocks' });
}

/** The clock tower: brick corners on pale walls, four dials, an open belfry and a tiled roof. */
export function buildCsClockTower(g: THREE.Object3D, ctx: LandmarkCtx, panes: Pane[]) {
  const { x: X, z: Z, half } = CS_CLOCK, W = half * 2 - 0.3, H = 10.4;
  const wall = M(0xe9dcc0, 0.88), brick = M(0xa9573e, 0.9), stone = STONE(), dial = M(0xf7f3e6, 0.5), ink = M(0x23262c, 0.5), tile = M(0xb2563a, 0.9), bronze = M(0x8a6a34, 0.5, 0.5);
  put(g, box(W, H, W, wall), X, H / 2, Z);
  put(g, box(half * 2, 0.8, half * 2, stone), X, 0.4, Z);
  for (const y of [3.9, 7.1, H]) put(g, box(W + 0.3, 0.2, W + 0.3, stone), X, y, Z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (let i = 0; i < 22; i++) put(g, box(i % 2 ? 0.34 : 0.5, 0.4, i % 2 ? 0.5 : 0.34, brick), X + sx * (W / 2 - (i % 2 ? 0.14 : 0.22)), 1.02 + i * 0.43, Z + sz * (W / 2 - (i % 2 ? 0.22 : 0.14)));
    put(g, box(0.42, 1.9, 0.42, brick), X + sx * (W / 2 - 0.2), H + 1.0, Z + sz * (W / 2 - 0.2));
  }
  for (let i = 0; i < 4; i++) {
    const ry = (i * Math.PI) / 2, c = Math.cos(ry), s = Math.sin(ry), f = put(g, new THREE.Group(), X + (W / 2) * s, 0, Z + (W / 2) * c, ry);
    const rim = put(f, cyl(0.98, 0.98, 0.1, stone, 28), 0, 8.75, 0.03);
    const face = put(f, cyl(0.85, 0.85, 0.1, dial, 28), 0, 8.75, 0.07);
    rim.rotation.x = face.rotation.x = Math.PI / 2;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, tick = put(f, box(k % 3 ? 0.04 : 0.07, 0.16, 0.03, ink), Math.sin(a) * 0.72, 8.75 + Math.cos(a) * 0.72, 0.125);
      tick.rotation.z = -a;
    }
    // Ten past ten.
    f.add(rod(V(0, 8.75, 0.14), V(-0.35, 8.96, 0.14), 0.035, ink, 5), rod(V(0, 8.75, 0.15), V(0.54, 9.06, 0.15), 0.025, ink, 5));
    put(f, box(1.2, 0.5, 0.2, brick), 0, H + 1.72, -0.2);
    if (i !== 2) windowAt(g, panes, X + (W / 2) * s, 5.5, Z + (W / 2) * c, ry, 0.6, 1.4, stone, null, 4 + i);
    else {
      put(f, box(1.3, 2.4, 0.1, stone), 0, 1.2, 0.05);
      put(f, box(1.0, 2.2, 0.12, M(0x3f5a4a, 0.75)), 0, 1.1, 0.08);
      windowAt(g, panes, X + (W / 2) * s, 5.5, Z + (W / 2) * c, ry, 0.6, 1.4, stone, null, 6);
    }
  }
  put(g, cyl(0.2, 0.42, 0.62, bronze, 14), X, H + 1.1, Z);
  put(g, box(W + 0.24, 0.18, W + 0.24, stone), X, H + 2.02, Z);
  put(g, tileRoof(W + 0.8, W + 0.8, 1.9, tile), X, H + 2.1, Z);
  put(g, cyl(0.02, 0.03, 1.1, ink, 5), X, H + 4.5, Z);
  g.add(rod(V(X - 0.4, H + 4.75, Z), V(X + 0.4, H + 4.75, Z), 0.018, ink, 4));
  ctx.addBox({ x0: X - half, x1: X + half, z0: Z - half, z1: Z + half, top: ctx.groundY + H, kind: 'building' });
}

/** The round white gazebo: eight slim columns under a dome. Walkers can stand in it. */
export function buildCsBandstand(g: THREE.Object3D, ctx: LandmarkCtx) {
  const { x: X, z: Z, r: R } = CS_BANDSTAND, white = M(0xf4f0e6, 0.6), stone = STONE(), H = 3.1;
  put(g, cyl(R, R, 0.05, stone, 32), X, 0.02, Z);
  const at = (a: number, d: number) => V(X + Math.cos(a) * d, 0, Z + Math.sin(a) * d);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, b = ((i + 1.5) / 8) * Math.PI * 2, p = at(a, R - 0.24), q = at(b, R - 0.24);
    put(g, cyl(0.06, 0.08, H, white, 10), p.x, H / 2, p.z);
    put(g, box(0.28, 0.16, 0.28, white), p.x, 0.12, p.z, -a);
    // Iron lace between the columns: a rail with drops that get longer toward each column.
    g.add(rod(V(p.x, H - 0.45, p.z), V(q.x, H - 0.45, q.z), 0.022, white, 5));
    for (let k = 1; k < 8; k++) {
      const t = k / 8, x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t, drop = 0.12 + 0.34 * Math.pow(Math.abs(t - 0.5) * 2, 2);
      g.add(rod(V(x, H, z), V(x, H - 0.45 - drop, z), 0.014, white, 4));
    }
    ctx.addCircle(p.x, p.z, 0.12, ctx.groundY + H, 'pole', true, true);
  }
  put(g, cyl(R + 0.05, R + 0.05, 0.16, white, 32), X, H + 0.06, Z);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 0.02, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(0xf4f0e6, 0.6));
  dome.scale.y = 0.62;
  put(g, dome, X, H + 0.12, Z);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    for (let k = 0; k < 5; k++) {
      const e = (n: number) => { const f = (n / 5) * (Math.PI / 2); const p = at(a, Math.cos(f) * (R + 0.04)); return V(p.x, H + 0.13 + Math.sin(f) * (R + 0.04) * 0.62, p.z); };
      g.add(rod(e(k), e(k + 1), 0.028, stone, 5));
    }
  }
  put(g, sphere(0.14, white, 10, 8), X, H + 0.25 + R * 0.62, Z);
  put(g, cyl(0.015, 0.03, 0.5, white, 6), X, H + 0.55 + R * 0.62, Z);
}

/** The sandy square's round palm beds and the low wall with bougainvillea along its inland side. */
export function buildCsSquare(g: THREE.Object3D, ctx: LandmarkCtx) {
  const stone = STONE(), earth = M(0x7c6248, 0.96), R = CS_ROUND_BED_R;
  for (const [i, [x, z]] of CS_ROUND_BEDS.entries()) {
    put(g, cyl(R, R, 0.36, stone, 28), x, 0.18, z);
    put(g, cyl(R - 0.22, R - 0.22, 0.04, earth, 28), x, 0.36, z);
    put(g, makeParkPalm(1140 + i, 8.5), x, 0.3, z);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + i;
      put(g, makeShrub(40 + k, 0.4, 0.32), x + Math.cos(a) * 1.0, 0.52, z + Math.sin(a) * 1.0, a);
    }
    ctx.addCircle(x, z, R, ctx.groundY + 0.9, 'planter', true, true);
  }
  const W = CS_WALL, len = W.x1 - W.x0, cx = (W.x0 + W.x1) / 2, cz = (W.z0 + W.z1) / 2;
  put(g, box(len, 1.0, W.z1 - W.z0, M(0xf1ece0, 0.9)), cx, 0.5, cz);
  put(g, box(len + 0.1, 0.1, 0.52, M(0xb2563a, 0.9)), cx, 1.04, cz);
  const bloom = [M(0xc2297a, 0.7), M(0xd94f98, 0.7), M(0xa81f69, 0.7)], r = rng(1912);
  for (let x = W.x0 + 1.2, i = 0; x < W.x1 - 0.8; x += 2.1, i++) {
    put(g, makeShrub(60 + i, 0.85, 0.5), x, 1.05, cz, i);
    for (let k = 0; k < 26; k++) {
      const a = r() * Math.PI * 2, t = r() * 1.2, s = put(g, sphere(0.06 + r() * 0.04, bloom[k % 3], 5, 4), x + Math.cos(a) * Math.sin(t) * 0.92, 1.05 + Math.cos(t) * 0.52 - (k % 4 ? 0 : 0.35), cz + Math.sin(a) * Math.sin(t) * 0.56);
      s.scale.y = 0.7;
    }
  }
  ctx.addBox({ ...W, top: ctx.groundY + 1.1, kind: 'wall' });
}

/**
  The stone wall that holds up the side of Dalt de la Vila where the hill meets the park, along
  x `x`. The hill's ground stops there up to 10 m above the lawn; `hillY` gives that ground's
  height over the lawn, and the wall follows it and stands a little higher.
*/
export function buildCsHillWall(g: THREE.Object3D, ctx: LandmarkCtx, x: number, hillY: (z: number) => number) {
  const z0 = 179, z1 = 254, step = 2.5, n = Math.round((z1 - z0) / step), T = 2.4, stone = STONE();
  const top = (z: number) => Math.max(0.1, hillY(z)) + 0.55;
  const pos: number[] = [], uv: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = z0 + i * step, b = a + step, h = top(a), k = top(b);
    // Seen from the park, on its -x side.
    for (const [y, z] of [[0, a], [0, b], [k, b], [0, a], [k, b], [h, a]]) { pos.push(0, y, z); uv.push(z / T, y / T); }
    ctx.addBox({ x0: x - 0.5, x1: x + 0.5, z0: a, z1: b, top: ctx.groundY + Math.max(h, k) + 0.1, kind: 'wall' });
    const cap = put(g, box(0.62, 0.16, Math.hypot(step, k - h) + 0.04, stone), x + 0.1, (h + k) / 2, (a + b) / 2);
    cap.rotation.x = -Math.atan2(k - h, step);
    if (i % 3 === 1) {
      const tall = Math.min(h, k) - 0.3;
      if (tall > 1.2) { put(g, stoneBox(0.5, tall, 0.9), x - 0.2, tall / 2, a); put(g, box(0.6, 0.12, 1.0, stone), x - 0.2, tall + 0.06, a); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  put(g, shadowed(new THREE.Mesh(geo, castleStone()), true, true), x, 0, 0);
  for (const [i, [z, y]] of ([[190.5, 0.4], [199, 0.45], [206.5, 0.4], [214, 0.45], [222.5, 0.5], [231, 0.4], [238.5, 0.5], [246, 0.4]] as const).entries()) put(g, makeShrub(80 + i, 0.75, 0.6), x - 0.75, y, z, i);
}

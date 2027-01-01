/*
  Parc de Can Solei i Ca l'Arnús: the lake with its castle, iron footbridge and rockwork, the
  clock and water towers, the gazebo, and the sandy square beside Can Solei. Where things stand and
  how big they are follows the ICGC 2025 aerial photo (canSoleiGeom.ts); the castle, gazebo, water
  tower and clock tower were shaped from photos of them. Everything is placed relative to y 0 inside
  `g`; the district bakes it. Own seeded generator, never the shared one.
*/
import { brick, wallUV } from './brickwork';
import * as THREE from 'three';
import { M, box, cyl, makePalm, rod, shadowed, sphere } from './models';
import { makeCanalBridge, type Pane } from './canalParts';
import { slab } from './clutter';
import { foliageMaterial, makeShrub } from './foliage';
import { windowAt } from './landmarkHouses';
import { makeDuck, makeReeds } from './yardProps';
import { brickTextures, masonryTextures, rng } from './textures';
import { put, type LandmarkCtx } from './civicKit';
import {
  CS_BANDSTAND, CS_BRIDGE, CS_CASTLE, CS_CLOCK, CS_GROTTO, CS_ROUND_BEDS, CS_ROUND_BED_R, CS_WALL, CS_WATER_TOWER,
  csLakeBoxes, csLakeOutline, csLakeSpan,
} from './canSoleiGeom';
import { patchMasonry } from './wear';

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
const rocks = () => [M(0xbfb39b, 0.95), M(0xa69a83, 0.95), M(0xd0c6b0, 0.95)];

let stoneMat: THREE.MeshStandardMaterial | undefined;
export function castleStone() {
  if (!stoneMat) {
    const t = masonryTextures('#cdbb9a');
    stoneMat = patchMasonry(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1 }));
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
let brickMat: THREE.MeshStandardMaterial | undefined, graniteMat: THREE.MeshStandardMaterial | undefined;
function redBrick() {
  if (!brickMat) {
    const t = brickTextures('#a4503b');
    brickMat = patchMasonry(new THREE.MeshStandardMaterial({ color: 0xe0a898, map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1 }));
  }
  return brickMat;
}
function granite() {
  if (!graniteMat) {
    const t = masonryTextures('#8d8a82');
    graniteMat = patchMasonry(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1 }));
  }
  return graniteMat;
}
/** A tower wall with `sides` flat faces that leans in from radius `r0` at the foot to `r1`; courses keep one size. */
function leaning(sides: number, r0: number, r1: number, h: number, mat: THREE.Material, tile: number) {
  const round = sides > 12, geo = new THREE.CylinderGeometry(r1, r0, h, sides, 1, true, Math.PI / sides).toNonIndexed(), uv = geo.attributes.uv;
  const around = Math.max(1, Math.round((2 * sides * Math.sin(Math.PI / sides) * r0) / tile));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, (uv.getY(i) * h) / tile);
  if (!round) geo.computeVertexNormals();
  return shadowed(new THREE.Mesh(geo, mat), true, true);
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
  for (const [i, [x, z, w]] of ([[-262.6, 236, 0.38], [-261.9, 236.8, 0.28], [-263.2, 237.2, 0.32], [-260.8, 243.4, 0.36], [-260.1, 242.7, 0.26], [-244.2, 234.4, 0.34], [-243.6, 235.1, 0.28], [-254.4, 232.4, 0.34]] as const).entries()) {
    put(g, cyl(w, w, 0.025, pads[i % 2], 10), x, CS_WATER_Y + 0.02, z);
    if (i % 3 === 0) put(g, cyl(0.04, 0.11, 0.09, lotus, 7), x + 0.05, CS_WATER_Y + 0.07, z);
  }
  for (const [z, side, n] of [[234, 0, 26], [239.6, 0, 18], [244.4, 1, 24], [232.6, 1, 20]] as const) {
    const x = csLakeSpan(z)![side] + (side ? -0.9 : 0.9);
    put(g, makeReeds(n), x, CS_WATER_Y - 0.05, z);
  }
  for (const [i, [x, z, ry]] of ([[-258.4, 234.6, 0.6], [-257.5, 235.5, 0.9], [-255.8, 244.6, 3.4]] as const).entries()) put(g, makeDuck(i !== 1), x, CS_WATER_Y + 0.01, z, ry);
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
  The lake castle, after photos of it: a square red-brick tower that leans in a little over a sloped
  gray stone foot in the water, a battlemented parapet carried on brick corbels, a round turret with a
  slate cone at the inland corner, a landing stage, and a narrow gangway to a barred door in the
  foot. A gate shuts the gangway's shore end. Nobody walks on it.
*/
export function buildCsCastle(g: THREE.Object3D, ctx: LandmarkCtx, panes: Pane[]) {
  const { x: X, z: Z, half: S } = CS_CASTLE, FOOT = 1.1, H = 6.6, q = Math.SQRT2;
  const brick = redBrick(), stone = M(0x8f8c84, 0.92), red = M(0x9a4a37, 0.9), floor = M(0xc07a5c, 0.9), iron = M(0x2f343b, 0.5, 0.5), slate = M(0x5b626c, 0.7), dark = M(0x1d2228, 0.5);
  put(g, leaning(4, (S + 0.5) * q, (S + 0.08) * q, FOOT + 1, granite(), 2.2), X, (FOOT - 1) / 2, Z);
  put(g, box(S * 2 + 0.26, 0.16, S * 2 + 0.26, stone), X, FOOT + 0.02, Z);
  const top = S - 0.16;
  put(g, leaning(4, S * q, top * q, H - FOOT, brick, 1.1), X, (FOOT + H) / 2, Z);
  // The parapet stands out on corbels, with wide merlons, a slit in each, and thin stone copings.
  const O = top + 0.32, parapet = (len: number, h: number, along: boolean) => {
    const geo = new THREE.BoxGeometry(along ? len : 0.3, h, along ? 0.3 : len), uv = geo.attributes.uv, n = geo.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const w = Math.abs(n.getX(i)) > 0.5 ? (along ? 0.3 : len) : along ? len : 0.3, up = Math.abs(n.getY(i)) > 0.5 ? 0.3 : h;
      uv.setXY(i, (uv.getX(i) * w) / 1.1, (uv.getY(i) * up) / 1.1);
    }
    return shadowed(new THREE.Mesh(geo, brick), true, true);
  };
  put(g, box(O * 2 - 0.1, 0.14, O * 2 - 0.1, floor), X, H + 0.05, Z);
  put(g, box(top * 2 + 0.16, 0.12, top * 2 + 0.16, red), X, H - 0.52, Z);
  for (const s of [-1, 1]) {
    for (const along of [true, false]) {
      const at = (o: THREE.Object3D, u: number, y: number, out: number) => put(g, o, along ? X + u : X + s * out, y, along ? Z + s * out : Z + u);
      at(parapet(O * 2 - (along ? 0 : 0.6), 0.72, along), 0, H + 0.36, O - 0.15);
      for (let i = 0; i < 9; i++) {
        const u = -O + 0.3 + (i * (O * 2 - 0.6)) / 8;
        at(box(along ? 0.24 : 0.34, 0.24, along ? 0.34 : 0.24, red), u, H - 0.12, top + 0.15);
        at(box(along ? 0.24 : 0.2, 0.22, along ? 0.2 : 0.24, red), u, H - 0.34, top + 0.07);
      }
      for (let i = 0; i < 4; i++) {
        const w = 0.98, u = -O + w / 2 + (i * (O * 2 - w)) / 3;
        at(parapet(w, 0.55, along), u, H + 0.99, O - 0.15);
        at(box(along ? w + 0.08 : 0.4, 0.07, along ? 0.4 : w + 0.08, stone), u, H + 1.3, O - 0.15);
        at(box(along ? 0.09 : 0.34, 0.36, along ? 0.34 : 0.09, dark), u, H + 0.9, O - 0.15);
      }
    }
  }
  // Plain square openings: one wide window up high and a small one low, set off center.
  for (let i = 0; i < 4; i++) {
    const ry = (i * Math.PI) / 2, c = Math.cos(ry), s = Math.sin(ry);
    for (const [u, y, w, h] of [[i % 2 ? 0.7 : -0.5, 4.7, 1.0, 0.72], [i % 2 ? -1.1 : 1.3, 2.5, 0.42, 0.46]] as const) {
      const out = S - 0.16 * ((y - h / 2 - FOOT) / (H - FOOT)) + 0.03, x = X + u * c + out * s, z = Z - u * s + out * c;
      panes.push({ x, y, z, ry, w, h, lit: i !== 1 && w > 0.5 });
      put(g, box(w + 0.24, 0.12, 0.14, red), x, y + h / 2 + 0.06, z, ry);
      put(g, box(w + 0.2, 0.09, 0.2, stone), x, y - h / 2 - 0.05, z, ry);
    }
  }
  // The turret.
  const tx = X - S + 0.15, tz = Z + S - 0.15, R = 1.2, TH = 9.4;
  put(g, leaning(20, R + 0.42, R + 0.12, FOOT + 1, granite(), 2.2), tx, (FOOT - 1) / 2, tz);
  put(g, cyl(R + 0.16, R + 0.16, 0.16, stone, 20), tx, FOOT + 0.02, tz);
  put(g, leaning(20, R + 0.06, R, TH - FOOT, brick, 1.1), tx, (FOOT + TH) / 2, tz);
  put(g, cyl(R + 0.1, R + 0.1, 0.13, red, 20), tx, H - 0.2, tz);
  put(g, cyl(R + 0.2, R + 0.06, 0.3, red, 20), tx, TH - 0.12, tz);
  put(g, new THREE.Mesh(new THREE.ConeGeometry(R + 0.48, 2.5, 20), slate), tx, TH + 1.27, tz);
  put(g, sphere(0.13, stone, 10, 8), tx, TH + 2.58, tz);
  put(g, cyl(0.02, 0.025, 1.5, iron, 5), tx, TH + 3.3, tz);
  for (const [a, y] of [[2.6, 5.5], [2.6, 8.2], [-2.4, 8.2], [0.6, 8.2], [-2.7, 3.4]] as const) {
    const slit = put(g, box(0.36, 0.5, 0.12, dark), tx + Math.cos(a) * (R + 0.01), y, tz + Math.sin(a) * (R + 0.01));
    slit.rotation.y = -a + Math.PI / 2;
  }
  // The landing stage, on the footbridge side: two steps down to the water and mooring posts.
  put(g, box(2.4, 0.5, 1.1, stone), X + 0.5, -0.2, Z - S - 0.9);
  put(g, box(2.4, 0.3, 0.5, stone), X + 0.5, -0.36, Z - S - 1.6);
  for (const s of [-1, 1]) put(g, cyl(0.07, 0.09, 0.6, iron, 8), X + 0.5 + s * 1.05, 0.3, Z - S - 1.25);
  // The gangway and the barred door it leads to.
  const x0 = X + S + 0.1, x1 = csLakeSpan(Z)![1] + 0.25, len = x1 - x0;
  put(g, box(0.2, 1.06, 1.5, stone), X + S + 0.2, 0.56, Z);
  put(g, box(0.2, 0.94, 1.16, dark), X + S + 0.25, 0.5, Z);
  for (let i = 0; i < 7; i++) put(g, cyl(0.016, 0.016, 0.92, iron, 5), X + S + 0.38, 0.5, Z - 0.5 + i * 0.167);
  put(g, box(len, 0.14, 1.3, M(0xb5afa3, 0.92)), (x0 + x1) / 2, -0.03, Z);
  for (const s of [-1, 1]) {
    const z = Z + s * 0.6, n = Math.max(2, Math.round(len / 1.1));
    for (let i = 0; i <= n; i++) put(g, cyl(0.025, 0.025, 0.95, iron, 6), x0 + 0.25 + (i * (len - 0.4)) / n, 0.5, z);
    for (const y of [0.35, 0.65, 0.96]) put(g, box(len - 0.3, 0.035, 0.035, iron), (x0 + x1) / 2, y, z);
  }
  for (let i = 0; i < 8; i++) put(g, cyl(0.016, 0.016, 1.0, iron, 5), x1 - 0.1, 0.58, Z - 0.53 + i * 0.15);
  for (const y of [0.14, 1.04]) put(g, box(0.04, 0.05, 1.2, iron), x1 - 0.1, y, Z);
  ctx.addBox({ x0: x1 - 0.25, x1: x1 + 0.3, z0: Z - 0.75, z1: Z + 0.75, top: ctx.groundY + 1.25, kind: 'gate' });
}

/**
  The water tower of about 1887, after a photo: eight brick faces with stone corners on a stone
  foot, a frieze of small arches under the cornice, and the round iron tank on top.
*/
export function buildCsWaterTower(g: THREE.Object3D, ctx: LandmarkCtx) {
  const { x: X, z: Z, r: R } = CS_WATER_TOWER, stone = M(0xb9b1a1, 0.92), dark = M(0x1d2228, 0.5), rust = M(0x8b4a2e, 0.85), F = 2.5, H = 8.7;
  const face = (i: number) => (i * Math.PI) / 4, mid = Math.cos(Math.PI / 8);
  put(g, leaning(8, R, R - 0.06, F, granite(), 2.2), X, F / 2, Z);
  put(g, leaning(8, R + 0.16, R + 0.16, 0.18, stone, 2), X, F, Z);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(R + 0.16, R + 0.16, 0.02, 8, 1, false, Math.PI / 8), stone), X, F + 0.09, Z);
  const r0 = R - 0.14, r1 = R - 0.34;
  put(g, leaning(8, r0, r1, H - F, redBrick(), 1.1), X, (F + H) / 2, Z);
  for (let i = 0; i < 8; i++) {
    const a = face(i) + Math.PI / 8, b = face(i), out = r1 * mid;
    g.add(rod(V(X + Math.sin(a) * (r0 - 0.04), F, Z + Math.cos(a) * (r0 - 0.04)), V(X + Math.sin(a) * (r1 - 0.04), H, Z + Math.cos(a) * (r1 - 0.04)), 0.16, stone, 6));
    const f = put(g, new THREE.Group(), X + Math.sin(b) * out, 0, Z + Math.cos(b) * out, b), w = 2 * r1 * Math.sin(Math.PI / 8);
    put(f, box(w, 0.2, 0.16, stone), 0, H - 0.1, 0.04);
    for (let k = 0; k < 6; k++) put(f, box(0.1, 0.3, 0.14, stone), -w / 2 + (k + 0.5) * (w / 6), H - 0.34, 0.03);
    if (i % 2 === 0) {
      const y = 6.4, d = 0.09;
      put(f, cyl(0.42, 0.42, 0.12, stone, 18), 0, y, d).rotation.x = Math.PI / 2;
      put(f, cyl(0.27, 0.27, 0.14, dark, 18), 0, y, d + 0.01).rotation.x = Math.PI / 2;
    }
  }
  const door = put(g, new THREE.Group(), X, 0, Z - R * mid, Math.PI);
  put(door, box(1.2, 2.1, 0.12, stone), 0, 1.05, 0.02);
  put(door, box(0.9, 1.9, 0.14, M(0x4d5b50, 0.75)), 0, 0.95, 0.04);
  for (const [i, o] of [0.02, 0.2, 0.36].entries()) put(g, new THREE.Mesh(new THREE.CylinderGeometry(r1 + o, r1 + o - 0.08, 0.14, 8, 1, false, Math.PI / 8), stone), X, H + 0.07 + i * 0.13, Z);
  put(g, cyl(r1 - 0.02, r1 - 0.02, 1.5, rust, 28), X, H + 1.15, Z);
  for (const y of [0.5, 1.15, 1.88]) put(g, cyl(r1 + 0.02, r1 + 0.02, 0.05, M(0x6d3a25, 0.85), 28), X, H + y, Z);
  ctx.addCircle(X, Z, R, ctx.groundY + H, 'building', true, false);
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

/**
  The clock tower (Torre del Rellotge), after photos: a weather station of 1883 from the Teatre
  Líric's gardens in Barcelona. Pale quoined stone with brick panels below, a tall timber door
  between a barometer and a thermometer case; above, brick between dark timber pilasters round one
  tall panel with the clock, the calendar and the moon; a square weather dial in the dormer, a fan
  of glass over it and a scaled roof. Its front faces the sea (-z). The back is a guess.
*/
export function buildCsClockTower(g: THREE.Object3D, ctx: LandmarkCtx, panes: Pane[]) {
  const { x: X, z: Z, half } = CS_CLOCK, B = half * 2 - 0.3, H1 = 3.9, U = B - 0.55, H2 = 2.5, y2 = H1 + 0.3;
  const stone = M(0xd9d0bf, 0.9), brickM = brick('#a85c40', '#a08370', 0xf0d6ca), wood = M(0x6b3a26, 0.6), dark = M(0x3a241c, 0.55), dial = M(0xf4f3ec, 0.45), ink = M(0x23262c, 0.5);
  const panel = M(0xb9c3c2, 0.5), gilt = M(0xb08a4a, 0.55, 0.2), night = M(0x24364a, 0.35, 0.2), scale = M(0x5e4436, 0.85), glass = M(0xa9c8c4, 0.2, 0.15), frame = M(0xdfe5e0, 0.6);
  const f = put(g, new THREE.Group(), X, 0, Z, Math.PI);
  const wall = (w: number, h: number, d: number, y: number) => put(f, wallUV(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), brickM), 0.8), 0, y, 0);
  const round = (r: number, t: number, m: THREE.Material, x: number, y: number, z: number) => { put(f, cyl(r, r, t, m, 28), x, y, z).rotation.x = Math.PI / 2; };
  const hands = (x: number, y: number, z: number, h: [number, number], m: [number, number]) => f.add(rod(V(x, y, z), V(x + h[0], y + h[1], z), 0.02, ink, 5), rod(V(x, y, z), V(x + m[0], y + m[1], z), 0.014, ink, 5));
  const F = B / 2;

  // Below: a plinth on a step, brick panels, quoins at the corners, a frieze with brick insets, a cornice.
  put(f, box(half * 2, 0.16, half * 2, stone), 0, 0.08, 0);
  put(f, box(B + 0.16, 0.5, B + 0.16, stone), 0, 0.4, 0);
  wall(B, H1, B, H1 / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 9; i++) {
    const w = i % 2 ? 0.44 : 0.58;
    put(f, box(w, 0.27, w, stone), sx * (F + 0.05 - w / 2), 0.79 + i * 0.29, sz * (F + 0.05 - w / 2));
  }
  put(f, box(B + 0.1, 0.5, B + 0.1, stone), 0, H1 - 0.36, 0);
  for (let i = 0; i < 4; i++) for (const [u, w] of [[-0.98, 0.36], [0, 0.96], [0.98, 0.36]] as const) {
    const a = (i * Math.PI) / 2, p = put(f, box(w, 0.16, 0.03, brickM), Math.sin(a) * (F + 0.06) + Math.cos(a) * u, H1 - 0.34, Math.cos(a) * (F + 0.06) - Math.sin(a) * u);
    p.rotation.y = a;
  }
  for (const [y, o] of [[H1 - 0.06, 0.24], [H1 + 0.06, 0.42], [H1 + 0.18, 0.3]] as const) put(f, box(B + o, 0.12, B + o, stone), 0, y, 0);

  // The door: two paneled leaves and a fanlight in a stone arch.
  const dw = 0.5, spring = 2.2;
  put(f, box(dw * 2 + 0.44, spring, 0.12, stone), 0, spring / 2, F + 0.03);
  put(f, new THREE.Mesh(new THREE.CylinderGeometry(dw + 0.22, dw + 0.22, 0.12, 24, 1, false, Math.PI / 2, Math.PI), stone), 0, spring, F + 0.03).rotation.x = -Math.PI / 2;
  put(f, new THREE.Mesh(new THREE.CylinderGeometry(dw, dw, 0.05, 24, 1, false, Math.PI / 2, Math.PI), M(0x1d2228, 0.3)), 0, spring, F + 0.09).rotation.x = -Math.PI / 2;
  put(f, new THREE.Mesh(new THREE.TorusGeometry(dw - 0.03, 0.045, 5, 20, Math.PI), wood), 0, spring, F + 0.11);
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; f.add(rod(V(0, spring, F + 0.12), V(Math.cos(a) * dw, spring + Math.sin(a) * dw, F + 0.12), 0.018, wood, 5)); }
  for (const k of [-1, 1]) {
    put(f, box(dw - 0.015, spring - 0.16, 0.06, wood), k * dw / 2, spring / 2 + 0.08, F + 0.1);
    for (const [y, h] of [[0.45, 0.42], [1.05, 0.56], [1.75, 0.56]] as const) put(f, box(dw - 0.2, h, 0.03, dark), k * dw / 2, y, F + 0.13);
    put(f, sphere(0.025, gilt, 8, 6), k * 0.06, 1.15, F + 0.16);
    // A round dial and a glazed case on either side.
    const x = k * 1.0;
    round(0.24, 0.12, dark, x, 2.28, F + 0.1);
    round(0.195, 0.14, dial, x, 2.28, F + 0.1);
    hands(x, 2.28, F + 0.18, [0, 0], [k > 0 ? 0.1 : 0.01, 0.12]);
    put(f, box(0.42, 0.06, 0.16, dark), x, 1.93, F + 0.1);
    put(f, box(0.36, 0.92, 0.12, dark), x, 1.45, F + 0.08);
    put(f, box(0.26, 0.76, 0.02, panel), x, 1.47, F + 0.15);
    if (k > 0) for (let i = 0; i < 6; i++) round(0.055, 0.02, dial, x + (i % 2 ? 0.065 : -0.065), 1.72 - Math.floor(i / 2) * 0.2, F + 0.165);
    else { put(f, box(0.1, 0.62, 0.015, dial), x, 1.47, F + 0.165); put(f, box(0.018, 0.42, 0.012, M(0xb8342e, 0.5)), x, 1.4, F + 0.178); }
  }
  windowAt(g, panes, X + F, 1.9, Z, Math.PI / 2, 0.5, 0.9, stone, null, 4);
  windowAt(g, panes, X - F, 1.9, Z, -Math.PI / 2, 0.5, 0.9, stone, null, 6);

  // Above: brick in a dark timber frame.
  const u = U / 2, yt = y2 + H2;
  wall(U, H2, U, y2 + H2 / 2);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, q = put(f, new THREE.Group(), Math.sin(a) * u, 0, Math.cos(a) * u, a);
    for (const x of i ? [-u + 0.07, -0.48, 0.48, u - 0.07] : [-u + 0.07, -0.6, 0.6, u - 0.07]) {
      put(q, box(0.15, H2, 0.1, wood), x, y2 + H2 / 2, 0.04);
      put(q, box(0.22, 0.2, 0.14, wood), x, y2 + 0.1, 0.05);
      put(q, box(0.21, 0.12, 0.15, dark), x, yt - 0.2, 0.05);
    }
    for (const x of [-(u + 0.5) / 2, (u + 0.5) / 2]) put(q, box(u - 0.55, 0.08, 0.07, wood), x, y2 + 0.85, 0.03);
    if (i === 1 || i === 3) windowAt(q, [], 0, y2 + 1.35, 0, 0, 0.42, 0.95, M(0xa8623e, 0.7), null, i);
    if (i === 1 || i === 3) put(q, box(0.42, 0.95, 0.02, M(0x1d2a33, 0.15, 0.3)), 0, y2 + 1.35, 0.01);
  }
  put(f, box(U + 0.24, 0.12, U + 0.24, dark), 0, yt - 0.02, 0);
  put(f, box(U + 0.42, 0.1, U + 0.42, wood), 0, yt + 0.09, 0);
  // The tall panel: a tiled border, the clock, two small dials, the pendulum's window and the night sky.
  const pz = u + 0.03, cy = y2 + 1.78;
  put(f, box(1.04, H2 - 0.1, 0.06, gilt), 0, y2 + H2 / 2, pz);
  for (let i = 0; i < 18; i++) for (const x of [-0.47, 0.47]) put(f, box(0.055, 0.055, 0.02, dark), x, y2 + 0.14 + i * 0.131, pz + 0.035).rotation.z = Math.PI / 4;
  put(f, box(0.82, H2 - 0.26, 0.06, panel), 0, y2 + H2 / 2, pz + 0.02);
  round(0.37, 0.08, dark, 0, cy, pz + 0.07);
  round(0.31, 0.1, dial, 0, cy, pz + 0.07);
  round(0.13, 0.102, panel, 0, cy, pz + 0.07);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; put(f, box(0.022, 0.09, 0.01, ink), Math.sin(a) * 0.25, cy + Math.cos(a) * 0.25, pz + 0.123).rotation.z = -a; }
  hands(0, cy, pz + 0.135, [-0.13, 0.08], [0.21, 0.12]);
  for (const x of [-0.27, 0.27]) { round(0.09, 0.05, dark, x, cy - 0.45, pz + 0.06); round(0.06, 0.06, x > 0 ? dial : night, x, cy - 0.45, pz + 0.06); for (const y of [0.68, 0.8]) put(f, box(0.2, 0.07, 0.02, dial), x, cy - y, pz + 0.055); }
  put(f, box(0.16, 0.44, 0.02, night), 0, cy - 0.68, pz + 0.055);
  round(0.05, 0.03, gilt, 0, cy - 0.76, pz + 0.07);
  put(f, box(0.7, 0.36, 0.02, night), 0, y2 + 0.36, pz + 0.055);
  for (let i = 0; i < 5; i++) put(f, cyl(0.11, 0.11, 0.015, M(0x6d7f8a, 0.6), 14), -0.27 + i * 0.135, y2 + 0.2 + (i % 2) * 0.05, pz + 0.07).rotation.x = Math.PI / 2;

  // The roof: a steep scaled mansard with the dormer and its fan of glass in front.
  const y3 = yt + 0.14, RH = 1.5;
  const roof = new THREE.CylinderGeometry((U * 0.62) / Math.SQRT2, (U + 0.2) / Math.SQRT2, RH, 4, 1, false, Math.PI / 4).toNonIndexed();
  roof.computeVertexNormals();
  put(f, new THREE.Mesh(roof, scale), 0, y3 + RH / 2, 0);
  for (let i = 1; i < 7; i++) { const w = U + 0.24 - (i / 7) * (U * 0.38 + 0.2); put(f, box(w, 0.035, w, wood), 0, y3 + (i / 7) * RH, 0); }
  put(f, box(U * 0.62 + 0.2, 0.1, U * 0.62 + 0.2, dark), 0, y3 + RH + 0.04, 0);
  put(f, box(1.0, 1.0, 0.9, wood), 0, y3 + 0.5, u - 0.42);
  for (const x of [-0.46, 0.46]) { put(f, box(0.12, 1.02, 0.14, dark), x, y3 + 0.51, u + 0.05); put(f, box(0.1, 0.5, 0.4, wood), x * 1.45, y3 + 0.25, u - 0.1).rotation.z = x > 0 ? 0.5 : -0.5; }
  put(f, box(0.72, 0.72, 0.05, gilt), 0, y3 + 0.48, u + 0.05);
  put(f, box(0.6, 0.6, 0.06, dial), 0, y3 + 0.48, u + 0.07);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; put(f, box(0.014, 0.05, 0.01, ink), Math.sin(a) * 0.23, y3 + 0.48 + Math.cos(a) * 0.23, u + 0.105).rotation.z = -a; }
  f.add(rod(V(-0.17, y3 + 0.42, u + 0.115), V(0.17, y3 + 0.54, u + 0.115), 0.014, ink, 5));
  put(f, box(1.3, 0.1, 1.0, dark), 0, y3 + 1.05, u - 0.36);
  const fan = (r: number, t: number, m: THREE.Material, z: number) => { put(f, new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 28, 1, false, Math.PI / 2, Math.PI), m), 0, y3 + 1.1, z).rotation.x = -Math.PI / 2; };
  fan(0.8, 0.05, glass, u);
  for (const r of [0.8, 0.52, 0.26]) put(f, new THREE.Mesh(new THREE.TorusGeometry(r, r > 0.7 ? 0.05 : 0.02, 5, 26, Math.PI), frame), 0, y3 + 1.1, u + 0.03);
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; f.add(rod(V(Math.cos(a) * 0.26, y3 + 1.1 + Math.sin(a) * 0.26, u + 0.03), V(Math.cos(a) * 0.8, y3 + 1.1 + Math.sin(a) * 0.8, u + 0.03), 0.016, frame, 5)); }
  put(f, cyl(0.016, 0.025, 1.0, ink, 5), 0, y3 + RH + 0.55, -0.1);
  f.add(rod(V(-0.3, y3 + RH + 0.8, -0.1), V(0.3, y3 + RH + 0.8, -0.1), 0.014, ink, 4));
  ctx.addBox({ x0: X - half, x1: X + half, z0: Z - half, z1: Z + half, top: ctx.groundY + yt + RH, kind: 'building' });
}

/** The gazebo, after a photo: a wide eight-sided slate roof on slim dark posts, over a flush floor. Walkers can stand in it. */
export function buildCsBandstand(g: THREE.Object3D, ctx: LandmarkCtx) {
  const { x: X, z: Z, r: R } = CS_BANDSTAND, iron = M(0x2f343b, 0.5, 0.5), slate = M(0x5b626c, 0.7), H = 2.7, N = 8;
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.05, N, 1, false, Math.PI / N), M(0xb5afa3, 0.92)), X, 0.02, Z);
  const at = (i: number, d: number, y: number) => { const a = ((i + 0.5) / N) * Math.PI * 2; return V(X + Math.sin(a) * d, y, Z + Math.cos(a) * d); };
  for (let i = 0; i < N; i++) {
    const p = at(i, R - 0.2, 0);
    put(g, cyl(0.05, 0.05, H, iron, 8), p.x, H / 2, p.z);
    put(g, cyl(0.1, 0.12, 0.1, iron, 8), p.x, 0.09, p.z);
    g.add(rod(at(i, R - 0.2, H), at(i + 1, R - 0.2, H), 0.05, iron, 6), rod(at(i, R - 0.2, H - 0.3), at(i + 1, R - 0.2, H - 0.3), 0.025, iron, 5));
    g.add(rod(at(i, R + 0.4, H + 0.06), at(i, 0.05, H + 1.92), 0.045, slate, 5));
    ctx.addCircle(p.x, p.z, 0.12, ctx.groundY + H, 'pole', true, true);
  }
  const roof = new THREE.ConeGeometry(R + 0.42, 1.85, N, 1, true, Math.PI / N).toNonIndexed();
  roof.computeVertexNormals();
  put(g, new THREE.Mesh(roof, slate), X, H + 0.97, Z);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(R + 0.4, R + 0.4, 0.05, N, 1, false, Math.PI / N), M(0x6b5a45, 0.85)), X, H + 0.06, Z);
  put(g, sphere(0.1, iron, 10, 8), X, H + 1.95, Z);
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

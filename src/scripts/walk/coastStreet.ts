/*
  Carrer d'Eduard Maristany past the port (coastGeom.ts): its asphalt, curbs and line, and the row of boat
  shops between it and the railway. The port lays the street as far as the map goes, the edge of town the rest.
*/
import * as THREE from 'three';
import { avenueAsphalt, roadLines } from './avenue';
import { offsetLine, type Pt } from './avenueGeom';
import { addPanes, type Pane } from './canalParts';
import { put, signSheet } from './civicKit';
import { COAST_HALF, COAST_SHOPS, COAST_ZEBRA, ROW_Z, SHOP_H, SHOP_STAIRS } from './coastGeom';
import type { BoxCollider } from './level';
import type { DirectBuilder } from './meshbuilder';
import { M, box, cyl, rod } from './models';
import { grassTextures, signTexture } from './textures';
import { patchGround } from './wear';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A flat strip between two lines of as many points. */
function strip(a: readonly Pt[], b: readonly Pt[], ya: number, yb: number, tile = 6) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  a.forEach((p, i) => { for (const [q, y] of [[p, ya], [b[i], yb]] as const) { pos.push(q[0], y, q[1]); uv.push(q[0] / tile, q[1] / tile); } });
  for (let k = 0; k + 3 < pos.length / 3; k += 2) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let turf: THREE.MeshStandardMaterial | undefined, red: THREE.MeshStandardMaterial | undefined;
const grass = () => { if (!turf) { const t = grassTextures(); turf = patchGround(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.95 }), 'grass'); turf.userData.noFade = true; } return turf; };
/** The red-brown pavement on both sides: the roadway's grain in brick red. */
const pavement = () => { if (!red) { red = avenueAsphalt().clone(); red.map = null; red.color.set(0xa9675a); red.userData.noFade = true; } return red; };

export interface CoastOpts {
  /** Curbs and pavements start here. */
  from?: number;
  zebra?: number; bump?: number;
  /** The quay's edge: its pavement runs out to a pale stone edge there. Otherwise it is a plain width. */
  quay?: number;
  /** On the land side: the shops' fronts from x on, or grass up to the railway at `back`, rising by `bank`. */
  shops?: { x: number; z: number };
  back: number; bank: number;
  /** Concrete stops along the water as far as here. */
  stops: number;
}
/** The roadway along `line` with its white line, curbs, red pavements, and what is beside them. */
export function layCoastRoad(root: THREE.Object3D, Y: number, line: readonly Pt[], o: CoastOpts) {
  const lay = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; root.add(q); return q; };
  lay(strip(offsetLine(line, COAST_HALF), offsetLine(line, -COAST_HALF), Y + 0.013, Y + 0.013), avenueAsphalt()).userData.baked = true;
  const edge = line.filter(([x]) => x >= (o.from ?? -Infinity)), stone = M(0xc9c0ae, 0.9), last = line[line.length - 1][1];
  const at = (d: number) => offsetLine(edge, d), H = COAST_HALF, T = Y + 0.09, C = H + 0.18, to = (z: number, l: readonly Pt[] = edge): Pt[] => l.map(([x]) => [x, z]);
  for (const g of [strip(at(C), at(H), T, T), strip(at(H), at(H), T, Y), strip(at(C), at(C), Y, T), strip(at(-H), at(-C), T, T), strip(at(-H), at(-H), Y, T), strip(at(-C), at(-C), T, Y)]) lay(g, stone);
  // Seaward: pavement, and a pale edge along the water.
  if (o.quay !== undefined) { lay(strip(at(-C), to(o.quay + 0.75), Y + 0.012, Y + 0.012), pavement()); lay(strip(to(o.quay + 0.75), to(o.quay), Y + 0.014, Y + 0.014), stone); } else lay(strip(at(-C), at(-C - 2.4), Y + 0.012, Y + 0.012), pavement());
  // Landward: pavement up to the shops, or a strip of it and grass behind.
  const green = o.shops ? edge.filter(([x]) => x <= o.shops!.x) : edge, W = C + 1.9;
  if (o.shops) { const by = edge.filter(([x]) => x >= o.shops!.x - 1); lay(strip(to(o.shops.z, by), offsetLine(by, C), Y + 0.012, Y + 0.012), pavement()); }
  lay(strip(offsetLine(green, W), offsetLine(green, C), Y + 0.012, Y + 0.012), pavement());
  const verge = offsetLine(green, W).filter(([, z]) => z < o.back - 0.2);
  lay(strip(to(o.back, verge), verge, Y + 0.02 + o.bank, Y + 0.02, 3), grass());
  // The white line down the middle.
  const mid = o.from === undefined ? edge : edge.filter(([x]) => x > o.from! + 6), lines = roadLines(Y + 0.026), gaps = [o.zebra, o.bump].filter((x): x is number => x !== undefined);
  for (let i = 0; i + 1 < mid.length; i++) {
    const [ax, az] = mid[i], [bx, bz] = mid[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * (k + 0.5)) / n, z = az + ((bz - az) * (k + 0.5)) / n;
      if (!gaps.some((q) => Math.abs(x - q) < 2)) lines.line(l / n + 0.02, 0.1, x, z, -Math.atan2(bz - az, bx - ax));
    }
  }
  if (o.zebra !== undefined) for (let k = -2; k <= 2; k++) lines.line(COAST_ZEBRA.half * 2 - 0.4, 0.44, o.zebra, last + k * 0.88);
  lines.lay(root);
  // A bump in yellow and black.
  if (o.bump !== undefined) for (let k = 0; k < 10; k++) put(root, box(0.42, 0.06, H / 5 - 0.02, M(k % 2 ? 0x24262a : 0xe8b42c, 0.7)), o.bump, Y + 0.035, last - H + (k + 0.5) * (H / 5));
  // Half-round concrete stops along the water.
  const stops: THREE.Matrix4[] = [], half = new THREE.CylinderGeometry(0.15, 0.15, 1.05, 10, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2);
  let gone = 0;
  const sea = at(-C - 0.2);
  for (let i = 0; i + 1 < sea.length; i++) {
    const [ax, az] = sea[i], [bx, bz] = sea[i + 1], l = Math.hypot(bx - ax, bz - az);
    for (; gone < l; gone += 1.9) { const x = ax + ((bx - ax) * gone) / l, z = az + ((bz - az) * gone) / l; if (x < o.stops && (o.zebra === undefined || Math.abs(x - o.zebra) > 2)) stops.push(new THREE.Matrix4().makeRotationY(-Math.atan2(bz - az, bx - ax)).setPosition(x, Y + 0.012, z)); }
    gone -= l;
  }
  for (const m of stops) { const b = new THREE.Mesh(half, stone); b.applyMatrix4(m); b.receiveShadow = true; root.add(b); }
}

interface Env {
  root: THREE.Object3D; builder: DirectBuilder; Y: number;
  addBox: (b: Omit<BoxCollider, 'district'>) => void;
  inst: Parameters<typeof addPanes>[0]; lit: THREE.Material; dark: THREE.Material;
}

/** The shops: one low white row under a terracotta band, with a walk on its roof, glass fronts, and what they sell outside. */
export function* buildCoastShops(env: Env): Generator<void, void, void> {
  const { root, builder, Y, addBox } = env, F = ROW_Z.front, B = ROW_Z.back, panes: Pane[] = [], white = 0xf1eee6, terra = 0xb4543c, steel = 0x8b9096, top = Y + SHOP_H;
  const signs = signSheet(COAST_SHOPS.map((s) => signTexture(s.name, s.sub, s.color, { bg: '#f6f2e8', aspect: 7 })), 0.6);
  // The stairs up at the hotel's end, between solid white sides, with a shut gate at their foot.
  {
    const S = SHOP_STAIRS, x1 = COAST_SHOPS[0].x0, n = 14, w = (x1 - S.x0) / n;
    for (let i = 0; i < n; i++) {
      const h = Y + ((i + 1) * SHOP_H) / n, x = S.x0 + i * w;
      builder.addBox(x, Y, F + 0.2, x + w, h, S.z1 - 0.2, 0xcfc8ba);
      for (const [a, b] of [[F, F + 0.2], [S.z1 - 0.2, S.z1]]) builder.addBox(x, Y, a, x + w + 0.01, h + 0.85, b, white);
    }
    for (let z = F + 0.25; z < S.z1 - 0.2; z += 0.14) builder.addBox(S.x0 - 0.04, Y + 0.08, z, S.x0, Y + 1.75, z + 0.03, 0x4b5258);
    for (const y of [0.08, 0.9, 1.72]) builder.addBox(S.x0 - 0.05, Y + y, F + 0.2, S.x0 + 0.01, Y + y + 0.05, S.z1 - 0.2, 0x4b5258);
    addBox({ x0: S.x0 - 0.05, x1, z0: F, z1: S.z1, top: top + 1, kind: 'building' });
  }
  for (const [a, b] of [[COAST_SHOPS[0].x0, COAST_SHOPS[1].x1], [COAST_SHOPS[2].x0, COAST_SHOPS[3].x1]]) {
    builder.addBox(a, Y, F, b, top, B, white);
    builder.addBox(a - 0.02, Y, F - 0.04, b + 0.02, Y + 0.3, B + 0.04, 0xb9b2a6);
    // The band stands out over the fronts; the walk on the roof has a rail.
    builder.addBox(a - 0.05, top - 0.72, F - 0.34, b + 0.05, top + 0.1, F + 0.1, terra);
    builder.addBox(a, top, F, b, top + 0.06, B, 0xb98a76);
    for (const y of [0.5, 0.98]) builder.addBox(a, top + y, F - 0.02, b, top + y + 0.045, F + 0.03, steel);
    for (let x = a + 0.05; x <= b; x += (b - a - 0.1) / Math.round((b - a) / 1.6)) builder.addBox(x - 0.025, top, F - 0.02, x + 0.025, top + 1, F + 0.03, steel);
    addBox({ x0: a, x1: b, z0: F - 0.04, z1: B, top: top + 1, kind: 'building' });
  }
  for (const [k, s] of COAST_SHOPS.entries()) {
    const len = s.x1 - s.x0, mid = (s.x0 + s.x1) / 2, bar = new THREE.Color(s.color).getHex(), w = Math.min(len - 1, 4.6);
    put(root, signs(k, w, w / 7), mid, Y + 2.98, F - 0.05, Math.PI);
    const bay = (len - 0.5) / 3;
    for (let i = 0; i < 3; i++) {
      const x = s.x0 + 0.25 + bay * (i + 0.5), door = i === s.door, foot = door ? 0.05 : 0.5;
      panes.push({ x, y: Y + (foot + 2.5) / 2, z: F - 0.07, ry: Math.PI, w: bay - 0.4, h: 2.5 - foot, lit: true });
      for (const e of [-1, 0, 1]) if (e || !door) builder.addBox(x + e * (bay / 2 - 0.16) - 0.04, Y + foot, F - 0.11, x + e * (bay / 2 - 0.16) + 0.04, Y + 2.55, F, bar);
      if (door) builder.addBox(x - bay / 2 + 0.2, Y + 1.0, F - 0.12, x + bay / 2 - 0.2, Y + 1.08, F - 0.06, 0xd8dbdc);
      if (i !== 1) panes.push({ x, y: Y + 2.1, z: B + 0.04, ry: 0, w: 1.1, h: 0.9, lit: false });
    }
    // What they sell, before the first bay.
    const x = s.x0 + 0.25 + bay / 2, z = F - 0.55, half = bay / 2 - 0.15;
    if (s.stock === 'kayaks') {
      for (const e of [-1, 1]) { root.add(rod(V(x + e * half * 0.7, Y, z), V(x + e * half * 0.7, Y + 1.75, z), 0.035, M(0x6d757c, 0.5, 0.5), 6)); }
      [0xf2a02c, 0xd8432f, 0x2f8fa8].forEach((c, i) => {
        const hull = put(root, new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), M(c, 0.45)), x, Y + 0.38 + i * 0.58, z - 0.1);
        hull.scale.set(half * 1.05, 0.16, 0.3); hull.castShadow = true;
        const seat = put(root, new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), M(0x23282c, 0.8)), x, Y + 0.46 + i * 0.58, z - 0.14); seat.scale.set(0.34, 0.1, 0.2);
      });
    } else if (s.stock === 'tanks') {
      for (let i = 0; i < 6; i++) {
        const c = [0xf2c230, 0xd8dbdc, 0xf26c22][i % 3], tx = x - half + 0.25 + i * ((half * 2 - 0.5) / 5);
        put(root, cyl(0.12, 0.12, 0.62, M(c, 0.35, 0.3), 14), tx, Y + 0.33, z); put(root, new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 8), M(c, 0.35, 0.3)), tx, Y + 0.64, z); put(root, cyl(0.035, 0.035, 0.12, M(0x8b9096, 0.35, 0.7), 8), tx, Y + 0.8, z);
      }
      // Wetsuits on a rail over them.
      root.add(rod(V(x - half, Y + 2.3, z), V(x + half, Y + 2.3, z), 0.022, M(0x8b9096, 0.4, 0.6), 6));
      for (const e of [-1, 1]) root.add(rod(V(x + e * half, Y, z), V(x + e * half, Y + 2.3, z), 0.022, M(0x8b9096, 0.4, 0.6), 6));
      [0x1d2226, 0x23404f, 0x1d2226].forEach((c, i) => {
        const sx = x + (i - 1) * half * 0.62;
        put(root, box(0.42, 0.62, 0.1, M(c, 0.85)), sx, Y + 1.9, z);
        for (const e of [-1, 1]) { put(root, box(0.15, 0.62, 0.09, M(c, 0.85)), sx + e * 0.12, Y + 1.32, z); const arm = put(root, box(0.11, 0.56, 0.08, M(i === 1 ? 0xf2c230 : 0x2f8fa8, 0.85)), sx + e * 0.29, Y + 1.9, z); arm.rotation.z = e * 0.18; }
      });
    } else if (s.stock === 'sails') {
      // A mended sail hung up to dry, and rolled ones in a tub.
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-half, 0.35, 0, half, 0.35, 0, -half, 2.5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); g.computeVertexNormals();
      const sail = put(root, new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xf4f1e6, roughness: 0.9, side: THREE.DoubleSide })), x, Y, F - 0.24); sail.castShadow = true;
      put(root, box(0.44, 0.34, 0.03, M(0xc8503a, 0.9)), x - half * 0.45, Y + 0.95, F - 0.25);
      put(root, cyl(0.26, 0.22, 0.6, M(0x5a4632, 0.9), 14), x + half * 0.5, Y + 0.3, z);
      [[-0.1, 0], [0.09, 0.06], [0.02, -0.1]].forEach(([dx, dz], i) => put(root, cyl(0.065, 0.065, 1.5, M([0xf4f1e6, 0x3d73c7, 0xe8dcc0][i], 0.9), 10), x + half * 0.5 + dx, Y + 0.95, z + dz).rotation.set(dz, 0, -dx));
    } else {
      // Rods in a rack, crates and floats.
      for (let i = 0; i < 6; i++) root.add(rod(V(x - half + 0.15 + i * 0.2, Y + 0.05, z), V(x - half + 0.25 + i * 0.2, Y + 2.3, F - 0.1), 0.014, M([0x2a2e33, 0x8a5a2a, 0x2a5aa8][i % 3], 0.5), 5));
      put(root, box(1.25, 0.07, 0.08, M(0x7a5a3c, 0.9)), x - half + 0.7, Y + 0.95, z + 0.2);
      builder.addBox(x + 0.1, Y, z - 0.25, x + half, Y + 0.34, z + 0.25, 0x4f7f9a); builder.addBox(x + 0.16, Y + 0.34, z - 0.2, x + half - 0.1, Y + 0.64, z + 0.22, 0xd9d3c4);
      [0xf26c22, 0xf4f1e6, 0xd8432f].forEach((c, i) => put(root, new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), M(c, 0.5)), x + 0.32 + i * 0.22, Y + 0.72, z));
    }
    addBox({ x0: x - half, x1: x + half, z0: z - 0.35, z1: F, top: Y + 1.6, kind: 'crates' });
    yield;
  }
  addPanes(env.inst, panes, 0, 0, 0, env.lit, env.dark);
}

/** An old anchor on a stone, on the corner between the street, the canal's cover and the tracks. */
export function makeAnchor() {
  const g = new THREE.Group(), iron = M(0x2b3036, 0.6, 0.5);
  put(g, box(1.7, 0.36, 1.1, M(0xb9b0a0, 0.92)), 0, 0.18, 0);
  put(g, cyl(0.07, 0.09, 1.9, iron, 10), 0, 1.3, 0);
  put(g, new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 20), iron), 0, 2.4, 0);
  put(g, cyl(0.05, 0.05, 1.1, iron, 8), 0, 2.02, 0).rotation.x = Math.PI / 2;
  const arms = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.075, 8, 24, Math.PI), iron), 0, 1.16, 0); arms.rotation.z = Math.PI;
  for (const e of [-1, 1]) { const f = put(g, new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.36, 4), iron), e * 0.74, 1.24, 0); f.rotation.z = e * -0.3; }
  return g;
}

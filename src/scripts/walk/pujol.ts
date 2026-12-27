/*
  Avinguda d'en Martí Pujol (pujolGeom.ts), a district of its own: the roadway, the open cut its two
  lanes go down, the planes, and what stands on the pavements. The houses are blocks of the town and
  the plaza (`front.kind` in pujolFronts.ts); the traffic is Plaça de Pompeu Fabra's (pompeuTraffic.ts).
*/
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, box, cafeChairs, cyl, makeBench, makeBin, makeCafeSet, makeHeras, makePlaneTree, rod } from './models';
import { addTreeCurb, evenShadows, put } from './civicKit';
import { avenueAsphalt, roadLines } from './avenue';
import { patch, tinted, wallAlong } from './pompeuFabra';
import { makeCar } from './vehicles';
import { makeShrub } from './foliage';
import { addClutter } from './clutter';
import { emitArt } from './streetArt';
import { bakeSteps } from './bake';
import { concreteTexture, signTexture } from './textures';
import { freeTree, type ColliderGrid, type District } from './world';
import type { InstanceSink } from './layout';
import type { BoxCollider, CircleCollider } from './level';
import {
  CUT, MAST, PUJOL, PUJOL_ASPHALT, PUJOL_BENCHES, PUJOL_BINS, PUJOL_CONTAINERS, PUJOL_KIOSK, PUJOL_MASTS, PUJOL_PARKED, PUJOL_PLANES, PUJOL_ROAD, PUJOL_SCOOTERS,
  PUJOL_SIGNALS, PUJOL_TABLES, PUJOL_WAY_SIGN, PUJOL_YOUNG, PUJOL_ZEBRAS, SHELTER, SHELTERS, SIDE_LANE, SIDE_STREETS, cutDrop, type Pt,
} from './pujolGeom';
import { brickWall, tunnelConcrete } from './seaRoad';

export interface PujolEnv {
  groundY: number;
  grid: ColliderGrid;
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) => THREE.Mesh;
  newInstancer: () => InstanceSink & { build(assign: (x: number, z: number) => THREE.Object3D): void };
  mats: { panot: THREE.Material; panotTile: number; lampGlass: THREE.Material };
}

export function makePujolDistrict(env: PujolEnv): District {
  const Y = env.groundY;
  const d: District = {
    id: 'pujol', label: "Avinguda d'en Martí Pujol", bounds: { x0: PUJOL.x0, x1: 70, z0: PUJOL.z0, z1: PUJOL.z1 }, root: new THREE.Group(),
    floor: () => Y,
    surface: () => 'paving',
    built: false, baked: false, state: 'standin',
    build: () => build(env, d),
    bake: () => bakeSteps(d.root, PUJOL.z0, 160),
    unload: () => { freeTree(d.root); d.root.clear(); },
  };
  d.root.name = d.id;
  return d;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const STEEL = () => M(0x3a4046, 0.5, 0.45);
let concreteM: THREE.MeshStandardMaterial | undefined, clearM: THREE.MeshStandardMaterial | undefined;
function concrete() {
  if (!concreteM) { const c = concreteTexture('#c9c4b8'); concreteM = new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.92 }); }
  return concreteM;
}
const clear = () => (clearM ??= new THREE.MeshStandardMaterial({ color: 0xbcd0d2, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false }));

/** Strips of road that follow the ramp: [x0, x1, z0, z1] each, `lift` over it. */
function rampStrips(strips: readonly (readonly [number, number, number, number])[], lift: number, tile: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x0, x1, z0, z1] of strips) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, Math.max(1, Math.round(z1 - z0)));
    geo.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) { p.setY(i, lift - cutDrop(p.getZ(i))); uv.setXY(i, p.getX(i) / tile, -p.getZ(i) / tile); }
    geo.computeVertexNormals();
    parts.push(geo);
  }
  return mergeGeometries(parts);
}

/** The roadway and its paint, and the cut with its walls and its mouth; the way on under the street is seaRoad.ts. */
/** The colliders round the cut stop only who is up on the street. */
const Y0 = -0.2;
function* roadway(g: THREE.Object3D, addBox: (b: Omit<BoxCollider, 'district'>) => void) {
  const still = (m: THREE.Mesh) => { m.receiveShadow = true; m.userData.baked = true; g.add(m); return m; };
  still(patch(PUJOL_ASPHALT, 0.008, avenueAsphalt(), 6));
  const walk = CUT.x0 + CUT.half * 2;
  still(new THREE.Mesh(rampStrips([[CUT.x0, walk, CUT.z0, CUT.z1]], 0.008, 6), avenueAsphalt()));
  // The raised walk on the Barcelona side.
  g.add(wallAlong(Array.from({ length: 18 }, (_, i) => [(walk + CUT.x1) / 2, CUT.z0 + i * 2] as Pt), CUT.walk, (_, z) => -cutDrop(z) - 0.02, (_, z) => 0.134 * Math.min(1, cutDrop(z) / 0.3) - cutDrop(z) + 0.004, tunnelConcrete()));
  const curb = M(0xbdb7aa, 0.9), W = PUJOL_ROAD.x - PUJOL_ROAD.half, E = SIDE_LANE.x1;
  g.add(wallAlong([[W - 0.1, 158.4], [W - 0.1, 98], [CUT.x0 - 0.1, CUT.z1]], 0.2, () => -0.05, () => 0.08, curb));
  g.add(wallAlong([[E + 0.1, SIDE_LANE.z0 - 0.1], [E + 0.1, 158.4]], 0.2, () => -0.05, () => 0.08, curb));
  // The lane runs out level with La Rambla, between posts that keep cars off it.
  for (let x = SIDE_LANE.x0 + 0.4; x < E; x += 1.6) { put(g, cyl(0.055, 0.06, 0.8, STEEL(), 10), x, 0.4, SIDE_LANE.z0 + 0.5); addBox({ x0: x - 0.07, x1: x + 0.07, z0: SIDE_LANE.z0 + 0.43, z1: SIDE_LANE.z0 + 0.57, top: 0.8, kind: 'bollard' }); }
  g.add(wallAlong([[SIDE_LANE.x0 - 0.1, CUT.z0 - 0.2], [SIDE_LANE.x0 - 0.1, SIDE_LANE.z0 - 0.1]], 0.2, () => -0.05, () => 0.08, curb));

  const paint = roadLines(0.026), P = PUJOL_ROAD, laneE = P.x + P.half - P.bay, laneW = P.x - P.half + P.bay;
  for (const z of PUJOL_ZEBRAS) for (let x = P.x - P.half + 0.5; x < P.x + P.half; x += 1) paint.line(0.5, 3, x, z);
  const clearOf = (z: number, pad: number) => PUJOL_ZEBRAS.every((q) => Math.abs(q - z) > pad);
  // A double line down the middle, and the lines the parked cars stand behind.
  for (let z = 101.6; z < 158; z += 1) if (clearOf(z, 2.6)) { for (const s of [-1, 1]) paint.line(0.1, 1.02, P.x + s * 0.11, z); }
  for (let z = 104; z < 154; z += 1.3) if (clearOf(z, 3.4)) { paint.line(0.1, 0.8, laneW, z); paint.line(0.1, 0.8, laneE, z); }
  for (let z = 41; z < 88; z += 2.4) paint.line(0.1, 1.2, SIDE_LANE.x1 - 2.2, z);
  for (const z of PUJOL_ZEBRAS) { if (z > 150) continue; paint.line(3, 0.3, P.x + 1.6, z + 2.4); paint.line(3, 0.3, P.x - 1.6, z - 2.4); }
  // The wedge where the lanes part: a hatched nose in front of the wall.
  for (let i = 0; i < 6; i++) { const z = 90.6 + i * 1.05, w = 1.5 * (1 - i / 7); paint.line(w, 0.22, CUT.x1 + 0.25 + i * 0.12, z, 0.6); }
  // Arrows: straight on, and down into the cut.
  for (const [x, z, up] of [[53.05, 109, -1], [53.05, 140, -1], [49.95, 112, 1], [49.95, 146, 1]]) {
    paint.line(0.16, 1.7, x, z);
    for (const s of [-1, 1]) paint.line(0.14, 0.8, x + s * 0.2, z + up * 0.78, -s * up * 0.55);
  }
  paint.lay(g);
  const dashes: [number, number, number, number][] = [];
  for (let z = CUT.z0 + 1; z < CUT.z1 - 1; z += 3) dashes.push([CUT.x0 + CUT.half - 0.06, CUT.x0 + CUT.half + 0.06, z, z + 1.8]);
  for (const x of [CUT.x0 + 0.14, walk - 0.26]) dashes.push([x, x + 0.12, CUT.z0, CUT.z1]);
  const cutPaint = new THREE.Mesh(rampStrips(dashes, 0.03, 1), M(0xe4e1d6, 0.8, 0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  still(cutPaint);
  yield;

  // ---- The cut's walls ----
  const line = (x: number, z0: number, z1: number): Pt[] => { const n = Math.ceil((z1 - z0) / 2); return Array.from({ length: n + 1 }, (_, i) => [x, z0 + ((z1 - z0) * i) / n] as Pt); };
  const down = (_: number, z: number) => -cutDrop(z) - 0.06, h = CUT.wall / 2, dark = M(0x4a4d50, 0.85), pale = M(0xe6e2d6, 0.85);
  g.add(brickWall(line(CUT.x0, CUT.z0, CUT.z1), 1, CUT.wall, down, () => 0.16), brickWall(line(CUT.x1, CUT.z0, CUT.z1), -1, CUT.wall, down, () => 0.02));
  // A pale band along the foot of the walls, where headlights would find it.
  for (const s of [0, 1]) g.add(wallAlong(line(s ? CUT.x1 - 0.02 : CUT.x0 + 0.02, CUT.z0, CUT.z1 - 8), 0.04, (_, z) => 0.5 - cutDrop(z), (_, z) => 0.95 - cutDrop(z), pale));
  // The parapet beside the lane: dark panels between posts, under a rail.
  g.add(wallAlong([[CUT.x1 + h, CUT.z0 - 0.12], [CUT.x1 + h, CUT.z1]], 0.16, () => 0.02, () => 0.86, dark), wallAlong([[CUT.x1 + h, CUT.z0 - 0.12], [CUT.x1 + h, CUT.z1]], 0.3, () => 0.86, () => 0.96, M(0xb9b5aa, 0.85)));
  addBox({ x0: CUT.x1 - 0.03, x1: CUT.x1 + CUT.wall + 0.03, z0: CUT.z0 - 0.25, z1: CUT.z1 - 2, top: 0.96, minY: Y0, kind: 'wall' });
  addBox({ x0: CUT.x1 - 0.03, x1: CUT.x1 + CUT.wall + 0.03, z0: CUT.z1 - 2, z1: CUT.z1, top: 0.96, kind: 'wall' });
  // The fence on the Montgat side: gray slats on a low curb.
  const slat = M(0x9aa1a5, 0.5, 0.4), X = CUT.x0 - h;
  for (let z = CUT.z0 + 0.1; z < CUT.z1; z += 0.24) put(g, box(0.035, 0.92, 0.07, slat), X, 0.62, z).castShadow = false;
  for (const y of [0.24, 1.08]) put(g, box(0.05, 0.05, CUT.z1 - CUT.z0, slat), X, y, (CUT.z0 + CUT.z1) / 2);
  for (let z = CUT.z0; z <= CUT.z1 + 0.01; z += (CUT.z1 - CUT.z0) / 14) put(g, box(0.09, 1.12, 0.09, STEEL()), X, 0.6, z);
  addBox({ x0: X - 0.1, x1: X + 0.1, z0: CUT.z0 - 0.25, z1: CUT.z1 - 2, top: 1.14, minY: Y0, kind: 'fence' });
  addBox({ x0: X - 0.1, x1: X + 0.1, z0: CUT.z1 - 2, z1: CUT.z1, top: 1.14, kind: 'fence' });
  // The mouth: the edge of the deck, its parapet, the height mark, and the dark.
  const cx = (CUT.x0 + CUT.x1) / 2, w = CUT.x1 - CUT.x0 + CUT.wall * 2;
  put(g, box(w, 0.72, 0.3, concrete()), cx, -0.375, CUT.z0 - 0.15);
  put(g, box(w, 0.86, 0.16, dark), cx, 0.43, CUT.z0 - 0.12);
  put(g, box(w, 0.1, 0.3, M(0xb9b5aa, 0.85)), cx, 0.91, CUT.z0 - 0.12);
  addBox({ x0: CUT.x0 - CUT.wall, x1: CUT.x1 + CUT.wall, z0: CUT.z0 - 0.27, z1: CUT.z0 + 0.03, top: 0.96, minY: Y0, kind: 'wall' });
  for (let i = 0; i < 11; i++) put(g, box((CUT.x1 - CUT.x0) / 11, 0.16, 0.02, M(i % 2 ? 0xf0eee6 : 0xc23b32, 0.7)), CUT.x0 + ((CUT.x1 - CUT.x0) / 11) * (i + 0.5), -0.62, CUT.z0 + 0.012);
  // A sign on each side of the ramp: how high the tunnel is, and the walk down to the beach.
  for (const walk of [false, true]) {
    const s = new THREE.Group(), x = walk ? CUT.x1 + 0.12 : CUT.x0 - 0.45, ink = M(walk ? 0xf4f1ea : 0x1c1d1f, 0.8);
    put(s, cyl(0.03, 0.03, 2.4, STEEL(), 8), 0, 1.2, 0);
    for (const [r, t, c] of walk ? [[0.3, 0.03, 0xf4f1ea], [0.275, 0.045, 0x1f5f9e]] : [[0.3, 0.03, 0xc22f2a], [0.235, 0.045, 0xf4f1ea]]) put(s, cyl(r, r, t, M(c, 0.6), 22), 0, 2.15, 0.03).rotation.x = Math.PI / 2;
    if (walk) {
      // Somebody walking, in five strokes.
      put(s, cyl(0.03, 0.03, 0.02, ink, 8), 0.01, 2.27, 0.056).rotation.x = Math.PI / 2;
      for (const [px, py, l, a] of [[0, 2.17, 0.13, 0], [0.035, 2.06, 0.13, 0.4], [-0.035, 2.06, 0.13, -0.4], [0.05, 2.17, 0.1, 0.7], [-0.05, 2.17, 0.1, -0.7]]) put(s, box(0.028, l, 0.012, ink), px, py, 0.058).rotation.z = a;
    } else {
      // Two marks with a bar between: the height limit.
      put(s, box(0.2, 0.035, 0.012, ink), 0, 2.15, 0.058);
      for (const e of [-1, 1]) put(s, new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.07, 3), ink), 0, 2.15 + e * 0.12, 0.058).rotation.z = e > 0 ? Math.PI : 0;
    }
    put(g, s, x, 0, CUT.z1 + 0.25);
  }
  yield;
}

/** A tall steel mast whose long arm hangs over the road. */
function makeMast(glass: THREE.Material, side: 1 | -1) {
  const g = new THREE.Group(), s = STEEL();
  put(g, cyl(0.13, 0.15, 0.5, s, 10), 0, 0.25, 0);
  put(g, cyl(0.055, 0.09, MAST.h, s, 10), 0, MAST.h / 2, 0);
  g.add(rod(V(0, MAST.h - 0.5, 0), V(side * MAST.arm, MAST.h, 0), 0.035, s, 6), rod(V(0, 4.3, 0), V(-side * 0.8, 4.5, 0), 0.028, s, 6));
  put(g, box(0.6, 0.09, 0.24, s), side * (MAST.arm + 0.1), MAST.h + 0.02, 0);
  put(g, box(0.5, 0.03, 0.18, glass), side * (MAST.arm + 0.1), MAST.h - 0.035, 0);
  put(g, box(0.4, 0.08, 0.2, s), -side * 0.9, 4.52, 0);
  put(g, box(0.32, 0.03, 0.15, glass), -side * 0.9, 4.47, 0);
  return g;
}

/** A bus shelter, open toward +z: glass back and end, a flat roof, a bench, a lit poster. */
function makeShelter() {
  const g = new THREE.Group(), s = STEEL(), { len, deep } = SHELTER;
  for (const x of [-len / 2 + 0.08, len / 2 - 0.08]) put(g, box(0.09, 2.45, 0.09, s), x, 1.22, -deep / 2 + 0.1);
  put(g, box(len, 0.12, deep, s), 0, 2.5, 0);
  put(g, box(len - 0.2, 0.02, deep - 0.16, M(0xdfe5e4, 0.6)), 0, 2.43, 0);
  const pane = (w: number, d: number, x: number, z: number) => { const m = put(g, box(w, 1.9, d, clear()), x, 1.35, z); m.castShadow = false; return m; };
  pane(len - 1.4, 0.02, -0.6, -deep / 2 + 0.1);
  pane(0.02, deep - 0.3, -len / 2 + 0.08, 0.05);
  put(g, box(1.2, 1.95, 0.16, s), len / 2 - 0.72, 1.3, -deep / 2 + 0.1);
  const ad = signTexture('Festa Major', 'Agost a Badalona', '#c23b32', { bg: '#2f6f86', fg: '#f6efe0', aspect: 0.62 });
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.7), new THREE.MeshStandardMaterial({ map: ad, roughness: 0.4 })), len / 2 - 0.72, 1.32, -deep / 2 + 0.185);
  put(g, box(1.9, 0.05, 0.34, M(0x8c5a36, 0.8)), -0.7, 0.47, -deep / 2 + 0.36);
  for (const x of [-1.4, 0]) put(g, box(0.05, 0.45, 0.28, s), x, 0.23, -deep / 2 + 0.36);
  put(g, box(0.5, 0.42, 0.04, M(0xc23b32, 0.5)), -len / 2 + 0.4, 2.78, 0.3);
  return g;
}

/** The newspaper kiosk: blue panels, a counter window, and a white barrel for a roof. */
function makeBarrelKiosk(half: number) {
  const g = new THREE.Group(), blue = M(0x2c5f9c, 0.55), deep = M(0x1f4778, 0.6), white = M(0xf1f0ea, 0.6), w = half * 2;
  put(g, box(w, 0.12, w * 1.5, M(0x8f8a80, 0.9)), 0, 0.06, 0);
  put(g, box(w - 0.1, 2.2, w * 1.5 - 0.1, blue), 0, 1.2, 0);
  for (const z of [-1, 0, 1]) put(g, box(w - 0.04, 2.2, 0.06, deep), 0, 1.2, z * (w * 0.75 - 0.08));
  const barrel = put(g, new THREE.Mesh(new THREE.CylinderGeometry(half + 0.12, half + 0.12, w * 1.5 + 0.3, 20, 1, false, 0, Math.PI), white), 0, 2.3, 0);
  barrel.rotation.set(0, Math.PI / 2, Math.PI / 2, 'YXZ');
  put(g, box(0.05, 1.05, w * 1.5 - 0.7, M(0x20242a, 0.5)), -half + 0.04, 1.55, 0);
  put(g, box(0.4, 0.05, w * 1.5 - 0.5, white), -half - 0.12, 1.0, 0);
  // Papers along the counter.
  for (let i = 0; i < 5; i++) put(g, box(0.24, 0.03, 0.2, M([0xe9e4d6, 0xc94f43, 0xe2b04a, 0x5f8fae, 0xe9e4d6][i], 0.8)), -half - 0.13, 1.04, -0.64 + i * 0.31);
  g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  return g;
}

/** A young tree tied to two stakes. */
function makeYoungTree(seed: number) {
  const g = new THREE.Group(), stake = M(0x9a7b52, 0.9);
  put(g, cyl(0.03, 0.045, 2.7, M(0x7d6a55, 0.9), 7), 0, 1.35, 0);
  for (const s of [-1, 1]) put(g, cyl(0.03, 0.03, 1.7, stake, 6), s * 0.26, 0.85, 0);
  put(g, box(0.56, 0.05, 0.03, stake), 0, 1.45, 0);
  put(g, makeShrub(seed, 0.72, 0.8), 0, 2.45, 0);
  put(g, makeShrub(seed + 2, 0.45, 0.55), 0.22, 3.25, 0.1);
  return g;
}

/** A traffic light: `face` 1 is toward +z. */
function makeSignal(face: 1 | -1) {
  const g = new THREE.Group(), s = STEEL();
  put(g, cyl(0.05, 0.06, 2.7, s, 8), 0, 1.35, 0);
  put(g, box(0.26, 0.76, 0.2, M(0x202326, 0.6)), 0, 2.75, 0);
  [0xc8372f, 0x5a4a1e, 0x1f4a2c].forEach((c, i) => { put(g, cyl(0.08, 0.08, 0.03, M(c, 0.4, 0, i ? {} : { emissive: 0xb02018, emissiveIntensity: 0.8 }), 12), 0, 2.98 - i * 0.23, face * 0.11).rotation.x = Math.PI / 2; });
  return g;
}

function* build(env: PujolEnv, d: District): Generator<void, void, void> {
  const Y = env.groundY, g = new THREE.Group();
  g.position.y = Y;
  d.root.add(g);
  const addBox = (b: Omit<BoxCollider, 'district'>) => env.grid.addBox({ ...b, top: b.top + Y, ...(b.minY === undefined ? {} : { minY: b.minY + Y }), district: d.id });
  const addCircle = (x: number, z: number, r: number, top: number, kind: string, canPee = false, canWhirl = false) => {
    const c: CircleCollider = { x, z, r, top: top + Y, kind, canPee, canWhirl, marked: false, district: d.id };
    if (canWhirl || kind === 'tree') c.obstacle = { x, z, r, kind: 'pole' };
    else if (['table', 'bin'].includes(kind)) c.obstacle = { x, z, r, kind: 'furniture' };
    env.grid.addCircle(c);
  };

  // ---- Paving everywhere but over the cut ----
  const P = PUJOL, [w0, w1] = [CUT.x0 - CUT.wall, CUT.x1 + CUT.wall];
  for (const [x0, x1, z0, z1] of [[P.x0, P.x1, CUT.z1, P.z1], [P.x0, w0, CUT.z0, CUT.z1], [w1, P.x1, CUT.z0, CUT.z1], [P.x0, P.x1, P.z0, CUT.z0], ...SIDE_STREETS.map((s) => [P.x1, 70, s.z0, s.z1])]) {
    d.root.add(env.ground(x0, x1, z0, z1, Y, env.mats.panot, env.mats.panotTile));
  }
  yield* roadway(g, addBox);

  // ---- Trees ----
  const planes = [71, 72, 73].map((s) => makePlaneTree(s));
  for (const [i, [x, z]] of PUJOL_PLANES.entries()) {
    const { group, radius } = planes[i % 3], t = group.clone(), k = 0.86 + ((i * 37) % 10) / 60;
    t.scale.setScalar(k);
    put(g, t, x, 0, z, i * 1.9);
    addTreeCurb(g, x, z, 0.62);
    addCircle(x, z, radius * k, 5, 'tree', true, true);
  }
  yield;
  for (const [i, [x, z]] of PUJOL_YOUNG.entries()) { put(g, makeYoungTree(i + 3), x, 0, z, 1.4 + i); addTreeCurb(g, x, z, 0.5); addCircle(x, z, 0.16, 3, 'tree', true, true); }
  yield;

  // ---- What stands on the pavements ----
  for (const [x, z, side] of PUJOL_MASTS) { put(g, makeMast(env.mats.lampGlass, side), x, 0, z); addCircle(x, z, 0.15, MAST.h, 'lamp', true, true); }
  for (const [x, z] of SHELTERS) {
    const east = x > PUJOL_ROAD.x, back = x + (east ? 1 : -1) * (SHELTER.deep / 2 - 0.1);
    put(g, makeShelter(), x, 0, z, east ? -Math.PI / 2 : Math.PI / 2);
    addBox({ x0: Math.min(back, back - (east ? 0.42 : -0.42)), x1: Math.max(back, back - (east ? 0.42 : -0.42)), z0: z - SHELTER.len / 2, z1: z + SHELTER.len / 2, top: 2.5, kind: 'shelter' });
  }
  {
    // All the shelters' panes as one: glass is left out of the bake.
    g.updateWorldMatrix(true, true);
    const panes: THREE.Mesh[] = [], back = g.matrixWorld.clone().invert();
    g.traverse((o) => { if ((o as THREE.Mesh).material === clear()) panes.push(o as THREE.Mesh); });
    const one = new THREE.Mesh(mergeGeometries(panes.map((m) => m.geometry.clone().applyMatrix4(back.clone().multiply(m.matrixWorld)))), clear());
    for (const m of panes) m.removeFromParent();
    g.add(one);
  }
  const K = PUJOL_KIOSK;
  put(g, makeBarrelKiosk(K.half), K.x, 0, K.z);
  addBox({ x0: K.x - K.half - 0.2, x1: K.x + K.half, z0: K.z - K.half * 1.5, z1: K.z + K.half * 1.5, top: 3, kind: 'kiosk' });
  yield;
  for (const [x, z, a] of PUJOL_BENCHES) { put(g, makeBench(), x, 0, z, a); addBox({ x0: x - 0.35, x1: x + 0.35, z0: z - 0.95, z1: z + 0.95, top: 0.5, kind: 'bench' }); }
  for (const [x, z] of PUJOL_BINS) { put(g, makeBin(), x, 0, z); addCircle(x, z, 0.24, 0.95, 'bin', true); }
  for (const [i, [x, z]] of PUJOL_TABLES.entries()) {
    put(g, makeCafeSet([0xe9e4d6, 0xb0382f][i >> 1]), x, 0, z, i * 0.7 + 1.2);
    addCircle(x, z, 0.42, 0.8, 'table');
    for (const [cx, cz] of cafeChairs(x, z, i * 0.7 + 1.2)) addCircle(cx, cz, 0.24, 0.87, 'chair');
  }
  yield;
  for (const [i, [x, z]] of PUJOL_SIGNALS.entries()) { put(g, makeSignal(i % 2 ? -1 : 1), x, 0, z); addCircle(x, z, 0.08, 3.1, 'pole', true); }
  {
    const S = PUJOL_WAY_SIGN, s = new THREE.Group();
    put(s, cyl(0.045, 0.045, 3.1, STEEL(), 8), 0, 1.55, 0);
    for (const [i, [t, sub]] of [['Platja', 'Rambla · Estació'], ['Centre', 'Mercat · Plaça de la Vila']].entries()) {
      const map = signTexture(t, sub, '#ffffff', { bg: '#1f5f9e', fg: '#ffffff', aspect: 3 });
      put(s, box(1.5, 0.46, 0.05, M(0xdfe5e8, 0.5)), 0, 2.85 - i * 0.56, 0);
      for (const f of [-1, 1]) put(s, new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.42), new THREE.MeshStandardMaterial({ map, roughness: 0.5 })), 0, 2.85 - i * 0.56, f * 0.03, f < 0 ? Math.PI : 0);
    }
    put(g, s, S.x, 0, S.z);
    addCircle(S.x, S.z, 0.09, 3.1, 'pole', true);
  }
  yield;
  for (const [x, z, ry, paint] of PUJOL_PARKED) {
    put(g, makeCar('car', paint, false), x, 0.012, z, ry);
    addBox({ x0: x - 0.86, x1: x + 0.86, z0: z - 2.05, z1: z + 2.05, top: 1.4, kind: 'car' });
    yield;
  }
  // The side streets are dug up at their far ends.
  for (const s of SIDE_STREETS) {
    const n = Math.round((s.z1 - s.z0) / 2.9), w = (s.z1 - s.z0) / n;
    for (let i = 0; i < n; i++) put(g, makeHeras(w), s.x1, 0, s.z0 + w * (i + 0.5), Math.PI / 2);
    addBox({ x0: s.x1 - 0.08, x1: s.x1 + 0.08, z0: s.z0, z1: s.z1, top: 2, kind: 'fence' });
  }
  yield;

  // ---- Flowers over the ocher house, and a climber up the one beside it ----
  const petals: [number, number, number] = [4.4, 0.3, 3.1];
  for (let i = 0; i < 20; i++) {
    const u = i / 19, z = 98.6 + u * 5.4, top = 7.6 - Math.abs(u - 0.45) * 2.6 - (i % 3) * 0.9;
    put(g, tinted(makeShrub(i, 0.62 + (i % 4) * 0.08, 0.6), petals), 61.78 + (i % 2) * 0.14, top - 0.5, z, i * 1.3);
    if (i % 4 === 0) put(g, makeShrub(i + 1, 0.5, 0.5), 61.9, top - 0.95, z + 0.2, i);
  }
  for (let i = 0; i < 18; i++) put(g, makeShrub(i, 0.5 + (i % 3) * 0.08 + (i > 11 ? 0.12 : 0), 0.62), 61.92, 0.5 + i * 0.46, 108 - (i % 4) * 0.2 - i * 0.05, i * 2.1);
  yield;
  // Stubborn little tables of boxes outside the shop that never shuts.
  for (const [i, z] of [146, 148.6].entries()) {
    for (let k = 0; k < 3; k++) put(g, box(0.5, 0.2, 0.36, M([0x3f7f4a, 0xb9793a, 0x2f5f9a][k], 0.8)), 61.6, 0.12 + (k % 2) * 0.22, z - 0.45 + k * 0.42);
    for (let k = 0; k < 9; k++) put(g, new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), M([0xd8462f, 0xe59a2c, 0x7fae3a][(k + i) % 3], 0.6)), 61.48 + (k % 3) * 0.12, 0.42, z - 0.4 + Math.floor(k / 3) * 0.36);
    addBox({ x0: 61.3, x1: 62, z0: z - 0.7, z1: z + 0.65, top: 0.5, kind: 'crate' });
  }

  // ---- Scooters, containers and paint ----
  const inst = env.newInstancer(), sx = SIDE_LANE.x1 - 1.15;
  let from = PUJOL_SCOOTERS[0];
  PUJOL_SCOOTERS.forEach((z, i) => {
    addClutter(inst, 0, sx + ((i * 7) % 5) * 0.03, Y, z, 0.12 - ((i * 13) % 7) * 0.035, (i * 5) % 7);
    if (PUJOL_SCOOTERS[i + 1] - z < 1) return;
    addBox({ x0: sx - 0.88, x1: sx + 0.9, z0: from - 0.36, z1: z + 0.36, top: 1.1, kind: 'scooter' });
    from = PUJOL_SCOOTERS[i + 1];
  });
  for (const [i, z] of PUJOL_CONTAINERS.entries()) {
    addClutter(inst, 1, 47.2, Y, z, -Math.PI / 2, i);
    addBox({ x0: 46.55, x1: 47.9, z0: z - 0.75, z1: z + 0.75, top: 1.5, kind: 'containers' });
  }
  for (const [k, y, z, s] of [[3, 1.5, 115.3, 0.62], [9, 1.05, 117.2, 0.5], [17, 1.2, 121.4, 0.45]] as const) emitArt(inst, 'piece', k, [61.84, Y + y, z], -Math.PI / 2, s);
  inst.build(() => d.root);
  evenShadows(g);
}

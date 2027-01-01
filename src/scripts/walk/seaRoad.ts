/*
  The road from Avinguda d'en Martí Pujol under La Rambla and the tracks to the beach, and up round the
  bend to Carrer d'Eduard Maristany (seaRoadGeom.ts): tunnel, brick walls, railings, the paving round the
  hole, and the little car park where the traffic turns. The avenue's own part of the cut is in pujol.ts.
*/
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { avenueAsphalt, roadLines } from './avenue';
import { offsetLine, type Pt } from './avenueGeom';
import { bakeStatic } from './bake';
import { put } from './civicKit';
import { addClutter } from './clutter';
import type { InstanceSink } from './layout';
import type { BoxCollider } from './level';
import { M, box, cyl } from './models';
import { makeCoastalTree, makeDatePalm } from './props';
import { wallAlong } from './pompeuFabra';
import { CUT } from './pujolGeom';
import {
  BEACH_BAY, BEACH_LINE, BEACH_POSTS, BEACH_ZEBRA, BEND, BEND_PALMS, CAR_PARK, CAR_PARK_TREES, COVER, PARKED_BY_BEACH, PARKED_ROW, RAMBLA_HOLE, SEA_ROAD, SIDES, WALLED, besideRoad, roadDrop,
} from './seaRoadGeom';
import { emitArt } from './streetArt';
import { brickTextures, concreteTexture, signTexture } from './textures';
import { makeCar } from './vehicles';
import { patchMasonry } from './wear';

export interface SeaRoadEnv {
  groundY: number;
  boxes: BoxCollider[];
  addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean, extra?: { minY?: number }) => void;
  inst: InstanceSink;
  promenade: { mat: THREE.Material; tile: number };
  rambla: { mat: THREE.Material; tile: number };
}

/** The pale brick of the ramp's walls. */
let brickM: THREE.MeshStandardMaterial | undefined;
export function paleBrick() {
  if (!brickM) {
    const b = brickTextures('#d8caa8', '#b5aa90');
    for (const t of [b.map, b.normalMap, b.roughnessMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); }
    brickM = patchMasonry(new THREE.MeshStandardMaterial({ map: b.map, normalMap: b.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughnessMap: b.roughnessMap, roughness: 0.95 }));
    brickM.userData.noFade = true; // the camera goes down there, close by the walls, and behind them is nothing
  }
  return brickM;
}
/** The concrete of the tunnel and of the walk through it. */
let concreteM: THREE.MeshStandardMaterial | undefined;
export function tunnelConcrete() {
  if (!concreteM) { const c = concreteTexture('#bdb8ab'); concreteM = new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.92 }); concreteM.userData.noFade = true; }
  return concreteM;
}
const BRICK = 1.05;

type H = (x: number, z: number) => number;
function mesh(pos: number[], uv: number[], mat: THREE.Material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}
/** A wall of brick along `line`, `w` thick to the side `out` (1 right, -1 left) of it, both faces and the top. */
export function brickWall(line: readonly Pt[], out: 1 | -1, w: number, y0: H, y1: H) {
  const back = offsetLine(line, out * w), pos: number[] = [], uv: number[] = [];
  let s = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b, c, d] = [line[i], line[i + 1], back[i], back[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [la, lb, ta, tb] = [y0(a[0], a[1]), y0(b[0], b[1]), y1(a[0], a[1]), y1(b[0], b[1])];
    const quad = (v: readonly (readonly [Pt, number, number, number])[]) => {
      const o = out > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const k of o) { const [p, y, u, t] = v[k]; pos.push(p[0], y, p[1]); uv.push(u / BRICK, t / BRICK); }
    };
    quad([[a, la, s, la], [a, ta, s, ta], [b, tb, s + l, tb], [b, lb, s + l, lb]]);
    quad([[d, lb, s, lb], [d, tb, s, tb], [c, ta, s + l, ta], [c, la, s + l, la]]);
    quad([[a, ta, s, 0], [c, ta, s, w], [d, tb, s + l, w], [b, tb, s + l, 0]]);
    s += l;
  }
  const m = mesh(pos, uv, paleBrick());
  m.castShadow = true;
  return m;
}
/** A strip of floor between `from` and `to` meters right of `line`. */
function strip(line: readonly Pt[], from: number, to: number, y: H, tile: number, mat: THREE.Material) {
  const a = offsetLine(line, from), b = offsetLine(line, to), pos: number[] = [], uv: number[] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const h = [y(...line[i]), y(...line[i + 1])];
    for (const [p, k] of [[a[i], 0], [a[i + 1], 1], [b[i], 0], [b[i], 0], [a[i + 1], 1], [b[i + 1], 1]] as [Pt, number][]) { pos.push(p[0], h[k], p[1]); uv.push(p[0] / tile, -p[1] / tile); }
  }
  // Wound to face up.
  const ab = new THREE.Vector3(pos[3] - pos[0], 0, pos[5] - pos[2]), ac = new THREE.Vector3(pos[6] - pos[0], 0, pos[8] - pos[2]);
  if (ab.cross(ac).y < 0) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]]; if (k < 2) { const j = (i / 3) * 2; [uv[j + 2 + k], uv[j + 4 + k]] = [uv[j + 4 + k], uv[j + 2 + k]]; } }
  return mesh(pos, uv, mat);
}
/** Flat paving with a hole in it. */
function paving(outline: readonly Pt[], hole: readonly Pt[], y: number, tile: number, mat: THREE.Material) {
  const v = (p: readonly Pt[]) => p.map(([x, z]) => new THREE.Vector2(x, z)), all = [...outline, ...hole], pos: number[] = [], uv: number[] = [];
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v(outline), [v(hole)])) {
    const [a, b, c] = [all[i], all[j], all[k]], up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
    for (const [x, z] of up ? [a, b, c] : [a, c, b]) { pos.push(x, y, z); uv.push(x / tile, -z / tile); }
  }
  return mesh(pos, uv, mat);
}

export function buildSeaRoad(root: THREE.Object3D, env: SeaRoadEnv) {
  const G = env.groundY, outside = new THREE.Group(), inside = new THREE.Group();
  outside.name = 'sea-road'; inside.name = 'sea-road-tunnel';
  outside.position.y = inside.position.y = G;
  const down: H = (x, z) => -roadDrop(x, z), own = (m: THREE.Mesh) => { m.userData.baked = true; outside.add(m); return m; };
  const steel = M(0x4b5157, 0.5, 0.45), cap = M(0xc4beb0, 0.88), concrete = tunnelConcrete();
  const straight = (z0: number, z1: number, x: number = SEA_ROAD.x): Pt[] => { const n = Math.max(1, Math.ceil((z1 - z0) / 1.2)); return Array.from({ length: n + 1 }, (_, i) => [x, z1 - ((z1 - z0) * i) / n] as Pt); };
  const whole = [...straight(COVER.sea, CUT.z0).slice(0, -1), ...BEACH_LINE];

  // ---- The road, its paint and the walk beside it ----
  own(strip(whole, -SEA_ROAD.half, SEA_ROAD.half, (x, z) => 0.008 + down(x, z), 6, avenueAsphalt()));
  const paint: THREE.BufferGeometry[] = [];
  const mark = (line: readonly Pt[], lat: number, w: number) => paint.push(strip(line, lat - w / 2, lat + w / 2, (x, z) => 0.03 + down(x, z), 1, steel).geometry);
  mark(whole, -SEA_ROAD.half + 0.2, 0.12); mark(whole, SEA_ROAD.half - 0.2, 0.12);
  for (let i = 1; i + 3 < whole.length; i += 5) if (Math.abs(whole[i][0] - BEACH_ZEBRA.x) > 3) mark(whole.slice(i, i + (whole[i][1] > 0 && whole[i][0] < 50 ? 2 : 4)), 0, 0.12);
  own(new THREE.Mesh(mergeGeometries(paint), M(0xe4e1d6, 0.8, 0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))).receiveShadow = true;
  const kerbTo = whole.findIndex(([x, z]) => x > 60 && roadDrop(x, z) < 0.04), kerbed = whole.slice(0, kerbTo);
  const kerb: H = (x, z) => { const d = roadDrop(x, z); return -d + SEA_ROAD.curb * Math.min(1, d / 0.3) + 0.004; };
  outside.add(strip(kerbed, SEA_ROAD.half, SIDES.right, kerb, 3, concrete));
  outside.add(wallAlong(offsetLine(kerbed, SEA_ROAD.half + 0.05), 0.1, (x, z) => down(x, z) - 0.02, (x, z) => kerb(x, z) + 0.004, concrete));

  // ---- Brick walls ----
  const bricks = (g: THREE.Object3D, line: readonly Pt[], out: 1 | -1, top: number) => g.add(brickWall(line, out, SEA_ROAD.wall, (x, z) => down(...near(x, z)) - 0.08, () => top));
  // The wall stands beside the road; it goes as deep as the road there.
  const near = (x: number, z: number): Pt => {
    if (z >= COVER.sea && x < BEND.x) return [SEA_ROAD.x, z];
    return BEACH_LINE.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a));
  };
  for (const [z0, z1, top, g] of [[COVER.sea, COVER.hole0, -0.04, inside], [COVER.hole0, COVER.hole1, 0.14, outside], [COVER.hole1, CUT.z0, -0.04, inside]] as const) {
    bricks(g, straight(z0, z1, SEA_ROAD.x + SIDES.left), -1, top);
    bricks(g, straight(z0, z1, SEA_ROAD.x + SIDES.right), 1, top);
  }
  const inner = besideRoad(SIDES.right, WALLED * 0.8), outer = besideRoad(SIDES.left, WALLED * 0.8);
  bricks(outside, outer, -1, 0.46);
  bricks(outside, inner, 1, 0.14);
  outside.add(wallAlong(offsetLine(outer, -SEA_ROAD.wall / 2), SEA_ROAD.wall + 0.08, () => 0.46, () => 0.53, cap), wallAlong(offsetLine(inner, SEA_ROAD.wall / 2), SEA_ROAD.wall + 0.06, () => 0.14, () => 0.2, cap));

  // ---- Railings: bars between posts, under a rail ----
  const bars: [number, number, number, number][] = [];
  const railing = (line: readonly Pt[], y: number, top: number) => {
    outside.add(wallAlong(line, 0.06, () => top - 0.05, () => top, steel), wallAlong(line, 0.04, () => y + 0.07, () => y + 0.11, steel));
    let left = 0, post = 0;
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let d = left;
      for (; d < l; d += 0.15) {
        const x = a[0] + ((b[0] - a[0]) * d) / l, z = a[1] + ((b[1] - a[1]) * d) / l;
        bars.push([x, z, y, post % 14 === 0 ? -top : top]);
        if (post++ % 3 === 0) env.addCircle(x, z, 0.24, G + top, 'rail', false, false, { minY: G - 0.3 });
      }
      left = d - l;
    }
  };
  railing(offsetLine(outer, -SEA_ROAD.wall / 2), 0.53, 1.08);
  railing(offsetLine(inner, SEA_ROAD.wall / 2), 0.2, 1.08);
  const box4 = (x0: number, x1: number, z0: number, z1: number) => env.boxes.push({ x0, x1, z0, z1, top: G + 1.05, minY: G - 0.3, kind: 'rail' });
  const H4 = RAMBLA_HOLE, w = SEA_ROAD.wall / 2;
  for (const line of [
    [[H4.x0 + w, H4.z0 - w], [H4.x1 - w, H4.z0 - w], [H4.x1 - w, H4.z1 + w], [H4.x0 + w, H4.z1 + w], [H4.x0 + w, H4.z0 - w]],
    [[H4.x0 + w, COVER.sea + 0.1], [H4.x1 - w, COVER.sea + 0.1]],
  ] as Pt[][]) for (let i = 0; i + 1 < line.length; i++) {
    railing([line[i], line[i + 1]], 0, 1.05);
    const [[ax, az], [bx, bz]] = [line[i], line[i + 1]];
    box4(Math.min(ax, bx) - 0.1, Math.max(ax, bx) + 0.1, Math.min(az, bz) - 0.1, Math.max(az, bz) + 0.1);
  }
  const barGeo = new THREE.BoxGeometry(0.026, 1, 0.026).translate(0, 0.5, 0), barMesh = new THREE.InstancedMesh(barGeo, steel, bars.length), m4 = new THREE.Matrix4();
  bars.forEach(([x, z, y, top], i) => barMesh.setMatrixAt(i, m4.makeScale(top < 0 ? 2.6 : 1, Math.abs(top) - y - (top < 0 ? 0 : 0.03), top < 0 ? 2.6 : 1).setPosition(x, y, z)));
  barMesh.receiveShadow = true;
  barMesh.computeBoundingSphere();

  // ---- The tunnel's ceiling, its edges and lamps ----
  const width = H4.x1 - H4.x0, cx = (H4.x0 + H4.x1) / 2, soffit = concrete;
  for (const [z0, z1] of [[COVER.sea, COVER.hole0], [COVER.hole1, CUT.z0 - 0.02]]) {
    // Wide enough to stop the sun, which would shine in through the ground beside the walls.
    const c = put(inside, box(width + 7, 0.2, z1 - z0 - 0.04, soffit), cx, COVER.ceiling + 0.1, (z0 + z1) / 2);
    c.castShadow = true;
    for (let z = z0 + 1.6; z < z1 - 1; z += 3.4) {
      put(inside, box(width, 0.12, 0.26, soffit), cx, COVER.ceiling - 0.05, z + 1.4).castShadow = false;
      for (const x of [H4.x0 + 0.9, H4.x1 - 0.9]) put(inside, box(0.16, 0.05, 1.3, M(0xffe9c0, 0.4, 0, { emissive: 0xffd694, emissiveIntensity: 1.1 })), x, COVER.ceiling - 0.03, z).castShadow = false;
    }
  }
  for (const [z, s] of [[COVER.sea, -1], [COVER.hole0, 1], [COVER.hole1, -1]] as const) put(outside, box(width, 0.62, 0.24, concrete), cx, -0.27, z - s * 0.12);
  // The height mark over the beach mouth.
  for (let i = 0; i < 11; i++) put(outside, box(width / 11, 0.14, 0.02, M(i % 2 ? 0xf0eee6 : 0xc23b32, 0.7)), H4.x0 + (width / 11) * (i + 0.5), -0.48, COVER.sea - 0.012);

  // ---- Paving round the holes ----
  const B = BEACH_BAY, edge = offsetLine(besideRoad(SIDES.left, 0.012), -0.12), back = offsetLine(besideRoad(SIDES.right, 0.012), 0.12);
  const slab = paving([[B.x0, B.z0], [B.x1, B.z0], [B.x1, B.z1], [B.x0, B.z1]], [...edge, ...back.reverse()], 0, env.promenade.tile, env.promenade.mat);
  own(slab);
  for (const [z0, z1] of [[14, H4.z0], [H4.z1, 22]]) own(strip([[H4.x0, z0], [H4.x0, z1]], 0, -(H4.x1 - H4.x0), () => 0, env.rambla.tile, env.rambla.mat));

  // ---- Up at street level: zebra, posts, the car park ----
  const lines = roadLines(0.026), lines2 = roadLines(0.026), C = CAR_PARK, Z = BEACH_ZEBRA;
  own(strip([[C.x0, C.z0], [C.x0, C.z1]], 0, -(C.x1 - C.x0), () => 0.007, 6, avenueAsphalt()));
  for (let i = -2; i <= 2; i++) lines.line(3, 0.5, Z.x - Math.sin(Z.turn) * i, Z.z + Math.cos(Z.turn) * i, -Z.turn);
  for (const [x, z] of PARKED_BY_BEACH) for (const s of [-1, 1]) lines.line(0.1, 4.4, x + s * 1.05, z);
  lines.line(6.4, 0.1, PARKED_BY_BEACH[1][0], PARKED_BY_BEACH[1][1] - 2.2);
  for (const [x, z, ry] of [[88.4, -5, 0], [96.8, -4.4, 0], [92.5, -8.4, Math.PI / 2]]) lines.line(0.14, 1.3, x, z, ry);
  lines.lay(outside);
  for (const [i, [x, z]] of PARKED_BY_BEACH.entries()) {
    put(outside, makeCar('car', i * 4 + 2, false), x, 0.012, z, i % 2 ? Math.PI / 2 : -Math.PI / 2);
    env.boxes.push({ x0: x - 0.86, x1: x + 0.86, z0: z - 2.05, z1: z + 2.05, top: G + 1.4, kind: 'car' });
  }
  // The far part: a row of cars facing the sea between painted bays, and small trees along the street.
  for (let x = 101.3; x < 115; x += 2.2) lines2.line(0.1, 4.4, x, PARKED_ROW[0][1]);
  lines2.lay(outside);
  for (const [i, [x, z]] of PARKED_ROW.entries()) {
    put(outside, makeCar('car', i * 5 + 1, false), x, 0.012, z, i % 3 ? Math.PI / 2 : -Math.PI / 2);
    env.boxes.push({ x0: x - 0.86, x1: x + 0.86, z0: z - 2.05, z1: z + 2.05, top: G + 1.4, kind: 'car' });
  }
  for (const [i, [x, z]] of CAR_PARK_TREES.entries()) {
    const tree = makeCoastalTree(940 + i * 17);
    put(outside, tree.group, x, 0, z);
    env.addCircle(x, z, tree.radius, G + 4.6, 'tree', true, false);
  }
  const wood = M(0x8a6a48, 0.9);
  const posts: Pt[] = [...BEACH_POSTS];
  for (let x = C.x0; x <= C.x1 + 0.1; x += 2) posts.push([x, C.z0 - 0.3]);
  for (let z = C.z0 + 1.7; z < C.z1 - 2.4; z += 2) posts.push([C.x0 - 0.3, z]);
  for (const [x, z] of posts) { put(outside, cyl(0.07, 0.08, 0.95, wood, 8), x, 0.47, z); env.addCircle(x, z, 0.11, G + 0.95, 'post', true, false); }
  {
    const p = new THREE.Group();
    put(p, cyl(0.035, 0.035, 2.5, steel, 8), 0, 1.25, 0);
    put(p, box(0.56, 0.56, 0.04, M(0x1f5f9e, 0.5)), 0, 2.3, 0);
    const map = signTexture('P', '', '#ffffff', { bg: '#1f5f9e', fg: '#ffffff', aspect: 1 });
    for (const s of [-1, 1]) put(p, new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), new THREE.MeshStandardMaterial({ map, roughness: 0.5 })), 0, 2.3, s * 0.025, s < 0 ? Math.PI : 0);
    put(outside, p, C.x0 - 0.4, 0, C.z1 - 0.5, -Math.PI / 2);
    env.addCircle(C.x0 - 0.4, C.z1 - 0.5, 0.09, G + 2.6, 'pole', true, true);
  }
  for (const [i, [x, z]] of BEND_PALMS.entries()) {
    const palm = makeDatePalm(910 + i * 23, 5.2 + i * 0.9);
    put(outside, palm.group, x, 0, z);
    env.addCircle(x, z, palm.radius, G + 6, 'palm', true, false);
  }
  for (const [i, x] of [56.9, 58.6, 60.3, 62].entries()) {
    addClutter(env.inst, 1, x, G, 3.05, Math.PI, i);
    env.boxes.push({ x0: x - 0.78, x1: x + 0.78, z0: 2.4, z1: 3.75, top: G + 1.5, kind: 'containers' });
  }
  // Tags on the brick: two in the light of the hole, one round the bend.
  emitArt(env.inst, 'piece', 6, [CUT.x0 + 0.03, G - 1.5, 17.6], Math.PI / 2, 0.62);
  emitArt(env.inst, 'piece', 13, [CUT.x1 - 0.03, G - 1.6, 16.8], -Math.PI / 2, 0.5);
  {
    const i = 12, a = outer[i], b = outer[i + 1], ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    emitArt(env.inst, 'piece', 21, [a[0] + Math.sin(ry) * 0.05, G + down(...near(...a)) + 1.1, a[1] + Math.cos(ry) * 0.05], ry, 0.55);
  }

  bakeStatic(outside, 0, false);
  bakeStatic(inside, 0, false);
  outside.add(barMesh);
  outside.userData.owner = inside.userData.owner = 'railway';
  root.add(outside, inside);
  return { x: SEA_ROAD.x, inside };
}

/*
  What the districts past the port (farPort.ts, farBeach.ts, chimneysDistrict.ts) share: strips of road that
  curve and climb, edges of quay, rocks, lamps and colliders.
*/
import * as THREE from 'three';
import { avenueAsphalt } from './avenue';
import { offsetLine, type Pt } from './avenueGeom';
import type { InstanceSink } from './layout';
import type { BoxCollider, CircleCollider } from './level';
import { getArmorRockMat } from './marina';
import type { DirectBuilder } from './meshbuilder';
import { M, box, cyl, makeSeaLamp } from './models';
import type { ColliderGrid } from './world';

export type Ground = (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number, segX?: number, segZ?: number, height?: (x: number, z: number) => number) => THREE.Mesh;
export interface FarEnv {
  groundY: number; waterY: number;
  grid: ColliderGrid;
  ground: Ground;
  newInstancer: () => InstanceSink & { build(assign: (x: number, z: number) => THREE.Object3D): void };
  mats: {
    panot: THREE.Material; panotTile: number; conc: THREE.Material; concTile: number; sand: THREE.Material; deck: THREE.Material;
    wall: THREE.MeshStandardMaterial; litWindow: THREE.Material; darkWindow: THREE.Material; iron: THREE.Material;
  };
  lampGlass: THREE.Material;
}
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Adds colliders and props to one district. */
export function placer(env: FarEnv, id: string, root: THREE.Object3D) {
  const addBox = (b: Omit<BoxCollider, 'district'>) => env.grid.addBox({ ...b, district: id });
  const addCircle = (x: number, z: number, r: number, top: number, kind: string, pee = false, whirl = false, minY?: number) => {
    const c: CircleCollider = { x, z, r, top, kind, canPee: pee, canWhirl: whirl, marked: false, district: id };
    if (minY !== undefined) c.minY = minY;
    if (whirl || kind === 'tree') c.obstacle = { x, z, r, kind: 'pole' };
    env.grid.addCircle(c);
  };
  const place = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; root.add(o); return o; };
  const lamp = (x: number, z: number, y = env.groundY, ry = Math.PI / 2) => {
    const l = makeSeaLamp();
    l.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === l.glass) m.material = env.lampGlass; });
    place(l.group, x, y, z, ry);
    addCircle(x, z, l.radius + 0.04, y + 6.5, 'lamp', true, true);
  };
  return { addBox, addCircle, place, lamp };
}

/** A strip along a line between two offsets, each edge at its own height for every point. `up` false turns it over. */
export function ribbon(line: readonly Pt[], a: number, b: number, ya: (i: number) => number, yb: (i: number) => number, up = true, tile = 6): THREE.BufferGeometry {
  const p = offsetLine(line, a), q = offsetLine(line, b), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let s = 0;
  line.forEach((_, i) => {
    if (i) s += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    const ha = ya(i), hb = yb(i), wide = Math.hypot(b - a, hb - ha);
    pos.push(p[i][0], ha, p[i][1], q[i][0], hb, q[i][1]); uv.push(s / tile, 0, s / tile, wide / tile);
  });
  for (let k = 0; k + 3 < pos.length / 3; k += 2) idx.push(...(up ? [k, k + 2, k + 1, k + 1, k + 2, k + 3] : [k, k + 1, k + 2, k + 1, k + 3, k + 2]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export const lay = (root: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, cast = false) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.castShadow = cast; root.add(q); return q; };
/** A line with a point every meter or so. */
export function dense(line: readonly Pt[], step = 1): Pt[] {
  const out: Pt[] = [];
  line.forEach((p, i) => { if (!i) { out.push(p); return; } const a = line[i - 1], n = Math.max(1, Math.round(Math.hypot(p[0] - a[0], p[1] - a[1]) / step)); for (let k = 1; k <= n; k++) out.push([a[0] + ((p[0] - a[0]) * k) / n, a[1] + ((p[1] - a[1]) * k) / n]); });
  return out;
}
let whitePaint: THREE.MeshStandardMaterial | undefined;
export const paint = () => (whitePaint ??= M(0xeae6da, 0.85));
/** A curved street on the flat: asphalt, a broken line, curbs and pavements. */
export function layCurved(root: THREE.Object3D, Y: number, line: readonly Pt[], half: number, pave: number, slab: THREE.Material) {
  const l = dense(line), at = (y: number) => () => Y + y, stone = M(0xc9c0ae, 0.9);
  lay(root, ribbon(l, half, -half, at(0.014), at(0.014)), avenueAsphalt()).userData.baked = true;
  for (const s of [-1, 1]) {
    const w = (a: number, b: number, ya: number, yb: number, m: THREE.Material) => lay(root, s > 0 ? ribbon(l, b * s, a * s, at(yb), at(ya), true, 2.4) : ribbon(l, a * s, b * s, at(ya), at(yb), true, 2.4), m);
    w(half, half, 0.014, 0.1, stone); w(half, half + 0.16, 0.1, 0.1, stone); w(half + 0.16, half + 0.16, 0.1, 0.02, stone);
    if (pave) w(half + 0.16, half + pave, 0.02, 0.02, slab);
  }
  for (let i = 2; i + 3 < l.length; i += 5) lay(root, ribbon(l.slice(i, i + 3), 0.06, -0.06, at(0.026), at(0.026)), paint());
}

/** A stretch of quay wall with a pale coping: from the basin's bed up to the ground. */
export function quayEdge(builder: DirectBuilder, x0: number, z0: number, x1: number, z1: number, Y: number, bed: number) {
  builder.addBox(x0, bed, z0, x1, Y - 0.16, z1, 0xb9b2a4, { skipBottom: true });
  builder.addBox(x0 - 0.06, Y - 0.16, z0 - 0.06, x1 + 0.06, Y + 0.012, z1 + 0.06, 0xd8d0c0);
}
/** Posts and two rails along an edge, and what keeps a walker behind it. */
export function edgeRail(builder: DirectBuilder, addBox: (b: Omit<BoxCollider, 'district'>) => void, x0: number, z0: number, x1: number, z1: number, y: number) {
  const along = x1 - x0 >= z1 - z0, len = along ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 2.6));
  for (const [h, t] of [[0.92, 0.045], [0.5, 0.025]] as const) builder.addBox(x0 - t, y + h - t, z0 - t, x1 + t, y + h + t, z1 + t, 0xcfd2d3);
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; builder.addBox(x - 0.04, y, z - 0.04, x + 0.04, y + 0.92, z + 0.04, 0x8b9399); }
  addBox({ x0: x0 - 0.12, x1: x1 + 0.12, z0: z0 - 0.12, z1: z1 + 0.12, top: y + 1.8, kind: 'rail' });
}
const rockGeo = new THREE.IcosahedronGeometry(1, 0);
const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler();
/** The circle round the widest part of a rock placed by `m` from ankle to shoulder height above `ground`, and its top; nothing if the ground covers it. */
function rockAbove(m: THREE.Matrix4, ground: (x: number, z: number) => number): { x: number; z: number; r: number; top: number } | null {
  const P = rockGeo.attributes.position, v = Array.from({ length: P.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(m));
  const over = v.map((p) => p.y - ground(p.x, p.z)), top = Math.max(...v.map((p) => p.y));
  let best: { x: number; z: number; r: number; top: number } | null = null;
  for (let h = 0.12; h < 1; h += 0.2) {
    const cut: THREE.Vector3[] = [];
    for (let t = 0; t < v.length; t += 3) for (let e = 0; e < 3; e++) {
      const a = t + e, b = t + ((e + 1) % 3);
      if (over[a] > h !== over[b] > h) cut.push(v[a].clone().lerp(v[b], (h - over[a]) / (over[b] - over[a])));
    }
    if (!cut.length) continue;
    const mid = new THREE.Box3().setFromPoints(cut).getCenter(new THREE.Vector3()), r = cut.reduce((s, p) => s + Math.hypot(p.x - mid.x, p.z - mid.z), 0) / cut.length;
    if (!best || r > best.r) best = { x: mid.x, z: mid.z, r, top };
  }
  return best;
}
/** Armor rocks along a line, `rows` deep to its right. Where they stand by a beach, `solid` gets what shows of each above `ground`, for a walker to go round. */
export function rocks(inst: InstanceSink, line: readonly Pt[], rows: number, waterY: number, solid?: (x: number, z: number, r: number, top: number) => void, ground: (x: number, z: number) => number = () => waterY) {
  const l = dense(line, 1.9);
  for (let k = 0; k < rows; k++) offsetLine(l, k * 1.5).forEach(([x, z], i) => {
    const h = Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, h2 = Math.abs(Math.sin(i * 39.3 + k * 11.1) * 9631.7) % 1, s = 1.0 + h * 0.6, px = x + (h2 - 0.5) * 0.7, pz = z + (h - 0.5) * 0.7;
    const m = m4.compose(V(px, waterY + s * 0.42 + (rows - 1 - k) * 0.35, pz), quat.setFromEuler(eul.set(h * 3, h2 * 6, h * 2)), V(s * 1.15, s * 0.9, s)).clone();
    inst.add('mrock', () => rockGeo, () => getArmorRockMat(), m);
    const c = solid && rockAbove(m, ground);
    if (c) solid!(c.x, c.z, c.r, c.top);
  });
}
/** A small light on a mast at the end of a pier: green on the right hand of whoever comes in, red on the left. */
export function makePierLight(color: number) {
  const g = new THREE.Group();
  const base = cyl(0.55, 0.7, 0.5, M(0xd8d0c0, 0.9), 14); base.position.y = 0.25; g.add(base);
  const mast = cyl(0.2, 0.26, 3.6, M(color, 0.6), 14); mast.position.y = 2.3; g.add(mast);
  const band = cyl(0.24, 0.24, 0.7, M(0xf1eee6, 0.7), 14); band.position.y = 2.5; g.add(band);
  const top = cyl(0.3, 0.3, 0.1, M(0x2a2f3d, 0.5, 0.5), 14); top.position.y = 4.15; g.add(top);
  const eye = cyl(0.15, 0.15, 0.34, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, roughness: 0.3 }), 12); eye.position.y = 4.36; g.add(eye);
  const cap = box(0.4, 0.06, 0.4, M(0x2a2f3d, 0.5, 0.5)); cap.position.y = 4.58; g.add(cap);
  return g;
}

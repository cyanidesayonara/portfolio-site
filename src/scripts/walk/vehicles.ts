/*
  The tram in Gorg and the Rodalies train: rounded bodies with raked noses, a window band that
  lights up at night, doors, and gear on the roof. Both run along x with the rail head near y 0.
*/
import * as THREE from 'three';
import { M, box, cyl, rod, shadowed, sphere } from './models';
import { addBody } from './solid';
import { collapseRig } from './bake';
import { PIECE_ART } from './graffiti';
import { paintTexture } from './textures';
import { paintVehicle } from './vehiclePaint';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** The glass of trams and trains; game3d.ts turns the lights on inside after dark. */
export const VEHICLE_GLASS = new THREE.MeshStandardMaterial({ color: 0x1e2533, roughness: 0.15, metalness: 0.4, emissive: 0xffd9a0, emissiveIntensity: 0 });
const LAMP = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xfff3c4, emissiveIntensity: 0.6 });

/** Half the body's width at a height: straight sides that round over into the roof. */
const profile = (half: number, shoulder: number, top: number) => (y: number) =>
  half * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (y - shoulder) / (top - shoulder)), 2.4)));

function grid(cols: number, rows: number, at: (i: number, j: number) => [number, number, number], flip: boolean) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) pos.push(...at(i / cols, j / rows));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j, b = a + rows + 1;
    if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
type Half = (y: number) => number;
/** Both sides of a car between two heights, from x0 to x1. */
function sides(g: THREE.Object3D, half: Half, x0: number, x1: number, y0: number, y1: number, mat: THREE.Material, off = 0) {
  const rows = y1 - y0 > 0.3 ? 8 : 2;
  for (const s of [-1, 1]) g.add(new THREE.Mesh(grid(1, rows, (i, j) => { const y = y0 + (y1 - y0) * j; return [x0 + (x1 - x0) * i, y, s * (half(y) + off)]; }, s < 0), mat));
}
/** The nose at x, pointing along `dir`: round in plan, and raked back from `rake` upward. */
function nose(g: THREE.Object3D, half: Half, x: number, dir: number, len: number, rake: number, top: number, y0: number, y1: number, mat: THREE.Material, off = 0) {
  g.add(new THREE.Mesh(grid(16, 8, (i, j) => {
    const y = y0 + (y1 - y0) * j, a = (i - 0.5) * Math.PI, back = Math.pow(Math.max(0, (y - rake) / (top - rake)), 1.6);
    return [x + dir * (len * (1 - back * 0.85) + off) * Math.pow(Math.max(0, Math.cos(a)), 0.62), y, (half(y) + off) * Math.sin(a)];
  }, dir > 0), mat));
}
function pantograph(g: THREE.Object3D, x: number, y: number, mat: THREE.Material, reach = 1.0) {
  for (const z of [-0.35, 0.35]) g.add(rod(V(x - 0.7, y, z), V(x + 0.35, y + reach * 0.5, z * 0.7), 0.025, mat, 5), rod(V(x + 0.35, y + reach * 0.5, z * 0.7), V(x - 0.25, y + reach, z * 0.7), 0.02, mat, 5));
  const bar = box(0.12, 0.04, 1.3, mat);
  bar.position.set(x - 0.25, y + reach, 0);
  g.add(bar);
}

/** The tram: three sections, 17.7 m nose to nose, centered on x 0. */
export function makeTram() {
  const g = new THREE.Group();
  const white = M(0xf4f1ea, 0.35, 0.1), green = M(0x1b9c8c, 0.38, 0.1), dark = M(0x2a2f3d, 0.7), grey = M(0xc4cad1, 0.5, 0.2), line = M(0x14776b, 0.5);
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const half = profile(1.17, 2.3, 2.95);
  for (const [x0, x1] of [[-7.9, -3.3], [-2.75, 2.75], [3.3, 7.9]]) {
    sides(g, half, x0, x1, 0.24, 1.25, green);
    sides(g, half, x0, x1, 1.25, 1.42, white);
    sides(g, half, x0, x1, 1.42, 2.36, VEHICLE_GLASS, -0.012);
    sides(g, half, x0, x1, 2.36, 2.95, white);
    sides(g, half, x0, x1, 0.24, 0.36, dark, 0.006);
    // Pillars between the windows, and a pair of doors in each section.
    const mid = (x0 + x1) / 2;
    for (const s of [-1, 1]) {
      for (const x of [x0 + 0.06, mid - 0.78, mid + 0.78, x1 - 0.06, (x0 + mid - 0.78) / 2, (x1 + mid + 0.78) / 2]) put(box(0.12, 0.98, 0.03, white), x, 1.89, s * 1.165);
      put(box(1.44, 1.7, 0.03, line), mid, 1.12, s * 1.165);
      for (const k of [-0.35, 0.35]) put(box(0.6, 1.72, 0.04, VEHICLE_GLASS), mid + k, 1.36, s * 1.17);
      put(box(0.04, 1.96, 0.05, white), mid, 1.3, s * 1.172);
      put(box(1.5, 0.05, 0.07, grey), mid, 0.3, s * 1.18);
    }
    put(box(x1 - x0 - 0.8, 0.2, 1.3, grey), mid, 2.96, 0);
    put(box(1.4, 0.16, 1.0, white), mid - 0.6, 3.12, 0);
    put(box(1.8, 0.3, 1.7, dark), mid, 0.2, 0);
  }
  for (const x of [-3.03, 3.03]) for (let i = -2; i <= 2; i++) put(box(0.07, 2.3, i % 2 ? 2.1 : 2.2, dark), x + i * 0.12, 1.5, 0);
  for (const d of [-1, 1]) {
    nose(g, half, d * 7.9, d, 0.92, 1.0, 2.95, 0.24, 1.15, green);
    nose(g, half, d * 7.9, d, 0.92, 1.0, 2.95, 1.15, 2.38, VEHICLE_GLASS);
    nose(g, half, d * 7.9, d, 0.92, 1.0, 2.95, 2.38, 2.95, white);
    nose(g, half, d * 7.9, d, 0.92, 1.0, 2.95, 0.24, 0.42, dark, 0.02);
    for (const z of [-0.66, 0.66]) { const l = put(sphere(0.1, LAMP, 10, 7), d * 8.6, 0.82, z); l.scale.set(0.7, 0.8, 1.4); }
    put(box(0.05, 0.03, 0.8, dark), d * 8.62, 1.32, 0).rotation.x = 0.5;
    for (const s of [-1, 1]) { g.add(rod(V(d * 7.95, 2.1, s * 1.1), V(d * 8.15, 2.0, s * 1.38), 0.015, dark, 4)); put(box(0.05, 0.26, 0.12, dark), d * 8.15, 1.92, s * 1.38); }
  }
  pantograph(g, 0.8, 3.06, dark, 1.0);
  shadowed(g);
  paintVehicle(g);
  return g;
}

/** Painted in the yard at night: pieces along the sides, below the windows and between the doors. */
function trainGraffiti(carLen: number) {
  const art = [3, 2, 5, 0], n = art.length, W = 2.4, H = 1.2;
  const map = paintTexture((g) => {
    for (const [i, k] of art.entries()) { g.save(); g.translate(i * 512, 0); g.beginPath(); g.rect(0, 0, 512, 256); g.clip(); PIECE_ART[k](g); g.restore(); }
  }, 512 * n, 256);
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  // Car, side, place along it, picture.
  for (const [car, side, at, k] of [[0, 1, -2.9, 0], [0, 1, -0.3, 1], [1, -1, 1.2, 3], [1, -1, 3.1, 2], [2, 1, 2.4, 3], [2, -1, -2.2, 0]]) {
    const x = car * (carLen + 0.5) + at, b = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push(x + side * (u - 0.5) * W, 1.34 + (v - 0.5) * H, side * 1.462); nor.push(0, 0, side); uv.push((k + u) / n, v);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.6 }));
}

/** Rodalies commuter train: white cars with orange doors and noses. The doors slide (userData.x0, z0). */
export function makeTrain(cars = 3) {
  const group = new THREE.Group();
  const white = M(0xf1f1ee, 0.4, 0.1), orange = M(0xf07a1a, 0.45), dark = M(0x2a2f3d, 0.7), grey = M(0xc9ccd0, 0.5, 0.3), under = M(0x3a3e46, 0.85);
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); group.add(o); return o; };
  const half = profile(1.45, 3.05, 3.95), carLen = 17, doors: THREE.Mesh[] = [];
  for (let i = 0; i < cars; i++) {
    const x = i * (carLen + 0.5), x0 = x - carLen / 2, x1 = x + carLen / 2;
    sides(group, half, x0, x1, 0.62, 1.95, white);
    sides(group, half, x0, x1, 0.62, 0.86, grey, 0.006);
    sides(group, half, x0, x1, 1.95, 2.95, VEHICLE_GLASS, -0.012);
    sides(group, half, x0, x1, 2.95, 3.95, white);
    sides(group, half, x0, x1, 3.0, 3.1, orange, 0.008);
    for (const side of [-1, 1]) {
      for (const dx of [-carLen / 2 + 3.2, carLen / 2 - 3.2]) {
        // The doorway behind, and the door itself with its window.
        put(box(1.36, 2.4, 0.03, VEHICLE_GLASS), x + dx, 1.86, side * 1.44);
        const door = put(box(1.3, 2.3, 0.06, orange), x + dx, 1.85, side * 1.47);
        door.userData.z0 = side * 1.47;
        door.userData.x0 = x + dx;
        door.userData.dynamic = true;
        doors.push(door);
        for (const k of [-0.32, 0.32]) { const pane = box(0.42, 0.95, 0.07, VEHICLE_GLASS); pane.position.set(k, 0.45, 0); door.add(pane); }
        const seam = box(0.03, 2.2, 0.075, dark);
        door.add(seam);
        for (const k of [-0.78, 0.78]) put(box(0.2, 1.05, 0.03, white), x + dx + k, 2.45, side * 1.445);
      }
      for (const k of [-3.3, -1.1, 1.1, 3.3]) put(box(0.16, 1.05, 0.03, white), x + k, 2.45, side * 1.445);
      for (const e of [x0 + 0.5, x1 - 0.5]) put(box(1.0, 1.05, 0.03, white), e, 2.45, side * 1.445);
      for (const k of [-2.6, 0.3, 2.8]) put(box(1.9, 0.5, 0.3, under), x + k, 0.42, side * 1.1);
    }
    for (const e of [x0, x1]) put(box(0.04, 3.1, 2.7, grey), e, 2.2, 0);
    for (const k of [-4.4, 4.4]) { put(box(3.0, 0.22, 1.6, grey), x + k, 4.0, 0); for (const f of [-0.7, 0.7]) put(cyl(0.42, 0.42, 0.05, dark, 14), x + k + f, 4.12, 0); }
    if (i) { for (let k = -2; k <= 2; k++) put(box(0.08, 2.7, k % 2 ? 2.0 : 2.15, dark), x0 - 0.25 + k * 0.11, 2.1, 0); }
    for (const bx of [x0 + 2.5, x1 - 2.5]) {
      put(box(2.7, 0.3, 2.2, dark), bx, 0.42, 0);
      for (const w of [-0.85, 0.85]) for (const s of [-1, 1]) { const wheel = put(cyl(0.38, 0.38, 0.1, under, 16), bx + w, 0.3, s * 0.85); wheel.rotation.x = Math.PI / 2; }
    }
  }
  for (const [x, d] of [[-carLen / 2, -1], [(cars - 1) * (carLen + 0.5) + carLen / 2, 1]]) {
    nose(group, half, x, d, 1.35, 1.5, 3.95, 0.62, 1.75, orange);
    nose(group, half, x, d, 1.35, 1.5, 3.95, 1.75, 3.0, VEHICLE_GLASS);
    nose(group, half, x, d, 1.35, 1.5, 3.95, 3.0, 3.95, orange);
    nose(group, half, x, d, 1.35, 1.5, 3.95, 0.5, 0.75, dark, 0.03);
    for (const z of [-0.85, 0.85]) { const lamp = put(sphere(0.14, LAMP, 10, 7), x + d * 1.08, 1.35, z); lamp.scale.set(0.7, 0.8, 1.5); }
    put(box(0.4, 0.22, 0.3, under), x + d * 1.45, 0.62, 0);
    pantograph(group, x - d * 8.4, 3.98, dark, 0.5);
  }
  paintVehicle(group);
  shadowed(group);
  group.add(trainGraffiti(carLen));
  return { group, length: cars * (carLen + 0.5), doors };
}

const PAINTS = [0xf2f1ec, 0x8d949b, 0x2b3036, 0xb23a33, 0x2f5d8c, 0xc9c4b8, 0x4f6f5a, 0xd9a53a];

/** A slab of the outline (x, y), `w` wide across z with softened edges. */
function pressed(pts: THREE.Shape, w: number, edge: number, m: THREE.Material) {
  return new THREE.Mesh(new THREE.ExtrudeGeometry(pts, { depth: w - edge * 2, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -w / 2 + edge), m);
}
const outline = (pts: [number, number][]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

/** A road car or a town bus, driving toward +x, standing on y 0. `paint` picks a car's color;
    `solid` is off for scenery nobody can reach. */
const cars = new Map<string, THREE.Group>();
/** A parked or moving car. Cars of one color share their geometry. */
export function makeCar(kind: 'car' | 'bus', paint = 0, solid = true) {
  const color = Math.abs(paint) % PAINTS.length, key = kind === 'bus' ? kind : `car${color}`;
  let built = cars.get(key);
  if (!built) { built = buildCar(kind, color); cars.set(key, built); }
  const g = built.clone();
  if (solid) {
    const { len, wide, top } = CAR_SIZE[kind];
    addBody(g, { x0: wide / 2 - len / 2, x1: len / 2 - wide / 2, r: wide / 2, top });
  }
  return g;
}

const CAR_SIZE = { car: { len: 4.1, wide: 1.72, top: 1.4 }, bus: { len: 8.4, wide: 2.2, top: 2.9 } };

function buildCar(kind: 'car' | 'bus', paint: number) {
  const g = new THREE.Group(), bus = kind === 'bus';
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  const body = M(bus ? 0xc8322b : PAINTS[paint], 0.35, 0.15), glass = M(0x1c2630, 0.12, 0.35), dark = M(0x1a1c20, 0.8), rim = M(0xb4bac0, 0.35, 0.7), clear = M(0xf4f3ea, 0.25), red = M(0xb3201c, 0.35), white = M(0xf2efe6, 0.45);
  const { len, wide } = CAR_SIZE[kind], R = bus ? 0.44 : 0.32, axle = bus ? [-2.5, 2.4] : [-1.28, 1.27];
  const L = len / 2, sill = bus ? 0.32 : 0.2;
  // The side of the body, with the wheel arches cut out of its lower edge.
  const side = new THREE.Shape();
  if (bus) { side.moveTo(-L + 0.05, sill); side.lineTo(-L, 0.7); side.lineTo(-L + 0.06, 2.75); side.lineTo(-L + 0.2, 2.9); side.lineTo(L - 0.35, 2.9); side.lineTo(L - 0.12, 2.7); side.lineTo(L, 1.2); side.lineTo(L - 0.03, sill); }
  else { side.moveTo(-L + 0.1, sill + 0.05); side.lineTo(-L, 0.45); side.lineTo(-L + 0.05, 0.8); side.quadraticCurveTo(-L + 0.1, 0.93, -L + 0.35, 0.94); side.lineTo(0.75, 0.9); side.quadraticCurveTo(1.7, 0.84, L - 0.12, 0.66); side.quadraticCurveTo(L + 0.02, 0.6, L, 0.42); side.lineTo(L - 0.08, sill + 0.02); }
  for (const a of [axle[1], axle[0]]) { side.lineTo(a + R + 0.07, sill); side.absarc(a, R, R + 0.07, 0, Math.PI, false); side.lineTo(a - R - 0.07, sill); }
  g.add(pressed(side, wide, bus ? 0.08 : 0.07, body));
  put(box(len - 0.5, 0.2, wide - 0.35, dark), 0, sill + 0.12, 0);
  for (const a of axle) {
    put(box(R * 2 + 0.2, R * 1.5, wide - 0.5, dark), a, R + 0.05, 0);
    for (const s of [-1, 1]) {
      put(cyl(R, R, 0.2, dark, 18), a, R, s * (wide / 2 - 0.12)).rotation.x = Math.PI / 2;
      put(cyl(R * 0.62, R * 0.62, 0.215, rim, 14), a, R, s * (wide / 2 - 0.12)).rotation.x = Math.PI / 2;
      put(cyl(R * 0.2, R * 0.2, 0.225, dark, 8), a, R, s * (wide / 2 - 0.12)).rotation.x = Math.PI / 2;
    }
  }
  if (bus) {
    for (const s of [-1, 1]) {
      const z = s * (wide / 2 + 0.005);
      put(box(len - 1.0, 1.0, 0.03, glass), -0.1, 2.0, z); put(box(len - 0.3, 0.16, 0.03, white), 0, 1.15, z);
      for (let x = -3.1; x < 3.4; x += 1.3) put(box(0.07, 1.0, 0.05, body), x, 2.0, z);
    }
    // Doors on the curb side.
    for (const x of [3.2, 0]) { put(box(1.1, 2.0, 0.04, glass), x, 1.45, wide / 2 + 0.01); put(box(0.05, 2.0, 0.06, body), x, 1.45, wide / 2 + 0.012); }
    const ws = put(box(0.05, 1.35, wide - 0.25, glass), L - 0.035, 1.95, 0); ws.rotation.z = 0.075;
    put(box(0.06, 0.24, 1.3, dark), L - 0.13, 2.74, 0); put(box(0.05, 0.9, wide - 0.5, glass), -L + 0.02, 2.05, 0);
    put(box(2.4, 0.22, 1.4, white), -0.6, 2.98, 0);
  } else {
    // The cabin: glass all round, with a painted roof and pillars.
    g.add(pressed(outline([[-1.72, 0.9], [-1.35, 1.36], [0.05, 1.4], [0.92, 0.9]]), wide - 0.24, 0.05, glass));
    g.add(pressed(outline([[-1.42, 1.36], [-1.3, 1.44], [-0.5, 1.48], [0.05, 1.44], [0.12, 1.38]]), wide - 0.26, 0.04, body));
    for (const s of [-1, 1]) for (const [xa, ya, xb, yb, t] of [[0.95, 0.9, 0.08, 1.41, 0.07], [-0.42, 0.9, -0.42, 1.42, 0.08], [-1.68, 0.9, -1.34, 1.4, 0.14]] as const) {
      const p = put(box(Math.hypot(xb - xa, yb - ya), t, 0.04, body), (xa + xb) / 2, (ya + yb) / 2, s * (wide / 2 - 0.105)); p.rotation.z = Math.atan2(yb - ya, xb - xa);
    }
    for (const s of [-1, 1]) {
      const z = s * (wide / 2 + 0.002);
      for (const x of [0.72, -0.42]) put(box(0.015, 0.52, 0.01, dark), x, 0.62, z);
      for (const x of [-0.24, -1.0]) put(box(0.16, 0.03, 0.03, dark), x, 0.78, z);
      put(box(0.14, 0.12, 0.2, body), 0.74, 0.98, s * (wide / 2 + 0.06));
    }
  }
  const hy = bus ? 0.75 : 0.6;
  for (const s of [-1, 1]) { put(box(0.1, 0.13, 0.36, clear), L - (bus ? 0.0 : 0.04), hy, s * (wide / 2 - 0.3)); put(box(0.08, bus ? 0.3 : 0.16, 0.26, red), -L + 0.01, bus ? 0.95 : 0.74, s * (wide / 2 - 0.22)); }
  put(box(0.06, 0.16, wide * 0.42, dark), L - 0.01, hy - 0.17, 0);
  for (const x of [L + 0.03, -L - 0.03]) put(box(0.02, 0.1, 0.46, white), x, 0.42, 0);
  shadowed(g);
  paintVehicle(g);
  collapseRig(g);
  return g;
}

/*
  Plaça de Pompeu Fabra as a streamable district (see pompeuGeom.ts): the four streets round it with
  their parked cars and zebras, Avinguda d'en Martí Pujol's planes, the two terraces and their walls,
  the timber ship Millie can board, the play area, the basketball court in its hedges, lawns, trees
  and palms, tall bent lamp posts, and the bar with its yellow canopy. Everything is placed in world
  x and z inside one group at the ground's height.
*/
import * as THREE from 'three';
import { makeArmchair, makeArmchairSign } from './armchair';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, box, cyl, rod, makeBench, makeFountain, makeKiosk, makeCafeSet, cafeChairs, makePlaneTree } from './models';
import { makeParkPalm } from './canSoleiLandmarks';
import { makeHoop } from './canalParts';
import { makeCar } from './vehicles';
import { foliageMaterial, grassTufts, makeShrub } from './foliage';
import { addTreeCurb, evenShadows, put } from './civicKit';
import { roadLines } from './avenue';
import { offsetLine } from './avenueGeom';
import { lawnMat } from './gorgPark';
import { concreteTexture, sauloTexture, signTexture } from './textures';
import { bakeSteps } from './bake';
import { groundAroundMetro } from './metro';
import type { MetroDef } from './layout';
import { freeTree, type ColliderGrid, type District } from './world';
import type { BoxCollider, CircleCollider, Surface } from './level';
import {
  AVENUE_PLANES, CAGE, CURB_BENCHES, EAST_SAND, GALLERY, METRO_ROOF, PALE_EAST, PALE_FLAT, PALE_WEST, PARKED, PIT, POMPEU_BAR, POMPEU_BEDS, POMPEU_BENCHES, POMPEU_BOUNDS,
  POMPEU_ARMCHAIR, POMPEU_CANOPY, POMPEU_COURT, POMPEU_DRINK, POMPEU_FRAME, POMPEU_GRAVEL, POMPEU_HEDGES, POMPEU_HUT, POMPEU_LAMPS, POMPEU_LAMP_H, POMPEU_LAWN_H, POMPEU_LIFT,
  POMPEU_PALMS, POMPEU_PAVED_TREES, POMPEU_PEPPERS, POMPEU_PIT, POMPEU_PLANES, POMPEU_ROUNDABOUT, POMPEU_SWINGS, POMPEU_SHRUBS, POMPEU_TABLES, POMPEU_VENTS, POMPEU_YELLOW, POMPEU_YOUNG, POMPEU_ZEBRAS,
  RING, RING_HALF, SAND_STEPS, SHIP, SHIP_BRIDGE, SHIP_NET, SHIP_RAIL, SHIP_SLIDE, SPURS, WEST_SAND, WEST_WALL, WHITE_WALL, WHITE_WALL_LEN, WHITE_WALL_TOP, WHITE_WALL_W,
  alongWall, eastSlope, fromPit, galleryRise, inPoly, inPompeuSand, onShip, pompeuRise, sandStepTop, shipHalf, terrace, westSlope, type Pt,
} from './pompeuGeom';
import { patchGround } from './wear';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const STONE = () => M(0xd8d1c2, 0.86);
// Weathered timber: three browns, dealt out board by board.
const WOOD = [0x9a7046, 0x8a6440, 0xa57c50].map((c) => () => M(c, 0.86));
const wood = (i: number) => WOOD[((i * 7) % 11) % 3]();
const POST = () => M(0x7d5c3c, 0.88), ROPE = () => M(0x35322d, 0.9), STEEL = () => M(0x2b3036, 0.5, 0.45);

let sandM: THREE.MeshStandardMaterial | undefined, mulchM: THREE.MeshStandardMaterial | undefined, walkM: THREE.MeshStandardMaterial | undefined;
let glassM: THREE.MeshStandardMaterial | undefined;
const earth = (color: number) => {
  const m = patchGround(new THREE.MeshStandardMaterial({ color, map: sauloTexture().map, roughness: 0.97 }), 'earth');
  m.userData.noFade = true;
  return m;
};
const goldenSand = () => (sandM ??= earth(0xffdf9e));
/** Bark chippings in the beds. */
const mulch = () => (mulchM ??= earth(0x8a6e58));
function paleWalk() {
  if (!walkM) {
    const c = concreteTexture('#e6e1d6');
    walkM = new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.9 });
    walkM.userData.noFade = true;
  }
  return walkM;
}
/** The skylight's panes: they mirror the square more than they show what is under it. */
const panes = () => (glassM ??= new THREE.MeshStandardMaterial({ color: 0x34474a, roughness: 0.07, metalness: 0.6 }));
const WALL_TURN = -Math.atan2(WHITE_WALL.b[1] - WHITE_WALL.a[1], WHITE_WALL.b[0] - WHITE_WALL.a[0]);
/** Red gravel. */
const gravel = () => (gravelM ??= earth(0xa86a62));
let gravelM: THREE.MeshStandardMaterial | undefined, clearM: THREE.MeshStandardMaterial | undefined, settM: THREE.MeshStandardMaterial | undefined, meshM: THREE.MeshStandardMaterial | undefined, petalM: THREE.MeshStandardMaterial | undefined;
const clear = () => (clearM ??= new THREE.MeshStandardMaterial({ color: 0xbfd3d0, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
/** Dark granite setts, laid in rows across the street. */
export function setts() {
  if (!settM) {
    const c = document.createElement('canvas'), n = 16, w = 512 / 8, h = 512 / n;
    c.width = c.height = 512;
    const k = c.getContext('2d')!;
    k.fillStyle = '#4c4b4a'; k.fillRect(0, 0, 512, 512);
    for (let j = 0; j < n; j++) for (let i = -1; i < 9; i++) {
      const q = Math.sin(i * 12.9 + j * 78.2) * 43758.5, v = 104 + Math.floor((q - Math.floor(q)) * 34);
      k.fillStyle = `rgb(${v},${v - 1},${v - 5})`;
      // The row's first and last half stone are the same one, so the pattern joins up.
      const same = j % 2 ? ((i + 8) % 8) : i;
      if (same !== i) { const p = Math.sin(same * 12.9 + j * 78.2) * 43758.5, u = 104 + Math.floor((p - Math.floor(p)) * 34); k.fillStyle = `rgb(${u},${u - 1},${u - 5})`; }
      k.fillRect(i * w + (j % 2 ? w / 2 : 0) + 1.5, j * h + 1.5, w - 3, h - 3);
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    settM = new THREE.MeshStandardMaterial({ map, roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    settM.userData.noFade = true;
  }
  return settM;
}
/** The court's wire mesh. */
function wire() {
  if (!meshM) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const k = c.getContext('2d')!;
    k.strokeStyle = '#aab0b2'; k.lineWidth = 3;
    for (const d of [-64, 0, 64]) { k.beginPath(); k.moveTo(d, 0); k.lineTo(d + 64, 64); k.moveTo(d + 64, 0); k.lineTo(d, 64); k.stroke(); }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    meshM = new THREE.MeshStandardMaterial({ map, transparent: true, opacity: 0.55, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false });
  }
  return meshM;
}
/**
  Drifts of perennials: tall spikes of flowers, a color to each clump, over the ground `y` within these
  corners and so many to the square meter. One mesh with the colors in its corners.
*/
const PETALS = [0xc9582c, 0xb58a9c, 0x8a7db5, 0x7f9a45, 0x94a35c, 0xa39a6a];
function* drifts(g: THREE.Object3D, areas: readonly (readonly [readonly Pt[], number])[], y: (x: number, z: number) => number, skip: (x: number, z: number) => boolean) {
  // (The alpha test marks them as leaves: Millie walks through, and solid-audit.mjs leaves them alone.)
  if (!petalM) {
    petalM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.01 });
    // Lit from above on both faces, as the leaves are (foliage.ts).
    petalM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
    petalM.customProgramCacheKey = () => 'pompeu-petals';
  }
  const pos: number[] = [], col: number[] = [], c = new THREE.Color(), stem = new THREE.Color(0x6f8f4a);
  let k = 7;
  const r = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  for (const [p, perSqm] of areas) {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (let n = Math.round((x1 - x0) * (z1 - z0) * perSqm); n > 0; n--) {
      const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), a = r() * Math.PI, h = 0.18 + r() * 0.3, w = 0.024 + r() * 0.026;
      if (!inPoly(p, x, z) || skip(x, z)) continue;
      c.setHex(PETALS[Math.floor(Math.abs(Math.sin(Math.floor(x / 1.5) * 3.7 + Math.floor(z / 1.3) * 9.1)) * 997) % PETALS.length]).offsetHSL(0, 0, (r() - 0.5) * 0.1);
      const b = y(x, z), lean = (r() - 0.5) * 0.14;
      for (const t of [a, a + Math.PI / 2]) {
        const dx = Math.cos(t), dz = Math.sin(t);
        const tri = (q: readonly (readonly [number, number])[], color: THREE.Color) => { for (const [u, v] of q) { pos.push(x + dx * u + lean * (v / h), b + v, z + dz * u); col.push(color.r, color.g, color.b); } };
        tri([[-w * 0.9, 0], [w * 0.9, 0], [0, h * 0.75]], stem);
        tri([[-w, h * 0.55], [w, h * 0.55], [0, h * 1.12]], c);
        tri([[-w, h * 0.55], [0, h * 0.4], [w, h * 0.55]], c);
      }
    }
    yield;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = new THREE.Mesh(geo, petalM);
  m.receiveShadow = true;
  m.userData.baked = true;
  g.add(m);
}

/** A bar from one point to another, `w` wide and `h` high, its top at `top`. */
function edge(g: THREE.Object3D, [ax, az]: Pt, [bx, bz]: Pt, w: number, h: number, top: number, mat: THREE.Material, over = w) {
  return put(g, box(Math.hypot(bx - ax, bz - az) + over, h, w, mat), (ax + bx) / 2, top - h / 2, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
}
const around = (g: THREE.Object3D, p: readonly Pt[], w: number, h: number, top: number, mat: THREE.Material) => p.forEach((a, i) => edge(g, a, p[(i + 1) % p.length], w, h, top, mat));

const CELL = 0.8;
/** What is left of the convex polygon `p` on the side of the line a..b where `(b - a) x (p - a)` is not negative. */
function cut(p: Pt[], [ax, az]: Pt, [bx, bz]: Pt): Pt[] {
  const side = ([x, z]: Pt) => (bx - ax) * (z - az) - (bz - az) * (x - ax), out: Pt[] = [];
  p.forEach((q, i) => {
    const n = p[(i + 1) % p.length], s = side(q), t = side(n);
    if (s >= 0) out.push(q);
    if ((s > 0 && t < 0) || (s < 0 && t > 0)) { const k = s / (s - t); out.push([q[0] + (n[0] - q[0]) * k, q[1] + (n[1] - q[1]) * k]); }
  });
  return out;
}
/**
  A patch of ground with these corners, textured every `tile` meters, `lift` over the heights `h`.
  Heights are read on one fixed grid of triangles, so patches laid over each other never poke through.
*/
export function patch(p: readonly Pt[], lift: number, mat: THREE.Material, tile: number, h?: (x: number, z: number) => number) {
  const pos: number[] = [], uv: number[] = [];
  const add = (q: readonly Pt[], y: (x: number, z: number) => number) => {
    for (let i = 1; i + 1 < q.length; i++) {
      const [a, b, c] = [q[0], q[i], q[i + 1]];
      // Wound to face up.
      const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
      for (const [x, z] of up ? [a, b, c] : [a, c, b]) { pos.push(x, y(x, z) + lift, z); uv.push(x / tile, -z / tile); }
    }
  };
  for (const f of THREE.ShapeUtils.triangulateShape(p.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
    const t = f.map((i) => p[i]);
    if (!h) { add(t, () => 0); continue; }
    const xs = t.map((q) => q[0]), zs = t.map((q) => q[1]);
    for (let i = Math.floor(Math.min(...xs) / CELL); i * CELL < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j * CELL < Math.max(...zs); j++) {
      const x0 = i * CELL, z0 = j * CELL, x1 = x0 + CELL, z1 = z0 + CELL, h00 = h(x0, z0), h10 = h(x1, z0), h01 = h(x0, z1), h11 = h(x1, z1);
      const low: Pt[] = [[x0, z0], [x1, z0], [x0, z1]], high: Pt[] = [[x1, z0], [x1, z1], [x0, z1]];
      for (const [tri, y] of [
        [low, (x: number, z: number) => h00 + ((x - x0) * (h10 - h00) + (z - z0) * (h01 - h00)) / CELL],
        [high, (x: number, z: number) => h11 + ((x1 - x) * (h01 - h11) + (z1 - z) * (h10 - h11)) / CELL],
      ] as const) {
        const cw = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) > 0;
        let q: Pt[] = cw ? [...t] : [t[0], t[2], t[1]];
        for (let k = 0; k < 3 && q.length; k++) q = cut(q, tri[k], tri[(k + 1) % 3]);
        if (q.length > 2) add(q, y);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

/** A wall along `line`, `w` thick, from height `y0` to `y1` at each point. */
export function wallAlong(line: readonly Pt[], w: number, y0: (x: number, z: number) => number, y1: (x: number, z: number) => number, mat: THREE.Material) {
  const L = offsetLine(line, w / 2), R = offsetLine(line, -w / 2), pos: number[] = [];
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { for (const v of [a, b, c, a, c, d]) pos.push(v.x, v.y, v.z); };
  const at = (p: Pt, i: number, top: boolean) => V(p[0], (top ? y1 : y0)(line[i][0], line[i][1]), p[1]);
  for (let i = 0; i + 1 < line.length; i++) {
    const j = i + 1;
    quad(at(L[i], i, false), at(L[j], j, false), at(L[j], j, true), at(L[i], i, true));
    quad(at(R[j], j, false), at(R[i], i, false), at(R[i], i, true), at(R[j], j, true));
    quad(at(L[i], i, true), at(L[j], j, true), at(R[j], j, true), at(R[i], i, true));
  }
  const n = line.length - 1;
  quad(at(R[0], 0, false), at(L[0], 0, false), at(L[0], 0, true), at(R[0], 0, true));
  quad(at(L[n], n, false), at(R[n], n, false), at(R[n], n, true), at(L[n], n, true));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** Points along a polyline, no more than `step` apart. */
const dense = (l: readonly Pt[], step: number): Pt[] => l.flatMap((a, i) => {
  const b = l[i + 1];
  if (!b) return [a];
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
  return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] as Pt);
});

/** The ship, in the pit's own x and z (pompeuGeom.ts). */
export function makeTimberShip() {
  const g = new THREE.Group(), { x0, x1, cz, half, deck } = SHIP, B = SHIP_BRIDGE, S = SHIP_SLIDE;
  let n = 0;
  /** A point on her side: `s` port (+1, inland) or starboard, at height y. She leans out going up, and the bow rakes forward. */
  const hull = (x: number, y: number, s: number): [number, number] => {
    const k = Math.min(1.12, 0.72 + 0.28 * (y / deck)), t = (x - x0) / (x1 - x0);
    return [x + (1 - k) * 2.2 * Math.max(0, 1 - t * 2.4), cz + s * shipHalf(x) * k];
  };
  const xs = [0, 0.05, 0.13, 0.24, 0.37, 0.55, 0.78, 1].map((t) => x0 + (x1 - x0) * t);
  const course = 0.21, courses = 6;
  for (const s of [-1, 1]) for (let k = 0; k < courses; k++) for (let i = 0; i + 1 < xs.length; i++) {
    const y = 0.02 + course * (k + 0.5);
    // Above the deck the boards stop where the bridge comes aboard.
    if (s > 0 && y > deck && xs[i + 1] > B.x0 - 0.1 && xs[i] < B.x1 + 0.1) continue;
    const b = edge(g, hull(xs[i], y, s), hull(xs[i + 1], y, s), 0.07, course - 0.012, y + course / 2, wood(n++), 0.02);
    b.rotation.order = 'YXZ'; b.rotation.x = -s * 0.2;
  }
  // The stem, standing proud of the planking.
  g.add(rod(V(x0 + 0.62, 0, cz), V(x0 - 0.08, deck + 0.62, cz), 0.1, POST(), 6));
  // The stern: boards across, with a round-headed hole either side of the slide.
  const dark = M(0x241d17, 0.95);
  for (let k = 0; k < 5; k++) { const y = 0.02 + course * (k + 0.5), w = 2 * half * (0.72 + 0.28 * (y / deck)); put(g, box(0.07, course - 0.012, w, wood(n++)), x1 - 0.02, y, cz); }
  for (const s of [-1, 1]) {
    put(g, box(0.09, 0.42, 0.4, dark), x1 - 0.02, 0.44, cz + s * 1.1);
    const top = put(g, cyl(0.2, 0.2, 0.09, dark, 14), x1 - 0.02, 0.65, cz + s * 1.1); top.rotation.z = Math.PI / 2;
    const rim = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 5, 12, Math.PI), POST()), x1 + 0.03, 0.65, cz + s * 1.1); rim.rotation.y = Math.PI / 2;
    for (const u of [-1, 1]) put(g, box(0.05, 0.44, 0.05, POST()), x1 + 0.03, 0.44, cz + s * 1.1 + u * 0.22);
    put(g, box(0.12, deck + 0.95, 0.12, POST()), x1 - 0.02, (deck + 0.95) / 2, cz + s * 0.78);
  }
  // Deck planks across her.
  for (let x = x0 + 0.42; x < x1 - 0.05; x += 0.262) put(g, box(0.25, 0.06, 2 * shipHalf(x) - 0.04, wood(n++)), x, deck - 0.032, cz);
  // The capping rail round the bow, and the tall fanned slats round the stern.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) edge(g, hull(xs[i], 1.32, s), hull(xs[i + 1], 1.32, s), 0.14, 0.07, 1.33, POST(), 0.05);
  const slat = (x: number, z: number, ox: number, oz: number) => {
    const a = V(x, deck - 0.05, z), b = V(x + ox, deck + 0.86, z + oz), m = put(g, box(0.05, a.distanceTo(b), 0.13, wood(n++)), 0, 0, 0);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(-oz, ox); m.rotation.z = -Math.atan2(Math.hypot(ox, oz), 0.91);
  };
  for (const s of [-1, 1]) for (let x = s > 0 ? B.x1 + 0.18 : 19.9; x < x1 - 0.05; x += 0.2) slat(x, cz + s * half, 0.02 + 0.12 * Math.max(0, (x - 22) / 1), s * 0.24);
  for (let z = cz - half + 0.08; z < cz + half; z += 0.2) if (Math.abs(z - cz) > 0.84) slat(x1, z, 0.24, (z - cz) * 0.12);
  for (const s of [-1, 1]) {
    edge(g, [s > 0 ? B.x1 + 0.1 : 19.8, cz + s * (half + 0.2)], [x1 + 0.16, cz + s * (half + 0.2)], 0.08, 0.08, deck + 0.78, POST());
    edge(g, [x1 + 0.2, cz + s * 0.78], [x1 + 0.2, cz + s * (half + 0.2)], 0.08, 0.08, deck + 0.78, POST());
  }
  // Masts: a pair standing straight amidships, and one leaning out over each quarter.
  for (const [ax, az, bx, bz, h, r] of [[18.7, cz - 0.42, 18.62, cz - 0.5, 4.5, 0.1], [19.15, cz + 0.4, 19.2, cz + 0.44, 4.7, 0.1], [20.1, cz - half + 0.1, 20.5, cz - half - 1.05, 4.0, 0.09], [22.2, cz + half - 0.1, 22.7, cz + half + 1.0, 4.1, 0.09]]) {
    g.add(rod(V(ax, 0.1, az), V(bx, h, bz), r, POST(), 8)); put(g, cyl(0.02, r, 0.12, POST(), 8), bx, h + 0.05, bz);
  }
  // Chain off the bow.
  for (let i = 0; i < 9; i++) { const c = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.013, 4, 8), STEEL()), 16.62 - i * 0.075, 1.02 - i * 0.12, cz + 0.2 + i * 0.02, i % 2 ? 0 : Math.PI / 2); c.rotation.x = 0.4; }
  // ---- The net: two beams slanting down to the sand on the sea side, ropes knotted between them ----
  const N = SHIP_NET, topY = deck + 0.7, footZ = N.z0 + 0.1, headZ = cz - 1.0;
  const beam = (x: number, t: number) => V(x, 0.06 + (topY - 0.06) * t, footZ + (headZ - footZ) * t);
  for (const x of [N.x0, N.x1]) g.add(rod(beam(x, -0.02), beam(x, 1.08), 0.085, POST(), 6));
  for (let i = 1; i <= 6; i++) {
    const t = i / 7, a = beam(N.x0, t), b = beam(N.x1, t), m = a.clone().add(b).multiplyScalar(0.5); m.y -= 0.1;
    g.add(rod(a, m, 0.016, ROPE(), 4), rod(m, b, 0.016, ROPE(), 4));
    for (let k = 1; k < 5; k++) { const u = k / 5; put(g, box(0.05, 0.05, 0.05, ROPE()), N.x0 + (N.x1 - N.x0) * u, a.y - 0.1 * (1 - Math.abs(u - 0.5) * 2), a.z); }
  }
  for (let k = 1; k < 5; k++) { const x = N.x0 + ((N.x1 - N.x0) * k) / 5, sag = V(0, -0.1 * (1 - Math.abs(k / 5 - 0.5) * 2), 0); g.add(rod(beam(x, 0.1).add(sag), beam(x, 0.92).add(sag), 0.016, ROPE(), 4)); }
  // ---- The rope bridge: planks on ropes from the deck down to the sand, timber handrails ----
  const by = (z: number) => deck * Math.min(1, (B.z1 - z) / (B.z1 - B.z0));
  const tilt = Math.atan2(deck, B.z1 - B.z0), planks = 14;
  for (let i = 0; i < planks; i++) { const z = B.z0 + ((i + 0.5) / planks) * (B.z1 - B.z0); put(g, box(B.x1 - B.x0, 0.05, 0.22, wood(n++)), (B.x0 + B.x1) / 2, by(z) - 0.02, z).rotation.x = tilt; }
  for (const x of [B.x0 - 0.06, B.x1 + 0.06]) {
    g.add(rod(V(x, deck + 0.72, B.z0 - 0.1), V(x, 0.78, B.z1 - 0.15), 0.055, POST(), 6), rod(V(x, deck - 0.03, B.z0), V(x, 0.0, B.z1), 0.03, ROPE(), 5));
    for (const [z, h] of [[B.z1 - 0.05, 0.98], [B.z1 - 1.3, by(B.z1 - 1.3) + 0.82], [B.z0 - 0.05, deck + 0.95]]) { put(g, box(0.13, h, 0.13, POST()), x, h / 2, z); }
    for (let z = B.z0 + 0.3; z < B.z1 - 0.2; z += 0.36) g.add(rod(V(x, by(z), z), V(x, by(z) + 0.75, z), 0.014, ROPE(), 4));
  }
  // ---- The slide: a steel trough with a lip at the foot ----
  const slope = Math.atan2(deck, S.x1 - S.x0), len = Math.hypot(deck, S.x1 - S.x0), steel = M(0x8d949b, 0.35, 0.55), sx = (S.x0 + S.x1) / 2;
  put(g, box(len, 0.03, S.z1 - S.z0, steel), sx, deck / 2 - 0.012, cz).rotation.z = -slope;
  for (const z of [S.z0, S.z1]) put(g, box(len, 0.2, 0.05, steel), sx, deck / 2 + 0.08, z).rotation.z = -slope;
  put(g, box(0.5, 0.05, S.z1 - S.z0 + 0.05, steel), S.x1 + 0.1, 0.03, cz);
  return g;
}

/** Posts, rails and low platforms to clamber along, `w` by `d`. */
function makeClimbingFrame(w: number, d: number) {
  const g = new THREE.Group();
  let n = 3;
  for (const [i, x] of [-w / 2, -w / 6, w / 6, w / 2].entries()) for (const s of [-1, 1]) {
    const h = i === 0 || i === 3 ? 1.35 : 2.5;
    put(g, box(0.13, h, 0.13, POST()), x, h / 2, s * d / 2);
    put(g, cyl(0.03, 0.08, 0.1, POST(), 6), x, h + 0.04, s * d / 2);
  }
  for (const [x, y] of [[-w / 3, 0.55], [w / 3, 0.38]]) for (let k = 0; k < 5; k++) put(g, box(w / 3, 0.05, d / 5 - 0.02, wood(n++)), x, y, -d / 2 + (k + 0.5) * (d / 5));
  for (const s of [-1, 1]) { g.add(rod(V(-w / 6, 2.3, s * d / 2), V(w / 6, 2.3, s * d / 2), 0.05, POST(), 6)); g.add(rod(V(-w / 2, 1.2, s * d / 2), V(-w / 6, 1.2, s * d / 2), 0.045, POST(), 6)); }
  for (const x of [-w / 6, w / 6]) g.add(rod(V(x, 2.3, -d / 2), V(x, 2.3, d / 2), 0.05, POST(), 6));
  g.add(rod(V(w / 6 - 0.1, 0.05, d / 2 + 0.05), V(w / 2 - 0.1, 1.3, d / 2 + 0.05), 0.055, POST(), 6));
  const wheel = put(g, cyl(0.16, 0.16, 0.04, M(0x8c3b3f, 0.7), 14), -w / 6 + 0.3, 0.42, d / 2 + 0.04); wheel.rotation.x = Math.PI / 2;
  return g;
}

/** A steep little roof to crawl under, on a board that rocks on red springs. */
function makeSpringHut(w: number, d: number) {
  const g = new THREE.Group(), H = 1.25;
  let n = 1;
  const pts = Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 8; return V(Math.cos(a) * 0.09, (i / 40) * 0.26, Math.sin(a) * 0.09); });
  const spring = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.02, 5);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(g, new THREE.Mesh(spring, M(0xb23a2c, 0.5, 0.3)), x * (w / 2 - 0.2), 0, z * (d / 2 - 0.15));
  put(g, box(w + 0.5, 0.07, d, POST()), 0, 0.29, 0);
  const lean = Math.atan2(w / 2, H), side = Math.hypot(w / 2, H);
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) {
    const t = (k + 0.5) / 7, b = put(g, box(0.05, side / 7 - 0.01, d, wood(n++)), s * (w / 2) * (1 - t), 0.33 + H * t, 0);
    b.rotation.z = s * lean;
  }
  put(g, box(0.16, 0.06, d + 0.06, POST()), 0, 0.35 + H, 0);
  return g;
}

/** Timber swings along x: a round blue nest and a plain seat. */
function makeNestSwings(half: number) {
  const g = new THREE.Group(), H = 2.45, blue = M(0x2f6fb4, 0.7);
  for (const x of [-half, 0.35, half]) for (const s of [-1, 1]) g.add(rod(V(x, 0, s * 0.95), V(x, H, 0), 0.08, POST(), 7));
  g.add(rod(V(-half - 0.2, H, 0), V(half + 0.2, H, 0), 0.09, POST(), 8));
  const nx = (-half + 0.35) / 2, r = 0.55, y = 0.62;
  put(g, new THREE.Mesh(new THREE.TorusGeometry(r, 0.055, 7, 24), blue), nx, y, 0).rotation.x = Math.PI / 2;
  for (let i = -3; i <= 3; i++) { const u = (i / 4) * r, l = Math.sqrt(r * r - u * u); g.add(rod(V(nx + u, y - 0.02, -l), V(nx + u, y - 0.02, l), 0.014, ROPE(), 4), rod(V(nx - l, y - 0.02, u), V(nx + l, y - 0.02, u), 0.014, ROPE(), 4)); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rod(V(nx + sx * 0.4, y, sz * 0.4), V(nx + sx * 0.55, H, 0), 0.014, ROPE(), 4));
  const sx0 = (0.35 + half) / 2;
  put(g, box(0.5, 0.05, 0.22, ROPE()), sx0, 0.56, 0);
  for (const s of [-1, 1]) g.add(rod(V(sx0 + s * 0.24, 0.56, 0), V(sx0 + s * 0.24, H, 0), 0.012, STEEL(), 4));
  return g;
}

/** A tall square dark post that bends over at the top, its light under the end of the arm (+x). */
function makeBentLamp(glass: THREE.Material) {
  const g = new THREE.Group(), steel = STEEL(), H = POMPEU_LAMP_H, w = 0.24;
  put(g, box(0.4, 0.05, 0.4, steel), 0, 0.025, 0);
  // Straight up, over in a slow curve, then level.
  const p: [number, number][] = [[0, 0], [0, H - 2.1], [0.08, H - 1.55], [0.26, H - 1.05], [0.55, H - 0.6], [0.95, H - 0.24], [1.35, H], [2.95, H]];
  for (let i = 0; i + 1 < p.length; i++) {
    const [[ax, ay], [bx, by]] = [p[i], p[i + 1]], m = put(g, box(Math.hypot(bx - ax, by - ay) + 0.06, i > 4 ? 0.15 : 0.2, w, steel), (ax + bx) / 2, (ay + by) / 2, 0);
    m.rotation.z = Math.atan2(by - ay, bx - ax);
  }
  put(g, box(0.8, 0.03, 0.15, glass), 2.4, H - 0.09, 0);
  return g;
}

let grateM: THREE.MeshStandardMaterial | undefined;
/** Steel grating underfoot. */
function grate() {
  if (!grateM) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const k = c.getContext('2d')!;
    k.fillStyle = '#4d5354'; k.fillRect(0, 0, 64, 64);
    k.fillStyle = '#a3a9aa';
    for (let i = 0; i < 4; i++) k.fillRect(0, i * 16, 64, 8);
    k.fillRect(0, 0, 5, 64);
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    grateM = new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0.4 });
  }
  return grateM;
}
/**
  The court's cage: steel posts two floors high, wire between them below, a walkway of steel grating
  round three sides with stairs up to it, and climbers all over the outside, hanging from the top.
*/
function* cage(g: THREE.Object3D, y: number, addBox: (b: Omit<BoxCollider, 'district'>) => void, addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee?: boolean) => void) {
  const C = POMPEU_COURT, { w: GW, up, stair } = GALLERY, H = 5.2, steel = M(0xa9b0b3, 0.45, 0.5), { x0, x1, z0, z1 } = CAGE, X0 = x0 - GW, Z0 = z0 - GW, Z1 = z1 + GW, nets: THREE.BufferGeometry[] = [];
  /** Wire from `d0` to `d1` along a..b, between two heights over the court. */
  const mesh = (a: Pt, b: Pt, h0: number, h1: number) => {
    const alongX = a[1] === b[1], len = Math.abs(alongX ? b[0] - a[0] : b[1] - a[1]), geo = new THREE.PlaneGeometry(len, h1 - h0), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len * 2.4, uv.getY(i) * (h1 - h0) * 2.4);
    if (!alongX) geo.rotateY(Math.PI / 2);
    nets.push(geo.translate((a[0] + b[0]) / 2, y + (h0 + h1) / 2, (a[1] + b[1]) / 2));
  };
  const solid = (a: Pt, b: Pt, top: number) => addBox({ x0: Math.min(a[0], b[0]) - 0.05, x1: Math.max(a[0], b[0]) + 0.05, z0: Math.min(a[1], b[1]) - 0.05, z1: Math.max(a[1], b[1]) + 0.05, top: y + top, kind: 'fence' });
  const posts = (a: Pt, b: Pt, n: number) => { for (let i = 0; i <= n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n; put(g, box(0.12, H, 0.12, steel), x, y + H / 2, z); addCircle(x, z, 0.09, y + H, 'pole', true); } };
  // Inner side, court level: posts, the walkway's edge beam, its railing and the top rail.
  const inner: [Pt, Pt, number][] = [[[x0, z0], [x1, z0], 4], [[x0, z1], [x1, z1], 4], [[x0, z0], [x0, z1], 3]];
  for (const [a, b, n] of inner) {
    posts(a, b, n);
    for (const [h, t] of [[up - 0.06, 0.16], [H, 0.12]]) edge(g, a, b, 0.12, t, y + h, steel);
    // The stairs climb along the +z side: its railing follows them.
    if (a[1] === z1) {
      edge(g, a, [x1 - stair, z1], 0.06, 0.06, y + up + 1, steel);
      mesh(a, [x1 - stair, z1], up, up + 0.96);
      g.add(rod(V(x1 - stair, y + up + 1, z1), V(x1, y + 0.95, z1), 0.035, steel, 6));
    } else { edge(g, a, b, 0.06, 0.06, y + up + 1, steel); mesh(a, b, up, up + 0.96); }
    mesh(a, b, 0.05, up - 0.2);
    solid(a, b, up + 1);
  }
  yield;
  // The court's open end: wire below, with the way in, and nothing over it but the top rail.
  posts([x1, z0], [x1, z1], 3);
  for (const h of [2.4, H]) edge(g, [x1, z0], [x1, z1], 0.12, 0.12, y + h, steel);
  for (const [a, b] of [[z0, C.gate[0]], [C.gate[1], z1]]) { mesh([x1, a], [x1, b], 0.05, 2.3); solid([x1, a], [x1, b], 2.4); }
  // The walkway.
  const deck = (dx0: number, dx1: number, dz0: number, dz1: number) => {
    const geo = new THREE.BoxGeometry(dx1 - dx0, 0.07, dz1 - dz0), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 0.5, p.getZ(i) / 0.3);
    put(g, new THREE.Mesh(geo, grate()), (dx0 + dx1) / 2, y + up - 0.035, (dz0 + dz1) / 2);
  };
  deck(X0, x0, Z0, Z1); deck(x0, x1, Z0, z0); deck(x0, x1 - stair, z1, Z1);
  // Stairs: open treads between two stringers.
  for (let i = 0, n = 13; i < n; i++) { const u = (i + 0.5) / n; put(g, box(stair / n - 0.05, 0.05, GW - 0.16, grate()), x1 - stair * u, y + up * u + 0.03, (z1 + Z1) / 2); }
  for (const z of [z1 + 0.06, Z1 - 0.06]) put(g, box(Math.hypot(stair, up), 0.2, 0.06, steel), x1 - stair / 2, y + up / 2 - 0.08, z).rotation.z = -Math.atan2(up, stair);
  g.add(rod(V(x1 - stair, y + up + 1, Z1), V(x1, y + 0.95, Z1), 0.035, steel, 6));
  yield;
  // Outer side: posts, rails, and the green over it, with a window here and there.
  const outer: [Pt, Pt, number, readonly [number, number][]][] = [
    [[X0, Z0], [x1, Z0], 5, [[4.6, 7]]], [[X0, Z0], [X0, Z1], 4, [[4.4, 6.6]]], [[X0, Z1], [x1, Z1], 5, [[3.2, 5.4], [9.4, 15]]],
  ];
  const green = M(0x37512b, 0.95);
  let k = 0;
  for (const [a, b, n, gaps] of outer) {
    posts(a, b, n);
    for (const h of [up - 0.06, H]) edge(g, a, b, 0.12, 0.14, y + h, steel);
    const onStairs = a[1] === Z1, len = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (d: number): Pt => [a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len];
    solid(a, b, H);
    edge(g, a, onStairs ? [x1 - stair, Z1] : b, 0.06, 0.06, y + up + 1, steel);
    const out: Pt = a[0] === b[0] ? [-1, 0] : [0, a[1] === Z0 ? -1 : 1];
    const inGap = (d: number) => gaps.some(([p, q]) => d > p && d < q);
    // Dark leaf mass behind, so that nothing shows through.
    let from = 0;
    for (const [p, q] of [...gaps, [len, len] as [number, number]]) {
      if (p - from > 0.3) edge(g, at(from), at(p), 0.1, H - 0.2, y + H - 0.15, green, 0);
      if (q > p) { edge(g, at(p), at(q), 0.1, onStairs && p > 9 ? 0.7 : up - 0.4, y + (onStairs && p > 9 ? 0.7 : up - 0.4), green, 0); mesh(at(p), at(q), up, up + 0.96); }
      from = q;
    }
    for (let d = 0.35, col = 0; d < len; d += 0.7, col++) for (let h = 0.3 + (col % 2) * 0.33 + Math.sin(col * 4.1) * 0.12; h < H + 0.1; h += 0.68) {
      k++;
      if (inGap(d) && h > (onStairs && d > 9 ? 0.6 : up - 0.5)) continue;
      const [x, z] = at(d + Math.sin(k * 1.9) * 0.14), s = 0.92 + Math.sin(k * 5.1) * 0.14;
      put(g, makeShrub(k, 0.5, 0.56), x + out[0] * 0.14, y + h + Math.sin(k * 2.7) * 0.14, z + out[1] * 0.14, k * 1.1).scale.setScalar(s);
    }
    // A fringe that hangs over the top rail.
    for (let d = 0.3; d < len; d += 0.62) { k++; const [x, z] = at(d); put(g, makeShrub(k, 0.42, 0.3), x, y + H + 0.06 + Math.sin(k * 3.3) * 0.06, z, k * 2.3); }
    yield;
  }
  // The walkway's far end is closed off.
  solid([x1, Z0], [x1, z0], up + 1);
  edge(g, [x1, Z0], [x1, z0], 0.06, 0.06, y + up + 1, steel); mesh([x1, Z0], [x1, z0], up, up + 0.96);
  // Rails across the walkway from post to post, and floodlights over the court.
  for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1]) for (const [p, q] of [[Z0, z0], [z1, Z1]] as const) edge(g, [x, p], [x, q], 0.08, 0.08, y + H, steel);
  for (const z of [z0 + 2, z1 - 2]) edge(g, [X0, z], [x0, z], 0.08, 0.08, y + H, steel);
  for (const [x, z, s] of [[x0 + 3.9, z0, 1], [x0 + 7.8, z1, -1]] as const) for (const o of [-0.35, 0.35]) { const m = put(g, cyl(0.17, 0.1, 0.24, M(0xd9dcda, 0.4, 0.4), 10), x + o, y + H - 0.35, z + s * 0.24); m.rotation.x = s * -0.7; }
  g.add(new THREE.Mesh(mergeGeometries(nets), wire()));
  yield;
}

/** A weeping pepper tree: a leaning trunk under a dome of feathery sprays that hang nearly to the ground. */
function makePepperTree(seed: number) {
  const g = new THREE.Group(), bark = M(0x6a5644, 0.95), h = (i: number) => Math.abs(Math.sin(seed * 7.3 + i * 12.7));
  g.add(rod(V(0, -0.05, 0), V(0.25, 2.1, 0.1), 0.2, bark, 8));
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + h(i); g.add(rod(V(0.25, 2, 0.1), V(0.25 + Math.cos(a) * 1.3, 3.5 + h(i + 9) * 0.4, 0.1 + Math.sin(a) * 1.3), 0.09, bark, 6)); }
  put(g, makeShrub(seed, 1.5, 1.1, 'cypress'), 0.25, 4.1, 0.1);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2, r = 1.55 + h(i) * 0.5; put(g, makeShrub(seed + i, 0.72, 1.35, 'cypress'), 0.25 + Math.cos(a) * r, 2.95 + h(i + 4) * 0.5, 0.1 + Math.sin(a) * r, i); }
  return g;
}
/** Leaves in other colors: silver, copper, and the tipuanas' yellow. */
const TINT = { green: undefined, silver: [1.5, 1.35, 1.75], copper: [1.75, 0.72, 0.85], yellow: [2.7, 1.5, 0.4] } as const;
export function tinted(o: THREE.Object3D, tint: readonly [number, number, number] | undefined) {
  if (tint) o.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh && m.material === foliageMaterial('leaves')) m.material = foliageMaterial('leaves', tint); });
  return o;
}

/** A steel roundabout to push, with a rail round it. */
function makeRoundabout(r: number) {
  const g = new THREE.Group(), steel = M(0x9aa1a6, 0.4, 0.55), ring = (y: number, t: number) => { put(g, new THREE.Mesh(new THREE.TorusGeometry(r - 0.05, t, 5, 26), steel), 0, y, 0).rotation.x = Math.PI / 2; };
  put(g, cyl(r, r, 0.07, M(0x6d7276, 0.7, 0.3), 26), 0, 0.17, 0);
  ring(0.17, 0.035); ring(0.82, 0.022);
  put(g, cyl(0.07, 0.09, 0.85, steel, 10), 0, 0.42, 0);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * (r - 0.05), z = Math.sin(a) * (r - 0.05); g.add(rod(V(x, 0.18, z), V(x, 0.82, z), 0.018, steel, 5)); if (i % 2) g.add(rod(V(0, 0.75, 0), V(x, 0.82, z), 0.018, steel, 5)); }
  return g;
}

export interface PompeuEnv {
  groundY: number;
  grid: ColliderGrid;
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) => THREE.Mesh;
  /** The stairs down to the metro: no paving over them. */
  metro: MetroDef;
  mats: { panot: THREE.Material; panotTile: number; lampGlass: THREE.Material };
}

export function makePompeuDistrict(env: PompeuEnv): District {
  const Y = env.groundY;
  const d: District = {
    id: 'pompeu', label: 'Plaça de Pompeu Fabra', bounds: { ...POMPEU_BOUNDS }, root: new THREE.Group(),
    floor: (x, z) => Y + pompeuRise(x, z),
    surface: (x, z): Surface => (inPompeuSand(x, z) ? 'sand' : onShip(x, z) || galleryRise(x, z) ? 'deck' : 'paving'),
    built: false, baked: false, state: 'standin',
    build: () => build(env, d),
    bake: () => bakeSteps(d.root, POMPEU_BOUNDS.z0, 80),
    unload: () => { freeTree(d.root); d.root.clear(); },
  };
  d.root.name = d.id;
  return d;
}

/** The roadways, their curbs, zebras and parked cars. */
const BOLLARDS: readonly Pt[] = [[81.1, 160.6], [84.9, 160.6], [81.2, 166.6], [85, 166.6], [85.1, 194.2], [88.6, 194.2], [132, 171.7], [131.4, 170.2]];
/** A strip of roadway along a line, `half` to each side, for `setts`. */
export function roadRibbon(line: readonly Pt[], half: number, y = 0.012) {
  const L = offsetLine(line, half), R = offsetLine(line, -half), pos: number[] = [], uv: number[] = [], run = [0];
  for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  for (let i = 0; i + 1 < line.length; i++) {
    for (const [u, v] of [[i, 1], [i + 1, -1], [i, -1], [i, 1], [i + 1, 1], [i + 1, -1]]) uv.push((v * half) / 1.9, run[u] / 1.9);
    for (const [x, z] of [L[i], R[i + 1], R[i], L[i], L[i + 1], R[i + 1]]) pos.push(x, y, z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}
function* streets(g: THREE.Object3D, addBox: (b: Omit<BoxCollider, 'district'>) => void, addPost: (x: number, z: number) => void) {
  const roads = [{ line: RING, half: RING_HALF }, ...SPURS], tar: THREE.BufferGeometry[] = [], curb = M(0xbdb7aa, 0.9);
  for (const [k, { line, half }] of roads.entries()) {
    tar.push(roadRibbon(line, half));
    // Curbs, but not where another street opens.
    const others = roads.filter((_, i) => i !== k);
    const open = ([x, z]: Pt) => others.some((o) => o.line.some(([a, b]) => Math.hypot(a - x, b - z) < o.half + 0.12));
    for (const s of [-1, 1]) {
      const c = offsetLine(line, s * (half + 0.1));
      let bit: Pt[] = [];
      const lay = () => { if (bit.length > 2) g.add(wallAlong(bit, 0.2, () => -0.05, () => 0.08, curb)); bit = []; };
      for (const p of c) { if (open(p)) lay(); else bit.push(p); }
      lay();
    }
    yield;
  }
  const road = new THREE.Mesh(mergeGeometries(tar), setts());
  road.receiveShadow = true;
  road.userData.baked = true;
  g.add(road);
  const lines = roadLines(0.03);
  for (const c of POMPEU_ZEBRAS) for (let q = -RING_HALF + 0.5; q < RING_HALF - 0.2; q += 1) { if (c.along === 'x') lines.line(3, 0.5, c.x, c.z + q); else lines.line(0.5, 3, c.x + q, c.z); }
  // The parked cars' line.
  const park = offsetLine(RING, 0.42);
  for (let i = 0; i + 4 < park.length; i += 8) {
    const [x, z] = park[i + 1], z2 = park[i + 3][1], flat = Math.abs(z2 - z) < 0.05;
    if (flat && ((z < 165 && x > 56 && x < 107) || (z > 190 && x > 57 && x < 148)) && !POMPEU_ZEBRAS.some((c) => Math.abs(c.x - x) < 3.4)) lines.line(2, 0.1, x, z);
  }
  lines.lay(g);
  // Long concrete benches that follow the curb, and brown posts where the walks meet the road.
  const pale = M(0xd9d6cc, 0.85);
  for (const b of CURB_BENCHES) {
    const l = offsetLine(RING, b.side * (RING_HALF + 0.55)).filter(([x, z]) => x >= b.x0 && x <= b.x1 && z < 176);
    g.add(wallAlong(l, 0.44, () => 0.36, () => 0.46, pale));
    let leg = -1;
    for (let i = 0; i + 1 < l.length; i++) {
      const [[ax, az], [bx, bz]] = [l[i], l[i + 1]];
      leg -= Math.hypot(bx - ax, bz - az);
      if (leg < 0) { put(g, box(0.14, 0.38, 0.4, pale), ax, 0.19, az, -Math.atan2(bz - az, bx - ax)); leg = 1.3; }
    }
    for (let i = 0; i + 1 < l.length; i += 2) { const e = l[Math.min(i + 2, l.length - 1)]; addBox({ x0: Math.min(l[i][0], e[0]) - 0.1, x1: Math.max(l[i][0], e[0]) + 0.1, z0: Math.min(l[i][1], e[1]) - 0.22, z1: Math.max(l[i][1], e[1]) + 0.22, top: 0.46, kind: 'bench' }); }
  }
  for (const [x, z] of BOLLARDS) { put(g, cyl(0.06, 0.06, 0.85, M(0x3d2c24, 0.7, 0.2), 10), x, 0.42, z); addPost(x, z); }
  yield;
  for (const p of PARKED) {
    put(g, makeCar('car', p.paint, false), p.x, 0.012, p.z, p.ry);
    addBox({ x0: p.x - 2.05, x1: p.x + 2.05, z0: p.z - 0.86, z1: p.z + 0.86, top: 1.4, kind: 'car' });
    yield;
  }
}

function* build(env: PompeuEnv, d: District): Generator<void, void, void> {
  const Y = env.groundY, g = new THREE.Group(), stone = STONE();
  g.position.y = Y;
  d.root.add(g);
  // Heights here are over the paving; colliders are filed with the height added.
  const addBox = (b: Omit<BoxCollider, 'district'>) => env.grid.addBox({ ...b, top: b.top + Y, district: d.id });
  const addCircle = (x: number, z: number, r: number, top: number, kind: string, canPee = false, canWhirl = false) => {
    const c: CircleCollider = { x, z, r, top: top + Y, kind, canPee, canWhirl, marked: false, district: d.id };
    if (canWhirl || kind === 'tree') c.obstacle = { x, z, r, kind: 'pole' };
    else if (['table', 'fountain'].includes(kind)) c.obstacle = { x, z, r, kind: 'furniture' };
    env.grid.addCircle(c);
  };
  // ---- Paving, and the streets ----
  const B = POMPEU_BOUNDS;
  for (const [x0, x1, z0, z1] of [...groundAroundMetro(B.x0, B.x1, B.z0, B.z1, env.metro), [62, B.x1, 155, B.z0], [B.x0, 54, B.z1, 254], [162, B.x1, B.z1, 221]] as const) {
    d.root.add(env.ground(x0, x1, z0, z1, Y, env.mats.panot, env.mats.panotTile));
  }
  yield* streets(g, addBox, (x, z) => addCircle(x, z, 0.09, 0.85, 'pole', true));
  yield;

  // ---- The ground of the square ----
  for (const p of PALE_FLAT) g.add(patch(p, 0.014, paleWalk(), 4));
  g.add(patch(POMPEU_PIT, 0.02, goldenSand(), 5));
  around(g, POMPEU_PIT, 0.16, 0.09, 0.06, stone);
  for (const { p, kind } of POMPEU_BEDS) { g.add(patch(p, POMPEU_LAWN_H, kind === 'lawn' ? lawnMat() : mulch(), 3)); around(g, p, 0.16, POMPEU_LAWN_H + 0.05, POMPEU_LAWN_H + 0.03, stone); }
  yield;
  // The terraces: earth and grass over all of each, then what is laid on it.
  const westBase: Pt[] = [[52.8, 171], [61, 171], [61, 181.9], [80.7, 181.9], [80.7, 194.4], [52.8, 194.4]];
  const eastBase: Pt[] = [[...WHITE_WALL.a], [...WHITE_WALL.b], [131.4, 173.5], [131.4, 194.5], [91.4, 194.5]];
  g.add(patch(westBase, 0.02, lawnMat(), 3, westSlope)); yield;
  g.add(patch(eastBase, 0.02, lawnMat(), 3, eastSlope)); yield;
  g.add(patch(WEST_SAND, 0.04, goldenSand(), 5, westSlope), patch(EAST_SAND, 0.04, goldenSand(), 5, eastSlope)); yield;
  for (const p of PALE_WEST) g.add(patch(p, 0.05, paleWalk(), 4, westSlope));
  for (const p of PALE_EAST) g.add(patch(p, 0.05, paleWalk(), 4, eastSlope));
  yield;
  const C = POMPEU_COURT, courtY = eastSlope(119, 186);
  const court: Pt[] = [[C.x0, C.z0], [C.x1, C.z0], [C.x1, C.z1], [C.x0, C.z1]];
  g.add(patch(court, courtY + 0.045, paleWalk(), 4));
  g.add(patch([[C.x1, C.gate[0]], [C.x1 + C.hedge + 0.4, C.gate[0]], [C.x1 + C.hedge + 0.4, C.gate[1]], [C.x1, C.gate[1]]], 0.045, paleWalk(), 4, eastSlope));
  const lawns = POMPEU_BEDS.filter((b) => b.kind === 'lawn').map((b) => b.p);
  const boxes = [...lawns, westBase, eastBase].map((p) => { const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] as const; });
  const bare = [WEST_SAND, EAST_SAND, court, [[SAND_STEPS.x[0], SAND_STEPS.z0], [SAND_STEPS.x[4], SAND_STEPS.z0], [SAND_STEPS.x[4], SAND_STEPS.z1], [SAND_STEPS.x[0], SAND_STEPS.z1]] as Pt[], ...PALE_EAST, ...PALE_WEST];
  const soft = (x: number, z: number) => (terrace(x, z) > 0.03 ? !bare.some((p) => inPoly(p, x, z)) : lawns.some((p) => inPoly(p, x, z)));
  g.add(grassTufts(560, boxes, (x, z) => terrace(x, z) || POMPEU_LAWN_H, 0.6, (x, z) => ![[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([dx, dz]) => soft(x + dx, z + dz))));
  yield;

  // Flowers in drifts: all over the mulch, down the back of the skylight, and in patches on the lawns.
  const beds = (x: number, z: number) => terrace(x, z) || POMPEU_LAWN_H;
  yield* drifts(g, [
    ...POMPEU_BEDS.filter((b) => b.kind === 'mulch').map((b) => [b.p, 42] as const),
    ...([
      [alongWall(0.06, 3.05), alongWall(0.42, 3.05), alongWall(0.42, 3.9), alongWall(0.06, 3.9)], [[111.4, 180.4], [125.5, 177.7], [125.5, 180.8], [111.4, 180.8]],
      [[65.4, 187.3], [78.6, 187.3], [78.6, 192.2], [65.4, 192.2]], [[92.6, 191.4], [108.2, 191.4], [108.2, 192.5], [92.6, 192.5]], [[53.6, 181.4], [54.7, 181.4], [54.7, 190], [53.6, 190]],
      [[87.2, 171.2], [91.8, 171.2], [91.6, 174], [87.8, 174]], [[94.2, 168.8], [104, 168.8], [104, 171.4], [94.2, 171.4]], [[135.6, 184.6], [150, 182.8], [151, 184.6], [135.6, 186.4]],
      [[135.6, 190.8], [154.8, 190.8], [155.8, 192.4], [135.6, 192.4]], [[160, 163.4], [172, 163.4], [172, 165.6], [162, 165.6]],
    ] as Pt[][]).map((p) => [p, 30] as const),
  ], beds, (x, z) => bare.some((p) => inPoly(p, x, z)));
  g.add(patch(POMPEU_GRAVEL, POMPEU_LAWN_H + 0.015, gravel(), 3));
  around(g, POMPEU_GRAVEL, 0.1, 0.06, POMPEU_LAWN_H + 0.04, stone);
  yield;

  // ---- The low wall of the sand terrace ----
  const flat = () => -0.05;
  for (let i = 0; i + 1 < WEST_WALL.length; i++) g.add(wallAlong(dense([WEST_WALL[i], WEST_WALL[i + 1]], 0.7), 0.26, flat, (x, z) => westSlope(x, z) + 0.16, STONE()));
  for (let i = 0; i + 1 < WEST_WALL.length; i++) {
    const p = dense([WEST_WALL[i], WEST_WALL[i + 1]], 1.4);
    for (let k = 0; k + 1 < p.length; k++) addBox({ x0: Math.min(p[k][0], p[k + 1][0]) - 0.13, x1: Math.max(p[k][0], p[k + 1][0]) + 0.13, z0: Math.min(p[k][1], p[k + 1][1]) - 0.13, z1: Math.max(p[k][1], p[k + 1][1]) + 0.13, top: Math.max(westSlope(...(p[k] as [number, number])), westSlope(...(p[k + 1] as [number, number]))) + 0.16, kind: 'wall' });
  }
  // ---- The long skylight: panes between slim white mullions under a broad metal cap ----
  const top = (x: number, z: number) => eastSlope(x, z) + WHITE_WALL_TOP, cap = M(0xcfd0cb, 0.6, 0.15), frame = M(0xaeb6b6, 0.4, 0.5);
  const lineAt = (off: number) => { const n = Math.ceil(WHITE_WALL_LEN / 0.8); return Array.from({ length: n + 1 }, (_, i) => alongWall(i / n, off)); };
  const mid = lineAt(WHITE_WALL_W / 2);
  g.add(wallAlong(mid, WHITE_WALL_W - 0.06, flat, (x, z) => top(x, z) - 0.1, panes()), wallAlong(mid, WHITE_WALL_W + 0.1, (x, z) => top(x, z) - 0.1, top, cap));
  // Louvers under the cap, and pale frosted panes along the upper walk.
  for (let i = 0; i < 4; i++) g.add(wallAlong(mid, WHITE_WALL_W + 0.04, (x, z) => top(x, z) - 0.18 - i * 0.085, (x, z) => top(x, z) - 0.13 - i * 0.085, cap));
  g.add(wallAlong(lineAt(WHITE_WALL_W - 0.03), 0.05, (x, z) => eastSlope(x, z) + 0.1, (x, z) => top(x, z) - 0.46, M(0xb9c9c4, 0.3, 0.1)));
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) { const [x, z] = alongWall(0.5 + (s * 0.55 + (k - 1) * 0.5) / WHITE_WALL_LEN, -0.04); put(g, box(k === 1 ? 1 : 0.06, k === 1 ? 0.07 : 2.1, 0.06, cap), x, k === 1 ? 2.1 : 1.05, z, WALL_TURN); }
  for (const t of [0, 1]) { const [x, z] = alongWall(t, WHITE_WALL_W / 2), y = top(x, z); put(g, box(0.12, y + 0.02, WHITE_WALL_W + 0.08, cap), x, y / 2, z, WALL_TURN); }
  for (const off of [0.02, WHITE_WALL_W - 0.02]) {
    const l = lineAt(off);
    g.add(wallAlong(l, 0.05, (x, z) => (off > 0.5 ? eastSlope(x, z) - 0.02 : -0.02), (x, z) => (off > 0.5 ? eastSlope(x, z) + 0.12 : 0.12), frame));
    for (let i = 0, n = Math.round(WHITE_WALL_LEN / 1.15); i <= n; i++) { const [x, z] = alongWall(i / n, off), y = top(x, z) - 0.08; put(g, box(0.055, y, 0.06, frame), x, y / 2, z, WALL_TURN); }
    if (off < 0.5) g.add(wallAlong(l, 0.05, (x, z) => top(x, z) * 0.42, (x, z) => top(x, z) * 0.42 + 0.05, frame));
  }
  for (let i = 0, n = Math.ceil(WHITE_WALL_LEN / 0.4); i <= n; i++) { const [x, z] = alongWall(i / n, WHITE_WALL_W / 2); addCircle(x, z, WHITE_WALL_W / 2, top(x, z), 'wall'); }
  yield;

  // ---- The ship and what stands round her, turned to face Barcelona ----
  const pit = new THREE.Group();
  pit.position.set(PIT.x, 0, PIT.z);
  pit.rotation.y = Math.PI;
  g.add(pit);
  pit.add(makeTimberShip());
  const pitBox = (x0: number, x1: number, z0: number, z1: number, h: number) => { const [a, b] = [fromPit(x0, z0), fromPit(x1, z1)]; addBox({ x0: b[0], x1: a[0], z0: b[1], z1: a[1], top: h, kind: 'play' }); };
  for (const [x, z] of SHIP_RAIL) {
    const onSlide = x > SHIP_SLIDE.x0 + 0.1;
    const lift = onSlide ? SHIP.deck * ((SHIP_SLIDE.x1 - x) / (SHIP_SLIDE.x1 - SHIP_SLIDE.x0)) : z > SHIP.cz + SHIP.half + 0.1 ? SHIP.deck * ((SHIP_BRIDGE.z1 - z) / (SHIP_BRIDGE.z1 - SHIP_BRIDGE.z0)) : SHIP.deck;
    addCircle(...(fromPit(x, z) as [number, number]), 0.07, Math.max(0.2, lift) + (onSlide ? 0.25 : 0.75), 'rail');
  }
  for (const [x, z] of [[18.67, SHIP.cz - 0.45], [19.17, SHIP.cz + 0.41]]) addCircle(...(fromPit(x, z) as [number, number]), 0.12, 4.4, 'pole', true);
  pitBox(SHIP_NET.x0 - 0.1, SHIP_NET.x1 + 0.1, SHIP_NET.z0, SHIP_NET.z1, 1.5);
  yield;
  const F = POMPEU_FRAME, H = POMPEU_HUT;
  put(pit, makeClimbingFrame(F.w, F.d), F.x, 0, F.z);
  pitBox(F.x - F.w / 2 - 0.08, F.x + F.w / 2 + 0.08, F.z - F.d / 2 - 0.08, F.z + F.d / 2 + 0.12, 1.4);
  put(pit, makeSpringHut(H.w, H.d), H.x, 0, H.z);
  pitBox(H.x - H.w / 2 - 0.25, H.x + H.w / 2 + 0.25, H.z - H.d / 2, H.z + H.d / 2, 1.6);
  yield;

  // ---- The play area behind the skylight, and the court ----
  const S = POMPEU_SWINGS, sy = terrace(S.x, S.z), R = POMPEU_ROUNDABOUT, ry = terrace(R.x, R.z);
  put(g, makeNestSwings(S.half), S.x, sy + 0.03, S.z);
  for (const x of [-S.half, 0.35, S.half]) for (const s of [-1, 1]) addCircle(S.x + x, S.z + s * 0.88, 0.13, sy + 2.4, 'pole', true);
  addCircle(S.x + (0.35 - S.half) / 2, S.z, 0.6, sy + 0.75, 'play');
  addCircle(S.x + (0.35 + S.half) / 2, S.z, 0.27, sy + 0.65, 'play');
  put(g, makeRoundabout(R.r), R.x, ry, R.z);
  addCircle(R.x, R.z, R.r, ry + 0.85, 'play');
  const paint = roadLines(courtY + 0.06), cx = (C.x0 + C.x1) / 2, cz = (C.z0 + C.z1) / 2, hw = (C.x1 - C.x0) / 2 - 0.35, hd = (C.z1 - C.z0) / 2 - 0.35;
  for (const s of [-1, 1]) {
    paint.line(hw * 2, 0.07, cx, cz + s * hd); paint.line(0.07, hd * 2, cx + s * hw, cz);
    paint.line(2.6, 0.07, cx + s * (hw - 1.3), cz - 1.2); paint.line(2.6, 0.07, cx + s * (hw - 1.3), cz + 1.2); paint.line(0.07, 2.4, cx + s * (hw - 2.6), cz);
    const hoop = put(g, makeHoop(), cx + s * (hw + 0.05), courtY + 0.04, cz, s > 0 ? Math.PI : 0);
    addCircle(hoop.position.x, cz, 0.22, courtY + 3.4, 'hoop', true, true);
  }
  paint.line(0.07, hd * 2, cx, cz);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; paint.line(0.07, 0.36, cx + Math.cos(a) * 1.1, cz + Math.sin(a) * 1.1, -a); }
  paint.lay(g);
  yield;

  // ---- Hedges ----
  const hedge = (a: Pt, b: Pt, h: number, thick: number, tint?: readonly [number, number, number]) => {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (thick * 0.86)));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; put(g, tinted(makeShrub(i + Math.round(a[0]), thick * 0.62, h * 0.54), tint), x, (terrace(x, z) || POMPEU_LAWN_H) + h * 0.47, z, i * 2.1); }
    const y = Math.max(terrace(a[0], a[1]), terrace(b[0], b[1]), terrace((a[0] + b[0]) / 2, (a[1] + b[1]) / 2));
    addBox({ x0: Math.min(a[0], b[0]) - thick / 2, x1: Math.max(a[0], b[0]) + thick / 2, z0: Math.min(a[1], b[1]) - thick / 2, z1: Math.max(a[1], b[1]) + thick / 2, top: y + h, kind: 'hedge' });
  };
  for (const [i, { a, b, h }] of POMPEU_HEDGES.entries()) { hedge(a, b, h, 0.9, i < 2 ? TINT.copper : i % 2 ? TINT.silver : undefined); yield; }
  yield* cage(g, courtY, addBox, addCircle);

  // ---- Shrubs, the air shafts, and the steps up to the sand ----
  for (const [i, [x, z, r, kind]] of POMPEU_SHRUBS.entries()) {
    const y = beds(x, z);
    put(g, tinted(makeShrub(i + 3, r, r * 0.8), TINT[kind]), x, y + r * 0.62, z, i * 1.9);
    addCircle(x, z, r * 0.7, y + r * 1.2, 'hedge', true);
  }
  // Rows of young plants in the long bed below the skylight.
  for (let i = 0; i < 24; i++) { const x = 110.5 + (i % 8) * 0.92 + (i >> 3) * 0.2, z = 170.2 + (i >> 3) * 1 + (i % 8) * 0.06; if (inPoly(POMPEU_BEDS[4].p, x, z) && inPoly(POMPEU_BEDS[4].p, x, z + 0.4)) put(g, makeShrub(i, 0.24, 0.16), x, POMPEU_LAWN_H + 0.04, z, i); }
  yield;
  for (const [x, z] of POMPEU_VENTS) {
    const y = beds(x, z), drum = M(0x9ba1a2, 0.55, 0.35);
    put(g, cyl(0.8, 0.8, 1.3, drum, 24), x, y + 0.6, z);
    put(g, cyl(0.86, 0.86, 0.07, M(0xb9bdbb, 0.6, 0.2), 24), x, y + 1.27, z);
    addCircle(x, z, 0.84, y + 1.3, 'wall', true);
  }
  for (let i = 0; i + 1 < SAND_STEPS.x.length; i++) {
    const [p, q] = [SAND_STEPS.x[i], SAND_STEPS.x[i + 1]], h = sandStepTop(i);
    put(g, box(q - p, h + 0.1, SAND_STEPS.z1 - SAND_STEPS.z0, M(0xdeddd6, 0.85)), (p + q) / 2, h / 2 - 0.05, (SAND_STEPS.z0 + SAND_STEPS.z1) / 2);
  }
  yield;

  // ---- The station: a glass roof over the stairs, and the lift ----
  const Q = METRO_ROOF, steel = M(0x3a4246, 0.4, 0.5), glass: THREE.BufferGeometry[] = [];
  put(g, box(Q.x1 - Q.x0, 0.16, Q.z1 - Q.z0, M(0x4a5256, 0.5, 0.3)), (Q.x0 + Q.x1) / 2, Q.h, (Q.z0 + Q.z1) / 2);
  for (const z of [Q.z0 + 0.12, Q.z1 - 0.12]) {
    for (let i = 0; i <= 3; i++) { const x = Q.x0 + 0.4 + i * 1.95; put(g, box(0.08, Q.h, 0.08, steel), x, Q.h / 2, z); if (i % 3 === 0) addCircle(x, z, 0.1, Q.h, 'pole', true); }
    glass.push(new THREE.BoxGeometry(5.8, 1.7, 0.03).translate((Q.x0 + Q.x1) / 2, 1.95, z));
    // Louvers under the eaves.
    for (let i = 0; i < 9; i++) put(g, box(2.5, 0.06, 0.1, M(0x2a2f33, 0.5, 0.3)), Q.x1 - 1.55, 1.75 + i * 0.13, z);
  }
  const E = POMPEU_LIFT, side = E.half * 2;
  put(g, box(side + 0.1, 0.14, side + 0.1, steel), E.x, E.h, E.z);
  put(g, box(side + 0.06, 0.16, side + 0.06, steel), E.x, 0.08, E.z);
  for (const a of [-1, 1]) for (const b of [-1, 1]) put(g, box(0.09, E.h, 0.09, steel), E.x + a * (E.half - 0.05), E.h / 2, E.z + b * (E.half - 0.05));
  for (const y of [1.1, 2.5]) for (const s of [-1, 1]) { put(g, box(side, 0.05, 0.05, steel), E.x, y, E.z + s * (E.half - 0.05)); put(g, box(0.05, 0.05, side, steel), E.x + s * (E.half - 0.05), y, E.z); }
  glass.push(new THREE.BoxGeometry(side - 0.1, E.h - 0.3, side - 0.1).translate(E.x, E.h / 2 + 0.05, E.z));
  g.add(new THREE.Mesh(mergeGeometries(glass), clear()));
  put(g, box(1.1, 2.1, 0.05, M(0x59666a, 0.3, 0.6)), E.x, 1.2, E.z - E.half + 0.12);
  put(g, box(0.5, 0.5, 0.05, M(0xd52b1e, 0.6)), E.x, 2.8, E.z - E.half - 0.02).rotation.z = Math.PI / 4;
  addBox({ x0: E.x - E.half, x1: E.x + E.half, z0: E.z - E.half, z1: E.z + E.half, top: E.h, kind: 'kiosk' });
  // Round steps to hop along, in the sand by the ship.
  for (const [i, [x, z]] of ([[62.6, 172.4], [63.7, 173.2], [62.8, 174.2], [64.1, 174.7]] as const).entries()) { put(g, cyl(0.32, 0.32, 0.05, steel, 16), x, 0.26 + (i % 2) * 0.05, z); put(g, cyl(0.05, 0.05, 0.28, steel, 8), x, 0.13, z); addCircle(x, z, 0.32, 0.3, 'play'); }
  yield;

  // ---- Lamps, benches, the drinking fountain ----
  for (const L of POMPEU_LAMPS) { const y = terrace(L[0], L[1]); put(g, makeBentLamp(env.mats.lampGlass), L[0], y, L[1], L[2]); addCircle(L[0], L[1], 0.16, y + POMPEU_LAMP_H, 'lamp', true, true); }
  for (const [x, z, a] of POMPEU_BENCHES) {
    const y = terrace(x, z) || (inPoly(POMPEU_GRAVEL, x, z) ? POMPEU_LAWN_H : 0), along = Math.abs(Math.sin(a)) < 0.5, hx = along ? 0.95 : 0.35, hz = along ? 0.35 : 0.95;
    put(g, makeBench(), x, y + 0.03, z, a);
    addBox({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, top: y + 0.5, kind: 'bench' });
  }
  put(g, makeFountain(), POMPEU_DRINK.x, 0, POMPEU_DRINK.z);
  addCircle(POMPEU_DRINK.x, POMPEU_DRINK.z, 0.25, 1.1, 'fountain', true);
  yield;

  // ---- The armchair in memory of the mayor, on its bronze base, and the sign that says who he was ----
  const A = POMPEU_ARMCHAIR;
  put(g, makeArmchair(), A.x, 0, A.z, Math.PI);
  addBox({ x0: A.x - A.half, x1: A.x + A.half, z0: A.z - A.half, z1: A.z + A.half, top: 1.75, kind: 'statue' });
  put(g, makeArmchairSign(), A.sign.x, 0, A.sign.z, Math.PI);
  addBox({ x0: A.sign.x - 0.3, x1: A.sign.x + 0.3, z0: A.sign.z - 0.16, z1: A.sign.z + 0.16, top: 1.1, kind: 'sign' });
  yield;

  // ---- The bar and its yellow canopy ----
  const N = POMPEU_CANOPY, nx = (N.x0 + N.x1) / 2, nz = (N.z0 + N.z1) / 2, yellow = M(0xf2c417, 0.75);
  for (const x of [N.x0 + 0.12, N.x1 - 0.12]) for (const z of [N.z0 + 0.12, N.z1 - 0.12]) { put(g, box(0.1, N.h, 0.1, STEEL()), x, N.h / 2, z); addCircle(x, z, 0.09, N.h, 'pole', true); }
  put(g, box(N.x1 - N.x0, 0.07, N.z1 - N.z0, yellow), nx, N.h + 0.03, nz);
  for (const s of [-1, 1]) { put(g, box(N.x1 - N.x0 + 0.06, 0.2, 0.04, yellow), nx, N.h - 0.03, nz + s * (N.z1 - N.z0) / 2); put(g, box(0.04, 0.2, N.z1 - N.z0, yellow), nx + s * (N.x1 - N.x0) / 2, N.h - 0.03, nz); }
  const K = POMPEU_BAR;
  put(g, makeKiosk(0x2f6b4f), K.x, 0, K.z, Math.PI);
  addBox({ x0: K.x - 1.6, x1: K.x + 1.6, z0: K.z - 1.2, z1: K.z + 1.2, top: 3, kind: 'kiosk' });
  put(g, new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.06), new THREE.MeshStandardMaterial({ map: signTexture('Bar El Racó', 'Cafè · Entrepans', '#2f6b4f', { aspect: 2.4 / 0.5 }), roughness: 0.6 })), K.x, 3.3, K.z - 1.25);
  for (const [i, [x, z]] of POMPEU_TABLES.entries()) {
    const a = 0.4 + i * 1.1, set = makeCafeSet(0x2f6b4f);
    for (const o of set.children.slice(-2)) o.removeFromParent(); // The canopy shades them: no parasol.
    put(g, set, x, 0, z, a);
    addCircle(x, z, 0.5, 0.8, 'table');
    for (const [qx, qz] of cafeChairs(x, z, a)) addCircle(qx, qz, 0.24, 0.87, 'chair');
  }
  yield;

  // ---- Trees ----
  for (const [x, z] of POMPEU_PAVED_TREES) if (terrace(x, z) < 0.02) addTreeCurb(g, x, z);
  for (const [i, [x, z]] of [...POMPEU_PLANES, ...AVENUE_PLANES].entries()) {
    const t = makePlaneTree(500 + (i % 11)), y = terrace(x, z), is = (l: readonly Pt[]) => l.some((p) => p[0] === x && p[1] === z), young = is(POMPEU_YOUNG) ? 0.62 : 1;
    if (is(POMPEU_PEPPERS)) { put(g, makePepperTree(i), x, y, z, i); addCircle(x, z, 0.24, y + 3, 'tree', true); continue; }
    if (is(POMPEU_YELLOW)) tinted(t.group, TINT.yellow);
    put(g, t.group, x, y + 0.03, z, i * 1.7).scale.setScalar(young);
    addCircle(x, z, t.radius * young, y + 4 * young, 'tree', true);
    yield;
  }
  for (const [i, [x, z, h]] of POMPEU_PALMS.entries()) {
    const y = terrace(x, z);
    put(g, makeParkPalm(520 + i, h), x, y, z, i * 2);
    addCircle(x, z, 0.28, y + h, 'tree', true);
    yield;
  }
  evenShadows(g);
}

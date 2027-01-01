/*
  The inland edge of the walk.

  - The C-31 (c31Geom.ts): the motorway runs in a trench from a tunnel portal at Montgat's end to another past
    the Palau. Every district along it lays its own stretch with `layC31`: the trench, its railings, the
    street beside it on the town's side, and the far side with its first row of houses. District `c31` is the
    stretch behind Parc de Can Solei, where nobody walks; the rest is in c31Side.ts, and the last one here.
    Its cars are part of the town's traffic (townRoadsGeom.ts).
  - Màgica (district `magica`): the big shopping center across the motorway from the Palau, with its name in
    big letters. A made-up name, like every business in the game (AGENTS.md rule 6). Beside it stands an
    orange dome like half a basketball. Scenery: one looks over at it from the Palau's side.
*/
import * as THREE from 'three';
import { patchRoad, patchGround } from './wear';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, box, cyl, makeHeras } from './models';
import { makeLetterSign, makePottedPalm } from './props';
import { asphaltTextures, grassTextures, signTexture } from './textures';
import { layStreet, roadLines } from './avenue';
import { ARM_LINES, STREET_HALF, streetWorld } from './avenueGeom';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import { layC31End } from './c31Side';
import { BRIDGES, C31, FAR_SIDE, FENCE_Z, SIDE, SIDE_ROAD, SIDE_X0, besideC31, deckOf } from './c31Geom';
import { addPanes } from './canalParts';
import { put } from './civicKit';
import { makeMagicaFront } from './landmarkHouses';
import { makeFarBlocks, type FarBlock } from './farBlocks';
import { streetKit } from './streetKit';
import { C31_ROADS } from './townRoadsGeom';
import type { BoxCollider } from './level';
import type { District } from './world';

let asphaltMat: THREE.MeshStandardMaterial | undefined, grassMat: THREE.MeshStandardMaterial | undefined;
/** The motorway's own asphalt: unlike the streets' it lies on nothing. */
function asphalt() {
  if (!asphaltMat) {
    const a = asphaltTextures();
    asphaltMat = new THREE.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: a.roughnessMap, roughness: 0.92 });
    asphaltMat.userData.noFade = true;
    patchRoad(asphaltMat);
  }
  return asphaltMat;
}
function grass() {
  if (!grassMat) {
    const g = grassTextures('#6f9154');
    grassMat = patchGround(new THREE.MeshStandardMaterial({ map: g.map, normalMap: g.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.95 }), 'grass');
    grassMat.userData.noFade = true;
  }
  return grassMat;
}

type Edge = (x: number) => number;
/** The line `off` meters beside the motorway, as an edge. */
export const beside = (off: number): Edge => (x) => besideC31(x, off);
/** Stations from x0 to x1, close enough together to follow the bends. */
const stations = (x0: number, x1: number, step = 4) => { const n = Math.max(1, Math.ceil((x1 - x0) / step)); return Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n); };
/** A strip along x whose two long edges run over (x, ya, za(x)) and (x, yb, zb(x)). Flat ones are textured like the streets' paving, upright ones along their length. */
function strip(x0: number, x1: number, za: Edge, ya: number, zb: Edge, yb: number, tile: number) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], up = ya !== yb;
  for (const x of stations(x0, x1)) {
    const a = za(x), b = zb(x);
    pos.push(x, ya, a, x, yb, b);
    uv.push(x / tile, up ? ya / tile : -a / tile, x / tile, up ? yb / tile : -b / tile);
  }
  for (let i = 0; i + 3 < pos.length / 3; i += 2) idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Flat ground between two edges, from x0 to x1. */
export function slab(root: THREE.Object3D, x0: number, x1: number, za: Edge, zb: Edge, y: number, mat: THREE.Material, tile: number) {
  const m = new THREE.Mesh(strip(x0, x1, za, y, zb, y, tile), mat);
  m.receiveShadow = true;
  m.userData.baked = true;
  root.add(m);
  return m;
}
/** A bar that follows the motorway: from offset a to b, from y0 up to y1. Its ends are open. */
const bar = (x0: number, x1: number, a: number, b: number, y0: number, y1: number) => mergeGeometries([
  strip(x0, x1, beside(a), y1, beside(b), y1, 4), strip(x0, x1, beside(a), y0, beside(a), y1, 4), strip(x0, x1, beside(b), y1, beside(b), y0, 4),
]);
/** The parts of x0..x1 outside every hole. */
function between(x0: number, x1: number, holes: readonly (readonly [number, number])[]) {
  const out: [number, number][] = [];
  let at = x0;
  for (const [p, q] of [...holes].sort((m, n) => m[0] - n[0])) { if (q <= at || p >= x1) continue; if (p > at) out.push([at, p]); at = q; }
  if (at < x1) out.push([at, x1]);
  return out;
}

export interface C31Env extends Pick<BlocksEnv, 'ground' | 'groundY'> {
  mats: Pick<BlocksEnv['mats'], 'panot' | 'panotTile'>;
  addBox: (b: Omit<BoxCollider, 'district'>) => void;
  /** Lamp heads, lit after dark (sky.ts). */
  lampGlass?: THREE.Material;
}

/** Where a block of the first row on the far side starts, one every STEP meters, and the streets between them. */
const FAR_STEP = 24, FAR_X0 = -334, FAR_COLORS = [0xe3d6bd, 0xd9c7a6, 0xe8e2d4, 0xcdbf9f] as const;
/** Signs over the lanes: where, which way they face and what they say. */
const GANTRIES = [{ x: 306, side: -1, title: 'Mataró' }, { x: 384, side: 1, title: 'Barcelona' }, { x: -20, side: -1, title: 'Mataró' }, { x: 110, side: 1, title: 'Barcelona' }] as const;

/** The motorway from x0 to x1 and what goes along it on both sides. */
export function* layC31(root: THREE.Object3D, env: C31Env, x0: number, x1: number, opts: { far?: boolean; verge?: boolean } = {}): Generator<void, void, void> {
  const Y = env.groundY, F = Y - C31.drop, H = C31.half, g = new THREE.Group(), { panot, panotTile } = env.mats;
  const conc = M(0xb9b4aa, 0.9), wall = M(0xa8a398, 0.9), steel = M(0x3a3f48, 0.5, 0.5), mast = M(0x8a8f96, 0.4, 0.6);
  const solid = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const has = (x: number) => x >= x0 && x < x1, decks = BRIDGES.map((b) => ({ ...b, ...deckOf(b) }));
  // ---- The trench: floor, walls with a coping, and the barrier down the middle ----
  slab(root, x0, x1, beside(-H), beside(H), F, asphalt(), 6);
  const lines = roadLines(F + 0.02), tilt = (x: number) => -Math.atan2(besideC31(x + 1, 0) - besideC31(x - 1, 0), 2);
  for (const s of [-1, 1]) {
    solid(strip(x0, x1, beside(s * H), s < 0 ? Y : F, beside(s * H), s < 0 ? F : Y, 4), wall);
    solid(bar(x0, x1, s * (H + 0.15) - 0.2, s * (H + 0.15) + 0.2, Y - 0.25, Y + 0.14), conc);
    for (let x = Math.ceil(x0 / 9) * 9; x < x1; x += 9) lines.line(3.2, 0.12, x, besideC31(x, s * 3.45), tilt(x));
    for (const x of stations(x0, x1).slice(0, -1)) lines.line(4.14, 0.14, x + 2, besideC31(x + 2, s * 6.5), tilt(x + 2));
  }
  lines.lay(g);
  solid(bar(x0, x1, -0.28, 0.28, F, F + 0.32), conc);
  solid(bar(x0, x1, -0.12, 0.12, F + 0.32, F + 0.95), conc);
  yield;
  // ---- Railings along both lips, open where a bridge comes in ----
  const open = decks.map((d) => [d.x0, d.x1] as const);
  for (const s of [-1, 1]) for (const [a, b] of between(x0, x1, open)) {
    const off = s * (H + 0.35);
    for (const y of [0.55, 1.04]) solid(bar(a, b, off - 0.03, off + 0.03, Y + y - 0.03, Y + y + 0.03), steel);
    for (const x of stations(a, b, 2)) put(g, box(0.06, 1.04, 0.06, steel), x, Y + 0.52, besideC31(x, off)).castShadow = false;
  }
  yield;
  // ---- Masts in the middle with a lamp over each side, and signs over the lanes ----
  for (let x = Math.ceil((x0 - 20) / 34) * 34 + 20; x < x1; x += 34) {
    if (!has(x) || decks.some((d) => x > d.x0 - 2 && x < d.x1 + 2)) continue;
    const z = besideC31(x, 0);
    put(g, cyl(0.09, 0.14, 11.5, mast, 6), x, F + 5.75, z);
    put(g, box(0.1, 0.1, 5, mast), x, F + 11.4, z);
    if (env.lampGlass) for (const s of [-1, 1]) put(g, box(0.3, 0.08, 0.8, env.lampGlass), x, F + 11.3, z + s * 2.3).castShadow = false;
  }
  for (const q of GANTRIES) if (has(q.x)) {
    const z = besideC31(q.x, 0), far = z + q.side * (H - 0.4), y = F + 7.4, sign = new THREE.MeshStandardMaterial({ map: signTexture(q.title, '', '#f4f1ea', { bg: '#2a5aa8', fg: '#ffffff', aspect: 5 / 1.5 }), roughness: 0.6 });
    for (const pz of [z, far]) put(g, box(0.24, y - F, 0.24, mast), q.x, (y + F) / 2, pz);
    put(g, box(0.3, 0.4, Math.abs(far - z) + 0.3, mast), q.x, y, (z + far) / 2);
    // Read from a car that comes up behind it: toward Barcelona from -x, toward Mataró from +x.
    put(g, box(0.1, 1.56, 5.06, mast), q.x - q.side * 0.2, y + 0.35, (z + far) / 2);
    put(g, new THREE.Mesh(new THREE.PlaneGeometry(5, 1.5), sign), q.x - q.side * 0.26, y + 0.35, (z + far) / 2, -q.side * Math.PI / 2);
  }
  // ---- Portals at both ends: a concrete frame over a dark mouth ----
  for (const [px, dir] of [[C31.x0, -1], [C31.x1, 1]] as const) if (px >= x0 && px <= x1) {
    const z = besideC31(px, 0);
    put(g, box(0.4, Y - F + 0.2, H * 2, M(0x14161a, 0.95)), px + dir * 0.4, (Y + F) / 2, z);
    put(g, box(2.4, 2.2, H * 2 + 2, conc), px + dir * 1.2, Y + 1, z);
  }
  yield;
  // ---- The bridges: a deck on girders, a railing each side ----
  for (const d of decks) if (has(d.x)) {
    const w = d.x1 - d.x0, len = d.z1 - d.z0, cz = (d.z0 + d.z1) / 2;
    put(g, box(w, 0.5, len, conc), d.x, Y - 0.26, cz);
    for (const s of [-1, 1]) put(g, box(0.3, 0.95, len, wall), d.x + s * (w / 2 - 0.15), Y - 0.5, cz);
    root.add(env.ground(d.x0, d.x1, d.z0, d.z1, Y + 0.002, panot, panotTile));
    for (const s of [-1, 1]) {
      const x = d.x + s * (w / 2 - 0.1), z1 = d.z1 + (d.walk ? FENCE_Z : 0);
      put(g, box(0.2, 0.3, len, conc), x, Y + 0.15, cz);
      for (const y of [0.6, 1.1]) put(g, box(0.06, 0.06, z1 - d.z0, steel), x, Y + y, (d.z0 + z1) / 2);
      for (let z = d.z0 + 0.1; z <= z1; z += 1.5) put(g, box(0.05, 1.1, 0.05, steel), x, Y + 0.55, z).castShadow = false;
      env.addBox({ x0: x - 0.1, x1: x + 0.1, z0: d.z0, z1, top: Y + 1.13, kind: 'rail' });
    }
    if (!d.walk) continue;
    // The way onto it over the verge.
    slab(root, d.x0, d.x1, beside(SIDE.verge - 0.05), () => d.z0 + 0.02, Y + 0.008, panot, panotTile);
    // Works on the far side: a fence across the end.
    put(g, makeHeras(w), d.x, Y, d.z1 + FENCE_Z);
    env.addBox({ x0: d.x0, x1: d.x1, z0: d.z1 + FENCE_Z - 0.06, z1: d.z1 + FENCE_Z + 0.06, top: Y + 2, kind: 'fence' });
  }
  yield;
  // ---- The town's side: a verge and a path under trees, and the street ----
  if (opts.verge !== false) slab(root, x0, x1, beside(SIDE.verge), beside(-H - 0.3), Y + 0.002, grass(), 4);
  if (x1 > SIDE_X0) {
    const a = Math.max(x0, SIDE_X0), road = SIDE_ROAD[0][0];
    if (a < road) slab(root, a, Math.min(road, x1), beside(SIDE.curbA), beside(SIDE.curbB), Y + 0.002, panot, panotTile);
    slab(root, a, x1, beside(SIDE.curbB), beside(SIDE.verge), Y + 0.002, panot, panotTile);
    const mouths = [...C31_ROADS.filter((r) => r.along === 'z')];
    layStreet(root, Y, SIDE_ROAD, (x) => x >= x0 - 0.3 && x <= Math.min(x1, 476 - STREET_HALF) + 0.3, 0, 0, (x, _z, side) => side < 0 && mouths.some((r) => x > r.x0 - 0.1 && x < r.x1 + 0.1));
    // Where a street comes up to it at a slant, a wedge of asphalt between its square end and the curb.
    for (const r of mouths) if (has(r.x0) && Math.abs(besideC31(r.x0, 0) - besideC31(r.x1, 0)) > 0.05) slab(root, r.x0, r.x1, () => r.z1, (x) => besideC31(x, SIDE.curbA) + 0.02, Y + 0.012, asphalt(), 6);
  }
  yield;
  // ---- The far side: a verge, a street and the first houses, with a way through behind each bridge ----
  if (opts.far !== false) {
    slab(root, x0, x1, beside(H + 0.3), beside(FAR_SIDE.road0), Y + 0.002, grass(), 4);
    slab(root, x0, x1, beside(FAR_SIDE.road0), beside(FAR_SIDE.road1), Y - 0.02, asphalt(), 6);
    slab(root, x0, x1, beside(FAR_SIDE.road1), beside(FAR_SIDE.end), Y, panot, panotTile);
    const row: FarBlock[] = [];
    for (let i = 0, x = FAR_X0; x < x1; i++, x = FAR_X0 + i * FAR_STEP) {
      if (!has(x)) continue;
      const end = Math.min(x1 === C31.x1 ? x1 : Infinity, x + 20.4 + (i % 3) * 1.5), h = 4.8 + (3 + ((i * 7) % 5)) * 3.05, color = FAR_COLORS[i % 4];
      for (const [a, b] of between(x, end, BRIDGES.map((q) => [q.x - 6.5, q.x + 6.5] as const))) {
        if (b - a < 5) continue;
        const z = Math.max(besideC31(a, FAR_SIDE.front), besideC31(b, FAR_SIDE.front));
        row.push({ x0: a, x1: b, z0: z, z1: z + 17, y0: Y, h, color });
      }
    }
    // Houses across the end of the streets behind the bridges, so one does not look out of the town.
    for (const b of BRIDGES) if (b.walk && has(b.x)) { const z = besideC31(b.x, FAR_SIDE.end) - 9; row.push({ x0: b.x - 12, x1: b.x + 12, z0: z, z1: z + 9, y0: Y, h: 4.8 + 5 * 3.05, color: FAR_COLORS[1] }); }
    if (row.length) root.add(makeFarBlocks(row));
  }
  root.add(g);
  yield;
}

/** The stretch behind Parc de Can Solei, as far as the top of Avinguda del President Companys: a green bank and the trench. */
export function makeC31District(env: Omit<BlocksEnv, 'extra'> & { lampGlass: THREE.Material }): District {
  const L = env.layout;
  return makeBlocksDistrict({
    ...env,
    *extra(root) {
      const B = L.bounds;
      slab(root, B.x0, B.x1, () => 254, beside(-C31.half - 0.3), env.groundY + 0.002, grass(), 4);
      yield* layC31(root, { ...env, addBox: (b) => env.grid.addBox({ ...b, district: L.id }) }, B.x0, B.x1, { verge: false });
    },
  });
}

/** The shopping center building. */
export const MAGICA = { x0: 442, x1: 520, z0: 385, z1: 411, height: 15 };

/** The orange dome beside it, faceted and seamed like a basketball. */
export const DOME = { x: 534, z: 392, r: 8.6 };

function makeBallDome(r: number) {
  const g = new THREE.Group(), seam = M(0xf6dcb8, 0.7), low = r * 0.16;
  // Everything under the ground is cut off, so the skirt meets the paving.
  const skin = new THREE.IcosahedronGeometry(r, 5), p = skin.attributes.position, keep: number[] = [];
  for (let i = 0; i < p.count; i += 3) { if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) < -low) continue; for (let k = 0; k < 3; k++) keep.push(p.getX(i + k), Math.max(-low, p.getY(i + k)), p.getZ(i + k)); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  geo.computeVertexNormals();
  const ball = new THREE.Mesh(geo, M(0xe2742c, 0.55, 0, { flatShading: true }));
  ball.position.y = low;
  // Three pale seams crossing at the top.
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(r + 0.02, 0.09, 5, 56, Math.PI), seam); t.position.y = low; t.rotation.y = (i / 3) * Math.PI + 0.3; g.add(t); }
  const base = cyl(r * 0.995, r * 0.995, 0.5, M(0x8f4a26, 0.8), 40);
  base.position.y = 0.25;
  g.add(ball, base);
  g.scale.y = 0.78;
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  return g;
}

export function makeMagicaDistrict(env: Omit<BlocksEnv, 'extra'> & { lampGlass: THREE.MeshStandardMaterial }): District {
  const Y = env.groundY;
  return makeBlocksDistrict({
    ...env,
    *extra(root) {
      const B = MAGICA;
      const white = M(0xeceae4, 0.7), red = M(0xd8342c, 0.6), conc = M(0xb9b4aa, 0.9);
      const front = besideC31(480, FAR_SIDE.road0), addBox = (b: Omit<BoxCollider, 'district'>) => env.grid.addBox({ ...b, district: env.layout.id });
      // The motorway's last stretch, between the Palau and here, and the pavement behind the Palau's park.
      root.add(env.ground(432, 560, 337, besideC31(480, SIDE.curbA), Y + 0.002, env.mats.panot, env.mats.panotTile));
      root.add(env.ground(432, 560, 332, 337, Y - 0.008, env.mats.panot, env.mats.panotTile)); // under the edge of the park's own
      root.add(env.ground(476 + STREET_HALF, 560, besideC31(480, SIDE.curbA), besideC31(480, SIDE.curbB), Y + 0.002, env.mats.panot, env.mats.panotTile));
      yield* layC31(root, { ...env, addBox }, 432, C31.x1, { far: false });
      yield* layC31End(root, env, streetKit(env.grid, Y, env.lampGlass, env.layout.id), 432, 548);
      // Works fences where the walk ends on the Barcelona side.
      const end = besideC31(548, SIDE.walk) + 0.6, fence = makeHeras(end - 337);
      fence.position.set(548, Y, (337 + end) / 2);
      fence.rotation.y = Math.PI / 2;
      root.add(fence);
      addBox({ x0: 547.8, x1: 548.2, z0: 337, z1: end, top: Y + 9, kind: 'fence' });
      // The forecourt across it, and the ground around the building.
      slab(root, 432, 560, beside(C31.half + 0.3), () => front, Y + 0.002, grass(), 4);
      root.add(env.ground(432, 560, front, 421, Y + 0.002, env.mats.panot, env.mats.panotTile));
      // The street up from the roundabout goes over it and turns before the doors.
      layStreet(root, Y, streetWorld(ARM_LINES.magica), (x, z) => z >= 336.5 && x <= 560, undefined, undefined, (x, z, side) => side > 0 && x < 477 && Math.abs(z - besideC31(476, SIDE.road)) < STREET_HALF + 0.1);
      // The building: a long white box with a glazed front, a red entrance volume and a cinema block.
      const body = box(B.x1 - B.x0, B.height, B.z1 - B.z0, white);
      body.position.set((B.x0 + B.x1) / 2, Y + B.height / 2, (B.z0 + B.z1) / 2);
      root.add(body);
      const entry = box(14, B.height + 3, 4, red);
      entry.position.set(480, Y + (B.height + 3) / 2, B.z0 - 1.5);
      root.add(entry);
      const cx = (B.x0 + B.x1) / 2, facade = makeMagicaFront(B.x1 - B.x0, B.height, 480 - cx);
      facade.group.position.set(cx, Y, B.z0);
      root.add(facade.group);
      const inst = env.newInstancer();
      addPanes(inst, facade.panes, cx, Y, B.z0, env.mats.litWindow, env.mats.darkWindow);
      inst.build(() => root);
      const cinema = box(18, B.height + 6, 18, conc);
      cinema.position.set(B.x1 - 10, Y + (B.height + 6) / 2, (B.z0 + B.z1) / 2 + 2);
      root.add(cinema);
      // The name in big letters over the entrance, facing Palau i Parc.
      const letters = yield* makeLetterSign([{ text: 'MÀGICA' }], { color: 0xffffff, height: 3.2, depth: 0.5 });
      letters.mesh.position.set(480, Y + B.height - 1.5, B.z0 - 3.8);
      letters.mesh.rotation.y = Math.PI; // face Palau i Parc (-z), reading left to right from there
      root.add(letters.mesh);
      yield;
      // The basketball dome next door, on its red paving.
      const court = new THREE.Mesh(new THREE.PlaneGeometry(37, 36).rotateX(-Math.PI / 2), M(0xc97a6c, 0.94));
      court.position.set(540.5, Y + 0.012, 395);
      court.receiveShadow = true;
      root.add(court);
      const dome = makeBallDome(DOME.r);
      dome.position.set(DOME.x, Y, DOME.z);
      root.add(dome);
      yield;
      // Palms in planters along the forecourt.
      for (let i = 0; i < 6; i++) {
        const palm = makePottedPalm(900 + i);
        palm.position.set(452 + i * 11, Y, 382.2);
        root.add(palm);
      }
    },
  });
}

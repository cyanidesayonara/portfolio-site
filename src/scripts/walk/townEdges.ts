import { RAILWAY_WIRE } from './patiDeVelaGeom';
import { freeTree } from './world';
/*
  Where the town goes on past the map's ends, so neither end rail looks out over nothing: the
  railway, the seafront road, the beach and rows of apartment blocks run on until the haze takes
  them. Toward Montgat (district `edge-west`) and toward Sant Adrià (`edge-east`). Scenery, but for the
  street at the edge of town on the Montgat side, Carrer de Martí i Julià, which leads from La Rambla up to Carrer de Sant Bru.
*/
import * as THREE from 'three';
import { patchRoad } from './wear';
import { M, box, cyl, makeBench, makePalm, makePlaneTree } from './models';
import { makeCar } from './vehicles';
import { asphaltTextures, rng } from './textures';
import { bakeSteps } from './bake';
import { makeFarBlocks, type FarBlock } from './farBlocks';
import { layTramway } from './tramStop';
import { AVENUE_DZ, RONDA_DX } from './marinaOffset';
import { layAvenue, layStreet } from './avenue';
import { ALFONS, ARM_LINES, AVENUE_WIDTH, AVENUE_X1, AVENUE_Z, streetWorld } from './avenueGeom';
import { layRoads } from './streetRoads';
import { FAR, FAR_HAZE, FAR_QUAY, MARISTANY_Z, beachY, landEdge } from './farCoastGeom';
import { layCoastRoad } from './coastStreet';
import { EDGE_ROAD } from './townRoadsGeom';
import { buildMontgatFront } from './montgatSide';
import type { ColliderGrid, District } from './world';

type Ground = (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number, segX?: number, segZ?: number, heightFn?: (x: number, z: number) => number) => THREE.Mesh;

export interface EdgeEnv {
  side: 'west' | 'east';
  groundY: number;
  waterY: number;
  /** Where the map's own rails end on this side. */
  railEnd: number;
  ground: Ground;
  paving: THREE.Material; pavingTile: number;
  sand: THREE.Material;
  /** The beach's height at a z (level.ts). */
  sandFloor: (z: number) => number;
  /** The railway's track bed. */
  ballast: THREE.Material;
  grid: ColliderGrid;
  /** Lamp heads, lit after dark (sky.ts). */
  lampGlass: THREE.Material;
}

/** The trees along the street at the edge of town, Montgat side. */
const EDGE_TREE_X = -329.4, EDGE_TREES = [48, 62, 76, 90, 104, 118, 132, 146, 160];
/** How far each end runs on: past the fog's far distance from the last spot a player can stand. */
const OUT = 290;
/** Past Gorg the coast is part of the walk as far as the chimneys (farCoastGeom.ts); inland of the tracks only its first stretch is. */
const FAR_LAND = { x: 680, z: 66 } as const;
const COLORS = [0xe3d6bd, 0xd9c7a6, 0xe8e2d4, 0xcdbf9f, 0xd8b48a, 0xdcd8cc];

/** World z of the streets that run on past Sant Adrià, pavements and all. */
const STREETS = [[39.2, 49.6], [107.7, 117.7], [AVENUE_Z - AVENUE_WIDTH / 2, AVENUE_Z + AVENUE_WIDTH / 2], [ALFONS.z - 8, ALFONS.z + 6], [369.5, 381]] as const;

let asphalt: THREE.MeshStandardMaterial | undefined;
function road() {
  if (!asphalt) {
    const a = asphaltTextures();
    asphalt = new THREE.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap, roughness: 0.92 });
    asphalt.userData.noFade = true;
    patchRoad(asphalt);
  }
  return asphalt;
}

export function makeTownEdge(env: EdgeEnv): District {
  const west = env.side === 'west', s = west ? -1 : 1, Y = env.groundY;
  // The paving inside the map ends at `near`; everything here starts there and runs outward.
  const near = west ? -312 : 560, end = west ? env.railEnd - OUT : FAR_HAZE;
  const span = (a: number, b: number): [number, number] => [Math.min(a, b), Math.max(a, b)];
  const root = new THREE.Group();
  const d: District = {
    id: `edge-${env.side}`,
    label: west ? 'Montgat' : 'Sant Adrià',
    // Starts well inside the map, so it is up before the end of the street comes into view.
    bounds: west ? { x0: end, x1: -200, z0: -60, z1: 330 } : { x0: 480, x1: end, z0: -114, z1: 421 },
    root, floor: () => Y, surface: () => 'paving',
    built: false, baked: false, state: 'standin',
    build: () => build(),
    bake: () => bakeSteps(root, 0),
    unload: () => { freeTree(root); root.clear(); },
  };
  root.name = d.id;
  const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); root.add(o); return o; };
  const flat = (a: number, b: number, z0: number, z1: number, y: number, m: THREE.Material, tile: number) => {
    const [x0, x1] = span(a, b), g = env.ground(x0, x1, z0, z1, y, m, tile);
    root.add(g);
  };

  function* build(): Generator<void, void, void> {
    const r = rng(west ? 611 : 612), [x0] = span(near, end);
    // ---- Ground: promenade, the seafront road, and the streets between the blocks ----
    const seaEdge = -20;
    // On the Montgat side the road turns up the street at the edge of town; La Rambla begins behind its curb.
    const roadEnd = EDGE_ROAD.x + EDGE_ROAD.half;
    if (west) {
      flat(near, end, seaEdge, 4, Y, env.paving, env.pavingTile);
      flat(near, end, 14, 20, Y, env.paving, env.pavingTile);
      flat(near, roadEnd, 20, 31, Y, env.paving, env.pavingTile);
      flat(roadEnd, end, 20, 31, Y - 0.02, road(), 6);
      flat(near, end, 31, 37, Y, env.paving, env.pavingTile);
    } else {
      // Past the power station's fence: its street, bare ground, and the beach (farCoastGeom.ts).
      flat(FAR.x1, end, FAR_QUAY, 4, Y, env.paving, env.pavingTile);
      flat(FAR.x1, end, landEdge(FAR.x1), FAR_QUAY, Y - 0.004, env.sand, 6);
      root.add(env.ground(FAR.x1, end, -114, landEdge(FAR.x1), 0, env.sand, 6, 1, 20, (x, z) => beachY(x, z, Y, env.waterY)));
      layCoastRoad(root, Y, [[FAR.x1, MARISTANY_Z], [end, MARISTANY_Z]], { back: 3.7, bank: 0, stops: 0 });
      flat(FAR_LAND.x, end, 14, 37, Y - 0.02, road(), 6);
    }
    // Beside the inland districts, whose own ground starts further in on the west side.
    const inland = west ? -336 : 560;
    flat(inland, end, 37, west ? 330 : 421, Y - 0.02, road(), 6);
    // Under the last meters of the inland districts' paving, whose edges do not quite meet this.
    if (!west) flat(546, 560, 14, 421, Y - 0.05, env.paving, env.pavingTile);
    if (west) {
      // The street at the edge of town: its road, and a wide pavement under trees on the far side.
      flat(near, inland, 37, 174, Y, env.paving, env.pavingTile);
      const kit = { groundY: Y, ground: env.ground, addBox: (b: Parameters<ColliderGrid['addBox']>[0]) => env.grid.addBox({ ...b, district: d.id }) };
      yield* layRoads(root, kit, { x0: -336, x1: near, z0: 31, z1: 172 });
      for (const [i, z] of EDGE_TREES.entries()) {
        const t = makePlaneTree(7360 + i);
        put(t.group, EDGE_TREE_X, Y, z).rotation.y = i * 1.3;
        env.grid.addCircle({ x: EDGE_TREE_X, z, r: t.radius, top: Y + 5, kind: 'tree', canPee: true, canWhirl: true, marked: false, district: d.id, obstacle: { x: EDGE_TREE_X, z, r: t.radius, kind: 'pole' } });
        if (i % 2) continue;
        put(makeBench(), EDGE_TREE_X + 0.2, Y, z + 4.6).rotation.y = Math.PI / 2;
        env.grid.addBox({ x0: EDGE_TREE_X - 0.15, x1: EDGE_TREE_X + 0.55, z0: z + 3.65, z1: z + 5.55, top: Y + 0.5, kind: 'bench', district: d.id });
      }
      yield;
    }
    if (west) {
      for (const [a, b, z] of [[x0, roadEnd, 20], [x0, EDGE_ROAD.x - EDGE_ROAD.half, 31]]) put(box(b - a, 0.16, 0.18, M(0xb9b4aa, 0.9)), (a + b) / 2, Y - 0.06, z);
      put(box(0.18, 0.16, 11.1, M(0xb9b4aa, 0.9)), roadEnd, Y - 0.06, 25.5);
      const paint = M(0xd8d5cc, 0.8);
      for (let x = x0 + 4; x < roadEnd - 6; x += 7) put(box(3, 0.012, 0.14, paint), x, Y - 0.01, 25.5);
      // ---- The beach, over a low sea wall ----
      const [bx0, bx1] = span(-302, end), [wx0, wx1] = span(near, end);
      root.add(env.ground(bx0, bx1, -76, seaEdge, 0, env.sand, 6, 1, 40, (_x, z) => env.sandFloor(z)));
      put(box(wx1 - wx0, 0.75, 0.45, M(0xc9c3b6, 0.9)), (wx0 + wx1) / 2, Y + 0.05, seaEdge);
    }
    yield;

    // ---- The railway: bed, rails, wires, masts and a plain fence each side ----
    const rl = Math.abs(end - env.railEnd), rm = (end + env.railEnd) / 2;
    const bed = box(rl, 0.18, 9.4, env.ballast), uv = bed.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rl / 612);
    put(bed, rm, Y + 0.05, 9);
    for (const z of [4.1, 13.9]) put(box(rl, 0.1, 0.7, M(0x8d877c, 0.95)), rm, Y - 0.06, z);
    const row = (g: THREE.BufferGeometry, m: THREE.Material, n: number, step: number, y: number, zs: readonly number[]) => {
      const cut = 80, at = new THREE.Matrix4();
      for (let from = 0; from < n; from += cut) { // in stretches, so the ones out of view are left out
        const k = Math.min(cut, n - from), q = new THREE.InstancedMesh(g, m, k * zs.length);
        zs.forEach((z, a) => { for (let i = 0; i < k; i++) q.setMatrixAt(a * k + i, at.makeTranslation(env.railEnd + s * (from + i) * step, y, z)); });
        q.receiveShadow = true;
        root.add(q);
      }
    };
    const steel = M(0x9aa0a8, 0.3, 0.9), wire = M(0x3a3a40, 0.5, 0.6), mast = M(0x3a3f48, 0.5, 0.6), fence = M(0x1f2a24, 0.5, 0.5);
    for (const tz of [7.4, 10.6]) {
      for (const dz of [-0.72, 0.72]) put(box(rl, 0.12, 0.08, steel), rm, Y + 0.28, tz + dz);
      put(box(rl, 0.03, 0.03, wire), rm, Y + RAILWAY_WIRE, tz);
    }
    // Sleepers as far as they can be told apart: on the far side, all along the coast one can walk.
    row(new THREE.BoxGeometry(0.24, 0.1, 2.5), M(0x7a7368, 0.9), west ? 80 : 590, 0.75, Y + 0.17, [7.4, 10.6]);
    for (let x = env.railEnd + s * 18; Math.abs(x - env.railEnd) < rl; x += s * 30) {
      put(cyl(0.12, 0.14, 7, mast, 6), x, Y + 3.5, 13.2);
      put(box(0.1, 0.1, 6.4, mast), x, Y + 6.4, 10);
    }
    for (const z of [4, 14]) {
      for (const y of [0.35, 1.45]) put(box(rl, 0.05, 0.05, fence), rm, Y + y, z);
    }
    row(new THREE.BoxGeometry(0.05, 1.5, 0.05), fence, west ? 70 : 316, 1.4, Y + 0.75, [4, 14]);
    yield;

    // ---- Blocks: a front row over the road, then row behind row, with streets between ----
    const blocks: FarBlock[] = [], faces = ['-z', '+z', west ? '+x' : '-x'];
    const first = west ? -341 : 576;
    for (let row = 0, z = west ? 38 : 16; z < (west ? 318 : 405); row++, z += 34) {
      // Out here the streets are plain, so each row is broken at its own places.
      let x = first + s * (row % 2 ? 0 : 3);
      if (!west && z < FAR_LAND.z) x = FAR_LAND.x + 2 + (row % 2) * 6; // where one can walk, its own houses stand
      const last = west ? near - OUT + 40 : z < 130 ? end - 40 : 910;
      while ((last - x) * s > 0) {
        const w = 15 + r() * 13, floors = 3 + Math.floor(r() * (row === 0 ? 4 : 6)), deep = 15 + r() * 5;
        // The avenue and the two smaller streets run on between rows, which stand back to their pavements.
        let z0 = z, z1 = z + deep;
        if (!west) for (const [a, b] of STREETS.slice(1)) { if (z0 < a && z1 > a) z1 = a; else if (z0 >= a && z0 < b) { z0 = b; z1 = Math.max(z1, b + 9); } }
        const [bx, ex] = span(x, x + s * w);
        blocks.push({ x0: bx, x1: ex, z0, z1, y0: Y, h: 4.8 + floors * 3.05, color: COLORS[Math.floor(r() * COLORS.length)], faces: [...faces, west ? '-x' : '+x'] });
        x += s * (w + (r() < 0.3 ? 9 : 0.3));
      }
    }
    root.add(makeFarBlocks(blocks));
    yield;
    if (!west) {
      layAvenue(root, env.ground, Y, near, AVENUE_X1, AVENUE_Z, [], [], near);
      layTramway({ Y, root, dx: RONDA_DX, dz: AVENUE_DZ, ground: env.ground, pave: env.paving, tile: env.pavingTile }, near - RONDA_DX, AVENUE_X1 - RONDA_DX);
      for (const id of ['magica', 'sea'] as const) layStreet(root, Y, streetWorld(ARM_LINES[id]), (x) => x > 559);
      yield* layRoads(root, { groundY: Y, ground: env.ground, addBox: () => {} }, { x0: near, x1: AVENUE_X1, z0: ALFONS.z - 8, z1: ALFONS.z + 8 });
    }
    yield;

    if (!west) return;
    const heads: [number, number, number][] = [];
    const front = new THREE.Group();
    front.position.y = Y;
    root.add(front);
    yield* buildMontgatFront(front, env, d.id);
    // ---- Montgat side: along the road: plane trees, lamps, parked cars ----
    for (let i = 0; i < 9; i++) {
      const x = near + s * (14 + i * 13);
      put(makePlaneTree(7300 + i).group, x, Y, i % 2 ? 17 : 34);
      if (i % 2 === 0) { put(cyl(0.07, 0.1, 7.5, mast, 6), x + s * 6, Y + 3.75, 18.5); put(box(0.12, 0.1, 1.8, mast), x + s * 6, Y + 7.4, 19.3); heads.push([x + s * 6, Y + 7.32, 20]); }
      if (i % 3 === 2) yield;
    }
    // The promenade: palms and lamps along the sea wall.
    for (let i = 0; i < 6; i++) {
      put(makePalm(7400 + i, 8 + r() * 2).group, near + s * (12 + i * 19), Y, seaEdge + 3.2);
      put(cyl(0.06, 0.09, 5, mast, 6), near + s * (21 + i * 19), Y + 2.5, seaEdge + 2); put(cyl(0.3, 0.2, 0.16, mast, 10), near + s * (21 + i * 19), Y + 5.05, seaEdge + 2);
      heads.push([near + s * (21 + i * 19), Y + 4.93, seaEdge + 2]);
      if (i % 2) yield;
    }
    for (let i = 0; i < 9; i++) {
      const car = put(makeCar('car', i, false), near + s * (16 + i * 7.5 + r() * 2), Y - 0.02, i % 3 === 1 ? 21.1 : 29.9);
      car.rotation.y = i % 3 === 1 ? Math.PI : 0;
      yield;
    }
    const glow = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.16, 0.12, 10), env.lampGlass, heads.length), at = new THREE.Matrix4();
    heads.forEach((h, i) => glow.setMatrixAt(i, at.makeTranslation(...h)));
    root.add(glow);
  }
  return d;
}

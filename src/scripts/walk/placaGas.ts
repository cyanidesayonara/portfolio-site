/*
  El Progrés (district ids `gas` and `conquista`): the streets between La Fàbrica and Pep Ventura,
  with Plaça d'Ernest Lluch by the tracks and Plaça del Gas up from La Llauna. Houses and paving come
  from the layout data (blocksDistrict.ts); this adds the roadways and parked cars, the sand, trees
  and courts, the old tinplate works, and the new stretch of the Rambla. Shapes: placaGasGeom.ts.
*/
import * as THREE from 'three';
import { avenueAsphalt, joinRoads, roadLines } from './avenue';
import { bakeSteps } from './bake';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import { addPanes, makeHoop } from './canalParts';
import { addBikeHoops, addTreeCurb, evenShadows, put, sauloMat } from './civicKit';
import type { BoxCollider, CircleCollider } from './level';
import { makeLlauna } from './llauna';
import { M, box, makeBench, makeBin, makeFountain, makePlaneTree } from './models';
import { makeCoastalTree, makeLanternPost } from './props';
import { concreteTexture } from './textures';
import { makeCar } from './vehicles';
import type { District } from './world';
import {
  GAS_CARS, GAS_COURTS, GAS_HUT, GAS_LAMPS, GAS_ROADS, GAS_SAND, GAS_STREET_TREES, GAS_TREES, LLUCH_SAND, LLUCH_TREES, STRIP_LAMPS, STRIP_TREES,
} from './placaGasGeom';

const ID = 'gas';
/** Where the two districts meet. */
const SEAM = 150;

let courtMat: THREE.MeshStandardMaterial | undefined;
/** Pale green sports paint on concrete. */
function court() {
  if (!courtMat) {
    const c = concreteTexture('#b4cba8');
    courtMat = new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap: c.roughnessMap, roughness: 0.9 });
    courtMat.userData.noFade = true;
  }
  return courtMat;
}

/** The stretches of `a`..`b` outside every hole. */
function between(a: number, b: number, holes: readonly (readonly [number, number])[]) {
  const out: [number, number][] = [];
  let at = a;
  for (const [p, q] of [...holes].sort((m, n) => m[0] - n[0])) { if (p > at) out.push([at, Math.min(p, b)]); at = Math.max(at, q); }
  if (at < b) out.push([at, b]);
  return out;
}

/** The roadways, their curbs and markings, and the cars parked along them, from `z0` to `z1`. */
function* roads(root: THREE.Group, env: BlocksEnv, z0: number, z1: number, addBox: (b: Omit<BoxCollider, 'district'>) => void) {
  const Y = env.groundY, g = new THREE.Group(), lines = roadLines(0.024), curb = M(0xbdb7aa, 0.9);
  const flat = (w: number, d: number, x: number, z: number) => { const c = put(g, box(w, 0.09, d, curb), x, 0.045, z); c.castShadow = false; c.receiveShadow = true; };
  const cross = GAS_ROADS.filter((r) => r.along === 'x'), down = GAS_ROADS.filter((r) => r.along === 'z');
  const asphalt = (x0: number, x1: number, a: number, b: number) => { const m = env.ground(x0, x1, a, b, Y + 0.012, avenueAsphalt(), 6); root.add(m); };
  for (const r of down) {
    const a = Math.max(r.z0, z0), b = Math.min(r.z1, z1);
    if (b <= a) continue;
    asphalt(r.x0, r.x1, a, b);
    const mid = (r.x0 + r.x1) / 2, mouths = cross.map((c) => [c.z0, c.z1] as const);
    for (const s of [-1, 1]) {
      // The outer streets have no road on their far side.
      const open = cross.some((c) => (s < 0 ? c.x0 < r.x0 - 1 : c.x1 > r.x1 + 1));
      for (const [p, q] of between(a, b, open ? mouths : [])) flat(0.16, q - p, mid + s * ((r.x1 - r.x0) / 2 + 0.08), (p + q) / 2);
    }
    // Where the row of parked cars ends, and a zebra by each corner.
    const row = mid < 210 ? mid + 0.45 : mid - 0.45;
    for (const [p, q] of between(a, b, cross.map((c) => [c.z0 - 3.4, c.z1 + 3.4] as const))) lines.line(0.1, q - p, row, (p + q) / 2);
    for (const c of cross) for (const at of [c.z0 - 1.7, c.z1 + 1.7]) {
      if (at < a + 1 || at > b - 1 || at > 192 || at < 30) continue;
      for (let k = -2; k <= 2; k++) lines.line(0.42, 1.9, mid + k * 0.86, at);
    }
  }
  for (const r of cross) {
    if (r.z0 < z0 || r.z1 > z1) continue;
    // Only between the streets that run inland, whose own asphalt fills the corners.
    const holes = down.map((d) => [d.x0, d.x1] as const);
    for (const [p, q] of between(r.x0, r.x1, holes)) {
      asphalt(p, q, r.z0, r.z1);
      for (const s of [r.z0 - 0.08, r.z1 + 0.08]) flat(q - p, 0.16, (p + q) / 2, s);
      for (const x of [p + 0.7, q - 0.7]) for (let k = -1; k <= 1; k++) lines.line(0.5, 0.42, x, (r.z0 + r.z1) / 2 + k * 0.9);
    }
  }
  lines.lay(g);
  yield;
  for (const c of GAS_CARS) {
    if (c.z < z0 || c.z > z1) continue;
    put(g, makeCar('car', c.paint, false), c.x, 0.012, c.z, c.x < 210 ? Math.PI / 2 : -Math.PI / 2);
    addBox({ x0: c.x - 0.86, x1: c.x + 0.86, z0: c.z - 2.05, z1: c.z + 2.05, top: Y + 1.4, kind: 'car' });
  }
  yield;
  yield* bakeSteps(g, 0, false);
  g.position.y = Y;
  root.add(g);
  joinRoads(root);
}

export function makeGasDistricts(env: BlocksEnv, inland: BlocksEnv['layout'], lampGlass: THREE.MeshStandardMaterial): District[] {
  const { grid, groundY: Y, mats } = env;
  const kit = (district: string) => ({
    groundY: Y,
    addBox: (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, district }),
    addCircle: (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => {
      const c: CircleCollider = { x, z, r, top, kind, canPee, canWhirl, marked: false, district };
      if (canWhirl || kind === 'tree') c.obstacle = { x, z, r, kind: 'pole' };
      else if (['bench', 'fountain'].includes(kind)) c.obstacle = { x, z, r, kind: 'furniture' };
      grid.addCircle(c);
    },
  });
  const lamps = function* (g: THREE.Object3D, spots: readonly (readonly [number, number])[], k: ReturnType<typeof kit>) {
    for (const [x, z] of spots) {
      const lamp = makeLanternPost();
      lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = lampGlass; });
      put(g, lamp.group, x, 0, z);
      k.addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
      k.addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
      yield;
    }
  };
  const bench = (g: THREE.Object3D, x: number, z: number, ry: number, k: ReturnType<typeof kit>) => {
    put(g, makeBench(), x, 0, z, ry);
    const side = Math.abs(Math.sin(ry)) > 0.5, a = side ? 0.35 : 0.95, b = side ? 0.95 : 0.35;
    k.addBox({ x0: x - a, x1: x + a, z0: z - b, z1: z + b, top: Y + 0.5, kind: 'bench' });
  };

  const gas = makeBlocksDistrict({
    ...env,
    surface: (x, z) => ([LLUCH_SAND, GAS_SAND].some((s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) ? 'sand' : 'paving'),
    *extra(root, _builder, inst) {
      const k = kit(ID), g = new THREE.Group();
      yield* roads(root, env, 28, SEAM, k.addBox);

      // ---- La Llauna, on the block marked `landmark`: its gables look inland over Plaça del Gas ----
      const L = env.layout.blocks.find((b) => b.landmark)!, lx = (L.x0 + L.x1) / 2;
      const works = yield* makeLlauna(L.x1 - L.x0, L.z1 - L.z0, mats.iron);
      yield* bakeSteps(works.group, 0, false);
      put(root, works.group, lx, Y, L.z1, Math.PI);
      addPanes(inst, works.panes.map((p) => ({ ...p, x: -p.x, z: -p.z, ry: p.ry + Math.PI })), lx, Y, L.z1, mats.litWindow, mats.darkWindow);
      yield;

      // ---- The sand of the two squares inside a low stone edge, and their trees ----
      const stone = M(0xd0c9bb, 0.9);
      for (const s of [LLUCH_SAND, GAS_SAND]) {
        const sand = env.ground(s.x0, s.x1, s.z0, s.z1, Y + 0.014, sauloMat(), 6);
        sand.userData.baked = true;
        root.add(sand);
        const w = s.x1 - s.x0, d = s.z1 - s.z0, cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
        for (const e of [-1, 1]) { put(g, box(w + 0.44, 0.05, 0.22, stone), cx, 0.02, cz + e * (d / 2 + 0.11)); put(g, box(0.22, 0.05, d, stone), cx + e * (w / 2 + 0.11), 0.02, cz); }
      }
      let seed = 1200;
      for (const [x, z] of [...LLUCH_TREES, ...GAS_TREES]) {
        put(g, makePlaneTree(seed++).group, x, 0, z, seed * 1.7);
        k.addCircle(x, z, 0.3, Y + 5, 'tree', true, false);
        yield;
      }
      for (const [x, z, ry] of [
        [186.4, 37, Math.PI], [178.9, 47.6, Math.PI / 2], [194, 47.8, -Math.PI / 2], [186.2, 56.8, 0],
        [226.6, 73.6, -Math.PI / 2], [226.6, 80, -Math.PI / 2], [232.8, 73.6, Math.PI / 2], [232.8, 80, Math.PI / 2],
      ] as const) bench(g, x, z, ry, k);
      put(g, makeFountain(), 219.9, 0, 78.6, Math.PI / 2);
      k.addCircle(219.9, 78.6, 0.25, Y + 1.1, 'fountain', true, false);
      yield;

      // ---- Plaça del Gas: the glazed hut and the two courts ----
      {
        const H = GAS_HUT, w = H.x1 - H.x0, d = H.z1 - H.z0, cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2;
        const frame = M(0x4b5a5c, 0.5, 0.4), glass = M(0x2f4a52, 0.18, 0.3), teal = M(0x8fb8b4, 0.6, 0.15);
        put(g, box(w - 0.2, 2.5, d - 0.2, glass), cx, 1.25, cz);
        for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) put(g, box(0.08, 2.5, 0.08, frame), H.x0 + (w * i) / 5 + (i ? (i === 5 ? -0.06 : 0) : 0.06), 1.25, cz + s * (d / 2 - 0.08));
        for (const y of [0.12, 0.95]) put(g, box(w - 0.12, 0.1, d - 0.12, frame), cx, y, cz);
        put(g, box(w + 0.7, 0.16, d + 0.7, teal), cx, 2.6, cz);
        k.addBox({ x0: H.x0, x1: H.x1, z0: H.z0, z1: H.z1, top: Y + 2.7, kind: 'building' });
        const C = GAS_COURTS, paint = roadLines(0.024), blue = M(0x4a78b8, 0.85), half = (C.x1 - C.x0) / 2, cz2 = (C.z0 + C.z1) / 2, D = C.z1 - C.z0;
        blue.userData.noFade = true;
        const floor = env.ground(C.x0, C.x1, C.z0, C.z1, Y + 0.012, court(), 4);
        floor.userData.baked = true;
        root.add(floor);
        for (const i of [0, 1]) {
          const x0 = C.x0 + i * half + 0.35, x1 = x0 + half - 0.7, x = (x0 + x1) / 2;
          for (const e of [x0, x1]) paint.line(0.07, D - 0.6, e, cz2);
          for (const e of [C.z0 + 0.3, C.z1 - 0.3, cz2]) paint.line(x1 - x0, 0.07, x, e);
          const disc = put(g, new THREE.Mesh(new THREE.CircleGeometry(0.9, 24).rotateX(-Math.PI / 2), blue), x, 0.02, cz2);
          disc.receiveShadow = true;
          for (const s of [-1, 1]) {
            const end = cz2 + s * (D / 2 - 0.3);
            const key = put(g, box(2.6, 0.008, 2.6, blue), x, 0.017, end - s * 1.3);
            key.castShadow = false; key.receiveShadow = true;
            put(g, makeHoop(), x, 0, end + s * 0.05, (s * Math.PI) / 2);
            k.addCircle(x, end + s * 0.05, 0.25, Y + 3.5, 'hoop', true, true);
          }
        }
        paint.lay(g);
      }
      yield;

      // ---- Trees against the houses, bikes, bins ----
      for (const [x, z] of GAS_STREET_TREES) {
        if (z > SEAM) continue;
        put(g, makeCoastalTree(seed++).group, x, 0, z);
        k.addCircle(x, z, 0.5, Y + 4.6, 'tree', true, false);
        yield;
      }
      addBikeHoops(g, 240.6, 58.9 + 2, 4, k);
      for (const [x, z] of [[195.2, 35.2], [239.4, 88]] as const) { put(g, makeBin(), x, 0, z); k.addCircle(x, z, 0.25, Y + 0.9, 'bin', true, false); }

      // ---- The Rambla's new stretch, along the tracks ----
      for (const [x, z] of STRIP_TREES) {
        addTreeCurb(g, x, z);
        put(g, makePlaneTree(seed++).group, x, 0, z, seed * 2.1);
        k.addCircle(x, z, 0.3, Y + 5, 'tree', true, false);
        yield;
      }
      for (const [x, z] of STRIP_TREES) if (z < 20) bench(g, x + 4, 15.8, Math.PI, k);
      yield* lamps(g, [...GAS_LAMPS.filter(([, z]) => z < SEAM), ...STRIP_LAMPS], k);
      evenShadows(g);
      yield* bakeSteps(g, 0, 40);
      g.position.y = Y;
      root.add(g);
    },
  });

  const upper = makeBlocksDistrict({
    ...env,
    layout: inland,
    *extra(root) {
      const k = kit(inland.id), g = new THREE.Group();
      yield* roads(root, env, SEAM, 200, k.addBox);
      let seed = 1300;
      for (const [x, z] of GAS_STREET_TREES) {
        if (z < SEAM) continue;
        put(g, makeCoastalTree(seed++).group, x, 0, z);
        k.addCircle(x, z, 0.5, Y + 4.6, 'tree', true, false);
        yield;
      }
      for (const [x, z, ry] of [[207.6, 188, Math.PI], [229, 188, Math.PI], [245, 188, Math.PI]] as const) bench(g, x, z, ry, k);
      yield* lamps(g, GAS_LAMPS.filter(([, z]) => z >= SEAM), k);
      evenShadows(g);
      yield* bakeSteps(g, 0, false);
      g.position.y = Y;
      root.add(g);
    },
  });
  return [gas, upper];
}

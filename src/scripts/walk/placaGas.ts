/*
  El Progrés (district ids `gas` and `conquista`): the streets between La Fàbrica and Pep Ventura,
  with Plaça d'Ernest Lluch by the tracks and Plaça del Gas up from La Llauna. Houses and paving come
  from the layout data (blocksDistrict.ts); this adds the roadways and parked cars, the sand, trees
  and courts, the old tinplate works, and the new stretch of the Rambla. Shapes: placaGasGeom.ts.
*/
import * as THREE from 'three';
import { roadLines } from './avenue';
import { bakeSteps } from './bake';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import { addPanes, makeHoop } from './canalParts';
import { addBikeHoops, addTreeCurb, evenShadows, put, sauloMat } from './civicKit';
import type { BoxCollider, CircleCollider } from './level';
import { makeLlauna } from './llauna';
import { M, box, makeBench, makeBin, makeFountain, makePlaneTree } from './models';
import { makeMercatTorner } from './pepVenturaHouses';
import { makeCoastalTree, makeLanternPost } from './props';
import { concreteTexture, signTexture } from './textures';
import { layRoads } from './streetRoads';
import type { District } from './world';
import {
  GAS_COURTS, GAS_HUT, GAS_LAMPS, GAS_SAND, GAS_STREET_TREES, GAS_TREES, LLAUNA_FRONT, LLUCH_SAND, LLUCH_TREES, PLACA_NOVA, STRIP_LAMPS, STRIP_TREES,
} from './placaGasGeom';

const ID = 'gas';
/** Where the two districts meet. */
const SEAM = 150;

let courtMat: THREE.MeshStandardMaterial | undefined;
/** Pale green sports paint on concrete. */
export function court() {
  if (!courtMat) {
    const c = concreteTexture('#b4cba8');
    courtMat = new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap: c.roughnessMap, roughness: 0.9 });
    courtMat.userData.noFade = true;
  }
  return courtMat;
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
      yield* layRoads(root, { ...env, addBox: k.addBox }, { x0: 176, x1: 276, z0: 28, z1: SEAM });

      // A little into the walls, so no gap shows along them.
      root.add(env.ground(LLAUNA_FRONT.x0, LLAUNA_FRONT.x1, LLAUNA_FRONT.z0, LLAUNA_FRONT.z1 + 0.1, Y + 0.002, mats.panot, mats.panotTile));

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
      yield* layRoads(root, { ...env, addBox: k.addBox }, { x0: 176, x1: 276, z0: SEAM, z1: 256 });

      // ---- Mercat Torner on the block marked `landmark`, facing seaward over Plaça Nova ----
      const L = inland.blocks.flatMap((b) => b.instead ?? [b]).find((b) => b.landmark);
      if (L) {
        const mx = (L.x0 + L.x1) / 2;
        const market = yield* makeMercatTorner(L.x1 - L.x0, L.z1 - L.z0);
        yield* bakeSteps(market.group, 0, false);
        put(root, market.group, mx, Y, L.z0, 0);
        const torner = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 0.5, 0.08),
          new THREE.MeshStandardMaterial({ map: signTexture('Mercat Torner', 'Plaça Nova', '#3f9a86', { aspect: 6.4 }), roughness: 0.7 }),
        );
        put(root, torner, mx, Y + 2.98, L.z0 - 0.9, Math.PI);
        yield;
      }

      let seed = 1300;
      for (const [x, z] of GAS_STREET_TREES) {
        if (z < SEAM) continue;
        put(g, makeCoastalTree(seed++).group, x, 0, z);
        k.addCircle(x, z, 0.5, Y + 4.6, 'tree', true, false);
        yield;
      }
      for (const [x, z, ry] of [
        [PLACA_NOVA.x0 + 6, PLACA_NOVA.z0 + 2.2, 0], [PLACA_NOVA.x1 - 6, PLACA_NOVA.z0 + 2.2, 0],
        [207.6, 188, Math.PI], [229, 188, Math.PI], [245, 188, Math.PI],
      ] as const) bench(g, x, z, ry, k);
      yield* lamps(g, GAS_LAMPS.filter(([, z]) => z >= SEAM), k);
      evenShadows(g);
      yield* bakeSteps(g, 0, false);
      g.position.y = Y;
      root.add(g);
    },
  });
  return [gas, upper];
}

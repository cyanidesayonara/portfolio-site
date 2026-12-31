/*
  From Pep Ventura to Carrer de Ponent (district ids `cotonifici` and `cervantes`): Carrer del General Weyler,
  Carrer de Cervantes and Plaça del Cotonifici. Houses and paving come from the layout data
  (blocksDistrict.ts); this adds the roadways and parked cars, the square's floor, trees and benches, the
  school court, the fenced plot, and this stretch of the Rambla. Shapes: cotonificiGeom.ts.
*/
import * as THREE from 'three';
import { roadLines } from './avenue';
import { bakeSteps } from './bake';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import { makeHoop } from './canalParts';
import { addBikeHoops, addTreeCurb, evenShadows, put, sauloMat } from './civicKit';
import { grassTufts } from './foliage';
import type { BoxCollider, CircleCollider } from './level';
import { makeBench, makeBin, makeFountain, makeHeras, makePlaneTree } from './models';
import { court } from './placaGas';
import { makeCoastalTree, makeLanternPost } from './props';
import { layRoads } from './streetRoads';
import { concreteTexture } from './textures';
import type { District } from './world';
import {
  COT, COT_BANDS, COT_BENCHES, COT_LAMPS, COT_STREET_TREES, COT_STRIP_BENCHES, COT_STRIP_LAMPS, COT_STRIP_TREES, COT_TREES, DRY_PLOT, PONENT_TREES, SCHOOL_COURT, YARD_TREES,
} from './cotonificiGeom';

/** Where the two districts meet: the far side of Carrer del Progrés. */
const SEAM = 110;

let redMat: THREE.MeshStandardMaterial | undefined;
/** The square's faded red concrete. */
function redFloor() {
  if (!redMat) {
    const c = concreteTexture('#cfa294');
    redMat = new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap: c.roughnessMap, roughness: 0.92 });
    redMat.userData.noFade = true;
  }
  return redMat;
}

export function makeCotonificiDistricts(env: BlocksEnv, inland: BlocksEnv['layout'], lampGlass: THREE.MeshStandardMaterial): District[] {
  const { grid, groundY: Y } = env;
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
  type Kit = ReturnType<typeof kit>;
  type Spots = readonly (readonly [number, number])[];
  const lamps = function* (g: THREE.Object3D, spots: Spots, k: Kit) {
    for (const [x, z] of spots) {
      const lamp = makeLanternPost();
      lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = lampGlass; });
      put(g, lamp.group, x, 0, z);
      k.addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
      k.addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
      yield;
    }
  };
  const planes = function* (g: THREE.Object3D, spots: Spots, seed: number, k: Kit, curb = false) {
    for (const [i, [x, z]] of spots.entries()) {
      if (curb) addTreeCurb(g, x, z);
      const t = makePlaneTree(seed + i);
      put(g, t.group, x, 0, z, (seed + i) * 1.7);
      k.addCircle(x, z, t.radius, Y + 5, 'tree', true, false);
      yield;
    }
  };
  const bench = (g: THREE.Object3D, x: number, z: number, ry: number, k: Kit) => {
    put(g, makeBench(), x, 0, z, ry);
    const side = Math.abs(Math.sin(ry)) > 0.5, a = side ? 0.35 : 0.95, b = side ? 0.95 : 0.35;
    k.addBox({ x0: x - a, x1: x + a, z0: z - b, z1: z + b, top: Y + 0.5, kind: 'bench' });
  };
  const streetTrees = function* (g: THREE.Object3D, spots: Spots, seed: number, k: Kit) {
    for (const [i, [x, z]] of spots.entries()) {
      put(g, makeCoastalTree(seed + i).group, x, 0, z);
      k.addCircle(x, z, 0.5, Y + 4.6, 'tree', true, false);
      yield;
    }
  };

  const lower = makeBlocksDistrict({
    ...env,
    *extra(root) {
      const k = kit(env.layout.id), g = new THREE.Group();
      yield* layRoads(root, { ...env, addBox: k.addBox }, { x0: COT.x0, x1: COT.x1, z0: 34, z1: SEAM });

      // ---- Plaça del Cotonifici ----
      for (const b of COT_BANDS) {
        const f = env.ground(b.x0, b.x1, b.z0, b.z1, Y + 0.012, b.red ? redFloor() : sauloMat(), b.red ? 4 : 6);
        f.userData.baked = true;
        root.add(f);
      }
      yield* planes(g, [...COT_TREES, ...YARD_TREES], 1500, k, true);
      for (const [x, z, ry] of COT_BENCHES) bench(g, x, z, ry, k);
      put(g, makeFountain(), 401.6, 0, 101.2);
      k.addCircle(401.6, 101.2, 0.25, Y + 1.1, 'fountain', true, false);
      addBikeHoops(g, 404, 67.4, 4, k);
      for (const [x, z] of [[409.8, 70.6], [398.6, 58.6]] as const) { put(g, makeBin(), x, 0, z); k.addCircle(x, z, 0.25, Y + 0.9, 'bin', true, false); }
      yield;

      // ---- The school's court: one hoop at its inland end ----
      {
        const C = SCHOOL_COURT, x0 = C.x0 + 1, x1 = C.x1 - 0.5, z0 = C.z0 + 1.4, z1 = C.z1 - 0.5, cx = (x0 + x1) / 2, paint = roadLines(0.024);
        const floor = env.ground(x0, x1, z0, z1, Y + 0.012, court(), 4);
        floor.userData.baked = true;
        root.add(floor);
        for (const x of [x0 + 0.3, x1 - 0.3]) paint.line(0.07, z1 - z0 - 0.6, x, (z0 + z1) / 2);
        for (const z of [z0 + 0.3, z1 - 0.3]) paint.line(x1 - x0 - 0.6, 0.07, cx, z);
        for (const s of [-1.6, 1.6]) paint.line(0.07, 4.2, cx + s, z1 - 2.4);
        paint.line(3.2, 0.07, cx, z1 - 4.5);
        paint.lay(g);
        put(g, makeHoop(), cx, 0, z1 - 0.1, Math.PI / 2);
        k.addCircle(cx, z1 - 0.1, 0.25, Y + 3.5, 'hoop', true, true);
      }
      yield;

      // ---- The empty plot: dry ground and weeds behind a building fence ----
      {
        const D = DRY_PLOT, dry = env.ground(D.x0, D.x1, D.z0, D.z1, Y + 0.006, sauloMat(), 6);
        dry.userData.baked = true;
        root.add(dry);
        root.add(...([grassTufts(1560, [[D.x0 + 0.6, D.x1 - 0.6, D.z0 + 0.6, D.z1 - 0.6]], () => Y, 0.7)].flat() as THREE.Object3D[]));
        const w = D.x1 - D.x0, d = D.z1 - D.z0, nx = Math.round(w / 3.4), nz = Math.round(d / 3.4);
        for (let i = 0; i < nx; i++) for (const z of [D.z0 + 0.15, D.z1 - 0.15]) put(g, makeHeras(w / nx), D.x0 + ((i + 0.5) * w) / nx, 0, z);
        for (let i = 0; i < nz; i++) for (const x of [D.x0 + 0.15, D.x1 - 0.15]) put(g, makeHeras(d / nz), x, 0, D.z0 + ((i + 0.5) * d) / nz, Math.PI / 2);
        k.addBox({ ...D, top: Y + 3, kind: 'fence' });
      }
      yield;

      // ---- Trees along Progrés and Carrer de Ponent, and the Rambla's stretch by the tracks ----
      yield* streetTrees(g, COT_STREET_TREES.filter(([, z]) => z < SEAM), 1530, k);
      yield* planes(g, PONENT_TREES.filter(([, z]) => z < SEAM), 1600, k);
      yield* planes(g, COT_STRIP_TREES, 1640, k, true);
      for (const x of COT_STRIP_BENCHES) bench(g, x, 24, 0, k);
      yield* lamps(g, [...COT_LAMPS.filter(([, z]) => z < SEAM), ...COT_STRIP_LAMPS], k);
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
      yield* layRoads(root, { ...env, addBox: k.addBox }, { x0: COT.x0, x1: COT.x1, z0: SEAM, z1: 256 });
      yield* streetTrees(g, COT_STREET_TREES.filter(([, z]) => z > SEAM), 1540, k);
      yield* planes(g, PONENT_TREES.filter(([, z]) => z > SEAM), 1620, k);
      yield* lamps(g, COT_LAMPS.filter(([, z]) => z > SEAM), k);
      evenShadows(g);
      yield* bakeSteps(g, 0, 40);
      g.position.y = Y;
      root.add(g);
    },
  });
  return [lower, upper];
}

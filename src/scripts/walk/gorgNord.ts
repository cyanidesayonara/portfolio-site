/*
  Rambla del Gorg (district `gorgnord`, roadmap Phase C): between Canal i Galeria and
  the avenue. A tree-lined rambla runs from the gap in Gorg's north fence up to the Gorg metro square on
  Avinguda del Marquès de Mont-roig. Blocks and paving come from the layout data (blocksDistrict.ts); this adds the
  trees, benches, kiosk, café tables and lamps. Walkable shapes: gorgNordGeom.ts.
*/
import { layStreet } from './avenue';
import { ARM_LINES, streetWorld } from './avenueGeom';
import * as THREE from 'three';
import { M, box, makeBench, makeBin, makeCafeSet, cafeChairs, makeFountain, makeKiosk, makePlaneTree } from './models';
import { makeLanternPost, makeParkedBike, makePlanterPot, makeTerrace, terraceChairs } from './props';
import { signTexture } from './textures';
import { lawnMat, layLawns } from './gorgPark';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import type { District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import { GN_SQUARE, GN_STREET } from './gorgNordGeom';
import { buildGorgNordCivicExtras } from './gorgLandmarks';

export { GN_LINK, GN_SQUARE, GN_STREET, clampGorgNord, inGorgNord } from './gorgNordGeom';

const ID = 'gorgnord';

/** Shared positions in world coordinates. */
export const GORG_NORD = {
  id: ID,
  lamps: [
    [GN_STREET.x0 + 0.6, 116], [GN_STREET.x1 - 0.6, 132], [GN_STREET.x0 + 0.6, 148], [GN_STREET.x1 - 0.6, 164],
    [GN_SQUARE.x0 + 1, GN_SQUARE.z0 + 1], [GN_SQUARE.x1 - 1, GN_SQUARE.z0 + 1], [GN_SQUARE.x0 + 1, GN_SQUARE.z1 - 1], [GN_SQUARE.x1 - 1, GN_SQUARE.z1 - 1],
  ] as [number, number][],
  pedPaths: [
    [[488, 108], [488, 196], [474, 196], [488, 196], [488, 211.6], [488, 196], [502, 196], [488, 196], [488, 108]],
  ] as [number, number][][],
};

export type GorgNordEnv = Omit<BlocksEnv, 'extra'> & { lampGlass: THREE.MeshStandardMaterial };

export function makeGorgNordDistrict(env: GorgNordEnv): District {
  const { grid, groundY: Y } = env;
  const addBox = (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, district: ID });
  const addCircle = (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => {
    const c: CircleCollider = { x, z, r, top, kind, canPee, canWhirl, marked: false, district: ID };
    if (canWhirl || kind === 'tree') c.obstacle = { x, z, r, kind: 'pole' };
    else if (['bench', 'kiosk', 'table'].includes(kind)) c.obstacle = { x, z, r, kind: 'furniture' };
    grid.addCircle(c);
  };

  return makeBlocksDistrict({
    ...env,
    *extra(root) {
      const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
        o.position.set(x, y, z);
        o.rotation.y = ry;
        root.add(o);
        return o;
      };
      let seed = 700;
      const tree = function* (x: number, z: number) {
        yield;
        const t = makePlaneTree(seed++);
        place(t.group, x, Y, z);
        addCircle(x, z, t.radius, Y + 4, 'tree', true, false);
      };
      // The rambla: two rows of plane trees with benches between them.
      for (let z = 112; z <= 172; z += 6) { yield* tree(GN_STREET.x0 + 4, z); yield* tree(496, z); }
      for (const [bx, bz, ry] of [[GN_STREET.x0 + 4, 121, -Math.PI / 2], [496, 133, Math.PI / 2], [GN_STREET.x0 + 4, 139, -Math.PI / 2], [496, 157, Math.PI / 2], [GN_STREET.x0 + 4, 163, -Math.PI / 2]] as const) {
        place(makeBench(), bx, Y, bz, ry);
        addBox({ x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' });
      }
      // Shaded café terraces, each to one side of the central walk (x 485..411 stays clear for
      // the walkers and the pedestrians' path along x 488).
      for (const [tx, tz] of [[483.6, 120], [492.4, 136], [483.6, 156]] as const) {
        place(makeTerrace(), tx, Y, tz);
        addCircle(tx, tz, 0.15, Y + 2.4, 'umbrella', true, false);
        addCircle(tx - 0.8, tz - 0.8, 0.45, Y + 0.8, 'table', false, false);
        addCircle(tx + 0.8, tz + 0.8, 0.45, Y + 0.8, 'table', false, false);
        for (const chair of terraceChairs(tx, tz, Y)) addBox(chair);
      }
      for (const [px, pz] of [[GN_STREET.x0 + 2.2, 110.5], [497.8, 110.5], [GN_SQUARE.x0 + 6, 179], [501, 179]] as const) {
        place(makePlanterPot(0xe5487a), px, Y, pz);
        addBox({ x0: px - 0.6, x1: px + 0.6, z0: pz - 0.6, z1: pz + 0.6, top: Y + 0.9, kind: 'planter' });
      }
      // The gaps between the trees in both rows: more benches, bins, bike racks and planters,
      // all inside the tree lines so the central walk and the shopfront pavements stay open.
      const W = GN_STREET.x0 + 4, E = 496;
      const rackM = M(0x46637e, 0.4, 0.6);
      const bench = (x: number, z: number, ry: number) => {
        place(makeBench(), x, Y, z, ry);
        addBox({ x0: x - 0.35, x1: x + 0.35, z0: z - 0.95, z1: z + 0.95, top: Y + 0.5, kind: 'bench' });
      };
      const bin = (x: number, z: number) => {
        place(makeBin(), x, Y, z);
        addCircle(x, z, 0.26, Y + 0.95, 'bin', true, false);
      };
      const planter = (x: number, z: number, col: number) => {
        place(makePlanterPot(col), x, Y, z);
        addCircle(x, z, 0.5, Y + 0.8, 'planter', true, false);
      };
      const bikes = function* (x: number, z: number, cols: number[]) {
        for (let k = 0; k < 4; k++) {
          const hz = z - 1.2 + k * 0.8;
          const hoop = box(0.6, 0.05, 0.05, rackM);
          hoop.position.set(x, Y + 0.78, hz);
          root.add(hoop);
          for (const dx of [-0.28, 0.28]) {
            const leg = box(0.05, 0.78, 0.05, rackM);
            leg.position.set(x + dx, Y + 0.39, hz);
            root.add(leg);
          }
        }
        addBox({ x0: x - 0.9, x1: x + 0.9, z0: z - 1.3, z1: z + 1.3, top: Y + 0.85, kind: 'rail' });
        for (const [k, c] of cols.entries()) { yield; place(makeParkedBike(c), x, Y, z - 1.2 + k * 1.6); }
      };
      bench(W, 145, -Math.PI / 2);
      bench(E, 121, Math.PI / 2);
      bench(E, 139, Math.PI / 2);
      bin(W, 115.6);
      bin(E, 144.4);
      bin(W, 128.4);
      bin(E, 162.4);
      planter(W, 157, 0xe5487a);
      planter(E, 164.4, 0xffc93c);
      planter(W, 169, 0x1fc9b7);
      bench(E, 169, Math.PI / 2);
      planter(W, 126.4, 0xffc93c);
      planter(E, 115, 0xe5487a);
      planter(E, 146.4, 0x1fc9b7);
      yield* bikes(W, 133, [0x3d73c7, 0x8bcb3c]);
      yield* bikes(E, 127, [0xe5302a]);
      place(makeFountain(), 496, Y, 179.5, Math.PI / 2);
      addCircle(496, 179.5, 0.25, Y + 1.1, 'fountain', true, false);
      yield;

      // The square: trees around its sides, benches, a newsstand and a café's tables.
      const S = GN_SQUARE;
      for (let z = S.z0 + 5; z <= S.z1 - 4; z += 7) { yield* tree(S.x0 + 2.5, z); if (z === S.z0 + 5) yield* tree(504.6, 182); if (z === S.z0 + 19) yield* tree(504.6, 196); }
      for (const [bx, bz, ry] of [[S.x0 + 6, 188, -Math.PI / 2], [S.x0 + 6, 200, -Math.PI / 2], [492.4, 188, -Math.PI / 2], [492.4, 201, -Math.PI / 2]] as const) {
        place(makeBench(), bx, Y, bz, ry);
        addBox({ x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' });
      }
      yield;
      place(makeKiosk(0x1fc9b7), 472, Y, 210.5, Math.PI);
      addBox({ x0: 470.4, x1: 473.6, z0: 209.3, z1: 211.7, top: Y + 3, kind: 'kiosk' });
      const cafe = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.5, 0.06),
        new THREE.MeshStandardMaterial({ map: signTexture('Cafeteria Rambla', 'Esmorzars', '#b5700a', { aspect: 2.6 / 0.5 }), roughness: 0.6 }),
      );
      yield;
      place(makeKiosk(0xb5700a), 498.5, Y, 210.5, Math.PI);
      addBox({ x0: 496.9, x1: 500.1, z0: 209.3, z1: 211.7, top: Y + 3, kind: 'kiosk' });
      place(cafe, 498.5, Y + 3.3, 209.25);
      for (const tx of [495.8, 501.6]) {
        const chairRy = tx * 0.7;
        place(makeCafeSet(0xb5700a), tx, Y, 207.4, chairRy);
        addCircle(tx, 207.4, 0.5, Y + 0.8, 'table', false, false);
        for (const [cx, cz] of cafeChairs(tx, 207.4, chairRy)) addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false);
      }
      yield;

      yield* layLawns({ Y, root, lawn: lawnMat(), ground: env.ground, place, addBox, addCircle }, [
        { r: [473, 482, 184, 194], trees: [[475.4, 189], [479.6, 189]] },
        { r: [494, 503, 184, 194], trees: [[496.4, 189], [500.6, 189]] },
        { r: [473, 482, 198, 205], trees: [[477.5, 201.5]] },
        { r: [494, 503, 198, 204.6], trees: [[498.5, 201.3]] },
      ], 30);

      for (const [x, z] of GORG_NORD.lamps) {
        const lamp = makeLanternPost();
        lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = env.lampGlass; });
        place(lamp.group, x, Y, z);
        addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
        addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
      }
      yield;
      buildGorgNordCivicExtras(root, { groundY: Y, addCircle });
      // Carrer d'Antoni Bori, down from the avenue and on past Sant Adrià (avenueGeom.ts).
      layStreet(root, Y, streetWorld(ARM_LINES.sea), (x, z) => z <= GN_SQUARE.z1 + 0.5 && x <= 560);
    },
  });
}

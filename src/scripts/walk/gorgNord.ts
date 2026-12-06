/*
  Rambla del Gorg (district `gorgnord`, roadmap Phase C): the band north of Canal i Galeria that
  Ronda i Parc freed when it moved inland. A tree-lined rambla runs from the gap in Gorg's north
  fence up to the Gorg metro square, on the same inland line as the other stations, and on to
  Ronda i Parc. Blocks and paving come from the layout data (blocksDistrict.ts); this adds the
  trees, benches, kiosk, café tables and lamps. Walkable shapes: gorgNordGeom.ts.
*/
import * as THREE from 'three';
import { M, box, makeBench, makeCafeSet, makeFountain, makeKiosk, makePlaneTree } from './models';
import { makeLanternPost, makeTerrace } from './props';
import { signTexture } from './textures';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import type { District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import { GN_SQUARE, GN_STREET } from './gorgNordGeom';

export { GN_LINK, GN_SQUARE, GN_STREET, clampGorgNord, inGorgNord } from './gorgNordGeom';

const ID = 'gorgnord';

/** Shared positions in world coordinates. */
export const GORG_NORD = {
  id: ID,
  lamps: [
    [GN_STREET.x0 + 0.6, 116], [GN_STREET.x1 - 0.6, 132], [GN_STREET.x0 + 0.6, 148],
    [GN_SQUARE.x0 + 1, GN_SQUARE.z0 + 1], [GN_SQUARE.x1 - 1, GN_SQUARE.z0 + 1], [GN_SQUARE.x0 + 1, GN_SQUARE.z1 - 1], [GN_SQUARE.x1 - 1, GN_SQUARE.z1 - 1],
  ] as [number, number][],
  pedPaths: [
    [[308, 108], [308, 150], [296, 160], [296, 182], [320, 182], [320, 160], [308, 150], [308, 108]],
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
      const tree = (x: number, z: number) => {
        const t = makePlaneTree(seed++);
        place(t.group, x, Y, z);
        addCircle(x, z, t.radius, Y + 4, 'tree', true, false);
      };
      // The rambla: two rows of plane trees with benches between them.
      for (let z = 112; z <= 148; z += 6) { tree(GN_STREET.x0 + 4, z); tree(GN_STREET.x1 - 4, z); }
      for (const [bx, bz, ry] of [[GN_STREET.x0 + 4, 121, -Math.PI / 2], [GN_STREET.x1 - 4, 133, Math.PI / 2], [GN_STREET.x0 + 4, 139, -Math.PI / 2]] as const) {
        place(makeBench(), bx, Y, bz, ry);
        addBox({ x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' });
      }
      // Shaded café terraces along the rambla promenade & terracotta street planters.
      for (const [tx, tz] of [[308, 120], [308, 136]] as const) {
        place(makeTerrace(), tx, Y, tz);
        addCircle(tx, tz, 0.15, Y + 2.4, 'umbrella', true, false);
        addCircle(tx - 0.8, tz - 0.8, 0.45, Y + 0.8, 'table', false, false);
        addCircle(tx + 0.8, tz + 0.8, 0.45, Y + 0.8, 'table', false, false);
      }
      const potM = M(0xb86442, 0.88), shrubM = M(0x4f8440, 0.88), bloomM = M(0xe5487a, 0.7);
      for (const [px, pz] of [[GN_STREET.x0 + 2.2, 110.5], [GN_STREET.x1 - 2.2, 110.5], [GN_SQUARE.x0 + 6, 155], [GN_SQUARE.x1 - 6, 155]] as const) {
        const pot = box(1.1, 0.48, 1.1, potM);
        pot.position.set(px, Y + 0.24, pz);
        root.add(pot);
        const shrub = box(0.86, 0.42, 0.86, shrubM);
        shrub.position.set(px, Y + 0.62, pz);
        root.add(shrub);
        const fl = box(0.28, 0.16, 0.28, bloomM);
        fl.position.set(px, Y + 0.88, pz);
        root.add(fl);
        addBox({ x0: px - 0.6, x1: px + 0.6, z0: pz - 0.6, z1: pz + 0.6, top: Y + 0.9, kind: 'planter' });
      }
      place(makeFountain(), 316, Y, 155.5, Math.PI / 2);
      addCircle(316, 155.5, 0.25, Y + 1.1, 'fountain', true, false);
      yield;

      // The square: trees around its sides, benches, a newsstand and a café's tables.
      const S = GN_SQUARE;
      for (let z = S.z0 + 5; z <= S.z1 - 4; z += 7) { tree(S.x0 + 2.5, z); tree(S.x1 - 2.5, z); }
      for (const [bx, bz, ry] of [[S.x0 + 6, 164, -Math.PI / 2], [S.x0 + 6, 176, -Math.PI / 2], [S.x1 - 6, 164, Math.PI / 2], [S.x1 - 6, 176, Math.PI / 2]] as const) {
        place(makeBench(), bx, Y, bz, ry);
        addBox({ x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' });
      }
      place(makeKiosk(0x1fc9b7), 292, Y, 186.5, Math.PI);
      addBox({ x0: 290.4, x1: 293.6, z0: 185.3, z1: 187.7, top: Y + 3, kind: 'kiosk' });
      const cafe = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.5, 0.06),
        new THREE.MeshStandardMaterial({ map: signTexture('Cafeteria Rambla', 'Esmorzars', '#b5700a', { aspect: 2.6 / 0.5 }), roughness: 0.6 }),
      );
      place(makeKiosk(0xb5700a), 324, Y, 186.5, Math.PI);
      addBox({ x0: 322.4, x1: 325.6, z0: 185.3, z1: 187.7, top: Y + 3, kind: 'kiosk' });
      place(cafe, 324, Y + 3.3, 185.25);
      for (const tx of [321, 327]) {
        place(makeCafeSet(0xb5700a), tx, Y, 183.4, tx * 0.7);
        addCircle(tx, 183.4, 0.5, Y + 0.8, 'table', false, false);
      }
      yield;

      for (const [x, z] of GORG_NORD.lamps) {
        const lamp = makeLanternPost();
        lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = env.lampGlass; });
        place(lamp.group, x, Y, z);
        addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
      }
    },
  });
}

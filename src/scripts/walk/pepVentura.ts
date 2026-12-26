/*
  Pep Ventura (district id `progres`, roadmap Phase C): Carrer de la República Argentina runs
  inland from the Rambla to Plaça dels Països Catalans, the paved, tree-lined square with the
  Pep Ventura metro entrance, on the same inland line as the other stations. Blocks and street
  paving come from the layout data (blocksDistrict.ts); this adds the square's trees, benches,
  playground, kiosks and lamps. Walkable shapes: pepVenturaGeom.ts.
*/
import * as THREE from 'three';
import { makeBench, makeCafeSet, cafeChairs, makeFountain, makeKiosk, makePlaneTree } from './models';
import { makeLanternPost, makePlanterPot, makeBikeStation } from './props';
import { makePlayTower, makeSpringRider } from './yardProps';
import { lawnMat, layLawns } from './gorgPark';
import { signTexture, concreteTexture } from './textures';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import type { District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import { PV_SQUARE, PV_STREET } from './pepVenturaGeom';
import { buildPepVenturaCivicExtras } from './civicLandmarks';

export { PV_SQUARE, PV_STREET, clampPepVentura, inPepVentura } from './pepVenturaGeom';

const ID = 'progres';

let pvPlayMat: THREE.MeshStandardMaterial | undefined;
function getPvPlayMat() {
  if (!pvPlayMat) {
    const c = concreteTexture('#c4583f');
    pvPlayMat = new THREE.MeshStandardMaterial({
      map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: c.roughnessMap, roughness: 0.92,
    });
    pvPlayMat.userData.noFade = true;
  }
  return pvPlayMat;
}

/** Shared positions in world coordinates. */
export const PEP_VENTURA = {
  id: ID,
  lamps: [
    [PV_STREET.x0 + 0.5, 48], [PV_STREET.x1 - 0.5, 86], [PV_STREET.x0 + 0.5, 128],
    [PV_SQUARE.x0 + 1, PV_SQUARE.z0 + 1], [PV_SQUARE.x1 - 1, PV_SQUARE.z0 + 1], [PV_SQUARE.x0 + 1, PV_SQUARE.z1 - 1], [PV_SQUARE.x1 - 1, PV_SQUARE.z1 - 1],
  ] as [number, number][],
  pedPaths: [
    [[213, 36], [213, 150], [205, 172], [221, 172], [213, 150], [213, 36]],
  ] as [number, number][][],
};

export type PepVenturaEnv = Omit<BlocksEnv, 'extra'> & { lampGlass: THREE.MeshStandardMaterial };

export function makePepVenturaDistrict(env: PepVenturaEnv): District {
  const { grid, groundY: Y } = env;
  const addBox = (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, district: ID });
  const addCircle = (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => {
    const c: CircleCollider = { x, z, r, top, kind, canPee, canWhirl, marked: false, district: ID };
    if (canWhirl || kind === 'tree') c.obstacle = { x, z, r, kind: 'pole' };
    else if (['bench', 'kiosk'].includes(kind)) c.obstacle = { x, z, r, kind: 'furniture' };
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
      const S = PV_SQUARE;
      // Plane trees in rows along the square's sides and its far edge.
      let seed = 300;
      for (let z = S.z0 + 4; z <= S.z1 - 4; z += 6) {
        for (const x of [S.x0 + 2.5, S.x1 - 2.5]) {
          const t = makePlaneTree(seed++);
          place(t.group, x, Y, z);
          addCircle(x, z, t.radius, Y + 4, 'tree', true, false);
          yield;
        }
      }
      for (let x = S.x0 + 8; x <= S.x1 - 8; x += 7) {
        const t = makePlaneTree(seed++);
        place(t.group, x, Y, S.z1 - 2.5);
        addCircle(x, S.z1 - 2.5, t.radius, Y + 4, 'tree', true, false);
        yield;
      }
      yield;

      // Benches facing the middle of the square.
      for (const [bx, bz, ry] of [[S.x0 + 5, 166, -Math.PI / 2], [S.x0 + 5, 176, -Math.PI / 2], [S.x1 - 5, 166, Math.PI / 2], [S.x1 - 5, 176, Math.PI / 2]] as const) {
        place(makeBench(), bx, Y, bz, ry);
        addBox({ x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' });
      }
      // A newsstand and a churro stand.
      yield;
      place(makeKiosk(0x3d73c7), 205, Y, 181, Math.PI);
      addBox({ x0: 203.4, x1: 206.6, z0: 179.8, z1: 182.2, top: Y + 3, kind: 'kiosk' });
      yield;
      place(makeKiosk(0xe86a1a), 221, Y, 181, Math.PI);
      addBox({ x0: 219.4, x1: 222.6, z0: 179.8, z1: 182.2, top: Y + 3, kind: 'kiosk' });
      const churros = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.5, 0.06),
        new THREE.MeshStandardMaterial({ map: signTexture('Xurreria', 'Xocolata', '#e86a1a', { aspect: 2.4 / 0.5 }), roughness: 0.6 }),
      );
      place(churros, 221, Y + 3.3, 179.75);
      // Café tables outside the Xurreria, a drinking fountain by the playground, and avenue planters/benches.
      for (const tx of [219, 223]) {
        const chairRy = tx * 0.5;
        place(makeCafeSet(0xe86a1a), tx, Y, 177.2, chairRy);
        addCircle(tx, 177.2, 0.5, Y + 0.8, 'table', false, false);
        for (const [cx, cz] of cafeChairs(tx, 177.2, chairRy)) addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false);
      }
      place(makeFountain(), 209.5, Y, 159.5, Math.PI / 2);
      addCircle(209.5, 159.5, 0.25, Y + 1.1, 'fountain', true, false);
      for (const [bx, bz, ry] of [
        [PV_STREET.x0 + 0.65, 58, Math.PI / 2],
        [PV_STREET.x1 - 0.65, 86, -Math.PI / 2],
        [PV_STREET.x0 + 0.65, 114, Math.PI / 2],
        [PV_STREET.x1 - 0.65, 140, -Math.PI / 2],
      ] as const) {
        place(makeBench(), bx, Y, bz, ry);
        addBox({ x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' });
      }
      for (const [px, pz] of [[PV_STREET.x0 + 0.65, 44], [PV_STREET.x1 - 0.65, 72], [PV_STREET.x0 + 0.65, 100], [PV_STREET.x1 - 0.65, 128]] as const) {
        place(makePlanterPot(0xffc93c), px, Y, pz);
        addBox({ x0: px - 0.5, x1: px + 0.5, z0: pz - 0.5, z1: pz + 0.5, top: Y + 0.85, kind: 'planter' });
      }
      yield;

      // Shared bikes between the benches on the -x side, clear of the quests by the metro stairs.
      const ambigos = makeBikeStation([true, false, true, true, false]);
      place(ambigos.group, 202.7, Y, 171.2, Math.PI / 2);
      addBox({ x0: 201.9, x1: 203.7, z0: 171.2 - ambigos.half, z1: 171.2 + ambigos.half, top: Y + 1, kind: 'bike' });
      addCircle(202.7 + ambigos.totem.z, 171.2 - ambigos.totem.x, ambigos.totem.r, Y + ambigos.totem.top, 'pole', true, false);
      yield;

      // A small playground on a soft red floor: a climbing tower with a slide, and a spring rider.
      const pvPlay = env.ground(200.5, 207.5, 158.5, 164.5, Y + 0.006, getPvPlayMat(), 3);
      pvPlay.userData.baked = true;
      root.add(pvPlay);
      place(makePlayTower(0x3d73c7, 0xffb020, 0xe5487a), 203, Y, 161);
      addBox({ x0: 202.1, x1: 203.9, z0: 160.1, z1: 161.9, top: Y + 2.4, kind: 'play' });
      place(makeSpringRider(0x8bcb3c), 206.4, Y, 159.4);
      addCircle(206.4, 159.4, 0.4, Y + 0.9, 'play', false, false);
      yield;

      yield* layLawns({ Y, root, lawn: lawnMat(), ground: env.ground, place, addBox, addCircle }, [
        { r: [208.5, 217.5, 173.6, 180], trees: [[210.8, 176.8], [215.2, 176.8]] },
        { r: [218, 223.2, 157.8, 163.4], trees: [[220.6, 160.6]] },
      ], 20);

      // Lamps along the street and at the square's corners.
      for (const [x, z] of PEP_VENTURA.lamps) {
        const lamp = makeLanternPost();
        lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = env.lampGlass; });
        place(lamp.group, x, Y, z);
        addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
      }
      yield;
      buildPepVenturaCivicExtras(root, { groundY: Y, addCircle });
    },
  });
}

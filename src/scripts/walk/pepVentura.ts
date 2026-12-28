/*
  Pep Ventura (district id `progres`, roadmap Phase C): Carrer de la República Argentina runs
  inland from the Rambla to Plaça dels Països Catalans, the square with the Pep Ventura metro
  entrance at its inland end. After the ICGC aerial photo and a street
  photo: one half is bare pale concrete with a basketball hoop, red squares and flat white shelters,
  the other a garden of latticed paving with dark trees, a round hedge and a blue-floored playground.
  Off it toward Montgat, Mercat Torner stands on Carrer d'Alfons XII, and Casa Agustí and Casa Antoni
  Lleal on Plaça de Pep Ventura (pepVenturaHouses.ts). Blocks and street paving come
  from the layout data (blocksDistrict.ts). Walkable shapes: pepVenturaGeom.ts.
*/
import * as THREE from 'three';
import { M, box, cyl, shadowed, makeBench, makeCafeSet, cafeChairs, makeFountain, makeKiosk, makePlaneTree } from './models';
import { makeDatePalm, makeLanternPost, makePlanterPot, makeBikeStation } from './props';
import { makePlayTower, makeSpringRider } from './yardProps';
import { lawnMat } from './gorgPark';
import { makeShrub } from './foliage';
import { addPanes, makeHoop, type Pane } from './canalParts';
import { bakeSteps } from './bake';
import { makeCasaAgusti, makeCasaLleal, makeMercatTorner } from './pepVenturaHouses';
import { signTexture, concreteTexture, paintTexture } from './textures';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import type { District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import { PV_BED, PV_COURT, PV_GAPS, PV_GARDEN, PV_HOOP, PV_NOVA, PV_PLACA, PV_PONENT, PV_SQUARE, PV_STREET } from './pepVenturaGeom';
import { addPlanter, evenShadows } from './civicKit';
import { addWallMurals } from './murals';
import { buildPepVenturaCivicExtras } from './civicLandmarks';
import { PV_TREE_CURB_SPOTS } from './civicLandmarksGeom';
import { layRoads } from './streetRoads';

export { PV_SQUARE, PV_STREET, clampPepVentura, inPepVentura } from './pepVenturaGeom';

const ID = 'progres';

let pvPlayMat: THREE.MeshStandardMaterial | undefined;
function getPvPlayMat() {
  if (!pvPlayMat) {
    const c = concreteTexture('#5684b8');
    pvPlayMat = new THREE.MeshStandardMaterial({
      map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: c.roughnessMap, roughness: 0.92,
    });
    pvPlayMat.userData.noFade = true;
  }
  return pvPlayMat;
}

let bareMat: THREE.MeshStandardMaterial | undefined, latticeMat: THREE.MeshStandardMaterial | undefined;
/** Bare pale concrete, worn smooth. */
function bareConcrete() {
  if (!bareMat) {
    const c = concreteTexture('#d3cdc0');
    bareMat = new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap: c.roughnessMap, roughness: 0.9 });
    bareMat.userData.noFade = true;
  }
  return bareMat;
}
/** Garden paving: small red blocks and cream ones in a slanting lattice. One repeat is 2 m. */
function lattice() {
  if (!latticeMat) {
    const t = paintTexture((g, w, h) => {
      const n = 10, s = w / n, red = ['#b98578', '#b17a6d', '#c08f80'], pale = ['#d8ccba', '#d1c4b1', '#ded4c4'];
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const on = (x + y) % 5 === 0 || (x - y + n) % 5 === 0;
        g.fillStyle = (on ? pale : red)[(x * 7 + y * 3) % 3]; g.fillRect(x * s, y * s, s, h / n);
        g.strokeStyle = 'rgba(92,72,62,0.35)'; g.lineWidth = 1.5; g.strokeRect(x * s, y * s, s, h / n);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    latticeMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.93 });
    latticeMat.userData.noFade = true;
  }
  return latticeMat;
}

/** Carrer de Ponent's rows of plane trees, one on each pavement by the curb, and its lamps between those on the town's side. */
const PONENT_TREES: readonly (readonly [number, number])[] = [
  ...[40, 54, 72, 90, 98, 118, 126, 142, 162, 170, 184].map((z) => [PV_PONENT.x0 + 2.3, z] as const),
  ...[35, 56, 67, 78, 89, 100, 116, 127, 138, 147, 162, 173, 184].map((z) => [PV_PONENT.x0 + 9.9, z] as const),
];
const PONENT_LAMPS = { x: PV_PONENT.x0 + 2.4 } as const;
/** Shared positions in world coordinates. */
export const PEP_VENTURA = {
  id: ID,
  lamps: [
    [PV_STREET.x0 + 0.5, 48], [PV_STREET.x1 - 0.5, 86], [PV_STREET.x0 + 0.5, 128],
    [PV_SQUARE.x0 + 1, PV_SQUARE.z0 + 7], [PV_SQUARE.x1 - 1, PV_SQUARE.z0 + 1], [PV_SQUARE.x0 + 3, PV_SQUARE.z1 - 1], [PV_SQUARE.x1 - 1, PV_SQUARE.z1 - 1],
    [PONENT_LAMPS.x, 48], [PONENT_LAMPS.x, 84], [PONENT_LAMPS.x, 130], [PONENT_LAMPS.x, 176],
    [PV_NOVA.x0 + 3, PV_NOVA.z1 - 0.8], [PV_PLACA.x0 + 9, PV_PLACA.z1 - 0.8],
  ] as [number, number][],
  pedPaths: [
    [[310.3, 36], [310.3, 152], [282, 157.4], [310.3, 152], [309.4, 176], [309.4, 188.5], [280, 190], [309.4, 188.5], [309.4, 176], [310.3, 150], [310.3, 36]],
    [[342.6, 104.8], [318, 104.8], [310.3, 109], [310.3, 122], [310.3, 109], [318, 104.8], [342.6, 104.8]],
    [[342.5, 36], [342.5, 58], [342.5, 100], [342.5, 148], [342.5, 214], [342.5, 148], [342.5, 100], [342.5, 58], [342.5, 36]],
    [[352.4, 40], [352.4, 98], [352.4, 150], [352.4, 214], [352.4, 150], [352.4, 98], [352.4, 40]],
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
    *extra(root, _builder, inst) {
      const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
        o.position.set(x, y, z);
        o.rotation.y = ry;
        root.add(o);
        return o;
      };
      const S = PV_SQUARE;
      // ---- The two floors: bare concrete toward the metro, latticed paving in the garden ----
      const C = PV_COURT, G = PV_GARDEN;
      root.add(env.ground(C.x0, C.x1, C.z0, C.z1, Y + 0.012, bareConcrete(), 4));
      root.add(env.ground(G.x0, G.x1, G.z0, G.z1, Y + 0.012, lattice(), 2));
      for (const p of PV_GAPS) root.add(env.ground(p.x0, p.x1 + 0.2, p.z0, p.z1, Y + 0.002, env.mats.panot, env.mats.panotTile));
      const flat = (x: number, z: number, w: number, d: number, m: THREE.Material, y = 0.02) => { const b = box(w, 0.01, d, m); b.receiveShadow = true; b.castShadow = false; return place(b, x, Y + y, z); };
      const line = M(0xeeeade, 0.9), red = M(0xbf6a5c, 0.92), stone = M(0xcfc8ba, 0.9);
      flat(G.x0, (G.z0 + G.z1) / 2, 0.22, G.z1 - G.z0, stone);
      // Half a basketball court, painted long ago, and two red squares for games.
      const H = PV_HOOP;
      flat(H.x, H.z - 9, 8, 0.07, line); for (const k of [-1, 1]) { flat(H.x + k * 4, H.z - 4.6, 0.07, 8.8, line); flat(H.x + k * 1.6, H.z - 2.6, 0.07, 4.8, line); }
      flat(H.x, H.z - 5, 3.2, 0.07, line); flat(H.x, H.z - 0.2, 8, 0.07, line);
      const arc = new THREE.Mesh(new THREE.RingGeometry(1.57, 1.64, 28, 1, 0, Math.PI).rotateX(-Math.PI / 2), line);
      place(arc, H.x, Y + 0.026, H.z - 5);
      place(makeHoop(), H.x, Y, H.z, Math.PI / 2);
      addCircle(H.x, H.z, 0.25, Y + 3.5, 'hoop', true, true);
      for (const [x, z] of [[305.4, 167.6], [307.2, 169.4]]) flat(x, z, 1.3, 1.3, red);
      yield;
      // Plane trees round the garden, and along Carrer de Ponent.
      let seed = 300;
      for (const [x, z] of [...PV_TREE_CURB_SPOTS, ...PONENT_TREES]) {
        const t = makePlaneTree(seed++);
        place(t.group, x, Y, z);
        addCircle(x, z, t.radius, Y + 4, 'tree', true, false);
        yield;
      }

      // Benches facing the middle of the square.
      for (const [bx, bz, ry] of [[S.x0 + 2.2, 167.4, -Math.PI / 2], [S.x0 + 2.2, 177, -Math.PI / 2], [S.x1 - 5, 166, Math.PI / 2], [S.x1 - 5, 176, Math.PI / 2]] as const) {
        place(makeBench(), bx, Y, bz, ry);
        addBox({ x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' });
      }
      // A newsstand and a churro stand.
      yield;
      place(makeKiosk(0x3d73c7), 315.9, Y, 183.4, Math.PI);
      addBox({ x0: 314.3, x1: 317.5, z0: 182.2, z1: 184.6, top: Y + 3, kind: 'kiosk' });
      yield;
      place(makeKiosk(0xe86a1a), 325.6, Y, 158.2);
      addBox({ x0: 324, x1: 327.2, z0: 157, z1: 159.4, top: Y + 3, kind: 'kiosk' });
      const churros = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.5, 0.06),
        new THREE.MeshStandardMaterial({ map: signTexture('Xurreria', 'Xocolata', '#e86a1a', { aspect: 2.4 / 0.5 }), roughness: 0.6 }),
      );
      place(churros, 325.6, Y + 3.3, 159.45);
      // Café tables outside the churro stand, a drinking fountain by the playground, and avenue planters/benches.
      for (const [tx, tz] of [[322.4, 161.4], [326, 162.6]]) {
        const chairRy = tx * 0.5;
        place(makeCafeSet(0xe86a1a), tx, Y, tz, chairRy);
        addCircle(tx, tz, 0.5, Y + 0.8, 'table', false, false);
        for (const [cx, cz] of cafeChairs(tx, tz, chairRy)) addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false);
      }
      place(makeFountain(), 309.5, Y, 159.5, Math.PI / 2);
      addCircle(309.5, 159.5, 0.25, Y + 1.1, 'fountain', true, false);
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
      place(ambigos.group, 299.6, Y, 172.2, Math.PI / 2);
      addBox({ x0: 298.8, x1: 300.6, z0: 172.2 - ambigos.half, z1: 172.2 + ambigos.half, top: Y + 1, kind: 'bike' });
      addCircle(299.6 + ambigos.totem.z, 172.2 - ambigos.totem.x, ambigos.totem.r, Y + ambigos.totem.top, 'pole', true, false);
      yield;

      // A small playground on a soft blue floor: a climbing tower with a slide, and a spring rider.
      const pvPlay = env.ground(300.5, 307.5, 158.5, 164.5, Y + 0.006, getPvPlayMat(), 3);
      pvPlay.userData.baked = true;
      root.add(pvPlay);
      place(makePlayTower(0x3d73c7, 0xffb020, 0xe5487a), 303, Y, 161);
      addBox({ x0: 302.1, x1: 303.9, z0: 160.1, z1: 161.9, top: Y + 2.4, kind: 'play' });
      place(makeSpringRider(0x8bcb3c), 306.4, Y, 159.4);
      addCircle(306.4, 159.4, 0.4, Y + 0.9, 'play', false, false);
      yield;

      // A round bed: a clipped hedge inside a low stone ring, with two palms and massed shrubs.
      const B = PV_BED, ringM = M(0xcfc6b4, 0.9);
      place(shadowed(cyl(B.r, B.r + 0.06, 0.4, ringM, 32), true, true), B.x, Y + 0.2, B.z);
      const lawn = new THREE.Mesh(new THREE.CircleGeometry(B.r - 0.25, 32).rotateX(-Math.PI / 2), lawnMat()); lawn.receiveShadow = true;
      place(lawn, B.x, Y + 0.405, B.z);
      for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2; place(makeShrub(i * 3 + 4, 0.86, 0.62), B.x + Math.cos(a) * (B.r - 0.75), Y + 0.9, B.z + Math.sin(a) * (B.r - 0.75), i * 2.1); }
      addCircle(B.x, B.z, B.r + 0.05, Y + 1.4, 'planter', true, false);
      yield;
      for (const [i, [dx, dz, h]] of ([[-0.9, 0.3, 8.6], [1.0, -0.4, 7.4]] as const).entries()) { place(makeDatePalm(140 + i, h).group, B.x + dx, Y + 0.38, B.z + dz, i * 2.4); yield; }

      // ---- Mercat Torner, Casa Agustí and Casa Antoni Lleal, on the blocks marked `landmark` ----
      const set = function* (o: { group: THREE.Group; panes?: Pane[] }, x: number, z: number, inland: boolean) {
        // Each merged on its own: they stand across the district's chunk lines.
        yield* bakeSteps(o.group, 0, false);
        // `inland`: facing the hills (+z) rather than the sea.
        place(o.group, x, Y, z, inland ? Math.PI : 0);
        if (o.panes) addPanes(inst, inland ? o.panes.map((p) => ({ ...p, x: -p.x, z: -p.z, ry: p.ry + Math.PI })) : o.panes, x, Y, z, env.mats.litWindow, env.mats.darkWindow);
        yield;
      };
      yield* layRoads(root, { groundY: Y, ground: env.ground, addBox }, { x0: 276, x1: 352, z0: 34, z1: 196 });
      yield* set(yield* makeMercatTorner(24, 24), 289, PV_NOVA.z0, true);
      yield* set(yield* makeCasaAgusti(22, 10, env.mats.iron), 287, PV_PLACA.z0, true);
      yield* set(yield* makeCasaLleal(11, 10, env.mats.iron), 283.5, PV_PLACA.z1, false);
      const torner = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 0.08), new THREE.MeshStandardMaterial({ map: signTexture('Mercat Torner', 'Plaça Nova', '#3f9a86', { aspect: 6.4 }), roughness: 0.7 }));
      place(torner, 289, Y + 2.98, PV_NOVA.z0 + 0.9);
      // Casa Lleal's yard wall, up to the next street's houses.
      _builder.addBox(276, Y, 197, 278, Y + 2.3, 197.3, 0xcfc4a8);
      yield;

      // Benches facing the market and the houses, and planters: one where Alfons XII comes
      // in from El Progrés, and two that narrow Carrer de la República Argentina before the avenue.
      for (const [bx, bz, ry] of [[286, 159.4, 0], [292, 159.4, 0], [293.5, 194.9, 0], [301.6, 194.9, 0]] as const) {
        place(makeBench(), bx, Y, bz, ry);
        addBox({ x0: bx - 0.95, x1: bx + 0.95, z0: bz - 0.35, z1: bz + 0.35, top: Y + 0.5, kind: 'bench' });
      }
      const ends = new THREE.Group(), kit = { groundY: Y, addBox, addCircle };
      addPlanter(ends, 277.6, 159.4, 3.4, 1, kit, true, 21);
      for (const [i, x] of [310.1, 315.9].entries()) addPlanter(ends, x, 195.4, 2.1, 1, kit, false, 41 + i * 5);
      evenShadows(ends);
      place(ends, 0, Y, 0);

      // Lamps along the street and at the square's corners.
      for (const [x, z] of PEP_VENTURA.lamps) {
        const lamp = makeLanternPost();
        lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = env.lampGlass; });
        place(lamp.group, x, Y, z);
        addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
        addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
      }
      yield;
      addWallMurals(root, ID);
      buildPepVenturaCivicExtras(root, { groundY: Y, addCircle });
    },
  });
}

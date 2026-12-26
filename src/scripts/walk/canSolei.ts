/*
  Roadmap Phase D, the Montgat side: behind Sant Pau i Prim, Carrer de Sant Pau runs on north to
  Avinguda del President Companys, and across it lies Parc de Can Solei i Ca l'Arnús (district
  `cansolei`): lawns and earth paths under avenues of plane trees, the lake with its castle and
  footbridge, the Torre Arnús, the old Can Solei farmhouse on a sandy square, benches and a
  playground. The C-31 runs behind it (c31.ts). Public place names are real (AGENTS.md rule 6).
  Layout and walkable shapes: canSoleiGeom.ts. The lake and the smaller landmarks:
  canSoleiLandmarks.ts. The two houses: landmarkHouses.ts.
*/
import * as THREE from 'three';
import { M, box, makeBench, makeFountain, makePlaneTree } from './models';
import { addPanes, type Pane } from './canalParts';
import { makeCanSolei, makeTorreArnus } from './landmarkHouses';
import { makeFlowerBed, makePlayTower, makeSpringRider, makeSwings } from './yardProps';
import { makeLanternPost } from './props';
import { hillFloor } from './hill';
import { signTexture, asphaltTextures, grassTextures, concreteTexture } from './textures';
import { grassTufts } from './foliage';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import type { District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import { addCurbFrame, addPaths, evenShadows, onRects, type LandmarkCtx } from './civicKit';
import { buildCsBandstand, buildCsBridge, buildCsCastle, buildCsClockTower, buildCsGrotto, buildCsHillWall, buildCsLake, buildCsSquare, buildCsWaterTower, lakeLawn, makeParkPalm } from './canSoleiLandmarks';
import {
  CS_AVENUE, CS_BANDSTAND, CS_BENCHES, CS_FLOWER_BEDS, CS_LAMPS, CS_MASIA, CS_PALMS, CS_PARK, CS_PATHS, CS_PLANES, CS_PLAYGROUND,
  CS_SQUARE, CS_TABLES, CS_TORRE, csLakeSpan,
} from './canSoleiGeom';

export { CS_AVENUE, CS_PARK, CS_PASSAGE, clampCanSolei, clampSantPau, inCanSolei } from './canSoleiGeom';

const ID = 'cansolei';

let csAsphaltMat: THREE.MeshStandardMaterial | undefined;
function getAsphaltMat() {
  if (!csAsphaltMat) {
    const a = asphaltTextures();
    csAsphaltMat = new THREE.MeshStandardMaterial({
      map: a.map, normalMap: a.normalMap, normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: a.roughnessMap, roughness: 0.92,
    });
    csAsphaltMat.userData.noFade = true;
  }
  return csAsphaltMat;
}
let csLawnMat: THREE.MeshStandardMaterial | undefined;
function getLawnMat() {
  if (!csLawnMat) {
    const g = grassTextures('#6f9154');
    csLawnMat = new THREE.MeshStandardMaterial({
      map: g.map, normalMap: g.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.95,
    });
    csLawnMat.userData.noFade = true;
  }
  return csLawnMat;
}
let csPlayMat: THREE.MeshStandardMaterial | undefined;
function getPlayMat() {
  if (!csPlayMat) {
    const c = concreteTexture('#c4583f');
    csPlayMat = new THREE.MeshStandardMaterial({
      map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: c.roughnessMap, roughness: 0.92,
    });
    csPlayMat.userData.noFade = true;
  }
  return csPlayMat;
}

export const CAN_SOLEI = {
  id: ID,
  pedPaths: [
    [[-122, 176], [-122, 228], [-200, 228], [-200, 214], [-122, 214], [-122, 176]],
    [[-200, 187.5], [-133, 187.5], [-133, 214], [-200, 214], [-200, 187.5]],
  ] as [number, number][][],
};

export type CanSoleiEnv = Omit<BlocksEnv, 'extra'> & { lampGlass: THREE.MeshStandardMaterial; water: THREE.Material };

export function makeCanSoleiDistrict(env: CanSoleiEnv): District {
  const { grid, groundY: Y } = env;
  const addBox = (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, district: ID });
  const addCircle = (x: number, z: number, r: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => {
    const c: CircleCollider = { x, z, r, top, kind, canPee, canWhirl, marked: false, district: ID };
    if (canWhirl || kind === 'tree' || kind === 'palm') c.obstacle = { x, z, r, kind: 'pole' };
    else if (['bench'].includes(kind)) c.obstacle = { x, z, r, kind: 'furniture' };
    grid.addCircle(c);
  };

  return makeBlocksDistrict({
    ...env,
    bakeZ: CS_PARK.z0,
    *extra(root) {
      const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
        o.position.set(x, y, z);
        o.rotation.y = ry;
        root.add(o);
        return o;
      };
      const P = CS_PARK, A = CS_AVENUE;
      // Avinguda del President Companys: a road between two sidewalks, with a zebra crossing on
      // the line of Carrer de Sant Pau.
      const road = env.ground(A.x0, A.x1, A.z0 + 2, A.z1 - 2, Y + 0.004, getAsphaltMat(), 6);
      road.userData.baked = true;
      root.add(road);
      const lineM = M(0xe8e2d4, 0.8);
      const mid = box(A.x1 - A.x0 - 2, 0.01, 0.14, lineM);
      mid.position.set((A.x0 + A.x1) / 2, Y + 0.012, (A.z0 + A.z1) / 2);
      root.add(mid);
      for (let i = 0; i < 6; i++) {
        const stripe = box(0.6, 0.012, A.z1 - A.z0 - 4.4, lineM);
        stripe.position.set(-125 + i * 1.2, Y + 0.014, (A.z0 + A.z1) / 2);
        root.add(stripe);
      }
      // The park: lawns over the whole of it (on to the hill's edge), and the paths.
      yield;
      const lawn = getLawnMat();
      yield;
      const ctx: LandmarkCtx = { groundY: Y, addCircle, addBox };
      const g = new THREE.Group();
      g.position.y = Y;
      root.add(g);
      const sheet = lakeLawn(P.x0 - 0.5, -104, P.z0, P.z1, 0.001, lawn, 4);
      sheet.userData.baked = true;
      g.add(sheet);
      yield;
      const sandy = [...CS_PATHS, CS_SQUARE];
      addPaths(g, env.ground, sandy);
      // Tufts of longer grass over the lawn, kept off the paths, the houses and the lake.
      const bare = [...sandy, CS_PLAYGROUND, CS_TORRE, CS_MASIA];
      root.add(grassTufts(41, [[P.x0 - 0.5, -104, P.z0, P.z1]], () => Y, 1.7, (x, z) => {
        const s = csLakeSpan(z);
        return onRects(bare, x, z, 0.6) || (!!s && x > s[0] - 1 && x < s[1] + 1) || Math.hypot(x - CS_BANDSTAND.x, z - CS_BANDSTAND.z) < CS_BANDSTAND.r + 0.3;
      }));
      yield;
      yield* buildCsLake(g, ctx, env.water);
      yield;
      buildCsBridge(g, ctx);
      yield;
      const panes: Pane[] = [];
      buildCsCastle(g, ctx, panes);
      yield;
      yield* buildCsGrotto(g, ctx);
      buildCsClockTower(g, ctx, panes);
      yield;
      buildCsBandstand(g, ctx);
      buildCsSquare(g, ctx);
      buildCsWaterTower(g, ctx);
      buildCsHillWall(g, ctx, P.x1, (z) => hillFloor(P.x1 + 0.1, z) - Y);
      yield;

      // Ca l'Arnús: the banker's house, looking toward the sea.
      const V = CS_TORRE;
      const inst = env.newInstancer();
      const windows = (h: { group: THREE.Group; panes: Pane[] }, x: number, z: number) => {
        place(h.group, x, Y, z);
        addPanes(inst, h.panes, x, Y, z, env.mats.litWindow, env.mats.darkWindow);
      };
      addPanes(inst, panes, 0, Y, 0, env.mats.litWindow, env.mats.darkWindow);
      windows(makeTorreArnus(V.x1 - V.x0, V.z1 - V.z0), (V.x0 + V.x1) / 2, (V.z0 + V.z1) / 2);
      yield;
      const vSign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.6, 0.08), new THREE.MeshStandardMaterial({ map: signTexture("Ca l'Arnús", 'Parc', '#5f8a46', { aspect: 3.6 / 0.6 }), roughness: 0.6 }));
      place(vSign, -192.6, Y + 0.72, 224.4, Math.PI);
      addBox({ x0: V.x0, x1: V.x1, z0: V.z0, z1: V.z1, top: Y + 8, kind: 'building' });

      yield;
      // Can Solei: the house with two floors of arches looking onto the plane-tree avenue.
      const F = CS_MASIA;
      windows(makeCanSolei(F.x1 - F.x0, F.z1 - F.z0), (F.x0 + F.x1) / 2, (F.z0 + F.z1) / 2);
      inst.build(() => root);
      addBox({ x0: F.x0, x1: F.x1, z0: F.z0, z1: F.z1, top: Y + 7, kind: 'building' });
      yield;

      // The two avenues of plane trees, and palms round the lake and the Torre Arnús.
      let seed = 1100;
      for (const [x, z] of CS_PLANES) {
        const t = makePlaneTree(seed++);
        place(t.group, x, Y, z);
        addCircle(x, z, t.radius, Y + 4, 'tree', true, false);
        yield;
      }
      for (const [x, z] of CS_PALMS) {
        place(makeParkPalm(seed++, 8), x, Y, z);
        addCircle(x, z, 0.3, Y + 4, 'palm', true, false);
      }
      yield;
      for (const [bx, bz, ry] of CS_BENCHES) {
        place(makeBench(), bx, Y, bz, ry);
        const alongZ = Math.abs(Math.sin(ry)) > 0.5;
        addBox(alongZ ? { x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' } : { x0: bx - 0.95, x1: bx + 0.95, z0: bz - 0.35, z1: bz + 0.35, top: Y + 0.5, kind: 'bench' });
      }
      // The playground, on the Montgat side of Can Solei.
      yield;
      const K = CS_PLAYGROUND, kx = K.x0, kz = K.z0;
      const csPlay = env.ground(K.x0, K.x1, K.z0, K.z1, Y + 0.03, getPlayMat(), 3);
      csPlay.userData.baked = true;
      root.add(csPlay);
      addCurbFrame(g, K);
      place(makePlayTower(0x2f6f9e, 0x8bcb3c, 0xffb020), kx + 3.5, Y, kz + 3.5);
      addBox({ x0: kx + 2.65, x1: kx + 4.35, z0: kz + 2.65, z1: kz + 4.35, top: Y + 2.6, kind: 'play' });
      addBox({ x0: kx + 4.35, x1: kx + 6.8, z0: kz + 3.15, z1: kz + 3.85, top: Y + 0.7, kind: 'play' });
      place(makeSwings(), kx + 5, Y, kz + 8);
      for (const x of [kx + 2.4, kx + 7.6]) addBox({ x0: x - 0.12, x1: x + 0.12, z0: kz + 7.1, z1: kz + 8.9, top: Y + 2.4, kind: 'frame' });
      place(makeSpringRider(0xe5487a), kx + 8, Y, kz + 6);
      addCircle(kx + 8, kz + 6, 0.42, Y + 1, 'rider', false, false);
      // Park picnic tables, stone-bordered wildflower beds, and a drinking fountain near the playground.
      const timberM = M(0x98724e, 0.85);
      const legM = M(0x4b4640, 0.7, 0.3);
      for (const [tx, tz] of CS_TABLES) {
        const top = box(2.0, 0.08, 0.86, timberM);
        top.position.set(tx, Y + 0.74, tz);
        top.castShadow = true;
        root.add(top);
        for (const dz of [-0.66, 0.66]) {
          const seat = box(2.0, 0.06, 0.28, timberM);
          seat.position.set(tx, Y + 0.44, tz + dz);
          seat.castShadow = true;
          root.add(seat);
        }
        for (const dx of [-0.72, 0.72]) {
          const leg = box(0.1, 0.72, 1.45, legM);
          leg.position.set(tx + dx, Y + 0.36, tz);
          root.add(leg);
        }
        addBox({ x0: tx - 1.05, x1: tx + 1.05, z0: tz - 0.85, z1: tz + 0.85, top: Y + 0.8, kind: 'table' });
      }
      for (const [i, [fx, fz]] of CS_FLOWER_BEDS.entries()) {
        place(makeFlowerBed(3.6, 1.8, i + 1), fx, Y, fz);
        addBox({ x0: fx - 1.85, x1: fx + 1.85, z0: fz - 0.95, z1: fz + 0.95, top: Y + 0.55, kind: 'planter' });
      }
      place(makeFountain(), -178.6, Y, 190.4, Math.PI / 2);
      addCircle(-178.6, 190.4, 0.25, Y + 1.1, 'fountain', true, false);
      // Park waste bins, low timber path bollards, and a bike rack by the avenue entrance.
      const binM = M(0x3f4c45, 0.8);
      const postM = M(0x7c5a3c, 0.88);
      for (const [wx, wz] of [[-128.2, 192.4], [-136.6, 225.8], [-195, 210.2], [-205.6, 207.6]] as const) {
        const bin = box(0.42, 0.82, 0.42, binM);
        bin.position.set(wx, Y + 0.41, wz);
        root.add(bin);
      }
      for (const [px, pz] of [[-128.2, 185.6], [-116.4, 210.4], [-205, 210.4], [-195.2, 220]] as const) {
        const post = box(0.16, 0.72, 0.16, postM);
        post.position.set(px, Y + 0.36, pz);
        root.add(post);
      }
      for (let i = 0; i < 4; i++) {
        const rx = -126.5 + i * 0.65;
        const rack = box(0.06, 0.68, 0.46, legM);
        rack.position.set(rx, Y + 0.34, P.z0 + 1.1);
        root.add(rack);
      }
      yield;

      // Lamps, (the blocks beyond the map's Montgat edge are in townEdges.ts).
      for (const [x, z] of CS_LAMPS) {
        const lamp = makeLanternPost();
        lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = env.lampGlass; });
        place(lamp.group, x, Y, z);
        addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
        addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
      }
      evenShadows(root);
    },
  });
}

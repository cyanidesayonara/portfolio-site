/*
  Roadmap Phase D, the Montgat side: behind Sant Pau i Prim, Carrer de Sant Pau runs on north to
  Avinguda del President Companys, and across it lies Parc de Can Solei i Ca l'Arnús (district
  `cansolei`): lawns and paths, a pond, the Ca l'Arnús villa and the old Can Solei farmhouse,
  plane trees and palms, benches and a playground. The C-31 runs behind it (c31.ts). Public place
  names are real (AGENTS.md rule 6). Walkable shapes: canSoleiGeom.ts.
*/
import * as THREE from 'three';
import { M, box, cyl, makeBench, makeFountain, makePalm, makePlaneTree } from './models';
import { makeLanternPost } from './props';
import { signTexture, asphaltTextures, grassTextures, concreteTexture } from './textures';
import { grassTufts } from './foliage';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import type { District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import { CS_AVENUE, CS_PARK, CS_POND } from './canSoleiGeom';

export { CS_AVENUE, CS_PARK, CS_POND, CS_PASSAGE, clampCanSolei, inCanSolei, inSantPauPassage } from './canSoleiGeom';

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
let csPathMat: THREE.MeshStandardMaterial | undefined;
function getPathMat() {
  if (!csPathMat) {
    const c = concreteTexture('#d8cdb2');
    csPathMat = new THREE.MeshStandardMaterial({
      map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: c.roughnessMap, roughness: 0.94,
    });
    csPathMat.userData.noFade = true;
  }
  return csPathMat;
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
  villa: { x0: -170, x1: -152, z0: 228, z1: 244 },
  masia: { x0: -214, x1: -196, z0: 232, z1: 246 },
  pedPaths: [
    [[-122, 176], [-122, 248], [-200, 214], [-122, 214], [-122, 176]],
    [[-200, 186], [-130, 186], [-130, 248], [-200, 248], [-200, 186]],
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
      const lawn = getLawnMat(), path = getPathMat();
      // The lawn leaves the pond open (its water sits a little below the grass).
      const W0 = CS_POND;
      const lawnRects = [[P.x0 - 0.5, -104, P.z0, W0.z0], [P.x0 - 0.5, -104, W0.z1, P.z1], [P.x0 - 0.5, W0.x0, W0.z0, W0.z1], [W0.x1, -104, W0.z0, W0.z1]] as const;
      for (const [x0, x1, z0, z1] of lawnRects) {
        const m = env.ground(x0, x1, z0, z1, Y + 0.001, lawn, 4);
        m.userData.baked = true;
        root.add(m);
      }
      const pathRects = [[-126, -118, P.z0, P.z1 - 4], [-224, -114, 211, 217], [-204, -196, P.z0 + 2, 230], [-204, -126, 184, 188], [-160, -156, 217, 228]] as const;
      // Tufts of longer grass over the lawns, kept off the paths and back from the pond's edge.
      root.add(grassTufts(41, lawnRects, () => Y, 0.9, (x, z) =>
        pathRects.some(([a, b, c, d]) => x > a - 0.6 && x < b + 0.6 && z > c - 0.6 && z < d + 0.6)
        || (x > W0.x0 - 1 && x < W0.x1 + 1 && z > W0.z0 - 1 && z < W0.z1 + 1)));
      for (const [x0, x1, z0, z1] of pathRects) {
        const m = env.ground(x0, x1, z0, z1, Y + 0.003, path, 3);
        m.userData.baked = true;
        root.add(m);
      }
      yield;

      // The pond, with a low stone rim and floating water-lily pads.
      const W = CS_POND;
      root.add(env.ground(W.x0, W.x1, W.z0, W.z1, Y - 0.25, env.water, 6));
      const padM = M(0x427c3a, 0.85), padDark = M(0x35692e, 0.85), lotusM = M(0xf2a7ba, 0.6);
      const padSpots: [number, number, number, boolean][] = [
        [W.x0 + 2.4, W.z0 + 2.2, 0.36, true],
        [W.x0 + 3.2, W.z0 + 2.9, 0.26, false],
        [W.x0 + 4.1, W.z1 - 2.6, 0.34, false],
        [W.x1 - 3.2, W.z0 + 3.4, 0.38, true],
        [W.x1 - 2.3, W.z0 + 2.7, 0.28, false],
        [W.x1 - 3.8, W.z1 - 2.4, 0.32, true],
        [(W.x0 + W.x1) / 2 - 1.2, (W.z0 + W.z1) / 2 + 1.0, 0.34, false],
      ];
      for (let i = 0; i < padSpots.length; i++) {
        const [lx, lz, lr, hasBloom] = padSpots[i];
        place(cyl(lr, lr, 0.025, i % 2 ? padM : padDark, 10), lx, Y - 0.23, lz);
        if (hasBloom) place(cyl(0.04, 0.11, 0.09, lotusM, 7), lx + 0.05, Y - 0.18, lz - 0.03);
      }
      const rim = M(0xcfc3a8, 0.9);
      for (const [x0, z0, x1, z1] of [[W.x0 - 0.4, W.z0 - 0.4, W.x1 + 0.4, W.z0], [W.x0 - 0.4, W.z1, W.x1 + 0.4, W.z1 + 0.4], [W.x0 - 0.4, W.z0, W.x0, W.z1], [W.x1, W.z0, W.x1 + 0.4, W.z1]]) {
        const r = box(x1 - x0, 0.4, z1 - z0, rim);
        r.position.set((x0 + x1) / 2, Y + 0.2, (z0 + z1) / 2);
        root.add(r);
        addBox({ x0, x1, z0, z1, top: Y + 0.45, kind: 'wall' });
      }
      addBox({ x0: W.x0, x1: W.x1, z0: W.z0, z1: W.z1, top: Y + 0.45, kind: 'water' });

      // Ca l'Arnús: the villa in its garden, ochre walls, a red tile roof and a corner tower.
      const V = CAN_SOLEI.villa;
      const ochre = M(0xe0b878, 0.85), roofM = M(0xb2563a, 0.9), white = M(0xf1ece0, 0.8), win = M(0x2c3850, 0.4);
      const stoneTrim = M(0xe8dfc8, 0.85), shutterM = M(0x3f6b47, 0.82);
      const vb = box(V.x1 - V.x0, 7, V.z1 - V.z0, ochre);
      vb.position.set((V.x0 + V.x1) / 2, Y + 3.5, (V.z0 + V.z1) / 2);
      root.add(vb);
      const vBand = box(V.x1 - V.x0 + 0.25, 0.24, V.z1 - V.z0 + 0.25, stoneTrim);
      vBand.position.set((V.x0 + V.x1) / 2, Y + 3.55, (V.z0 + V.z1) / 2);
      root.add(vBand);
      const vr = box(V.x1 - V.x0 + 1, 0.6, V.z1 - V.z0 + 1, roofM);
      vr.position.set((V.x0 + V.x1) / 2, Y + 7.3, (V.z0 + V.z1) / 2);
      root.add(vr);
      const tower = box(4, 11, 4, ochre);
      tower.position.set(V.x0 + 2, Y + 5.5, V.z0 + 2);
      root.add(tower);
      const tCornice = box(4.35, 0.28, 4.35, stoneTrim);
      tCornice.position.set(V.x0 + 2, Y + 10.95, V.z0 + 2);
      root.add(tCornice);
      const tWin = box(1.1, 1.8, 0.08, win);
      tWin.position.set(V.x0 + 2, Y + 8.9, V.z0 - 0.04);
      root.add(tWin);
      const tcap = cyl(0.1, 3.2, 2.4, roofM, 4);
      tcap.position.set(V.x0 + 2, Y + 12.2, V.z0 + 2);
      tcap.rotation.y = Math.PI / 4;
      root.add(tcap);
      for (let x = V.x0 + 4.5; x < V.x1 - 1; x += 3.2) {
        for (const y of [2, 5.1]) {
          const sill = box(1.45, 0.14, 0.2, stoneTrim);
          sill.position.set(x, Y + y - 0.95, V.z0 - 0.08);
          root.add(sill);
          const w = box(1.2, 1.8, 0.08, win);
          w.position.set(x, Y + y, V.z0 - 0.04);
          root.add(w);
          for (const sx of [-0.76, 0.76]) {
            const sh = box(0.28, 1.8, 0.06, shutterM);
            sh.position.set(x + sx, Y + y, V.z0 - 0.05);
            root.add(sh);
          }
        }
      }
      const vSign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.6, 0.08), new THREE.MeshStandardMaterial({ map: signTexture("Ca l'Arnús", 'Parc', '#5f8a46', { aspect: 3.6 / 0.6 }), roughness: 0.6 }));
      place(vSign, (V.x0 + V.x1) / 2, Y + 1.0, V.z0 - 2.2);
      addBox({ x0: V.x0, x1: V.x1, z0: V.z0, z1: V.z1, top: Y + 8, kind: 'building' });

      // Can Solei: the old white farmhouse with its gable roof, shutters, and chimney.
      const F = CAN_SOLEI.masia;
      const mb = box(F.x1 - F.x0, 6, F.z1 - F.z0, white);
      mb.position.set((F.x0 + F.x1) / 2, Y + 3, (F.z0 + F.z1) / 2);
      root.add(mb);
      for (const s of [-1, 1]) {
        const slope = box(F.x1 - F.x0 + 0.8, 0.3, (F.z1 - F.z0) / 2 + 0.9, roofM);
        slope.position.set((F.x0 + F.x1) / 2, Y + 7, (F.z0 + F.z1) / 2 + s * (F.z1 - F.z0) / 4);
        slope.rotation.x = s * 0.42;
        root.add(slope);
      }
      const mChimney = box(0.85, 1.8, 0.85, roofM);
      mChimney.position.set(F.x0 + 2.4, Y + 7.9, (F.z0 + F.z1) / 2 - 1.2);
      root.add(mChimney);
      for (let x = F.x0 + 3; x < F.x1 - 1; x += 4) {
        const w = box(1, 1.4, 0.08, win);
        w.position.set(x, Y + 3.8, F.z0 - 0.04);
        root.add(w);
        for (const sx of [-0.64, 0.64]) {
          const sh = box(0.24, 1.4, 0.06, shutterM);
          sh.position.set(x + sx, Y + 3.8, F.z0 - 0.05);
          root.add(sh);
        }
      }
      const lintel = box(2.3, 0.28, 0.16, stoneTrim);
      lintel.position.set((F.x0 + F.x1) / 2, Y + 2.74, F.z0 - 0.07);
      root.add(lintel);
      const door = box(1.8, 2.6, 0.1, M(0x6b4a2e, 0.8));
      door.position.set((F.x0 + F.x1) / 2, Y + 1.3, F.z0 - 0.05);
      root.add(door);
      addBox({ x0: F.x0, x1: F.x1, z0: F.z0, z1: F.z1, top: Y + 7, kind: 'building' });
      yield;

      // Trees: plane trees along the avenue side and the paths, palms by the villa and the pond.
      let seed = 1100;
      for (let x = P.x0 + 4, ti = 0; x < P.x1 - 2; x += 9, ti++) {
        if (Math.abs(x + 122) < 6) continue;
        const t = makePlaneTree(seed++);
        place(t.group, x, Y, P.z0 + 2.5);
        addCircle(x, P.z0 + 2.5, t.radius, Y + 4, 'tree', true, false);
        if (ti % 4 === 3) yield;
      }
      for (const [ti, [x, z]] of ([[-140, 196], [-150, 204], [-184, 224], [-212, 196], [-140, 238], [-176, 250], [-118, 232], [-212, 222]] as [number, number][]).entries()) {
        const t = makePlaneTree(seed++);
        place(t.group, x, Y, z);
        addCircle(x, z, t.radius, Y + 4, 'tree', true, false);
        if (ti % 3 === 2) yield;
      }
      for (const [x, z] of [[-150, 226], [-174, 232], [-206, 199], [-170, 196], [-170, 210]]) {
        place(makePalm(seed++, 8).group, x, Y, z);
        addCircle(x, z, 0.3, Y + 4, 'palm', true, false);
      }
      yield;
      // Benches along the paths.
      for (const [bx, bz, ry] of [[-128.5, 196, -Math.PI / 2], [-128.5, 230, -Math.PI / 2], [-150, 219, Math.PI], [-182, 209.5, 0], [-206, 205, -Math.PI / 2]] as const) {
        place(makeBench(), bx, Y, bz, ry);
        const along = Math.abs(Math.sin(ry)) > 0.5;
        addBox(along ? { x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' } : { x0: bx - 0.95, x1: bx + 0.95, z0: bz - 0.35, z1: bz + 0.35, top: Y + 0.5, kind: 'bench' });
      }
      // A playground near the avenue entrance.
      const csPlay = env.ground(-142, -132, 190, 200, Y + 0.006, getPlayMat(), 3);
      csPlay.userData.baked = true;
      root.add(csPlay);
      const climb = box(1.8, 1.5, 1.8, M(0xffb020, 0.6));
      climb.position.set(-137, Y + 0.75, 195);
      root.add(climb);
      const slide = box(0.7, 0.06, 2.6, M(0x1fc9b7, 0.5));
      slide.position.set(-137, Y + 0.78, 197.4);
      slide.rotation.x = 0.5;
      root.add(slide);
      addBox({ x0: -138, x1: -136, z0: 194, z1: 196, top: Y + 1.6, kind: 'play' });
      // Park picnic tables, stone-bordered wildflower beds, and a drinking fountain near the playground.
      const timberM = M(0x98724e, 0.85);
      const legM = M(0x4b4640, 0.7, 0.3);
      for (const [tx, tz] of [[-146, 206], [-158, 232], [-192, 228], [-210, 212]] as const) {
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
      const kerbM = M(0xc8bfa8, 0.9);
      const soilM = M(0x6e533c, 0.96);
      const leafM = M(0x4f8440, 0.88);
      const bloomCols = [M(0xe5487a, 0.7), M(0xffc93c, 0.7), M(0xf4f1ea, 0.75)];
      for (const [fx, fz] of [[-134, 214], [-168, 224], [-196, 238]] as const) {
        const kerb = box(3.6, 0.22, 1.8, kerbM);
        kerb.position.set(fx, Y + 0.11, fz);
        root.add(kerb);
        const soil = box(3.3, 0.24, 1.5, soilM);
        soil.position.set(fx, Y + 0.12, fz);
        root.add(soil);
        for (let k = 0; k < 6; k++) {
          const bx = fx - 1.25 + k * 0.5;
          const bz = fz + (k % 2 === 0 ? -0.28 : 0.28);
          const bush = box(0.42, 0.26, 0.42, leafM);
          bush.position.set(bx, Y + 0.34, bz);
          root.add(bush);
          const fl = box(0.16, 0.12, 0.16, bloomCols[k % bloomCols.length]);
          fl.position.set(bx, Y + 0.5, bz);
          root.add(fl);
        }
        addBox({ x0: fx - 1.85, x1: fx + 1.85, z0: fz - 0.95, z1: fz + 0.95, top: Y + 0.55, kind: 'planter' });
      }
      place(makeFountain(), -132, Y, 201, Math.PI / 2);
      addCircle(-132, 201, 0.25, Y + 1.1, 'fountain', true, false);
      // Park waste bins, low timber path bollards, and a bike rack by the avenue entrance.
      const binM = M(0x3f4c45, 0.8);
      const postM = M(0x7c5a3c, 0.88);
      for (const [wx, wz] of [[-128.5, 199], [-149, 217], [-182, 211.5], [-206, 208]] as const) {
        const bin = box(0.42, 0.82, 0.42, binM);
        bin.position.set(wx, Y + 0.41, wz);
        root.add(bin);
      }
      for (const [px, pz] of [[-130, 187], [-155, 214], [-176, 214], [-198, 214]] as const) {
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

      // Lamps, and a skyline of plain blocks beyond the map's Montgat edge.
      for (const [x, z] of [[-117, 190], [-117, 222], [-117, 246], [-160, 216], [-200, 216], [-200, 186]]) {
        const lamp = makeLanternPost();
        lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = env.lampGlass; });
        place(lamp.group, x, Y, z);
        addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
      }
      const far = [0xe3d6bd, 0xd9c7a6, 0xe8e2d4, 0xcdbf9f];
      root.add(env.ground(-262, P.x0, 30, 290, Y, M(0x9a958a, 0.95), 6));
      for (let z = 34, i = 0; z < 286; z += 22, i++) {
        const h = 10 + ((i * 5) % 4) * 4;
        const blk = box(18, h, 18, M(far[i % far.length], 0.9));
        blk.position.set(-242, Y + h / 2, z + 9);
        root.add(blk);
      }
    },
  });
}

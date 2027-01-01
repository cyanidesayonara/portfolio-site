/*
  The streets and squares between Carrer de Prim and Parc de Can Solei (montgatSideGeom.ts): district
  `plcasagemes` with Plaça de Casagemes, Plaça Carme Guasch and the sports hall; `canmercader`, the brick
  houses round their square, with a ball court and a green; `gavines`, behind Carrer de Sant Bru, with the
  old cemetery. Houses and paving come from the layout data (blocksDistrict.ts), roadways from
  townRoadsGeom.ts. Also what lines La Rambla and the promenade in front (built by townEdges.ts).
*/
import * as THREE from 'three';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import { brick } from './brickwork';
import { makeHoop } from './canalParts';
import { CS_PARK } from './canSoleiGeom';
import { buildCsHillWall } from './canSoleiLandmarks';
import { buildCasagemes } from './casagemes';
import { addBikeHoops, addCurbFrame, addTreeCurb, evenShadows, put, sauloMat } from './civicKit';
import { grassTufts } from './foliage';
import { hillFloor, makeCypress } from './hill';
import type { DistrictData } from './layout';
import type { DirectBuilder } from './meshbuilder';
import { M, box, makeBeachUmbrella, makeBench, makeBin, makeBollard, makeFountain, makeTowel, shadowed } from './models';
import {
  BEACH_PARASOLS, CASAGEMES, CASAGEMES_BENCHES, CASAGEMES_LAMPS, CEMETERY, CYPRESSES, FRONT_BENCHES, FRONT_LAMPS, FRONT_PALMS, FRONT_SIGN, FRONT_TERRACES, GAVINES, GAVINES_BENCHES, GAVINES_LAMPS,
  GAVINES_TREES, GUASCH_FOUNTAIN, GUASCH_PLAY, GUASCH_SAND, GUASCH_TREES, CAN_MERCADER, MERCADER_BENCHES, MERCADER_COURT, MERCADER_FLOOR, MERCADER_LAMPS, MERCADER_LAWN, MERCADER_PINES, MERCADER_PLANTER,
  MERCADER_TREES, NICHES, PARK_FENCE, PAVELLO, PLATES, POSTS, PROM_BENCHES, PROM_LAMPS, PROM_PALMS, PROM_TAMARISKS, TORREBADAL_TREES,
} from './montgatSideGeom';
import { makeStonePine } from './pineTree';
import { makeDatePalm, makeFingerpost, makeSpotMast, makeTamarisk, makeTerrace, terraceChairs } from './props';
import { plateMat } from './santpauLandmarks';
import { SANTPAU_PLATE_Y } from './santpauLandmarksGeom';
import { roadLines } from './avenue';
import { streetKit, type StreetKit } from './streetKit';
import { layRoads } from './streetRoads';
import { concreteTexture, grassTextures, paintTexture, signTexture } from './textures';
import type { ColliderGrid, District } from './world';
import { makeFlowerBed, makePlayTower, makeSpringRider, makeSwings } from './yardProps';
import { patchGround } from './wear';

const inside = (r: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

let lawnMat: THREE.MeshStandardMaterial | undefined, courtMat: THREE.MeshStandardMaterial | undefined, nicheMat: THREE.MeshStandardMaterial | undefined;
export function lawn() {
  if (!lawnMat) {
    const g = grassTextures('#6f9154');
    lawnMat = patchGround(new THREE.MeshStandardMaterial({ map: g.map, normalMap: g.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.95 }), 'grass');
    lawnMat.userData.noFade = true;
  }
  return lawnMat;
}
function court() {
  if (!courtMat) {
    const c = concreteTexture('#6f9c84');
    courtMat = new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap: c.roughnessMap, roughness: 0.9 });
    courtMat.userData.noFade = true;
  }
  return courtMat;
}
/** A wall of niches, four high and four to the texture: pale slabs set back in their frames, flowers before some of them. */
function niches() {
  if (!nicheMat) {
    const map = paintTexture((g, w, h) => {
      g.fillStyle = '#e9e4d8'; g.fillRect(0, 0, w, h);
      const n = 4, c = w / n;
      for (let i = 0; i < n * n; i++) {
        const x = (i % n) * c, y = Math.floor(i / n) * c, k = (i * 7) % 5;
        g.fillStyle = '#8f897c'; g.fillRect(x + 7, y + 7, c - 14, c - 14);
        g.fillStyle = ['#d8d4ca', '#c9c6c0', '#3f4044', '#e6e2d8', '#b9b2a6'][k]; g.fillRect(x + 11, y + 12, c - 22, c - 23);
        g.fillStyle = k === 2 ? 'rgba(230,225,210,.7)' : 'rgba(70,64,56,.55)';
        for (let l = 0; l < 3; l++) g.fillRect(x + c * 0.3, y + c * (0.34 + l * 0.11), c * (0.4 - l * 0.08), 3);
        if (i % 3 !== 1) for (let f = 0; f < 5; f++) { g.fillStyle = ['#d8432f', '#f4f1ea', '#e5487a', '#f2c230', '#5f8a46'][(f + i) % 5]; g.beginPath(); g.arc(x + c * (0.3 + f * 0.1), y + c * 0.8, 6, 0, Math.PI * 2); g.fill(); }
      }
    }, 512, 512);
    map.wrapS = THREE.RepeatWrapping;
    nicheMat = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
  }
  return nicheMat;
}

/** A spring rider, a slide and swings on sand under plane trees. */
function* buildGuasch(g: THREE.Group, env: BlocksEnv, k: StreetKit) {
  const Y = env.groundY, S = GUASCH_SAND, P = GUASCH_PLAY, sand = env.ground(S.x0, S.x1, S.z0, S.z1, Y + 0.012, sauloMat(), 6);
  sand.userData.baked = true;
  g.parent!.add(sand);
  addCurbFrame(g, S);
  yield* k.planes(g, GUASCH_TREES, 1460);
  put(g, makePlayTower(0x2f6b4f, 0xf26c22, 0xffc93c), P.tower.x, 0.02, P.tower.z, Math.PI / 2);
  k.addBox({ x0: P.tower.x - 0.9, x1: P.tower.x + 0.9, z0: P.tower.z - 0.9, z1: P.tower.z + 0.9, top: Y + 2.4, kind: 'play' });
  put(g, makeSwings(0xd8432f), P.swings.x, 0.02, P.swings.z);
  for (const x of [P.swings.x - 2.6, P.swings.x + 2.6]) k.addBox({ x0: x - 0.12, x1: x + 0.12, z0: P.swings.z - 0.9, z1: P.swings.z + 0.9, top: Y + 2.4, kind: 'frame' });
  put(g, makeSpringRider(0x3d73c7), P.rider.x, 0.02, P.rider.z, 0.8);
  k.addCircle(P.rider.x, P.rider.z, 0.4, Y + 0.9, 'play', false, false);
  put(g, makeFountain(), GUASCH_FOUNTAIN[0], 0, GUASCH_FOUNTAIN[1], Math.PI / 2);
  k.addCircle(GUASCH_FOUNTAIN[0], GUASCH_FOUNTAIN[1], 0.26, Y + 1.1, 'fountain', true, false);
}

/** A painted ball court that runs along z, with a hoop at each of `ends`: -1 the one toward the sea, 1 the inland one. */
export function layBallCourt(g: THREE.Group, env: Pick<BlocksEnv, 'ground' | 'groundY'>, k: StreetKit, C: { x0: number; x1: number; z0: number; z1: number }, ends: readonly number[] = [-1, 1]) {
  const Y = env.groundY, cx = (C.x0 + C.x1) / 2, cz = (C.z0 + C.z1) / 2, paint = roadLines(0.026), f = env.ground(C.x0, C.x1, C.z0, C.z1, Y + 0.012, court(), 4);
  f.userData.baked = true;
  g.parent!.add(f);
  for (const x of [C.x0 + 0.4, C.x1 - 0.4]) paint.line(0.07, C.z1 - C.z0 - 0.8, x, cz);
  for (const z of ends.length > 1 ? [C.z0 + 0.4, cz, C.z1 - 0.4] : [C.z0 + 0.4, C.z1 - 0.4]) paint.line(C.x1 - C.x0 - 0.8, 0.07, cx, z);
  for (const s of ends) {
    const end = s < 0 ? C.z0 : C.z1;
    for (const d of [-1.8, 1.8]) paint.line(0.07, 5, cx + d, end - s * 2.9);
    paint.line(3.6, 0.07, cx, end - s * 5.4);
    put(g, makeHoop(), cx, 0, end + s * 0.1, s * Math.PI / 2);
    k.addCircle(cx, end + s * 0.1, 0.25, Y + 3.5, 'hoop', true, true);
  }
  paint.lay(g);
}

/** The ball court, the green with its pines, and the brick square with trees round a flower bed. */
function* buildMercader(g: THREE.Group, env: BlocksEnv, k: StreetKit) {
  const Y = env.groundY, root = g.parent!, tiles = brick('#b0684f', '#cbb6a2', 0xf4e2d6).clone();
  tiles.userData.noFade = true;
  const lay = (r: { x0: number; x1: number; z0: number; z1: number }, y: number, m: THREE.Material, tile: number) => { const f = env.ground(r.x0, r.x1, r.z0, r.z1, Y + y, m, tile); f.userData.baked = true; root.add(f); };
  for (const r of MERCADER_FLOOR) lay(r, 0.004, tiles, 1.5);
  yield* k.planes(g, MERCADER_TREES, 1480, true);
  {
    const B = MERCADER_PLANTER;
    put(g, makeFlowerBed(B.wid, B.len, 61), B.x, 0, B.z);
    k.addBox({ x0: B.x - B.wid / 2, x1: B.x + B.wid / 2, z0: B.z - B.len / 2, z1: B.z + B.len / 2, top: Y + 0.5, kind: 'planter' });
  }
  const L = MERCADER_LAWN;
  layBallCourt(g, env, k, MERCADER_COURT);
  yield;
  lay(L, 0.01, lawn(), 4);
  addCurbFrame(g, L);
  root.add(grassTufts(1419, [[L.x0 + 0.4, L.x1 - 0.4, L.z0 + 0.4, L.z1 - 0.4]], () => Y, 1.7));
  for (const [i, [x, z, h]] of MERCADER_PINES.entries()) {
    const pine = makeStonePine(1430 + i * 17, h);
    put(g, pine.group, x, 0, z, i * 1.9);
    k.addCircle(x, z, pine.radius, Y + 6.5, 'tree', true, true);
    yield;
  }
}

/** Cementiri del Sant Crist behind its wall: the gate is shut, and through its bars one sees the cypresses and the niches. */
function* buildCemetery(g: THREE.Group, env: BlocksEnv, k: StreetKit) {
  const Y = env.groundY, C = CEMETERY, H = C.wall, lime = M(0xe9e2d2, 0.92), stone = M(0xbfb5a2, 0.9), iron = M(0x23262b, 0.5, 0.6), T = 0.4;
  const earth = env.ground(C.x0, C.x1, C.z0, C.z1, Y + 0.006, sauloMat(), 6);
  earth.userData.baked = true;
  g.parent!.add(earth);
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    put(g, box(x1 - x0, H, z1 - z0, lime), (x0 + x1) / 2, H / 2, (z0 + z1) / 2);
    put(g, box(x1 - x0 + 0.14, 0.12, z1 - z0 + 0.14, stone), (x0 + x1) / 2, H + 0.06, (z0 + z1) / 2);
    put(g, box(x1 - x0 + 0.06, 0.4, z1 - z0 + 0.06, stone), (x0 + x1) / 2, 0.2, (z0 + z1) / 2);
    k.addBox({ x0, x1, z0, z1, top: Y + H, kind: 'wall' });
  };
  const a = C.gate - C.half, b = C.gate + C.half;
  wall(C.x0, a - 0.7, C.z0, C.z0 + T); wall(b + 0.7, C.x1, C.z0, C.z0 + T);
  wall(C.x0, C.x0 + T, C.z0 + T, C.z1 - T); wall(C.x1 - T, C.x1, C.z0 + T, C.z1 - T); wall(C.x0, C.x1, C.z1 - T, C.z1);
  // The gate: two stone posts under a lintel with a cross, and iron leaves.
  for (const x of [a - 0.35, b + 0.35]) { put(g, box(0.8, 3.9, 0.7, stone), x, 1.95, C.z0 + T / 2); k.addBox({ x0: x - 0.4, x1: x + 0.4, z0: C.z0 - 0.15, z1: C.z0 + 0.55, top: Y + 3.9, kind: 'wall' }); }
  put(g, box(C.half * 2 + 1.9, 0.7, 0.8, lime), C.gate, 4.2, C.z0 + T / 2); put(g, box(C.half * 2 + 2.1, 0.14, 0.95, stone), C.gate, 4.62, C.z0 + T / 2);
  put(g, box(0.16, 1.1, 0.16, stone), C.gate, 5.2, C.z0 + T / 2); put(g, box(0.66, 0.16, 0.16, stone), C.gate, 5.4, C.z0 + T / 2);
  for (let x = a + 0.18; x < b; x += 0.235) put(g, box(0.035, 3.3, 0.035, iron), x, 1.75, C.z0 + T / 2);
  for (const y of [0.3, 1.6, 3.2]) put(g, box(C.half * 2, 0.07, 0.06, iron), C.gate, y, C.z0 + T / 2);
  k.addBox({ x0: a, x1: b, z0: C.z0, z1: C.z0 + T, top: Y + 3.5, kind: 'gate' });
  const name = new THREE.MeshStandardMaterial({ map: signTexture('Cementiri del Sant Crist', '', '#6d665a', { aspect: 3.9 / 0.5 }), roughness: 0.8 });
  put(g, new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.5, 0.05), name), C.gate, 4.2, C.z0 + T / 2 - 0.42, Math.PI);
  yield;
  for (const r of NICHES) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, h = 3.6, along = w > d, len = along ? w : d, geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, n = geo.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const face = along ? Math.abs(n.getZ(i)) > 0.5 : Math.abs(n.getX(i)) > 0.5; uv.setXY(i, face ? uv.getX(i) * Math.round(len / h) : uv.getX(i) * 0.02, face ? uv.getY(i) : uv.getY(i) * 0.02); }
    const m = put(g, shadowed(new THREE.Mesh(geo, niches()), true, true), (r.x0 + r.x1) / 2, h / 2, (r.z0 + r.z1) / 2);
    m.name = 'niches';
    put(g, box(w + 0.5, 0.18, d + 0.5, M(0xb2563a, 0.9)), (r.x0 + r.x1) / 2, h + 0.09, (r.z0 + r.z1) / 2);
  }
  for (const [i, [x, z]] of CYPRESSES.entries()) { put(g, makeCypress(6.4 + ((i * 7) % 5) * 0.42, 700 + i), x, 0, z); if (i % 3 === 2) yield; }
  // The walk up the middle to a stone cross, and low tombs on both sides.
  put(g, box(1.6, 0.3, 1.6, stone), C.gate, 0.15, 245); put(g, box(0.9, 0.5, 0.9, stone), C.gate, 0.55, 245); put(g, box(0.24, 2.6, 0.24, stone), C.gate, 2.1, 245); put(g, box(1.3, 0.24, 0.24, stone), C.gate, 2.7, 245);
  for (const x of [-195, -190.6, -186.2, -171.8, -167.4, -163]) for (const [j, z] of [229, 234.4, 239.8].entries()) { put(g, box(1.1, 0.42, 2.2, j % 2 ? lime : stone), x, 0.21, z); put(g, box(0.9, 0.9, 0.14, stone), x, 0.85, z + 1); }
}

/** Posts at the street corners and name plates on the houses. */
function signs(g: THREE.Group, k: StreetKit, area: typeof CASAGEMES | typeof CAN_MERCADER) {
  const has = (x: number) => x >= area.x0 && x < area.x1;
  for (const [x, z] of POSTS) if (has(x)) { put(g, makeBollard(), x, 0, z); k.addCircle(x, z, 0.12, k.groundY + 0.9, 'pole', true, false); }
  for (const p of PLATES) if (has(p.x + Math.sin(p.ry))) put(g, new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.05), plateMat(p.name)), p.x + Math.sin(p.ry) * 0.03, SANTPAU_PLATE_Y, p.z, p.ry);
}

export function makeMontgatSideDistricts(env: BlocksEnv, layouts: { mercader: DistrictData; gavines: DistrictData }, lampGlass: THREE.MeshStandardMaterial): District[] {
  const { grid, groundY: Y } = env;
  const kit = (id: string) => streetKit(grid, Y, lampGlass, id);
  /** Everything but the ground hangs in one group at ground height. */
  const group = (root: THREE.Group) => { const g = new THREE.Group(); g.position.y = Y; root.add(g); return g; };

  const casagemes = makeBlocksDistrict({
    ...env,
    surface: (x, z) => (inside(GUASCH_SAND, x, z) ? 'sand' : 'paving'),
    *extra(root) {
      const k = kit(env.layout.id), g = group(root);
      yield* buildCasagemes(env, lampGlass)(root);
      yield* buildGuasch(g, env, k);
      for (const [x, z, ry] of CASAGEMES_BENCHES) k.bench(g, x, z, ry);
      for (const [x, z] of [[-308.6, 97], [-276.8, 64.6]] as const) { put(g, makeBin(), x, 0, z); k.addCircle(x, z, 0.25, Y + 0.9, 'bin', true, false); }
      const sign = new THREE.MeshStandardMaterial({ map: signTexture('Pavelló municipal', '', '#3d73c7', { aspect: 5.4 / 0.8 }), roughness: 0.7 });
      put(g, new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.8, 0.08), sign), PAVELLO.x1 + 0.06, 3.3, 76, Math.PI / 2);
      // The way in below it: a pair of double doors in a dark frame, shut.
      const frame = M(0x39424c, 0.6), leaf = M(0x3d73c7, 0.55);
      for (const z of [74.7, 77.3]) {
        put(g, box(2.3, 2.5, 0.06, frame), PAVELLO.x1 + 0.03, 1.25, z, Math.PI / 2);
        for (const dz of [-0.53, 0.53]) put(g, box(1, 2.3, 0.05, leaf), PAVELLO.x1 + 0.07, 1.17, z + dz, Math.PI / 2);
      }
      addBikeHoops(g, -279.9, 84.6, 2, k);
      signs(g, k, CASAGEMES);
      yield* k.lamps(g, CASAGEMES_LAMPS);
      evenShadows(g);
    },
  });

  const mercader = makeBlocksDistrict({
    ...env, layout: layouts.mercader,
    *extra(root) {
      const k = kit(layouts.mercader.id), g = group(root), C = CAN_MERCADER;
      yield* layRoads(root, { ...env, addBox: k.addBox }, { x0: C.x0, x1: C.x1, z0: C.z0, z1: C.z1 });
      yield* buildMercader(g, env, k);
      yield* k.streetTrees(g, TORREBADAL_TREES, 1490);
      for (const [x, z] of TORREBADAL_TREES) addTreeCurb(g, x, z, 0.6);
      for (const [x, z, ry] of MERCADER_BENCHES) k.bench(g, x, z, ry);
      for (const [x, z] of [[-240.6, 103.4], [-206, 66]] as const) { put(g, makeBin(), x, 0, z); k.addCircle(x, z, 0.25, Y + 0.9, 'bin', true, false); }
      signs(g, k, CAN_MERCADER);
      yield* k.lamps(g, MERCADER_LAMPS);
      evenShadows(g);
    },
  });

  const gavines = makeBlocksDistrict({
    ...env, layout: layouts.gavines,
    *extra(root, builder) {
      const k = kit(layouts.gavines.id), g = group(root);
      yield* layRoads(root, { ...env, addBox: k.addBox }, GAVINES);
      parkFence(builder, k, Y);
      buildCsHillWall(g, k, GAVINES.x1, (z) => hillFloor(GAVINES.x1 + 0.1, z) - Y);
      yield* buildCemetery(g, env, k);
      yield* k.planes(g, GAVINES_TREES, 1520, true);
      for (const [x, z, ry] of GAVINES_BENCHES) k.bench(g, x, z, ry);
      const sign = new THREE.MeshStandardMaterial({ map: signTexture('Jutjats', '', '#4f6f7a', { aspect: 3.2 / 0.8 }), roughness: 0.7 });
      put(g, new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.8, 0.08), sign), -136.5, 4.5, 181.94, Math.PI);
      yield* k.lamps(g, GAVINES_LAMPS);
      evenShadows(g);
    },
  });
  return [casagemes, mercader, gavines];
}

/** A low stone wall with railings between the park and Carrer de la Seu d'Urgell, open where the park's wide path comes out. */
function parkFence(builder: DirectBuilder, k: StreetKit, Y: number) {
  const x = CS_PARK.x1, top = Y + 1.5;
  for (const [a, b] of PARK_FENCE) {
    builder.addBox(x - 0.2, Y, a, x + 0.2, Y + 0.5, b, 0xbfb5a2);
    for (let z = a + 0.2; z < b; z += 0.3) builder.addBox(x - 0.015, Y + 0.5, z - 0.015, x + 0.015, top, z + 0.015, 0x2f5a3a, { cast: false });
    for (const y of [0.62, 1.4]) builder.addBox(x - 0.025, Y + y, a, x + 0.025, Y + y + 0.05, b, 0x2f5a3a);
    for (const z of [a, b]) builder.addBox(x - 0.28, Y, z - 0.28, x + 0.28, Y + 1.75, z + 0.28, 0xcfc6b4);
    k.addBox({ x0: x - 0.2, x1: x + 0.2, z0: a, z1: b, top, kind: 'fence' });
  }
}

export interface FrontEnv { grid: ColliderGrid; groundY: number; lampGlass: THREE.Material; sandFloor: (z: number) => number }

/** La Rambla's palms, lamps, benches and café tables and the promenade's, past the old end of the walk, and a few parasols on the sand. */
export function* buildMontgatFront(g: THREE.Group, env: FrontEnv, district: string): Generator<void, void, void> {
  const { groundY: Y } = env, k = streetKit(env.grid, Y, env.lampGlass, district);
  for (const [i, [x, z]] of [...FRONT_PALMS, ...PROM_PALMS].entries()) {
    const palm = makeDatePalm(1600 + i * 13, 9.6 + ((i * 7) % 9) * 0.45);
    put(g, palm.group, x, 0, z);
    if (z > 10) addTreeCurb(g, x, z, 0.87);
    k.addCircle(x, z, palm.radius, 14, 'palm', true, false);
    yield;
  }
  yield* k.lamps(g, FRONT_LAMPS);
  for (const [x, z] of PROM_LAMPS) {
    const mast = makeSpotMast();
    mast.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === mast.glass) m.material = env.lampGlass; });
    put(g, mast.group, x, 0, z);
    k.addCircle(x, z, mast.radius, Y + 9, 'lamp', true, true);
  }
  for (const [x, z] of FRONT_BENCHES) {
    put(g, makeBench(), x, 0, z, Math.PI);
    k.addBox({ x0: x - 0.9, x1: x + 0.9, z0: z - 0.4, z1: z + 0.3, top: Y + 0.5, kind: 'bench' });
  }
  for (const [x, z] of FRONT_TERRACES) {
    put(g, makeTerrace(), x, 0, z);
    k.addCircle(x, z, 0.15, Y + 2.4, 'umbrella', true, false);
    for (const s of [-0.8, 0.8]) k.addCircle(x + s, z + s, 0.45, Y + 0.8, 'table', false, false);
    for (const c of terraceChairs(x, z, Y)) k.addBox(c);
  }
  put(g, makeFingerpost([
    { title: 'Parc de Can Solei', sub: "Ca l'Arnús", color: '#8bcb3c', angle: Math.PI / 2 },
    { title: 'Casagemes', sub: 'Plaça · Can Mercader', color: '#e3b45c', angle: Math.PI },
  ]), FRONT_SIGN[0], 0, FRONT_SIGN[1]);
  k.addCircle(FRONT_SIGN[0], FRONT_SIGN[1], 0.14, Y + 3.2, 'pole', true, true);
  yield;
  // The promenade: blocks of concrete with a wooden seat, a bin by each, and tamarisks by the sand.
  const stone = M(0xd8d2c4, 0.9), wood = M(0x8c7362, 0.85);
  for (const x of PROM_BENCHES) {
    put(g, box(2.2, 0.42, 0.6, stone), x, 0.21, -8.6); put(g, box(2.2, 0.06, 0.6, wood), x, 0.45, -8.6);
    k.addBox({ x0: x - 1.1, x1: x + 1.1, z0: -8.9, z1: -8.3, top: Y + 0.48, kind: 'bench' });
    put(g, makeBin(), x + 1.65, 0, -8.6, Math.PI);
    k.addCircle(x + 1.65, -8.6, 0.25, Y + 0.9, 'bin', true, false);
  }
  for (const [i, [x, z]] of PROM_TAMARISKS.entries()) {
    const t = makeTamarisk(1660 + i);
    put(g, t.group, x, 0, z);
    k.addCircle(x, z, t.radius, Y + 4, 'tree', true, false);
    yield;
  }
  const colors = [0xe5487a, 0x3d73c7, 0xf2c230, 0x1fc9b7, 0xf26c22, 0x8bcb3c];
  for (const [i, [x, z]] of BEACH_PARASOLS.entries()) {
    const y = env.sandFloor(z) - Y;
    put(g, makeBeachUmbrella(colors[i], 0xf4f1ea), x, y, z, i);
    k.addCircle(x, z, 0.12, Y + y + 2.2, 'pole', true, true);
    put(g, makeTowel(colors[(i + 2) % 6]), x + 1.4, env.sandFloor(z - 0.3) - Y + 0.03, z - 0.3, 0.2 + i * 0.4);
  }
}

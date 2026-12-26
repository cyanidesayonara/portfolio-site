/*
  Phase 3: the first district beyond Carrer del Mar. The street opens into one long square that is
  two in town: Plaça del Mercat with the market hall on its Barcelona side, a fountain, a newsstand
  and a café terrace, then Plaça de la Vila with the town hall on its Montgat side. A pedestrian
  shopping street (Carrer Major) crosses the inland end.

  The district streams: its buildings come from the layout data (data/seafront.json,
  district "plaza"); everything here is built in small steps when Millie gets close
  and torn down when she's far away. Colliders go straight into the collider grid,
  tagged "plaza", so the Streamer can drop them on unload. The runtime side (NPCs,
  quests, the butcher's chase) lives in plazaLife.ts and uses the positions below.
*/
import { freeTree } from './world';
import * as THREE from 'three';
import { M, box, cyl, shadowed, makeBench, makeWaterBowl, makeFountain, makePlaneTree, makeKiosk, makeCafeSet, cafeChairs, makeFruitCrate } from './models';
import { makePlayTower, makeSpringRider } from './yardProps';
import { makeLanternPost, makeBunting, makeDatePalm, makeFingerpost } from './props';
import { makeShrub } from './foliage';
import { addPanes } from './canalParts';
import { makeMuseum } from './museum';
import { MUSEUM, MUSEUM_POST, MUSEUM_STEPS } from './museumGeom';
import { makeClippedCypress, makeTownHall } from './townHall';
import { makeMarketHall, makeProduce, makeStallAwning } from './marketHall';
import { DirectBuilder } from './meshbuilder';
import { bakeSteps } from './bake';
import { SEAFRONT_LAYOUT, buildDistrictBlocksSteps, type DistrictData, type InstanceSink } from './layout';
import { MILLIE_WALL } from './muralsGeom';
import { standing } from './sideWalls';
import { emitArt } from './streetArt';
import { signTexture, masonryTextures, concreteTexture, waterNormalTexture } from './textures';
import type { ColliderGrid, District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import { HILL_DX } from './hillOffset';
import { TRIP_STATUE } from './schoolTripLogic';
import { groundAroundMetro } from './metro';
import { buildBaetuloSite, buildPompeuFabraAndCurbs } from './plazaLandmarks';
import { buildMercatCivicExtras } from './civicLandmarks';


let cachedPlayMat: THREE.MeshStandardMaterial | undefined;
function getPlayMat() {
  if (!cachedPlayMat) {
    const c = concreteTexture('#c4583f');
    cachedPlayMat = new THREE.MeshStandardMaterial({
      map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: c.roughnessMap, roughness: 0.92,
    });
    cachedPlayMat.userData.noFade = true;
  }
  return cachedPlayMat;
}
let cachedDigEarthMat: THREE.MeshStandardMaterial | undefined;
function getDigEarthMat() {
  if (!cachedDigEarthMat) {
    const c = concreteTexture('#b59a74');
    cachedDigEarthMat = new THREE.MeshStandardMaterial({
      map: c.map, normalMap: c.normalMap, normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: c.roughnessMap, roughness: 0.96,
    });
    cachedDigEarthMat.userData.noFade = true;
  }
  return cachedDigEarthMat;
}
let cachedRomanStoneMat: THREE.MeshStandardMaterial | undefined;
function getRomanStoneMat() {
  if (!cachedRomanStoneMat) {
    const m = masonryTextures('#cdbb9a');
    cachedRomanStoneMat = new THREE.MeshStandardMaterial({
      map: m.map, normalMap: m.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: m.roughnessMap, roughness: 0.94,
    });
  }
  return cachedRomanStoneMat;
}

let cachedFountainWaterMat: THREE.MeshStandardMaterial | undefined;
function getFountainWaterMat() {
  if (!cachedFountainWaterMat) {
    const wn = waterNormalTexture();
    wn.repeat.set(3, 3);
    cachedFountainWaterMat = new THREE.MeshStandardMaterial({
      color: 0x4b9bc0, roughness: 0.1, metalness: 0.2, envMapIntensity: 1.4,
      normalMap: wn, normalScale: new THREE.Vector2(0.65, 0.65),
      transparent: true, opacity: 0.86,
    });
  }
  return cachedFountainWaterMat;
}

let cachedTownWall: THREE.MeshStandardMaterial | undefined;
/** The town's plaster in the town hall's cream. */
function townWall(plaster: THREE.MeshStandardMaterial) {
  if (!cachedTownWall) cachedTownWall = new THREE.MeshStandardMaterial({ color: 0xf0e8d8, map: plaster.map, normalMap: plaster.normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.92 });
  return cachedTownWall;
}

/** Where things are, shared with the runtime systems (plazaLife.ts) and the level. */
export const PLAZA = {
  id: 'plaza',
  z0: 101,
  /** The middle of the square: NPCs are hidden and paused when Millie is far from it. */
  center: { x: 0, z: 128 },
  square: { x0: -20, x1: 20, z0: 101, z1: 155 },
  street: { x0: -65, x1: 62, z0: 155, z1: 161 },
  /** Plaça de Pompeu Fabra: the square off Carrer Major's north side with the metro entrance (`metro` in the layout data). */
  metroSquare: { x0: 14, x1: 48, z0: 161, z1: 200 },
  fountain: { x: 0, z: 114, r: 2.7 },
  /** A small drinking fountain by the square's entrance. */
  drink: { x: -18.6, z: 103.4 },
  kiosk: { x: -13, z: 106 },
  paper: { x: -11.5, z: 106.2 },
  grandpa: { x: -6, z: 121.7 },
  terrace: { x0: -19.5, x1: -10, z0: 123, z1: 134.5 },
  tables: [[-17, 125], [-13.5, 127.6], [-17, 130.2], [-13.5, 132.8]] as [number, number][],
  waiter: { x: -9.2, z: 128.6 },
  /** The market hall: its front is the -x side. A lane (`lane`) runs between it and the next house. */
  market: { x0: 20, x1: 41, z0: 102, z1: 130 },
  lane: { x0: 20, x1: 40.6, z0: 130, z1: 134 },
  /** The stalls out front, either side of the way to the middle door. */
  stall: { x0: 10.6, x1: 16.6, z0: 109.6, z1: 111 },
  flowerStall: { x0: 10.6, x1: 16.6, z0: 120.4, z1: 121.8 },
  butcher: { x: 13.6, z: 111.8 },
  florist: { x: 13.6, z: 122.6 },
  /** Where Millie stands to snatch the botifarra off the counter. */
  grab: { x: 13.6, z: 108.9 },
  /** The open ground past the flower stall where the frisbee regular plays. */
  fetch: { x0: 5, x1: 17.5, z0: 125.5, z1: 137 },
  regular: { x: 12.5, z: 133.5 },
  lamps: [[-6, 104.2], [6, 104.2], [-5.5, 133.5], [4, 134.5], [-50, 160.4], [-25, 155.6], [0, 160.4], [25, 155.6], [50, 160.4], [-9.5, 146], [9, 146]] as [number, number][],
  /** The first two are the town hall's clipped cypresses, the third the palm beside it; the rest are planes. */
  trees: [[-18.65, 142.95], [-18.65, 149.05], [-17.2, 136], [16.2, 139.5], [16.2, 146], [16.2, 152.5], [-6, 151.5], [-17, 121]] as [number, number][],
  /** Pedestrian paths for the town's walkers. */
  pedPaths: [
    [[-1.4, 99], [-8, 108], [-9, 120], [-2.5, 136], [-13, 142], [-13, 157.6], [-50, 157.8]],
    [[50, 158.4], [12.5, 158.2], [12.5, 143], [6.5, 137], [8, 124], [7.6, 108], [1.4, 99]],
    [[-58, 157.2], [-20, 157.4], [20, 157.2], [58, 157.4]],
    [[-8, 133], [0, 135], [5.5, 134], [5.5, 124], [-7, 124]],
    [[20, 158.2], [20, 176], [36, 184], [44, 176], [44, 158.4]],
  ] as [number, number][][],
};


export interface PlazaEnv {
  groundY: number;
  grid: ColliderGrid;
  layout: DistrictData;
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) => THREE.Mesh;
  newInstancer: () => InstanceSink & { build(assign: (x: number, z: number) => THREE.Object3D): void };
  mats: {
    flag: THREE.Material; flagTile: number;
    panot: THREE.Material; panotTile: number;
    wall: THREE.MeshStandardMaterial;
    litWindow: THREE.Material;
    darkWindow: THREE.Material;
    iron: THREE.Material;
    /** Shared by every lamp so day/night changes reach lamps built later. */
    lampGlass: THREE.MeshStandardMaterial;
  };
  r: () => number;
}

/** The plaza as a streamable district. */
export function makePlazaDistrict(env: PlazaEnv): District {
  const { groundY: Y } = env;
  const d: District = {
    id: PLAZA.id, label: env.layout.label, bounds: env.layout.bounds, root: new THREE.Group(),
    floor: () => Y,
    surface: () => 'paving',
    built: false, baked: false, state: 'standin',
    build: () => buildPlazaSteps(env, d),
    bake: () => bakeSteps(d.root, PLAZA.z0),
    unload: () => {
      freeTree(d.root);
      d.root.clear();
    },
  };
  d.root.name = PLAZA.id;
  return d;
}

function* buildPlazaSteps(env: PlazaEnv, d: District): Generator<void, void, void> {
  const { groundY: Y, grid, mats, r } = env;
  const root = d.root;
  const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    root.add(o);
    return o;
  };
  const addBox = (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, district: PLAZA.id });
  const addCircle = (x: number, z: number, rr: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => {
    const c: CircleCollider = { x, z, r: rr, top, kind, canPee, canWhirl, marked: false, district: PLAZA.id };
    if (canWhirl || kind === 'tree') c.obstacle = { x, z, r: rr, kind: 'pole' };
    else if (['bench', 'bin', 'fountain', 'table'].includes(kind)) c.obstacle = { x, z, r: rr, kind: 'furniture' };
    grid.addCircle(c);
  };

  // ---- Ground: flagstones on the square, pavers elsewhere ----
  root.add(env.ground(-20, 20, 101, 155, Y + 0.002, mats.flag, mats.flagTile));
  root.add(env.ground(-65, 62, 155, 161, Y, mats.panot, mats.panotTile));
  for (const [x0, x1] of [[-65, -20], [20, 62]]) root.add(env.ground(x0, x1, 139, 155, Y, mats.panot, mats.panotTile));
  // The yards behind the market square's houses (the -x one is open, see clampBounds).
  for (const [x0, x1] of [[-70, -41], [41, 70]]) root.add(env.ground(x0, x1, 101, 139, Y, mats.panot, mats.panotTile));
  // The way up to Dalt de la Vila, through the north side of Carrer Major at the foot of the climb.
  // The Museu's front stands back from the corner, so the paving runs on to its glass.
  root.add(env.ground(HILL_DX - 3.2, MUSEUM.x, 161, 173.2, Y + 0.001, mats.panot, mats.panotTile));
  // Plaça de Pompeu Fabra: the metro square off Carrer Major's north side, running back to the
  // next row of houses. Paved around the stairwell (the entrance itself is resident, built in
  // level.ts), with plane trees down both sides, benches, a drinking fountain, a small playground
  // and a corner bar.
  {
    const MS = PLAZA.metroSquare;
    for (const [gx0, gx1, gz0, gz1] of groundAroundMetro(MS.x0, MS.x1, MS.z0, MS.z1, SEAFRONT_LAYOUT.metros.find((m) => m.id === 'plaza')!)) {
      root.add(env.ground(gx0, gx1, gz0, gz1, Y + 0.001, mats.panot, mats.panotTile));
    }
    let seed = 500;
    const tree = function* (x: number, z: number) {
      yield;
      const t = makePlaneTree(seed++);
      place(t.group, x, Y, z);
      addCircle(x, z, t.radius, Y + 4, 'tree', true, false);
    };
    for (let z = 176; z <= 194; z += 6) { yield* tree(MS.x0 + 2.5, z); yield* tree(MS.x1 - 2.5, z); }
    for (const x of [21, 28]) yield* tree(x, MS.z1 - 2.5);
    for (const [bx, bz, ry] of [[MS.x0 + 5.5, 182, -Math.PI / 2], [MS.x0 + 5.5, 190, -Math.PI / 2], [MS.x1 - 5.5, 182, Math.PI / 2], [MS.x1 - 5.5, 190, Math.PI / 2]] as const) {
      place(makeBench(), bx, Y, bz, ry);
      addBox({ x0: bx - 0.35, x1: bx + 0.35, z0: bz - 0.95, z1: bz + 0.95, top: Y + 0.5, kind: 'bench' });
    }
    place(makeFountain(), 31, Y, 179);
    addCircle(31, 179, 0.25, Y + 1.1, 'fountain', true, false);
    // A small playground on a soft red floor.
    yield;
    const playGround = env.ground(25, 33, 186, 194, Y + 0.006, getPlayMat(), 3);
    playGround.userData.baked = true;
    root.add(playGround);
    yield;
    place(makePlayTower(), 27.6, Y, 188.6);
    addBox({ x0: 26.75, x1: 28.45, z0: 187.75, z1: 189.45, top: Y + 2.6, kind: 'play' });
    addBox({ x0: 28.45, x1: 30.9, z0: 188.25, z1: 188.95, top: Y + 0.7, kind: 'play' });
    for (const [rx, rz, col] of [[27, 192, 0x8bcb3c], [30, 192.4, 0xffb020]] as const) {
      yield;
      place(makeSpringRider(col), rx, Y, rz, 0.4);
      addCircle(rx, rz, 0.42, Y + 1, 'rider', false, false);
    }
    // The corner bar, with a couple of tables out front.
    place(makeKiosk(0x2f6b4f), 40, Y, 196.5, Math.PI);
    addBox({ x0: 38.4, x1: 41.6, z0: 195.3, z1: 197.7, top: Y + 3, kind: 'kiosk' });
    const barSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.5, 0.06),
      new THREE.MeshStandardMaterial({ map: signTexture('Bar El Racó', 'Cafè · Entrepans', '#2f6b4f', { aspect: 2.4 / 0.5 }), roughness: 0.6 }),
    );
    place(barSign, 40, Y + 3.3, 195.25);
    for (const tx of [37, 43]) {
      const chairRy = r() * 3;
      place(makeCafeSet(0x2f6b4f), tx, Y, 193.6, chairRy);
      addCircle(tx, 193.6, 0.5, Y + 0.8, 'table', false, false);
      for (const [cx, cz] of cafeChairs(tx, 193.6, chairRy)) addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false);
    }
    for (const [lx, lz] of [[MS.x0 + 1, MS.z0 + 13], [MS.x1 - 1, MS.z0 + 13], [MS.x0 + 1, MS.z1 - 1], [MS.x1 - 1, MS.z1 - 1]]) {
      const lamp = makeLanternPost();
      lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = mats.lampGlass; });
      place(lamp.group, lx, Y, lz);
      addCircle(lx, lz, lamp.radius, Y + 9, 'lamp', true, true);
      addCircle(lx, lz, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
    }
    yield;
    buildPompeuFabraAndCurbs(root, PLAZA.trees.slice(2), { groundY: Y, addBox, addCircle });
  }
  // ---- Baetulo: excavated Roman town remains (Termes + Jardí de Quint Licini) on Carrer Major ----
  {
    const R = { x0: -40, x1: -20, z0: 161, z1: 173 };
    const pitY = Y - 0.6;
    yield;
    const digFloor = env.ground(R.x0, R.x1, R.z0, R.z1, pitY, getDigEarthMat(), 3);
    digFloor.userData.baked = true;
    root.add(digFloor);
    yield;
    buildBaetuloSite(root, {
      groundY: Y,
      romanStoneMat: getRomanStoneMat(),
      fountainWaterMat: getFountainWaterMat(),
      addBox,
      addCircle,
    });
  }
  root.add(env.ground(-41, -20, 101, 139, Y - 0.001, mats.panot, mats.panotTile));
  root.add(env.ground(20, 41, 101, 139, Y - 0.001, mats.panot, mats.panotTile));
  yield;

  // ---- Buildings from the layout data ----
  const builder = new DirectBuilder(PLAZA.z0);
  const inst = env.newInstancer();
  const boxes: BoxCollider[] = [];
  const blocks = buildDistrictBlocksSteps(env.layout, {
    groundY: Y, builder, wallMat: mats.wall, inst, boxes,
    litWindowMat: mats.litWindow, darkWindowMat: mats.darkWindow, ironMat: mats.iron, r,
  });
  while (!blocks.next().done) yield;
  for (const b of boxes) grid.addBox(b);

  // ---- Casa de la Vila (townHall.ts), on the block marked `landmark`, facing the square ----
  {
    const b = standing(env.layout.blocks).find((q) => q.landmark && q.x1 === PLAZA.square.x0)!, cz = (b.z0 + b.z1) / 2;
    const hall = yield* makeTownHall(b.z1 - b.z0, b.x1 - b.x0, townWall(mats.wall), mats.lampGlass, mats.iron);
    // Merged on its own first: its outermost stones cross the district's chunk line at z 101.
    yield* bakeSteps(hall.group, 0, false);
    place(hall.group, b.x1, Y, cz, Math.PI / 2);
    addPanes(inst, hall.panes.map((p) => ({ ...p, x: p.z, z: -p.x, ry: p.ry + Math.PI / 2 })), b.x1, Y, cz, mats.litWindow, mats.darkWindow);
    yield;
  }

  // ---- The Museu (museum.ts), a quarter drum on the corner at the foot of the climb ----
  {
    const Q = MUSEUM, turn = Math.PI / 4, c = Math.cos(turn), s = Math.sin(turn);
    const museu = yield* makeMuseum(Q.r, mats.lampGlass, mats.iron);
    yield* bakeSteps(museu.group, 0, false);
    place(museu.group, Q.x, Y, Q.z, turn);
    addPanes(inst, museu.panes.map((p) => ({ ...p, x: p.x * c + p.z * s, z: p.z * c - p.x * s, ry: p.ry + turn })), Q.x, Y, Q.z, mats.litWindow, mats.darkWindow);
    for (const [x0, x1, z0] of MUSEUM_STEPS) addBox({ x0, x1, z0, z1: Q.z, top: Y + 16.5, kind: 'building' });
    // The marble legionary by the door; schoolTrip.ts places it, turned to face the class.
    const lx = TRIP_STATUE.x + HILL_DX, lz = TRIP_STATUE.z;
    addBox({ x0: lx - 0.55, x1: lx + 0.55, z0: lz - 0.75, z1: lz + 0.6, top: Y + 3, kind: 'monument' });
    addCircle(MUSEUM_POST.x, MUSEUM_POST.z, 0.12, Y + 2.85, 'pole', true, true);
    yield;
  }

  // ---- The market hall (marketHall.ts) ----
  const MK = PLAZA.market;
  const MX = (MK.x0 + MK.x1) / 2, MZ = (MK.z0 + MK.z1) / 2;
  const hall = yield* makeMarketHall(MK.z1 - MK.z0, MK.x1 - MK.x0, mats.lampGlass, mats.iron);
  // Merged on its own first, so it stays whole across the district's chunk lines.
  yield* bakeSteps(hall.group, 0, false);
  place(hall.group, MX, Y, MZ, Math.PI / 2);
  addPanes(inst, hall.panes.map((p) => ({ ...p, x: p.z, z: -p.x, ry: p.ry + Math.PI / 2 })), MX, Y, MZ, mats.litWindow, mats.darkWindow);
  yield;
  // Square planters flanking the market door and the square entrance.
  const potMat = M(0xb2563a, 0.85);
  for (const [i, [px, pz]] of ([[MK.x0 - 0.5, MZ - 3.3], [MK.x0 - 0.5, MZ + 3.3], [-5.2, 102.2], [5.2, 102.2]] as [number, number][]).entries()) {
    place(cyl(0.28, 0.21, 0.42, potMat, 10), px, Y + 0.21, pz);
    place(makeShrub(i, 0.4, 0.36), px, Y + 0.7, pz);
    addBox({ x0: px - 0.35, x1: px + 0.35, z0: pz - 0.35, z1: pz + 0.35, top: Y + 1.0, kind: 'planter' });
  }
  // The lane beside it ends at a wall with a gate, and Millie's mural looks down it from the next house.
  const LN = PLAZA.lane;
  builder.addBox(LN.x1, Y, LN.z0, MK.x1, Y + 3, LN.z1, 0xd9cbb0);
  builder.addBox(LN.x1 - 0.1, Y + 3, LN.z0, MK.x1 + 0.1, Y + 3.12, LN.z1, 0xa85a3c);
  for (const [z0, z1] of [[131, 131.96], [132.04, 133]]) builder.addBox(LN.x1 - 0.06, Y + 0.06, z0, LN.x1, Y + 2.4, z1, 0x3d5a47);
  addBox({ x0: LN.x1, x1: MK.x1, z0: LN.z0, z1: LN.z1, top: Y + 9, kind: 'building' });
  emitArt(inst, 'mural', 6, [(MILLIE_WALL.s0 + MILLIE_WALL.s1) / 2, (MILLIE_WALL.y0 + MILLIE_WALL.y1) / 2 + Y, MILLIE_WALL.at - 0.015], Math.PI);
  // MERCAT between the door and its window.
  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.62, 0.08), new THREE.MeshStandardMaterial({ map: signTexture('MERCAT', 'Market hall', '#e5487a', { aspect: 6.8 }), roughness: 0.7 }));
  place(sign, MK.x0 - 0.1, Y + 4.32, MZ, -Math.PI / 2);
  yield;

  // ---- The butcher's stall (west) and produce/flower stall (east) out front ----
  const S = PLAZA.stall;
  builder.addBox(S.x0, Y, S.z0, S.x1, Y + 0.95, S.z1, 0xf4f1ea);
  for (let x = S.x0; x < S.x1 - 0.1; x += 0.6) builder.addBox(x, Y + 0.1, S.z0 - 0.01, x + 0.3, Y + 0.85, S.z0, 0xc23b32);
  builder.addBox(S.x0 - 0.1, Y + 0.95, S.z0 - 0.1, S.x1 + 0.1, Y + 1.02, S.z1 + 0.1, 0x9a8a78); // counter top
  for (const x of [S.x0 + 0.05, S.x1 - 0.12]) builder.addBox(x, Y, S.z1 + 0.6, x + 0.07, Y + 2.6, S.z1 + 0.67, 0x3d3d45);
  place(makeStallAwning(6.6, 2.6, 0xc23b32), (S.x0 + S.x1) / 2, Y + 2.62, (S.z0 + S.z1) / 2 + 0.1);
  // Strings of sausages hanging under the awning (the one on the counter is a prop in plazaLife).
  const saus = M(0x7a2a22, 0.6);
  for (let i = 0; i < 5; i++) {
    const s = cyl(0.05, 0.05, 0.42, saus, 6);
    place(s, S.x0 + 0.8 + i * 1.1, Y + 2.2, S.z0 + 0.2);
  }
  const stallSign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 0.06), new THREE.MeshStandardMaterial({ map: signTexture('Carnisseria', 'Butcher', '#c23b32', { aspect: 3.2 / 0.55 }), roughness: 0.7 }));
  place(stallSign, (S.x0 + S.x1) / 2, Y + 3.2, S.z1 + 0.62);
  addBox({ x0: S.x0, x1: S.x1, z0: S.z0, z1: S.z1, top: Y + 1.0, kind: 'stall' });
  yield;

  // East stall: flowers and market produce under a green-and-cream awning.
  const FST = PLAZA.flowerStall;
  builder.addBox(FST.x0, Y, FST.z0, FST.x1, Y + 0.9, FST.z1, 0x8c7362);
  builder.addBox(FST.x0 - 0.1, Y + 0.9, FST.z0 - 0.1, FST.x1 + 0.1, Y + 0.98, FST.z1 + 0.1, 0xd8cdb8);
  for (const x of [FST.x0 + 0.05, FST.x1 - 0.12]) builder.addBox(x, Y, FST.z1 + 0.6, x + 0.07, Y + 2.6, FST.z1 + 0.67, 0x3d3d45);
  place(makeStallAwning(6.6, 2.6, 0x2f6b4f), (FST.x0 + FST.x1) / 2, Y + 2.62, (FST.z0 + FST.z1) / 2 + 0.1);
  const blooms = [[0xe5487a, 0xf4a3bf], [0xffb020, 0xffd257], [0xf4f1ea, 0xe8d45c], [0xf28a1e, 0xd9382c], [0x8f6fc4, 0xc3a6e8]];
  for (let i = 0; i < 5; i++) place(makeProduce(0.95, 1.1, [...blooms[i], 0x5f8a34], 0.06), FST.x0 + 0.62 + i * 1.19, Y + 1.04, (FST.z0 + FST.z1) / 2);
  addBox({ x0: FST.x0, x1: FST.x1, z0: FST.z0, z1: FST.z1, top: Y + 1.0, kind: 'stall' });
  yield;

  // ---- The fountain: a stone basin, a column and a spouting bowl ----
  const F = PLAZA.fountain;
  const stoneM = M(0xd9cfbd, 0.85);
  const copingM = M(0xe6dcc8, 0.82);
  const basin = cyl(F.r - 0.1, F.r, 0.55, stoneM, 28);
  place(basin, F.x, Y + 0.275, F.z);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(F.r - 0.14, 0.11, 8, 28), copingM);
  rim.rotation.x = Math.PI / 2;
  place(rim, F.x, Y + 0.56, F.z);
  yield;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(F.r - 0.28, F.r - 0.28, 0.05, 28), getFountainWaterMat());
  water.userData.dynamic = true;
  place(water, F.x, Y + 0.51, F.z);
  place(cyl(0.35, 0.5, 1.6, stoneM, 12), F.x, Y + 1.0, F.z);
  place(cyl(1.0, 0.25, 0.3, stoneM, 16), F.x, Y + 1.9, F.z);
  place(cyl(0.12, 0.18, 0.7, stoneM, 8), F.x, Y + 2.35, F.z);
  const nozzle = cyl(0.05, 0.08, 0.16, M(0xa88246, 0.35, 0.7), 8);
  place(nozzle, F.x, Y + 2.76, F.z);
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.0, 14, 1, true), M(0xbfe6ff, 0.1, 0, { transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  spout.rotation.x = Math.PI;
  place(spout, F.x, Y + 2.2, F.z);
  spout.userData.dynamic = true; // see-through: keep it out of the bake
  addCircle(F.x, F.z, F.r, Y + 0.6, 'fountain', true, false);
  place(makeFountain(), PLAZA.drink.x, Y, PLAZA.drink.z, Math.PI / 2);
  addCircle(PLAZA.drink.x, PLAZA.drink.z, 0.25, Y + 1.1, 'fountain', true, false);
  yield;

  // ---- Plane trees, lamps, benches ----
  for (let i = 0; i < PLAZA.trees.length; i++) {
    const [x, z] = PLAZA.trees[i];
    const turn = r() * Math.PI;
    if (i < 2) { place(makeClippedCypress(6.6), x, Y, z, turn); addCircle(x, z, 0.42, Y + 3.4, 'tree', true, true); yield; continue; }
    if (i === 2) { place(makeDatePalm(300, 10.5).group, x, Y, z, turn); addCircle(x, z, 0.4, Y + 3.4, 'tree', true, true); yield; continue; }
    const t = makePlaneTree(300 + i);
    place(t.group, x, Y, z, turn);
    addCircle(x, z, t.radius, Y + 3.4, 'tree', true, true);
    yield;
  }
  for (const [x, z] of PLAZA.lamps) {
    const lamp = makeLanternPost();
    lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = mats.lampGlass; });
    place(lamp.group, x, Y, z);
    addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
    addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
  }
  yield;
  // Benches: the grandpa's facing the fountain, two more around it (the way out of the butcher's stall stays clear).
  const bench = (x: number, z: number, facing: '+z' | '-z' | '+x' | '-x') => {
    const ry = facing === '+z' ? 0 : facing === '-z' ? Math.PI : facing === '+x' ? Math.PI / 2 : -Math.PI / 2;
    place(makeBench(), x, Y, z, ry);
    const along = facing === '+z' || facing === '-z';
    addBox({ x0: x - (along ? 0.9 : 0.5), x1: x + (along ? 0.9 : 0.5), z0: z - (along ? 0.5 : 0.9), z1: z + (along ? 0.5 : 0.9), top: Y + 0.5, kind: 'bench' });
  };
  bench(PLAZA.grandpa.x, PLAZA.grandpa.z + 0.1, '-z');
  bench(6, 121.8, '-z');
  bench(-9.5, 112, '+x');
  // Two more look across at the town hall.
  bench(14.9, 142.75, '-x');
  bench(14.9, 149.25, '-x');
  yield;

  // ---- The newsstand and the café terrace ----
  const K = PLAZA.kiosk;
  place(makeKiosk(0x2a5aa8), K.x, Y, K.z, Math.PI / 2);
  addBox({ x0: K.x - 0.9, x1: K.x + 0.9, z0: K.z - 1.3, z1: K.z + 1.3, top: Y + 2.8, kind: 'kiosk' });
  for (const [x, z] of PLAZA.tables) {
    const chairRy = r() * 3;
    place(makeCafeSet(0xf4f1ea), x, Y, z, chairRy);
    addCircle(x, z, 0.5, Y + 0.8, 'table', false, false);
    for (const [cx, cz] of cafeChairs(x, z, chairRy)) addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false);
  }
  const cafeSign = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 2.6), new THREE.MeshStandardMaterial({ map: signTexture('Cafè', 'Terrace', '#8bcb3c', { aspect: 2.6 / 0.7 }), roughness: 0.7 }));
  place(cafeSign, -19.9, Y + 3.4, 128.8);
  yield;

  // ---- Carrer Major: shop signs, fruit crates, bunting ----
  const shopSign = (title: string, sub: string, color: string, x: number, z: number, face: 1 | -1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 0.08), new THREE.MeshStandardMaterial({ map: signTexture(title, sub, color, { aspect: 3.4 / 0.7 }), roughness: 0.7 }));
    place(m, x, Y + 3.7, z, face > 0 ? 0 : Math.PI);
  };
  const shops: [string, string, string, number, number, 1 | -1][] = [
    ['Ferreteria', 'Hardware', '#b5700a', -42.75, 160.9, -1],
    ['Forn', 'Bakery', '#e3b45c', -18, 160.9, -1],
    ['Llibreria', 'Books', '#2a5aa8', 12, 160.9, -1],
    ['Fruiteria', 'Fruit and veg', '#5f9e4a', 2.6, 160.9, -1],
    ['Farmàcia', 'Pharmacy', '#2f9e4f', 53.25, 160.9, -1],
    ['Bar', 'Tapes i vermut', '#c23b32', -52, 155.1, 1],
    ['Merceria', 'Haberdashery', '#e5487a', 52, 155.1, 1],
  ];
  for (let i = 0; i < shops.length; i++) {
    shopSign(...shops[i]);
    if (i % 2 === 1) yield; // painting sign textures is the slow part
  }
  // The pharmacy's green cross, sticking out over the street.
  const crossM = M(0x2fd06a, 0.4, 0, { emissive: 0x1fa050, emissiveIntensity: 0.9 });
  const cross = new THREE.Group();
  cross.add(box(0.08, 0.9, 0.3, crossM), box(0.08, 0.3, 0.9, crossM));
  place(cross, 55.6, Y + 4.4, 160.2);
  cross.userData.dynamic = true;
  for (const x of [1.3, 4.3]) {
    const crate = makeFruitCrate();
    place(crate.group, x, Y, 160.3, Math.PI);
    addBox({ x0: x - 0.6, x1: x + 0.6, z0: 159.8, z1: 160.9, top: Y + 0.8, kind: 'crate' });
  }
  for (const [ax, bx] of [[-40, -10], [10, 40]]) {
    place(makeBunting(new THREE.Vector3(ax, Y + 5.4, 155.2), new THREE.Vector3(bx, Y + 5.4, 160.8)), 0, 0, 0);
  }
  // Diagonal festival bunting over the main market square + stacked wooden produce crates by the portal.
  place(makeBunting(new THREE.Vector3(-18, Y + 6.4, 108), new THREE.Vector3(-5, Y + 6.2, 134)), 0, 0, 0);
  place(makeBunting(new THREE.Vector3(18, Y + 6.4, 108), new THREE.Vector3(5, Y + 6.2, 134)), 0, 0, 0);
  for (const cx of [-4.4, 4.4]) {
    const x = MK.x0 - 1.05, z = MZ + cx;
    builder.addBox(x - 0.3, Y, z - 0.35, x + 0.3, Y + 0.45, z + 0.35, 0x8c6442);
    builder.addBox(x - 0.23, Y + 0.45, z - 0.28, x + 0.23, Y + 0.82, z + 0.28, 0xb08a5a);
  }
  place(makeFingerpost([
    { title: 'Dalt de la Vila', sub: 'Església · Mirador', color: '#8bcb3c', angle: Math.PI / 2 },
    { title: 'Plaça de la Vila', sub: 'Mercat · Carrer Major', color: '#ffb020', angle: -Math.PI / 2 },
  ]), HILL_DX - 2.5, Y, 161.4);
  addCircle(HILL_DX - 2.5, 161.4, 0.12, Y + 3.5, 'pole', true, true);
  shadowed(sign);
  yield;
  buildMercatCivicExtras(root, { groundY: Y, addCircle });
  yield;

  yield* builder.flushSteps(root);
  yield;
  inst.build(() => root);
}

/*
  Phase 6: The Marina & Breakwater (west beyond the promenade breakwater rocks).
  Connects seamlessly along x = -104 via stone quays, leads across a timber
  the street over the canal to the quay by the breakwater's root (Moll de Llevant), drops down floating timber
  pontoons beside moored boats, and runs out past the sunken boat yard along an
  armored breakwater to a green-beacon harbor lighthouse (Far del Port).

  Streamable district: builds in small slices when Millie approaches the west
  end of the promenade and tears down geometry and colliders on unload.
*/
import { freeTree } from './world';
import * as THREE from 'three';
import {
  M, box, cyl, shadowed,
  makeBench, makeSeaLamp, makeWaterBowl, makeFountain, makeBollard, makeCafeSet, cafeChairs,
} from './models';
import { makeLanternPost, makeFingerpost, makeLetterSign, makeSmallSquarePalm } from './props';
import { patchPavement } from './facadeShaders';
import { DirectBuilder } from './meshbuilder';
import { bakeSteps } from './bake';
import { type DistrictData, type InstanceSink } from './layout';
import { signTexture, slabTexture, plasterTextures, asphaltTextures } from './textures';
import type { ColliderGrid, District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import {
  BREAKWATER, BREAKWATER_Y, CANAL, QUAY_Z, MARINA_GROUND_Y,
  HARBOR, HARBOR_ROAD, HARBOR_STEPS, MARINA_WATER_Y, PONTOON_A, PONTOON_B, PONTOON_Y, TUNNEL, YARD,
  marinaFloor as marinaFloorLocal, marinaSurface as marinaSurfaceLocal,
} from './marinaGeom';
import { GORG_PIPICA } from './gorgGeom';
import { MARINA_DX, shiftX } from './marinaOffset';
import { PORT_ROUNDABOUT } from './hotelGeom';
import { buildBoatYard } from './boatYard';
import { buildHarborQuay } from './harborQuay';
import { addPanes } from './canalParts';
import { makeMooredBoat } from './boats';
import { CAPITANIA, COAST_BUMP, COAST_HALF, COAST_LINE, COAST_ZEBRA, ROW_Z, SHOP_STAIRS } from './coastGeom';
import { buildCoastShops, layCoastRoad, makeAnchor } from './coastStreet';
import { makeClubhouse } from './landmarkHouses';

export { PONTOON_Y, BREAKWATER_Y };

/** Ground height in the port, in world coordinates (marinaGeom.ts works in the marina's local frame). */
export const marinaFloor = (x: number, z: number, y?: number) => marinaFloorLocal(x - MARINA_DX, z, y);
export const marinaSurface = (x: number, z: number) => marinaSurfaceLocal(x - MARINA_DX, z);


/**
 * Anchors shared between marina geometry (marina.ts) and its runtime (marinaLife.ts, kickabout.ts),
 * in the marina's local frame. MARINA below is the same in world coordinates.
 */
export const MARINA_LOCAL = {
  id: 'marina',
  x1: -104,
  minX: -214,
  /** The pier's arm runs out past the port's far end. */
  armX1: BREAKWATER.armX1,
  armZ1: BREAKWATER.armZ1,
  maxZ: 3.6,
  minZ: -104,
  center: { x: -162, z: -40 },
  /** Where Bimba, the harbor's dog, runs about: Gorg's pipicà, across the tracks (it shares this frame). */
  romp: { x0: GORG_PIPICA.x0 + 1.4, x1: GORG_PIPICA.x1 - 1.4, z0: GORG_PIPICA.z0 + 1.4, z1: GORG_PIPICA.z1 - 1.4 },
  bowl: { x: -105.7, z: -1.95 },
  drink: { x: -120, z: -9.5 },
  sailor: { x: -124, z: -46 },
  buoyPos: { x: -169, z: -9.9 },
  fisherman: { x: -204, z: -12 },
  cratePos: { x: -209, z: -14 },
  terraceLocal: { x: -112.6, z: -11 },
  lighthouse: { x: -60, z: -100 },
  pontoonA: PONTOON_A,
  pontoonB: PONTOON_B,
  arenaBollards: [
    [-204, -18], [-190, -18], [-204, -6], [-190, -6],
  ] as [number, number][],
  lamps: [
    [-187.6, -2.7], [-204, -2.7],
    [-204, -20], [-192.8, -46], [-192.8, -72], [-192.8, -96.8], [-174, -96.7], [-152, -96.7], [-130, -96.7], [-108, -96.7], [-86, -96.7],
    [-186.2, -41], [-186.2, -63.4], [-186.2, -82.6],
  ] as [number, number][],
  /** Plain gray ones with an arm, along Carrer d'Eduard Maristany. */
  streetLamps: [[-164, -3.65], [-146, -3.65], [-128.5, -3.65], [-111, -3.65]] as [number, number][],
  boats: [
    [-118.6, -30, Math.PI / 2, 0x2a5aa8, 'sail'],
    [-118.6, -47, Math.PI / 2, 0xc8322a, 'sail'],
    [-129.4, -33, -Math.PI / 2, 0x1fc9b7, 'fisher'],
    [-129.4, -50, -Math.PI / 2, 0xe8b42c, 'sail'],
    [-144.6, -32, Math.PI / 2, 0x3d73c7, 'sail'],
    [-144.6, -49, Math.PI / 2, 0xe5487a, 'fisher'],
    [-155.4, -34, -Math.PI / 2, 0x5f7a5a, 'sail'],
    [-155.4, -48, -Math.PI / 2, 0xd9705a, 'fisher'],
  ] as readonly [number, number, number, number, 'sail' | 'fisher'][],
  pedPaths: [
    [[-106, -9.6], [-134, -9.6], [-164, -9.7], [-172, -9.9], [-179, -6], [-187, -6], [-196, -10], [-187, -6], [-179, -6], [-172, -9.6], [-164, -9.6], [-134, -9.7]],
    [[-160, -2.85], [-141.4, -2.85], [-141.4, -9.7], [-133, -9.6], [-141.4, -9.7], [-141.4, -2.85], [-160, -2.85]],
    [[-116, -2.85], [-105.4, -2.85]],
    [[-188.4, -23.4], [-188.4, -30], [-187.3, -36], [-187.3, -60], [-187.3, -83], [-190.7, -87], [-190.7, -94], [-190.7, -87], [-187.3, -83], [-187.3, -36], [-188.4, -30]],
    [[-124, -24], [-124, -52], [-124, -24]],
  ] as [number, number][][],
};

/** The marina's anchors in world coordinates (the district is built locally and shifted by MARINA_DX). */
export const MARINA = {
  ...shiftX(MARINA_LOCAL, MARINA_DX),
  boats: MARINA_LOCAL.boats.map(([x, ...rest]) => [x + MARINA_DX, ...rest]) as unknown as typeof MARINA_LOCAL.boats,
};

export interface MarinaEnv {
  groundY: number;
  grid: ColliderGrid;
  layout: DistrictData;
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number, segX?: number, segZ?: number, height?: (x: number, z: number) => number) => THREE.Mesh;
  newInstancer: () => InstanceSink & { build(assign: (x: number, z: number) => THREE.Object3D): void };
  mats: {
    conc: THREE.Material; concTile: number;
    panot: THREE.Material; panotTile: number;
    deck: THREE.Material;
    sand: THREE.Material;
    water: THREE.Material;
    litWindow: THREE.Material;
    darkWindow: THREE.Material;
    iron: THREE.Material;
    lampGlass: THREE.MeshStandardMaterial;
  };
  r: () => number;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const mtx = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) =>
  tmpM.compose(tmpP.set(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), tmpS.set(sx, sy, sz));

/** The Marina & Breakwater as a streamable waterfront district. */
export function makeMarinaDistrict(env: MarinaEnv): District {
  const d: District = {
    id: MARINA_LOCAL.id,
    label: env.layout.label,
    bounds: env.layout.bounds,
    root: new THREE.Group(),
    floor: (x, z, y) => marinaFloor(x, z, y),
    surface: (x, z) => marinaSurface(x, z),
    built: false,
    baked: false,
    state: 'standin',
    build: () => buildMarinaSteps(env, d),
    bake: () => bakeSteps(d.root, -160),
    unload: () => {
      freeTree(d.root);
      d.root.clear();
    },
  };
  d.root.name = MARINA_LOCAL.id;
  // Everything below is built in the marina's local frame; the root carries it into place.
  d.root.position.x = MARINA_DX;
  return d;
}

let cachedPortSquareMat: THREE.MeshStandardMaterial | undefined;
function getPortSquareMat() {
  if (!cachedPortSquareMat) {
    const s = slabTexture('#e3c782', 'rgba(105,86,52,0.36)');
    cachedPortSquareMat = new THREE.MeshStandardMaterial({
      map: s.map, normalMap: s.normalMap, normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: s.roughnessMap, roughness: 0.88,
    });
    cachedPortSquareMat.userData.noFade = true;
    patchPavement(cachedPortSquareMat, 'marina-yellow-sq');
  }
  return cachedPortSquareMat;
}

let cachedBoatYardMat: THREE.MeshStandardMaterial | undefined;
function getBoatYardMat() {
  if (!cachedBoatYardMat) {
    const s = slabTexture('#a4a9af', 'rgba(64,68,74,0.34)');
    cachedBoatYardMat = new THREE.MeshStandardMaterial({
      map: s.map, normalMap: s.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: s.roughnessMap, roughness: 0.92,
    });
    cachedBoatYardMat.userData.noFade = true;
    patchPavement(cachedBoatYardMat, 'marina-boat-yard');
  }
  return cachedBoatYardMat;
}

let cachedRoundaboutAsphaltMat: THREE.MeshStandardMaterial | undefined;
function getRoundaboutAsphaltMat() {
  if (!cachedRoundaboutAsphaltMat) {
    const a = asphaltTextures();
    cachedRoundaboutAsphaltMat = new THREE.MeshStandardMaterial({
      map: a.map, normalMap: a.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: a.roughnessMap, roughness: 0.94,
    });
    cachedRoundaboutAsphaltMat.userData.noFade = true;
  }
  return cachedRoundaboutAsphaltMat;
}

let cachedArmorRockMat: THREE.MeshStandardMaterial | undefined;
function getArmorRockMat() {
  if (!cachedArmorRockMat) {
    const p = plasterTextures();
    cachedArmorRockMat = new THREE.MeshStandardMaterial({
      color: 0xb4afa4, map: p.map, normalMap: p.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: p.roughnessMap, roughness: 0.95, flatShading: true,
    });
  }
  return cachedArmorRockMat;
}

function* buildMarinaSteps(env: MarinaEnv, d: District): Generator<void, void, void> {
  const { groundY: Y, grid, mats, r } = env;
  const root = d.root;
  const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    root.add(o);
    return o;
  };
  const addBox = (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, x0: b.x0 + MARINA_DX, x1: b.x1 + MARINA_DX, district: MARINA_LOCAL.id });
  const addCircle = (x: number, z: number, rr: number, top: number, kind: string, canPee: boolean, canWhirl: boolean, minY?: number) => {
    const wx = x + MARINA_DX;
    const c: CircleCollider = { x: wx, z, r: rr, top, kind, canPee, canWhirl, marked: false, district: MARINA_LOCAL.id };
    if (minY !== undefined) c.minY = minY;
    if (canWhirl || kind === 'tree') c.obstacle = { x: wx, z, r: rr, kind: 'pole' };
    else if (['bench', 'bollard', 'bin', 'fountain', 'table'].includes(kind)) c.obstacle = { x: wx, z, r: rr, kind: 'furniture' };
    grid.addCircle(c);
  };

  const builder = new DirectBuilder(-160);
  const inst = env.newInstancer();
  const botY = MARINA_WATER_Y - 1.1;

  // ---- Quays, and the canal's water ----
  // Along Carrer d'Eduard Maristany, out to the water's edge.
  root.add(env.ground(-180, -104, QUAY_Z, 4, Y + 0.002, mats.panot, mats.panotTile));
  // The Moll de Llevant quay by the breakwater's root.
  root.add(env.ground(-214, -180, -14, 4, Y + 0.002, mats.panot, mats.panotTile));
  root.add(env.ground(-214, -180, -26, -14, Y + 0.003, mats.conc, mats.concTile));

  // Underwater quay masonry walls down to basin bottom.
  const quayCol = 0xb9b2a4;
  const copingCol = 0xd8d0c0;
  builder.addBox(-180, botY, QUAY_Z - 0.05, CANAL.x0, Y + 0.01, QUAY_Z + 0.5, quayCol, { skipBottom: true });
  builder.addBox(CANAL.x1, botY, QUAY_Z - 0.05, -104, Y + 0.01, QUAY_Z + 0.5, quayCol, { skipBottom: true });
  builder.addBox(-104.3, botY, -18, -99.8, Y - 0.02, QUAY_Z + 0.4, quayCol, { skipBottom: true });
  // The canal's mouth in it: three openings between piers, dark behind.
  builder.addBox(CANAL.x0, Y - 0.62, QUAY_Z, CANAL.x1, Y - 0.01, QUAY_Z + 0.7, copingCol);
  builder.addBox(CANAL.x0, botY, QUAY_Z + 0.7, CANAL.x1, Y - 0.05, QUAY_Z + 0.9, 0x20262a);
  for (let i = 0; i <= 3; i++) { const x = CANAL.x0 + 0.2 + i * 5.2; builder.addBox(x - 0.35, botY, QUAY_Z - 0.12, x + 0.35, Y - 0.3, QUAY_Z + 0.75, quayCol); }
  // West quay east & south & west sea walls.
  builder.addBox(-180.4, botY, -26.0, -179.8, Y + 0.01, QUAY_Z, quayCol, { skipBottom: true });
  builder.addBox(BREAKWATER.x1, botY, -25.98, -180.0, Y + 0.01, -25.6, quayCol, { skipBottom: true });
  builder.addBox(-214.4, botY, -26.2, -213.8, Y + 0.01, -20.2, quayCol, { skipBottom: true });
  yield;

  // ---- Carrer d'Eduard Maristany, on along the railway, and the boat shops beside it ----
  layCoastRoad(root, Y, COAST_LINE.filter(([x]) => x <= -104), { from: -180.6, zebra: COAST_ZEBRA.x, bump: COAST_BUMP, quay: QUAY_Z, shops: { x: SHOP_STAIRS.x0, z: ROW_Z.front }, back: 3.6, bank: 0, stops: -104 });
  yield* buildCoastShops({ root, builder, Y, addBox, inst, lit: mats.litWindow, dark: mats.darkWindow });
  place(makeAnchor(), -168.6, Y, 1.8, 0.35);
  addBox({ x0: -169.5, x1: -167.7, z0: 1.1, z1: 2.5, top: Y + 1.4, kind: 'statue' });

  // ---- Capitania (yacht club), terrace, benches, fountains ----
  const CX0 = CAPITANIA.x0, CX1 = CAPITANIA.x1, CZ0 = ROW_Z.front, CZ1 = 3.5;
  {
    const club = makeClubhouse(CX1 - CX0, CZ1 - CZ0);
    place(club.group, (CX0 + CX1) / 2, Y, (CZ0 + CZ1) / 2);
    addPanes(inst, club.panes, (CX0 + CX1) / 2, Y, (CZ0 + CZ1) / 2, mats.litWindow, mats.darkWindow);
  }
  addBox({ x0: CX0 - 0.1, x1: CX1 + 0.1, z0: CZ0 - 0.15, z1: CZ1 + 0.1, top: Y + 6.6, kind: 'building' });
  // The colonnade that carries the deck in front (makeClubhouse).
  for (let i = 0; i < 7; i++) addCircle(CX0 + 0.4 + i * ((CX1 - CX0 - 0.8) / 6), CZ0 - 1.65, 0.18, Y + 3.1, 'pillar', false, false);
  const capSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.8, 0.1),
    new THREE.MeshStandardMaterial({ map: signTexture('PORT · CAPITANIA', 'Nàutic', '#3d73c7', { aspect: 5.6 / 0.8 }), roughness: 0.6 }),
  );
  place(capSign, (CX0 + CX1) / 2, Y + 3.88, CZ0 - 1.95);

  for (const [tx, tz] of [[-112.6, -11], [-107.6, -11]] as [number, number][]) {
    const chairRy = r() * 3;
    place(makeCafeSet(0x284c75), tx, Y, tz, chairRy);
    addCircle(tx, tz, 0.5, Y + 0.8, 'table', false, false);
    for (const [cx, cz] of cafeChairs(tx, tz, chairRy)) addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false);
  }
  for (const [bx, bz] of [[-117.4, -11.4], [-136, -11.4], [-186, -16.2]]) {
    place(makeBench(), bx, Y, bz, 0);
    addBox({ x0: bx - 0.9, x1: bx + 0.9, z0: bz - 0.45, z1: bz + 0.45, top: Y + 0.5, kind: 'bench', face: [0, 1] });
  }
  place(makeFountain(), MARINA_LOCAL.drink.x, Y, MARINA_LOCAL.drink.z, Math.PI / 2);
  addCircle(MARINA_LOCAL.drink.x, MARINA_LOCAL.drink.z, 0.25, Y + 1.1, 'fountain', true, false);
  for (const [x, z] of MARINA_LOCAL.lamps) {
    const lamp = makeLanternPost();
    lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = mats.lampGlass; });
    const ly = marinaFloorLocal(x, z);
    place(lamp.group, x, ly, z);
    addCircle(x, z, lamp.radius, ly + 9, 'lamp', true, true);
    addCircle(x, z, lamp.foot.r, ly + lamp.foot.h, 'lampFoot', false, false);
  }
  for (const [x, z] of MARINA_LOCAL.streetLamps) {
    const lamp = makeSeaLamp();
    lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = mats.lampGlass; });
    place(lamp.group, x, Y, z, Math.PI / 2); // the arm over the roadway
    addCircle(x, z, lamp.radius + 0.04, Y + 6.5, 'lamp', true, true);
  }
  yield;

  // ---- On the open quay: crab pots by the water, and a bowl of water outside the bait shop ----
  place(makeWaterBowl(), MARINA_LOCAL.bowl.x, Y, MARINA_LOCAL.bowl.z);
  {
    // Pots stacked three and two, their netting as thin bars.
    [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1]].forEach(([i, k]) => {
      const px = -143.4 + i * 0.78, py = Y + k * 0.46, pz = QUAY_Z + 0.25;
      for (const e of [0, 1]) for (const f of [0, 1]) builder.addBox(px + e * 0.68, py, pz + f * 0.5, px + e * 0.68 + 0.04, py + 0.44, pz + f * 0.5 + 0.04, 0x7a5a3c);
      for (let n = 0; n < 5; n++) { const y = py + 0.02 + n * 0.1; for (const f of [0, 0.51]) builder.addBox(px, y, pz + f, px + 0.72, y + 0.018, pz + f + 0.02, 0x2f6b6a, { cast: false }); for (const e of [0, 0.7]) builder.addBox(px + e, y, pz, px + e + 0.02, y + 0.018, pz + 0.54, 0x2f6b6a, { cast: false }); }
      builder.addBox(px, py + 0.42, pz, px + 0.72, py + 0.45, pz + 0.54, 0x3d8583);
    });
    addBox({ x0: -143.5, x1: -141, z0: QUAY_Z, z1: QUAY_Z + 0.85, top: Y + 0.95, kind: 'crates' });
  }
  yield;

  // ---- The Port Badalona square, roundabout behind the hotel, and gray boat yard ----
  // Continues the yellow-paved small-palm square from Hotel Marinada's front (level.ts) across
  // x = 258 (local -214), with the blue "Port Badalona" letters facing the promenade, the small
  // roundabout at the end of Carrer d'Eduard Maristany behind the hotel's harbor corner, and the
  // gray poured-concrete boat yard (varador) toward the breakwater (ICGC 2025 aerial).
  const portSq = env.ground(-214, -204.2, -15.4, -2.4, Y + 0.005, getPortSquareMat(), 2.4);
  portSq.userData.baked = true;
  root.add(portSq);
  // Gray industrial poured-concrete boat yard (varador) on West Quay beside the breakwater.
  const boatYard = env.ground(-214, -180, -26, -15.4, Y + 0.004, getBoatYardMat(), 3.2);
  boatYard.userData.baked = true;
  root.add(boatYard);
  // Small roundabout (rotunda) where Carrer d'Eduard Maristany curves behind Hotel Marinada.
  {
    const RX = PORT_ROUNDABOUT.x, RZ = PORT_ROUNDABOUT.z;
    const rd = env.ground(PORT_ROUNDABOUT.x0, PORT_ROUNDABOUT.x1, PORT_ROUNDABOUT.z0, PORT_ROUNDABOUT.z1, Y + 0.006, getRoundaboutAsphaltMat(), 4);
    rd.userData.baked = true;
    root.add(rd);
    // Raised circular stone island with a compact coastal olive/shrub centerpiece (merges into
    // marina's vertex-colored batch without pulling an extra foliage shader bucket into marina).
    const island = cyl(0.95, PORT_ROUNDABOUT.islandR, 0.16, M(0xd6d0c2, 0.85), 18);
    place(island, RX, Y + 0.08, RZ);
    const soil = cyl(0.74, 0.74, 0.18, M(0x524232, 0.95), 14);
    place(soil, RX, Y + 0.09, RZ);
    const bush = cyl(0.42, 0.56, 0.42, M(0x4b6e3f, 0.92), 10);
    place(bush, RX, Y + 0.36, RZ);
    const topCap = cyl(0.18, 0.42, 0.22, M(0x587d4a, 0.9), 10);
    place(topCap, RX, Y + 0.66, RZ);
    addCircle(RX, RZ, PORT_ROUNDABOUT.islandR, Y + 0.85, 'planter', true, false);
    // White ring segments around the roundabout & crosswalk into the port promenade.
    const lineM = M(0xf2efe6, 0.8);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const dash = box(0.42, 0.01, 0.1, lineM);
      dash.position.set(RX + Math.cos(a) * 1.75, Y + 0.012, RZ + Math.sin(a) * 1.75);
      dash.rotation.y = -a + Math.PI / 2;
      root.add(dash);
    }
    for (let z = -1.7; z <= 2.9; z += 0.85) {
      const stripe = box(1.5, 0.01, 0.38, lineM);
      stripe.position.set(-207.7, Y + 0.013, z);
      root.add(stripe);
    }
  }
  yield;
  {
    const letters = yield* makeLetterSign([{ text: 'Port', indent: 0.35 }, { text: 'Badalona' }], { color: 0x2f86d6, height: 1.45, depth: 0.32 });
    const sign = new THREE.Group();
    const plinthW = letters.width + 0.5;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(plinthW, 0.55, 1.1), M(0xf1efe9, 0.6));
    plinth.position.y = 0.275;
    sign.add(plinth);
    letters.mesh.position.y = 0.55;
    sign.add(letters.mesh);
    // Facing -x (toward the promenade), reading toward +z: the breakwater is on the left.
    const sz = -8.4, sx = -205.8;
    place(sign, sx, Y, sz, -Math.PI / 2);
    addBox({ x0: sx - 0.6, x1: sx + 0.6, z0: sz - plinthW / 2, z1: sz + plinthW / 2, top: Y + 0.55 + letters.height, kind: 'statue' });
  }
  // Continuation of the yellow square's neat grid of small palms (clear of the crates and the
  // viewing apron directly in front of the "Port Badalona" letters).
  const palmRows: [number, number][] = [];
  for (const px of [-212.4, -210.0, -207.6]) {
    for (const pz of [-14.0, -11.4, -8.8, -6.2, -3.6]) {
      if (pz < -12.5 && px > -211) continue; // clear of fish & rope crates
      if (px > -208.5 && pz > -10.5 && pz < -5.2) continue; // clear apron in front of the letters
      palmRows.push([px, pz]);
    }
  }
  for (const [i, [px, pz]] of palmRows.entries()) {
    const palm = makeSmallSquarePalm(70 + i * 13);
    place(palm.group, px, Y, pz, i * 1.1);
    addCircle(px, pz, palm.radius, Y + 2.8, 'tree', true, false);
    if (i % 3 === 2) yield;
  }
  // ---- Moll de Llevant: the open quay (the kids' kickabout), mooring bollards, safety rails ----
  for (const [bx, bz] of MARINA_LOCAL.arenaBollards) {
    const b = makeBollard();
    b.scale.setScalar(1.25);
    place(b, bx, Y, bz);
    addCircle(bx, bz, 0.18, Y + 1.1, 'bollard', true, true);
    builder.addBox(bx + 0.32, Y, bz - 0.24, bx + 0.76, Y + 0.22, bz + 0.2, 0xc99c62);
  }
  // Fish & rope crates on West Quay (where the marina gulls perch).
  builder.addBox(-210.4, Y, -15.0, -207.8, Y + 0.95, -13.0, 0x8c6442);
  builder.addBox(-210.2, Y + 0.95, -14.6, -208.6, Y + 1.45, -13.4, 0x284c75);
  addBox({ x0: -210.5, x1: -207.7, z0: -15.1, z1: -12.9, top: Y + 1.45, kind: 'crates' });
  place(makeFingerpost([
    { title: 'Far del Port', sub: 'Espigó', color: '#5eea8c', angle: -Math.PI / 2 },
    { title: 'Capitania', sub: 'Passeig', color: '#3d73c7', angle: 0 },
  ]), -199, Y, -19.5);
  addCircle(-199, -19.5, 0.14, Y + 3.2, 'pole', true, true);

  // Quay edge guard rails (steel posts + rail), leaving openings at both pontoons and the stairs up to the pier and down to the harbor.
  const quayRail = (x0: number, z0: number, x1: number, z1: number, yBase = Y) => {
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1), minZ = Math.min(z0, z1), maxZ = Math.max(z0, z1);
    const len = alongX ? maxX - minX : maxZ - minZ;
    builder.addBox(minX - 0.04, yBase + 0.88, minZ - 0.04, maxX + 0.04, yBase + 0.96, maxZ + 0.04, 0xd8d4cc);
    builder.addBox(minX - 0.02, yBase + 0.45, minZ - 0.02, maxX + 0.02, yBase + 0.5, maxZ + 0.02, 0x8a929e);
    const steps = Math.max(1, Math.round(len / 3));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = minX + (maxX - minX) * t, pz = minZ + (maxZ - minZ) * t;
      builder.addBox(px - 0.04, yBase, pz - 0.04, px + 0.04, yBase + 0.9, pz + 0.04, 0x383e4a);
    }
    addBox({ x0: minX - 0.12, x1: maxX + 0.12, z0: minZ - 0.12, z1: maxZ + 0.12, top: yBase + 1.8, kind: 'rail', ...(yBase === BREAKWATER_Y ? { minY: yBase - 0.6 } : {}) }); // a rail on the walk does not stop anybody below it
  };
  // Along the street, but for the two pontoons.
  const q = QUAY_Z + 0.06;
  quayRail(-180, q, -152.2, q);
  quayRail(-147.8, q, -126.2, q);
  quayRail(-121.8, q, -104, q);
  // West quay east/south/west borders.
  quayRail(-180.05, -25.95, -180.05, q);
  quayRail(-213.95, -25.95, BREAKWATER.x0, -25.95); // over the drop to the boat yard
  quayRail(-213.95, -25.95, -213.95, -20.3);
  // The far end of the quay. The street goes on past it into the haze (townEdges.ts).
  quayRail(-104.05, q, -104.05, COAST_LINE[COAST_LINE.length - 1][1] - COAST_HALF - 0.5);
  yield;

  // ---- Floating wooden pontoons & sloped gangways ----
  const buildPontoon = (P: typeof PONTOON_A) => {
    const cx = (P.x0 + P.x1) / 2;
    const w = P.x1 - P.x0;
    // Sloped gangway bridging quay level (GROUND_Y) at rampZ1 down to pontoon level (PONTOON_Y) at z1.
    // A positive rotation.x lowers the +z end, and rampZ1 (the quay end) is the +z end, so the angle
    // is negative to keep the quay end high. The -0.05 offset (about half the plank thickness) puts
    // the top surface on the marinaFloor slope, flush with the quay paving and the pontoon deck.
    const rLen = Math.hypot(P.rampZ1 - P.z1, Y - PONTOON_Y);
    const gangway = box(w - 0.3, 0.1, rLen, mats.deck);
    gangway.position.set(cx, (Y + PONTOON_Y) / 2 - 0.05, (P.z1 + P.rampZ1) / 2);
    gangway.rotation.x = -Math.atan2(Y - PONTOON_Y, P.rampZ1 - P.z1);
    gangway.receiveShadow = true;
    root.add(gangway);
    // Floating deck over dark buoyancy blocks.
    root.add(env.ground(P.x0, P.x1, P.z0, P.z1, PONTOON_Y + 0.01, mats.deck, 3));
    builder.addBox(P.x0, MARINA_WATER_Y - 0.1, P.z0, P.x1, PONTOON_Y - 0.01, P.z1, 0x3b4048, { skipBottom: true });
    // Gangway side rails + outer safety guard rails on pontoon (so Millie stays on deck).
    addBox({ x0: P.x0 - 0.18, x1: P.x0 + 0.05, z0: P.z0, z1: P.rampZ1, top: Y + 1.8, minY: MARINA_WATER_Y - 1, kind: 'rail' });
    addBox({ x0: P.x1 - 0.05, x1: P.x1 + 0.18, z0: P.z0, z1: P.rampZ1, top: Y + 1.8, minY: MARINA_WATER_Y - 1, kind: 'rail' });
    addBox({ x0: P.x0 - 0.15, x1: P.x1 + 0.15, z0: P.z0 - 0.18, z1: P.z0 + 0.05, top: Y + 1.8, minY: MARINA_WATER_Y - 1, kind: 'rail' });
    // Mooring cleats & low timber curbing.
    for (let z = P.z0 + 3; z < P.z1 - 2; z += 7) {
      for (const sx of [P.x0 + 0.18, P.x1 - 0.18]) builder.addBox(sx - 0.06, PONTOON_Y, z - 0.14, sx + 0.06, PONTOON_Y + 0.14, z + 0.14, 0xf2c230);
    }
  };
  buildPontoon(PONTOON_A);
  buildPontoon(PONTOON_B);
  // More boats between the ones that rock (marinaLife.ts).
  for (const [i, [x, z]] of ([[-118.6, -21], [-129.4, -20], [-144.6, -21.5], [-155.4, -20.5], [-118.6, -39], [-129.4, -41.5], [-144.6, -40.5], [-155.4, -41], [-118.6, -55], [-144.6, -56.5]] as const).entries()) {
    place(makeMooredBoat([0x284c75, 0xc8322a, 0x2f8fa8, 0xd8dbdc, 0x5f7a5a][i % 5], i % 3 === 1 ? 'fisher' : 'sail'), x, MARINA_WATER_Y, z, x === -118.6 || x === -144.6 ? Math.PI / 2 : -Math.PI / 2);
    if (i % 3 === 2) yield;
  }
  yield;

  // ---- Stone breakwater (Espigó), armor boulders & Harbor Lighthouse ----
  // The walk itself, up on the roof of the harbor's row (harborQuay.ts, which also has the stairs).
  root.add(env.ground(BREAKWATER.x0, BREAKWATER.x1, BREAKWATER.z0, BREAKWATER.z1, BREAKWATER_Y + 0.004, getPortSquareMat(), 2.4));
  root.add(env.ground(BREAKWATER.x1, BREAKWATER.armX1, BREAKWATER.armZ0, BREAKWATER.armZ1, BREAKWATER_Y + 0.004, getPortSquareMat(), 2.4));
  const quayFloor = env.ground(HARBOR.x0, HARBOR.x1, HARBOR.z0, HARBOR_ROAD.ramp, HARBOR.y + 0.004, mats.panot, mats.panotTile);
  root.add(quayFloor, env.ground(HARBOR.x0, HARBOR_ROAD.x0, HARBOR_ROAD.ramp, HARBOR_STEPS.z1, HARBOR.y + 0.004, mats.panot, mats.panotTile));
  // What it stands on, with the tunnel through it: solid for whoever is below.
  for (const [z0, z1] of [[BREAKWATER.z0, TUNNEL.z0], [TUNNEL.z1, BREAKWATER.z1]]) {
    builder.addBox(BREAKWATER.x0, botY, z0, BREAKWATER.x1, BREAKWATER_Y - 0.01, z1, quayCol, { skipBottom: true });
    addBox({ x0: BREAKWATER.x0, x1: BREAKWATER.x1, z0, z1, top: BREAKWATER_Y - 0.1, kind: 'building' });
  }
  builder.addBox(BREAKWATER.x0, TUNNEL.top, TUNNEL.z0, BREAKWATER.x1, BREAKWATER_Y - 0.01, TUNNEL.z1, 0xc4beb1);
  builder.addBox(BREAKWATER.x0, botY, TUNNEL.z0, BREAKWATER.x1, YARD.y - 0.02, TUNNEL.z1, quayCol, { skipBottom: true });
  builder.addBox(BREAKWATER.x1, botY, BREAKWATER.armZ0, BREAKWATER.armX1, BREAKWATER_Y - 0.01, BREAKWATER.armZ1, quayCol, { skipBottom: true });
  // Stone parapet along outer seaward wall + inner rail along basin side.
  builder.addBox(BREAKWATER.x0, BREAKWATER_Y, BREAKWATER.z0, BREAKWATER.x0 + 0.65, BREAKWATER_Y + 1.05, YARD.z0, copingCol);
  quayRail(BREAKWATER.x0 + 0.05, YARD.z0, BREAKWATER.x0 + 0.05, BREAKWATER.z1, BREAKWATER_Y); // over the boat yard
  builder.addBox(BREAKWATER.x0, BREAKWATER_Y, BREAKWATER.armZ0, BREAKWATER.armX1, BREAKWATER_Y + 1.05, BREAKWATER.armZ0 + 0.65, copingCol);
  addBox({ x0: BREAKWATER.x0 - 0.1, x1: BREAKWATER.x0 + 0.7, z0: BREAKWATER.z0 - 0.1, z1: YARD.z0, top: BREAKWATER_Y + 2.0, kind: 'wall' });
  addBox({ x0: BREAKWATER.x0 - 0.1, x1: BREAKWATER.armX1 + 0.1, z0: BREAKWATER.armZ0 - 0.1, z1: BREAKWATER.armZ0 + 0.7, top: BREAKWATER_Y + 2.0, kind: 'wall' });
  quayRail(BREAKWATER.x1 - 0.05, BREAKWATER.armZ1, BREAKWATER.x1 - 0.05, BREAKWATER.z1, BREAKWATER_Y);
  quayRail(HARBOR.x1 - 0.05, HARBOR.z0, HARBOR.x1 - 0.05, HARBOR_ROAD.ramp, HARBOR.y);
  quayRail(BREAKWATER.x1, BREAKWATER.armZ1 - 0.05, BREAKWATER.armX1, BREAKWATER.armZ1 - 0.05, BREAKWATER_Y);
  quayRail(BREAKWATER.armX1 - 0.05, BREAKWATER.armZ0, BREAKWATER.armX1 - 0.05, BREAKWATER.armZ1, BREAKWATER_Y);

  buildBoatYard(root, { builder, botY, quay: quayCol, coping: copingCol, addBox, floor: env.ground(YARD.x0 - 0.3, YARD.x1, YARD.z0, YARD.z1, YARD.y, getBoatYardMat(), 3.2) });

  yield* buildHarborQuay(root, { builder, botY, quay: quayCol, coping: copingCol, addBox, addCircle, ground: env.ground, inst, lit: mats.litWindow, dark: mats.darkWindow });

  // Armor rocks lining the seaward outside flanks of the breakwater.
  yield;
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMat = getArmorRockMat();
  const armor = (x: number, z: number, long: 'x' | 'z') => {
    const s = 1.05 + (Math.abs((long === 'z' ? z * 13 : x * 11)) % 7) * 0.14, off = (Math.abs(long === 'z' ? z * 5 : x * 3) % 3) * 0.4;
    const px = long === 'z' ? x - off : x, pz = long === 'z' ? z : z - off;
    inst.add('mrock', rockGeo, rockMat, mtx(px, MARINA_WATER_Y + s * 0.45, pz, (long === 'z' ? z : x) * 0.4, s * (long === 'z' ? 1.25 : 1), s * 0.95, s * (long === 'z' ? 1 : 1.25)));
    // Millie swims no farther out than z -64 here (level.ts, clampBounds).
    if (z > -67) addCircle(px, pz, s, MARINA_WATER_Y + s * 1.4, 'rock', true, false);
  };
  // Round the boat yard's open sides, down the pier, and along its arm.
  for (let z = -47.5; z > YARD.z0; z -= 2.1) armor(YARD.x0 - 1.7, z, 'z');
  for (let x = YARD.x0 - 1.8; x < YARD.x1 - 1.5; x += 2.1) { armor(x, YARD.z0 - 1.8, 'x'); armor(x + 1, YARD.z0 - 3.6, 'x'); }
  for (let z = YARD.z0 - 2; z >= -104; z -= 2.3) armor(BREAKWATER.x0 - 1.7, z, 'z');
  for (let x: number = BREAKWATER.x0; x <= BREAKWATER.armX1; x += 2.3) armor(x, -105.7, 'x');
  // Breakwater benches, mooring bollards, and orange life-ring posts along the walk to the lighthouse.
  for (const bz of [-42, -62, -82]) {
    const bx = BREAKWATER.x0 + 1.05;
    builder.addBox(bx - 0.25, BREAKWATER_Y + 0.42, bz - 0.9, bx + 0.25, BREAKWATER_Y + 0.50, bz + 0.9, 0x8a5e3c);
    builder.addBox(bx - 0.22, BREAKWATER_Y, bz - 0.78, bx + 0.22, BREAKWATER_Y + 0.42, bz - 0.64, 0x383e4a);
    builder.addBox(bx - 0.22, BREAKWATER_Y, bz + 0.64, bx + 0.22, BREAKWATER_Y + 0.42, bz + 0.78, 0x383e4a);
    addBox({ x0: bx - 0.3, x1: bx + 0.3, z0: bz - 0.95, z1: bz + 0.95, top: BREAKWATER_Y + 0.5, kind: 'bench' });
  }
  const posts: [number, number][] = [-36, -56, -74, -92].map((z) => [BREAKWATER.x1 - 0.35, z]);
  for (let x = -163; x < BREAKWATER.armX1 - 10; x += 22) posts.push([x, BREAKWATER.armZ1 - 0.35]);
  for (const [lx, lz] of posts) {
    builder.addBox(lx - 0.05, BREAKWATER_Y, lz - 0.05, lx + 0.05, BREAKWATER_Y + 1.45, lz + 0.05, 0x383e4a);
    builder.addBox(lx - 0.16, BREAKWATER_Y + 0.95, lz - 0.16, lx + 0.16, BREAKWATER_Y + 1.38, lz + 0.16, 0xf26c22);
    addCircle(lx, lz, 0.22, BREAKWATER_Y + 1.45, 'post', false, false);
  }
  for (let ax = -182; ax < BREAKWATER.armX1 - 12; ax += 22) {
    const az = BREAKWATER.armZ0 + 1.05;
    builder.addBox(ax - 0.9, BREAKWATER_Y + 0.42, az - 0.25, ax + 0.9, BREAKWATER_Y + 0.50, az + 0.25, 0x8a5e3c);
    builder.addBox(ax - 0.78, BREAKWATER_Y, az - 0.22, ax - 0.64, BREAKWATER_Y + 0.42, az + 0.22, 0x383e4a);
    builder.addBox(ax + 0.64, BREAKWATER_Y, az - 0.22, ax + 0.78, BREAKWATER_Y + 0.42, az + 0.22, 0x383e4a);
    addBox({ x0: ax - 0.95, x1: ax + 0.95, z0: az - 0.3, z1: az + 0.3, top: BREAKWATER_Y + 0.5, kind: 'bench' });
  }
  yield;

  // Harbor lighthouse (Far del Port) at the breakwater head.
  {
    const lh = new THREE.Group();
    const white = M(0xf0ece2, 0.75);
    const red = M(0xc93b32, 0.7);
    const darkIron = M(0x2a2f3d, 0.45, 0.55);
    const plinth = cyl(2.1, 2.5, 1.4, M(0xd6d0c2, 0.85), 14);
    plinth.position.y = 0.7;
    lh.add(plinth);
    // Recessed iron entry door facing the breakwater walkway (-x).
    const lhDoor = box(0.14, 1.3, 0.85, darkIron);
    lhDoor.position.set(-2.22, 0.75, 0);
    lh.add(lhDoor);
    for (let i = 0; i < 6; i++) {
      const rb = 1.65 - i * 0.08;
      const rt = 1.57 - i * 0.08;
      const seg = cyl(rt, rb, 1.35, i % 2 === 1 ? red : white, 16);
      seg.position.y = 2.05 + i * 1.35;
      lh.add(seg);
    }
    const deckY = 1.4 + 6 * 1.35;
    const gallery = cyl(1.65, 1.35, 0.35, darkIron, 16);
    gallery.position.y = deckY + 0.15;
    lh.add(gallery);
    // Cast-iron gallery railing ring and upright stanchions.
    const railRing = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.04, 6, 16), darkIron);
    railRing.rotation.x = Math.PI / 2;
    railRing.position.y = deckY + 0.92;
    lh.add(railRing);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const st = cyl(0.03, 0.03, 0.62, darkIron, 6);
      st.position.set(Math.cos(a) * 1.56, deckY + 0.61, Math.sin(a) * 1.56);
      lh.add(st);
    }
    // Glowing green harbor beacon core inside the translucent lantern glass.
    const beaconCore = cyl(0.32, 0.32, 0.62, new THREE.MeshStandardMaterial({
      color: 0x8dffb0, emissive: 0x5eea8c, emissiveIntensity: 1.6, roughness: 0.2,
    }), 10);
    beaconCore.position.y = deckY + 0.85;
    beaconCore.userData.dynamic = true;
    lh.add(beaconCore);
    const lanternGlass = cyl(0.95, 0.95, 1.1, new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.15, transparent: true, opacity: 0.55 }), 12);
    lanternGlass.position.y = deckY + 0.85;
    lanternGlass.userData.dynamic = true;
    lh.add(lanternGlass);
    const cap = cyl(0.05, 1.15, 0.9, red, 12);
    cap.position.y = deckY + 1.85;
    lh.add(cap);
    const finial = cyl(0.02, 0.04, 0.75, M(0xc9a74a, 0.35, 0.75), 6);
    finial.position.y = deckY + 2.6;
    lh.add(finial);
    shadowed(lh);
    place(lh, MARINA_LOCAL.lighthouse.x, BREAKWATER_Y, MARINA_LOCAL.lighthouse.z);
    addCircle(MARINA_LOCAL.lighthouse.x, MARINA_LOCAL.lighthouse.z, 2.3, BREAKWATER_Y + 11.5, 'lighthouse', true, true, BREAKWATER_Y - 0.5);
  }
  yield;


  const flush = builder.flushSteps(root);
  while (!flush.next().done) yield;
  inst.build(() => root);
  void MARINA_GROUND_Y;
}

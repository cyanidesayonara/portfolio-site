/*
  Phase 6: The Marina & Breakwater (west beyond the promenade breakwater rocks).
  Connects seamlessly along x = -104 via stone quays, leads across a timber
  canal footbridge to the quay by the breakwater's root (Moll de Llevant), drops down floating timber
  pontoons beside moored boats, hosts a fourth pipicà, and runs out along an
  armored breakwater to a green-beacon harbor lighthouse (Far del Port).

  Streamable district: builds in small slices when Millie approaches the west
  end of the promenade and tears down geometry and colliders on unload.
*/
import { freeTree } from './world';
import * as THREE from 'three';
import {
  M, box, cyl, shadowed,
  makeBench, makeWaterBowl, makeFountain, makeBollard, makeCafeSet, cafeChairs, makeHeras,
} from './models';
import { makeLanternPost, makeFingerpost, makeLetterSign, makeSmallSquarePalm } from './props';
import { patchPavement } from './facadeShaders';
import { DirectBuilder } from './meshbuilder';
import { bakeSteps } from './bake';
import { SEAFRONT_LAYOUT, type DistrictData, type InstanceSink } from './layout';
import { signTexture, slabTexture, plasterTextures, asphaltTextures } from './textures';
import type { ColliderGrid, District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import {
  BREAKWATER, BREAKWATER_Y, CANAL, MARINA_GROUND_Y, MARINA_PIPICA,
  MARINA_WATER_Y, PONTOON_A, PONTOON_B, PONTOON_Y,
  marinaFloor as marinaFloorLocal, marinaSurface as marinaSurfaceLocal, inMarinaPipica as inMarinaPipicaLocal,
} from './marinaGeom';
import { MARINA_DX, shiftX } from './marinaOffset';
import { PORT_ROUNDABOUT, BOAT_YARD_HULLS } from './hotelGeom';
import { addPanes } from './canalParts';
import { makeClubhouse } from './landmarkHouses';

export { PONTOON_Y, BREAKWATER_Y };

/** Ground height in the port, in world coordinates (marinaGeom.ts works in the marina's local frame). */
export const marinaFloor = (x: number, z: number) => marinaFloorLocal(x - MARINA_DX, z);
export const marinaSurface = (x: number, z: number) => marinaSurfaceLocal(x - MARINA_DX, z);
export const inMarinaPipica = (x: number, z: number) => inMarinaPipicaLocal(x - MARINA_DX, z);

/** The fourth pipicà in the marina's local frame (the layout data holds world positions). */
const PIP = SEAFRONT_LAYOUT.pipica4 ? shiftX(SEAFRONT_LAYOUT.pipica4, -MARINA_DX) : MARINA_PIPICA;

/**
 * Anchors shared between marina geometry (marina.ts) and its runtime (marinaLife.ts, kickabout.ts),
 * in the marina's local frame. MARINA below is the same in world coordinates.
 */
export const MARINA_LOCAL = {
  id: 'marina',
  x1: -104,
  minX: -214,
  maxZ: 3.6,
  minZ: -104,
  center: { x: -162, z: -40 },
  pipica: PIP,
  pipicaBench: { x: -142.2, z: (PIP.gateZ0 + PIP.gateZ1) / 2 },
  bowl: { x: -156.5, z: -5.5 },
  drink: { x: -112, z: -2.0 },
  sailor: { x: -124, z: -46 },
  buoyPos: { x: -169, z: -6.0 },
  fisherman: { x: -204, z: -12 },
  cratePos: { x: -209, z: -14 },
  terraceLocal: { x: -114.6, z: -7.2 },
  lighthouse: { x: -162, z: -100 },
  pontoonA: PONTOON_A,
  pontoonB: PONTOON_B,
  arenaBollards: [
    [-204, -18], [-190, -18], [-204, -6], [-190, -6],
  ] as [number, number][],
  lamps: [
    [-110, -2.5], [-136, -2.5], [-156, -2.5], [-184, -2.5], [-204, -2.5],
    [-204, -20], [-206.8, -46], [-206.8, -72], [-206.8, -96.5], [-178, -96.5],
  ] as [number, number][],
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
    [[-106, -9.5], [-140, -11], [-169, -6], [-196, -10], [-186, -15], [-169, -6], [-114, -9.5]],
    [[-210, -32], [-210, -64], [-210, -100], [-166, -100], [-210, -100], [-210, -32]],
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
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number) => THREE.Mesh;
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
    floor: (x, z) => marinaFloor(x, z),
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

  // ---- Quays, canal bridge water, and pipicà ground ----
  // East side of canal: inland promenade + seaward concrete apron.
  root.add(env.ground(-162, -104, -14, 4, Y + 0.002, mats.panot, mats.panotTile));
  root.add(env.ground(-162, -104, -18, -14, Y + 0.003, mats.conc, mats.concTile));
  // Beach side of the canal + the Moll de Llevant boss quay by the breakwater's root.
  root.add(env.ground(-214, -178, -14, 4, Y + 0.002, mats.panot, mats.panotTile));
  root.add(env.ground(-214, -178, -18, -14, Y + 0.003, mats.conc, mats.concTile));
  root.add(env.ground(-214, -180, -26, -18, Y + 0.003, mats.conc, mats.concTile));
  // Sandy pipicà.
  root.add(env.ground(PIP.x0, PIP.x1, PIP.z0, PIP.z1, Y + 0.008, mats.sand, 4));
  // Canal water surface + timber footbridge across it.
  const canalWater = env.ground(CANAL.x0, CANAL.x1, -18, 4, MARINA_WATER_Y, mats.water, 12);
  canalWater.userData.dynamic = true;
  root.add(canalWater);
  // A dark canal bed, so the sky does not tint through the water.
  root.add(env.ground(CANAL.x0, CANAL.x1, -18, 4, botY, M(0x2a3a3a, 1), 8));
  root.add(env.ground(CANAL.x0 - 0.1, CANAL.x1 + 0.1, CANAL.bridgeZ0, CANAL.bridgeZ1, Y + 0.015, mats.deck, 3));

  // Underwater quay masonry walls down to basin bottom.
  const quayCol = 0xb9b2a4;
  const copingCol = 0xd8d0c0;
  // North quay seaward drop wall (east & west of canal).
  builder.addBox(-162, botY, -18.1, -104, Y + 0.01, -17.4, quayCol, { skipBottom: true });
  builder.addBox(-180, botY, -18.1, -178, Y + 0.01, -17.4, quayCol, { skipBottom: true });
  // Canal vertical retaining walls.
  builder.addBox(-178.4, botY, -18.1, -177.8, Y + 0.01, 4.0, quayCol, { skipBottom: true });
  builder.addBox(-162.2, botY, -18.1, -161.6, Y + 0.01, 4.0, quayCol, { skipBottom: true });
  // West quay east & south & west sea walls.
  builder.addBox(-180.4, botY, -26.0, -179.8, Y + 0.01, -18.0, quayCol, { skipBottom: true });
  builder.addBox(-206.0, botY, -26.2, -180.0, Y + 0.01, -25.6, quayCol, { skipBottom: true });
  builder.addBox(-214.4, botY, -26.2, -213.8, Y + 0.01, -20.2, quayCol, { skipBottom: true });
  // Bridge steel deck trim + north/south wooden railings.
  for (const rz of [CANAL.bridgeZ0 + 0.08, CANAL.bridgeZ1 - 0.08]) {
    builder.addBox(CANAL.x0, Y + 0.02, rz - 0.06, CANAL.x1, Y + 0.96, rz + 0.06, 0x7c5a3a);
    addBox({ x0: CANAL.x0, x1: CANAL.x1, z0: rz - 0.12, z1: rz + 0.12, top: Y + 1.5, kind: 'rail' });
  }
  // Future Gorg canal north border sealed with Heras works.
  for (let i = 0; i < 4; i++) place(makeHeras(4.0), CANAL.x0 + 2 + i * 4, Y, 3.6, 0);
  addBox({ x0: CANAL.x0 - 0.2, x1: CANAL.x1 + 0.2, z0: 3.3, z1: 3.9, top: 9, kind: 'fence' });
  const canalSign = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.55, 0.08),
    new THREE.MeshStandardMaterial({ map: signTexture('Canal', 'Future path', '#ffb020', { aspect: 3.2 / 0.55 }), roughness: 0.7 }),
  );
  place(canalSign, -170, Y + 1.4, 3.4);
  yield;

  // ---- Capitania (yacht club), terrace, benches, fountains ----
  const CX0 = -140, CX1 = -118, CZ0 = -6, CZ1 = 3.5;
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

  for (const [tx, tz] of [[-114.6, -7.2], [-109.2, -7.2]] as [number, number][]) {
    const chairRy = r() * 3;
    place(makeCafeSet(0x284c75), tx, Y, tz, chairRy);
    addCircle(tx, tz, 0.5, Y + 0.8, 'table', false, false);
    for (const [cx, cz] of cafeChairs(tx, tz, chairRy)) addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false);
  }
  for (const [bx, bz] of [[-112, -15.6], [-136, -15.6], [-186, -16.2]]) {
    place(makeBench(), bx, Y, bz, 0);
    addBox({ x0: bx - 0.9, x1: bx + 0.9, z0: bz - 0.45, z1: bz + 0.45, top: Y + 0.5, kind: 'bench', face: [0, 1] });
  }
  place(makeFountain(), MARINA_LOCAL.drink.x, Y, MARINA_LOCAL.drink.z, Math.PI / 2);
  addCircle(MARINA_LOCAL.drink.x, MARINA_LOCAL.drink.z, 0.25, Y + 1.1, 'fountain', true, false);
  for (const [x, z] of MARINA_LOCAL.lamps) {
    const lamp = makeLanternPost();
    lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = mats.lampGlass; });
    const ly = z < -27 ? BREAKWATER_Y : Y;
    place(lamp.group, x, ly, z);
    addCircle(x, z, lamp.radius, ly + 9, 'lamp', true, true);
    addCircle(x, z, lamp.foot.r, ly + lamp.foot.h, 'lampFoot', false, false);
  }
  yield;

  // ---- Fourth Pipicà (by North Quay) ----
  const pFence = 0x2f6b4f;
  const pTop = Y + 1.3;
  const fenceSeg = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0; s <= len; s += 0.28) {
      const t = s / len;
      builder.addBox(
        x0 + (x1 - x0) * t - 0.015, Y, z0 + (z1 - z0) * t - 0.015,
        x0 + (x1 - x0) * t + 0.015, Y + 1.2, z0 + (z1 - z0) * t + 0.015, pFence, { cast: false },
      );
    }
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1), minZ = Math.min(z0, z1), maxZ = Math.max(z0, z1);
    builder.addBox(minX - 0.03, pTop - 0.08, minZ - 0.03, maxX + 0.03, pTop - 0.02, maxZ + 0.03, pFence);
    addBox({ x0: minX - 0.1, x1: maxX + 0.1, z0: minZ - 0.1, z1: maxZ + 0.1, top: pTop, kind: 'fence' });
  };
  fenceSeg(PIP.x0, PIP.z0, PIP.x1, PIP.z0);
  fenceSeg(PIP.x0, PIP.z1, PIP.x1, PIP.z1);
  fenceSeg(PIP.x0, PIP.z0, PIP.x0, PIP.z1);
  fenceSeg(PIP.x1, PIP.z0, PIP.x1, PIP.gateZ0);
  fenceSeg(PIP.x1, PIP.gateZ1, PIP.x1, PIP.z1);
  for (const gz of [PIP.gateZ0, PIP.gateZ1]) builder.addBox(PIP.x1 - 0.08, Y, gz - 0.08, PIP.x1 + 0.08, Y + 1.6, gz + 0.08, pFence);
  const pipSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.7, 2.2),
    new THREE.MeshStandardMaterial({ map: signTexture('Pipicà', 'Off-leash area', '#8bcb3c', { aspect: 2.2 / 0.7 }), roughness: 0.7 }),
  );
  place(pipSign, PIP.x1 + 0.1, Y + 1.75, PIP.gateZ0 - 1.4);
  place(makeWaterBowl(), MARINA_LOCAL.bowl.x, Y, MARINA_LOCAL.bowl.z);
  place(makeBench(), MARINA_LOCAL.pipicaBench.x + 0.35, Y, MARINA_LOCAL.pipicaBench.z, -Math.PI / 2);
  addBox({ x0: MARINA_LOCAL.pipicaBench.x - 0.15, x1: MARINA_LOCAL.pipicaBench.x + 0.85, z0: MARINA_LOCAL.pipicaBench.z - 0.9, z1: MARINA_LOCAL.pipicaBench.z + 0.9, top: Y + 0.5, kind: 'bench' });
  builder.addBox(-154.5, Y, -11.4, -151.5, Y + 0.32, -10.8, 0x7a5a3c);
  builder.addBox(-149.2, Y, -6.5, -146.8, Y + 0.28, -5.9, 0x7a5a3c);
  addBox({ x0: -154.5, x1: -151.5, z0: -11.4, z1: -10.8, top: Y + 0.32, kind: 'log' });
  addBox({ x0: -149.2, x1: -146.8, z0: -6.5, z1: -5.9, top: Y + 0.28, kind: 'log' });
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
  // Subtle yellow-and-white painted haul-out & dry-dock bay markings on the boat yard apron.
  const yardMarkCol = 0xe6c352;
  builder.addBox(-205.4, Y + 0.005, -25.4, -181.2, Y + 0.015, -25.28, yardMarkCol, { cast: false });
  builder.addBox(-205.4, Y + 0.005, -22.2, -181.2, Y + 0.015, -22.08, yardMarkCol, { cast: false });
  for (const bx of [-200.2, -191.8, -183.4]) {
    builder.addBox(bx - 0.06, Y + 0.005, -25.3, bx + 0.06, Y + 0.015, -22.1, yardMarkCol, { cast: false });
  }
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
    // Bollards keeping vehicles off the port promenade past the roundabout.
    for (const bz of [-1.7, -0.2, 1.3, 2.8]) {
      builder.addBox(-206.38, Y, bz - 0.08, -206.22, Y + 0.78, bz + 0.08, 0x2f3644);
      addCircle(-206.3, bz, 0.14, Y + 0.8, 'bollard', true, true);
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
  // La Barca Torta seafood pavilion behind the port square: white coastal walls, dark glazed front,
  // slatted timber pergola overhang, and blue trim.
  {
    const TX0 = -203, TX1 = -195.5, TZ0 = -0.3, TZ1 = 3.5;
    builder.addBox(TX0, Y, TZ0, TX1, Y + 3.2, TZ1, 0xf2eee4);
    builder.addBox(TX0 - 0.16, Y + 3.2, TZ0 - 0.16, TX1 + 0.16, Y + 3.45, TZ1 + 0.16, 0x2a5aa8);
    builder.addBox(TX0 + 0.55, Y + 0.35, TZ0 - 0.05, TX1 - 0.55, Y + 2.45, TZ0 + 0.02, 0x223248);
    for (const mx of [-201.0, -199.25, -197.5]) {
      builder.addBox(mx - 0.04, Y + 0.35, TZ0 - 0.07, mx + 0.04, Y + 2.45, TZ0 + 0.02, 0x383e4a, { cast: false });
    }
    // Slatted timber pergola shade canopy over the terrace front.
    builder.addBox(TX0, Y + 2.55, TZ0 - 1.35, TX1, Y + 2.7, TZ0 - 1.2, 0x2a5aa8);
    for (let sx = TX0 + 0.3; sx <= TX1 - 0.25; sx += 0.48) {
      builder.addBox(sx - 0.05, Y + 2.58, TZ0 - 1.28, sx + 0.05, Y + 2.68, TZ0, 0xb28558);
    }
    for (const px of [TX0 + 0.14, TX1 - 0.14]) {
      builder.addBox(px - 0.07, Y, TZ0 - 1.32, px + 0.07, Y + 2.6, TZ0 - 1.18, 0x383e4a);
      addCircle(px, TZ0 - 1.25, 0.12, Y + 2.6, 'pole', true, false);
    }
    addBox({ x0: TX0, x1: TX1, z0: TZ0, z1: TZ1, top: Y + 3.6, kind: 'building' });
    const tSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.55, 0.08),
      new THREE.MeshStandardMaterial({ map: signTexture('La Barca Torta', 'Peix · Tapes', '#2a5aa8', { aspect: 4.6 / 0.55 }), roughness: 0.6 }),
    );
    place(tSign, (TX0 + TX1) / 2, Y + 2.95, TZ0 - 1.36);
  }
  yield;

  // ---- Moll de Llevant: the open quay (the kids' kickabout), crane, mooring bollards, safety rails ----
  for (const [bx, bz] of MARINA_LOCAL.arenaBollards) {
    const b = makeBollard();
    b.scale.setScalar(1.25);
    place(b, bx, Y, bz);
    addCircle(bx, bz, 0.18, Y + 1.1, 'bollard', true, true);
    builder.addBox(bx + 0.32, Y, bz - 0.24, bx + 0.76, Y + 0.22, bz + 0.2, 0xc99c62);
  }
  for (const px of [-139.2, -125]) {
    builder.addBox(px + 0.14, Y + 1.25, -5.85, px + 0.22, Y + 1.75, -5.35, 0xf26c22);
  }
  // Marine Travelift boat-lift gantry crane (Grua) matching the stand-in landmark at x -212..-208, z -25..-21.
  const craneYel = 0xe0aa28, craneBlue = 0x2a5aa8, steelDark = 0x383e4a;
  // Ground wheeled bogie beams + four chunky rubber tires.
  for (const bx of [-211.8, -208.2]) {
    builder.addBox(bx - 0.26, Y + 0.32, -25.0, bx + 0.26, Y + 0.92, -21.0, craneYel);
    for (const wz of [-24.5, -21.5]) {
      builder.addBox(bx - 0.34, Y, wz - 0.42, bx + 0.34, Y + 0.78, wz + 0.42, 0x24282e);
    }
  }
  // Slender steel uprights + side cross-beams.
  for (const [lx, lz] of [[-211.8, -24.7], [-208.2, -24.7], [-211.8, -21.3], [-208.2, -21.3]]) {
    builder.addBox(lx - 0.18, Y + 0.85, lz - 0.18, lx + 0.18, Y + 7.5, lz + 0.18, craneYel);
  }
  for (const bx of [-211.8, -208.2]) {
    builder.addBox(bx - 0.14, Y + 4.0, -24.7, bx + 0.14, Y + 4.35, -21.3, craneYel);
    builder.addBox(bx - 0.22, Y + 7.45, -25.1, bx + 0.22, Y + 8.15, -20.9, craneYel);
  }
  // Twin overhead cross-girders, winch housing, operator cab, and hanging blue lifting slings.
  for (const gz of [-24.6, -21.4]) {
    builder.addBox(-212.1, Y + 7.55, gz - 0.26, -207.9, Y + 8.25, gz + 0.26, craneYel);
  }
  builder.addBox(-211.4, Y + 8.25, -24.1, -208.6, Y + 9.0, -21.9, craneBlue);
  // Operator cab tucked on the +x gantry side.
  builder.addBox(-208.1, Y + 1.5, -22.2, -207.2, Y + 3.1, -20.95, 0xf2eee4);
  builder.addBox(-208.0, Y + 2.1, -22.25, -207.3, Y + 2.9, -20.9, 0x1f3550, { cast: false });
  for (const sz of [-24.1, -21.9]) {
    for (const sx of [-210.9, -209.1]) {
      builder.addBox(sx - 0.05, Y + 2.2, sz - 0.08, sx + 0.05, Y + 7.55, sz + 0.08, craneBlue, { cast: false });
    }
    builder.addBox(-210.9, Y + 2.1, sz - 0.1, -209.1, Y + 2.26, sz + 0.1, craneBlue, { cast: false });
  }
  addBox({ x0: -212.15, x1: -207.15, z0: -25.1, z1: -20.9, top: Y + 9.2, kind: 'crane' });
  // Two dry-docked boat hulls resting on timber cradles along the seaward boat yard wall
  // (clear of KICK_AREA z0 = -23 and all bollards).
  for (const { x: hx, z: hz, halfW, halfD, stripe } of BOAT_YARD_HULLS) {
    // Timber cradle stands
    for (const dx of [-1.2, 1.2]) {
      builder.addBox(hx + dx - 0.14, Y, hz - 0.65, hx + dx + 0.14, Y + 0.65, hz + 0.65, 0x7c5a3a);
    }
    // Lower keel & hull body + blue/red waterline stripe + cabin roof
    builder.addBox(hx - 1.85, Y + 0.55, hz - 0.62, hx + 1.85, Y + 1.15, hz + 0.62, 0x263448);
    builder.addBox(hx - 2.05, Y + 1.15, hz - 0.78, hx + 2.05, Y + 1.32, hz + 0.78, stripe);
    builder.addBox(hx - 2.1, Y + 1.32, hz - 0.82, hx + 2.1, Y + 1.85, hz + 0.82, 0xf3f1ec);
    builder.addBox(hx - 0.85, Y + 1.85, hz - 0.55, hx + 0.75, Y + 2.38, hz + 0.55, 0xf3f1ec);
    builder.addBox(hx - 0.7, Y + 1.95, hz - 0.57, hx + 0.6, Y + 2.28, hz + 0.57, 0x22384e, { cast: false });
    addBox({ x0: hx - halfW, x1: hx + halfW, z0: hz - halfD, z1: hz + halfD, top: Y + 2.4, kind: 'boat' });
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

  // Quay edge guard rails (steel posts + rail), leaving openings at both pontoons and the breakwater ramp.
  // postFloor, when given, drops each post's foot to the walkable floor below it (for rails that
  // run level over a ramp), so posts do not float above the slope.
  const quayRail = (x0: number, z0: number, x1: number, z1: number, yBase = Y, postFloor?: (x: number, z: number) => number) => {
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1), minZ = Math.min(z0, z1), maxZ = Math.max(z0, z1);
    const len = alongX ? maxX - minX : maxZ - minZ;
    builder.addBox(minX - 0.04, yBase + 0.88, minZ - 0.04, maxX + 0.04, yBase + 0.96, maxZ + 0.04, 0xd8d4cc);
    builder.addBox(minX - 0.02, yBase + 0.45, minZ - 0.02, maxX + 0.02, yBase + 0.5, maxZ + 0.02, 0x8a929e);
    const steps = Math.max(1, Math.round(len / 3));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = minX + (maxX - minX) * t, pz = minZ + (maxZ - minZ) * t;
      const footY = postFloor ? Math.min(yBase, postFloor(px, pz)) : yBase;
      builder.addBox(px - 0.04, footY, pz - 0.04, px + 0.04, yBase + 0.9, pz + 0.04, steelDark);
    }
    addBox({ x0: minX - 0.12, x1: maxX + 0.12, z0: minZ - 0.12, z1: maxZ + 0.12, top: yBase + 1.8, kind: 'rail' });
  };
  // East of canal: quay edge minus Pontoon A (-126..-122) & Pontoon B (-152..-148).
  quayRail(-162, -17.95, -152.2, -17.95);
  quayRail(-147.8, -17.95, -126.2, -17.95);
  quayRail(-121.8, -17.95, -104, -17.95);
  // Canal sides north and south of the footbridge.
  for (const cx of [CANAL.x1 + 0.05, CANAL.x0 - 0.05]) {
    quayRail(cx, -17.95, cx, CANAL.bridgeZ0 - 0.15);
    quayRail(cx, CANAL.bridgeZ1 + 0.15, cx, 3.6);
  }
  // West quay east/south/west borders.
  quayRail(-179.95, -17.95, -178.05, -17.95);
  quayRail(-180.05, -25.95, -180.05, -18.05);
  quayRail(-205.8, -25.95, -180.05, -25.95);
  quayRail(-213.95, -25.95, -213.95, -20.3);
  // The far end of the port (toward the boatyard) is closed off for now.
  quayRail(-104.05, -17.95, -104.05, 3.6);
  for (let i = 0; i < 5; i++) place(makeHeras(4.0), -103.6, Y, -15.8 + i * 4, Math.PI / 2);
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
  yield;

  // ---- Stone breakwater (Espigó), armor boulders & Harbor Lighthouse ----
  // Sloped entry ramp connecting West Quay (GROUND_Y) at rampZ1 up to the elevated breakwater
  // (BREAKWATER_Y) at z1. The quay end is the +z end, so a positive rotation.x keeps it low.
  // The slab is 0.5 m thick so its underside always sits below the lowered fill block, leaving
  // no wedge gap visible from the sides; its top surface follows the marinaFloor slope.
  {
    const rLen = Math.hypot(BREAKWATER.rampZ1 - BREAKWATER.z1, BREAKWATER_Y - Y);
    const ramp = box(8.0, 0.5, rLen, mats.conc);
    ramp.position.set(-210, (Y + BREAKWATER_Y) / 2 - 0.25 + 0.01, (BREAKWATER.z1 + BREAKWATER.rampZ1) / 2);
    ramp.rotation.x = Math.atan2(BREAKWATER_Y - Y, BREAKWATER.rampZ1 - BREAKWATER.z1);
    ramp.receiveShadow = true;
    root.add(ramp);
    builder.addBox(BREAKWATER.x0, botY, BREAKWATER.z1, BREAKWATER.x1, Y - 0.01, BREAKWATER.rampZ1, quayCol, { skipBottom: true });
  }
  root.add(env.ground(BREAKWATER.x0, BREAKWATER.x1, BREAKWATER.z0, BREAKWATER.z1, BREAKWATER_Y + 0.004, mats.conc, mats.concTile));
  root.add(env.ground(BREAKWATER.x1, BREAKWATER.armX1, BREAKWATER.armZ0, BREAKWATER.armZ1, BREAKWATER_Y + 0.004, mats.conc, mats.concTile));
  builder.addBox(BREAKWATER.x0, botY, BREAKWATER.z0, BREAKWATER.x1, BREAKWATER_Y - 0.01, BREAKWATER.z1, quayCol, { skipBottom: true });
  builder.addBox(BREAKWATER.x1, botY, BREAKWATER.armZ0, BREAKWATER.armX1, BREAKWATER_Y - 0.01, BREAKWATER.armZ1, quayCol, { skipBottom: true });
  // Stone parapet along outer seaward wall + inner rail along basin side.
  builder.addBox(BREAKWATER.x0, BREAKWATER_Y, BREAKWATER.z0, BREAKWATER.x0 + 0.65, BREAKWATER_Y + 1.05, BREAKWATER.z1, copingCol);
  builder.addBox(BREAKWATER.x0, BREAKWATER_Y, BREAKWATER.armZ0, BREAKWATER.armX1, BREAKWATER_Y + 1.05, BREAKWATER.armZ0 + 0.65, copingCol);
  addBox({ x0: BREAKWATER.x0 - 0.1, x1: BREAKWATER.x0 + 0.7, z0: BREAKWATER.z0 - 0.1, z1: BREAKWATER.rampZ1, top: BREAKWATER_Y + 2.0, kind: 'wall' });
  addBox({ x0: BREAKWATER.x0 - 0.1, x1: BREAKWATER.armX1 + 0.1, z0: BREAKWATER.armZ0 - 0.1, z1: BREAKWATER.armZ0 + 0.7, top: BREAKWATER_Y + 2.0, kind: 'wall' });
  // The basin-side rail stays level at breakwater height over the entry ramp; its posts reach down to the ramp.
  quayRail(BREAKWATER.x1 - 0.05, BREAKWATER.armZ1, BREAKWATER.x1 - 0.05, BREAKWATER.rampZ1, BREAKWATER_Y, marinaFloorLocal);
  quayRail(BREAKWATER.x1, BREAKWATER.armZ1 - 0.05, BREAKWATER.armX1, BREAKWATER.armZ1 - 0.05, BREAKWATER_Y);
  quayRail(BREAKWATER.armX1 - 0.05, BREAKWATER.armZ0, BREAKWATER.armX1 - 0.05, BREAKWATER.armZ1, BREAKWATER_Y);

  // Armor rocks lining the seaward outside flanks of the breakwater.
  yield;
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMat = getArmorRockMat();
  for (let z = -30; z >= -104; z -= 2.3) {
    const s = 1.05 + (Math.abs(z * 13) % 7) * 0.14;
    const x = -215.7 - (Math.abs(z * 5) % 3) * 0.4;
    inst.add('mrock', rockGeo, rockMat, mtx(x, MARINA_WATER_Y + s * 0.45, z, z * 0.4, s * 1.25, s * 0.95, s));
    // Millie swims no farther out than z -64 here (level.ts, clampBounds).
    if (z > -67) addCircle(x, z, s, MARINA_WATER_Y + s * 1.4, 'rock', true, false);
  }
  for (let x = -214; x <= -158; x += 2.3) {
    const s = 1.05 + (Math.abs(x * 11) % 7) * 0.14;
    inst.add('mrock', rockGeo, rockMat, mtx(x, MARINA_WATER_Y + s * 0.45, -105.7 - (Math.abs(x * 3) % 3) * 0.4, x * 0.4, s, s * 0.95, s * 1.25));
  }
  // Breakwater benches, mooring bollards, and orange life-ring posts along the 64 m walk to the lighthouse.
  for (const bz of [-42, -62, -82]) {
    const bx = BREAKWATER.x0 + 1.05;
    builder.addBox(bx - 0.25, BREAKWATER_Y + 0.42, bz - 0.9, bx + 0.25, BREAKWATER_Y + 0.50, bz + 0.9, 0x8a5e3c);
    builder.addBox(bx - 0.22, BREAKWATER_Y, bz - 0.78, bx + 0.22, BREAKWATER_Y + 0.42, bz - 0.64, 0x383e4a);
    builder.addBox(bx - 0.22, BREAKWATER_Y, bz + 0.64, bx + 0.22, BREAKWATER_Y + 0.42, bz + 0.78, 0x383e4a);
    addBox({ x0: bx - 0.3, x1: bx + 0.3, z0: bz - 0.95, z1: bz + 0.95, top: BREAKWATER_Y + 0.5, kind: 'bench' });
  }
  for (const lz of [-36, -54, -74, -92]) {
    const lx = BREAKWATER.x1 - 0.35;
    builder.addBox(lx - 0.05, BREAKWATER_Y, lz - 0.05, lx + 0.05, BREAKWATER_Y + 1.45, lz + 0.05, 0x383e4a);
    builder.addBox(lx - 0.16, BREAKWATER_Y + 0.95, lz - 0.16, lx + 0.16, BREAKWATER_Y + 1.38, lz + 0.16, 0xf26c22);
    addCircle(lx, lz, 0.22, BREAKWATER_Y + 1.45, 'post', false, false);
  }
  for (const ax of [-198, -182]) {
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

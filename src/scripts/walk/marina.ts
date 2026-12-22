/*
  Phase 6: The Marina & Breakwater (west beyond the promenade breakwater rocks).
  Connects seamlessly along x = -104 via stone quays, leads across a timber
  canal footbridge to the quay by the breakwater's root (Moll de Llevant), drops down floating timber
  pontoons beside moored boats, hosts a fourth pipicà, and runs out along an
  armored breakwater to a green-beacon harbor lighthouse (Far del Port).

  Streamable district: builds in small slices when Millie approaches the west
  end of the promenade and tears down geometry and colliders on unload.
*/
import * as THREE from 'three';
import {
  M, box, cyl, shadowed,
  makeBench, makeWaterBowl, makeFountain, makeBollard, makeCafeSet, makeHeras,
} from './models';
import { makeLanternPost, makeFingerpost, makeLetterSign, makePottedPalm } from './props';
import { DirectBuilder } from './meshbuilder';
import { bakeSteps } from './bake';
import { SEAFRONT_LAYOUT, type DistrictData, type InstanceSink } from './layout';
import { signTexture, slabTexture, plasterTextures } from './textures';
import type { ColliderGrid, District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import {
  BREAKWATER, BREAKWATER_Y, CANAL, MARINA_GROUND_Y, MARINA_PIPICA,
  MARINA_WATER_Y, PONTOON_A, PONTOON_B, PONTOON_Y,
  marinaFloor as marinaFloorLocal, marinaSurface as marinaSurfaceLocal, inMarinaPipica as inMarinaPipicaLocal,
} from './marinaGeom';
import { MARINA_DX, shiftX } from './marinaOffset';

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
      d.root.traverse((o) => { (o as THREE.Mesh).geometry?.dispose(); });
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
    const s = slabTexture('#dcc6a0', 'rgba(95,82,62,0.38)');
    cachedPortSquareMat = new THREE.MeshStandardMaterial({
      map: s.map, normalMap: s.normalMap, normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: s.roughnessMap, roughness: 0.9,
    });
    cachedPortSquareMat.userData.noFade = true;
  }
  return cachedPortSquareMat;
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
  builder.addBox(CX0, Y, CZ0, CX1, Y + 5.8, CZ1, 0xf2eee4);
  builder.addBox(CX0 - 0.3, Y + 5.8, CZ0 - 0.3, CX1 + 0.3, Y + 6.4, CZ1 + 0.3, 0x284c75);
  // Waterfront shaded colonnade over the Capitania facade.
  builder.addBox(CX0, Y + 3.05, CZ0 - 1.6, CX1, Y + 3.35, CZ0, 0xf2eee4);
  builder.addBox(CX0, Y + 3.35, CZ0 - 1.62, CX1, Y + 3.52, CZ0 - 1.45, 0x284c75);
  for (const px of [-139.2, -133, -125, -118.8]) builder.addBox(px - 0.14, Y, CZ0 - 1.45, px + 0.14, Y + 3.05, CZ0 - 1.15, 0xe0dad0);
  for (let x = CX0 + 2.2; x < CX1 - 1.5; x += 3.6) {
    builder.addBox(x, Y + 3.6, CZ0 - 0.06, x + 2.2, Y + 5.2, CZ0 + 0.02, 0x2c3850);
    builder.addBox(x - 0.1, Y + 3.48, CZ0 - 0.14, x + 2.3, Y + 3.6, CZ0 + 0.02, 0xe0dad0);
    builder.addBox(x + 0.15, Y + 0.8, CZ0 - 0.06, x + 1.9, Y + 2.6, CZ0 + 0.02, 0x2c3850);
  }
  // The street side and the ends: a plinth, framed windows and the back door.
  builder.addBox(CX0 - 0.06, Y, CZ0, CX1 + 0.06, Y + 0.7, CZ1 + 0.06, 0xcfc6b4);
  builder.addBox(CX0 - 0.05, Y + 3.1, CZ0, CX1 + 0.05, Y + 3.3, CZ1 + 0.05, 0x284c75);
  for (let x = CX0 + 1.6; x < CX1 - 2; x += 3.4) for (const [y0, y1] of [[1.1, 2.7], [3.9, 5.2]] as const) {
    if (y0 < 2 && Math.abs(x + 1 - (CX0 + CX1) / 2) < 1.8) continue;
    builder.addBox(x - 0.12, Y + y0 - 0.12, CZ1, x + 2.12, Y + y1 + 0.12, CZ1 + 0.05, 0xe0dad0);
    builder.addBox(x, Y + y0, CZ1, x + 2, Y + y1, CZ1 + 0.08, 0x2c3850);
    for (const m of [0.66, 1.33]) builder.addBox(x + m - 0.03, Y + y0, CZ1, x + m + 0.03, Y + y1, CZ1 + 0.1, 0xe0dad0);
  }
  for (const [x, s] of [[CX0, -1], [CX1, 1]] as const) for (const z of [-4.4, -1.4, 1.4]) for (const [y0, y1] of [[1.1, 2.7], [3.9, 5.2]] as const) {
    builder.addBox(Math.min(x, x + s * 0.05), Y + y0 - 0.12, z - 0.12, Math.max(x, x + s * 0.05), Y + y1 + 0.12, z + 1.72, 0xe0dad0);
    builder.addBox(Math.min(x, x + s * 0.08), Y + y0, z, Math.max(x, x + s * 0.08), Y + y1, z + 1.6, 0x2c3850);
  }
  {
    const dx = (CX0 + CX1) / 2;
    builder.addBox(dx - 1.1, Y, CZ1, dx + 1.1, Y + 2.7, CZ1 + 0.1, 0xe0dad0);
    builder.addBox(dx - 0.95, Y, CZ1, dx + 0.95, Y + 2.55, CZ1 + 0.13, 0x284c75);
  }
  // Rooftop maritime signal mast with a blue-and-white club pennant.
  {
    const mx = (CX0 + CX1) / 2;
    const mz = (CZ0 + CZ1) / 2 - 1.5;
    builder.addBox(mx - 0.05, Y + 6.4, mz - 0.05, mx + 0.05, Y + 10.2, mz + 0.05, 0xf2eee4);
    builder.addBox(mx - 0.9, Y + 8.9, mz - 0.03, mx + 0.9, Y + 8.97, mz + 0.03, 0xf2eee4);
    builder.addBox(mx + 0.05, Y + 9.45, mz - 0.02, mx + 1.15, Y + 10.05, mz + 0.02, 0x284c75);
    builder.addBox(mx + 0.35, Y + 9.65, mz - 0.03, mx + 0.85, Y + 9.85, mz + 0.03, 0xf2eee4);
  }
  addBox({ x0: CX0, x1: CX1, z0: CZ0, z1: CZ1, top: Y + 6.6, kind: 'building' });
  const capSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.8, 0.1),
    new THREE.MeshStandardMaterial({ map: signTexture('PORT · CAPITANIA', 'Nàutic', '#3d73c7', { aspect: 5.6 / 0.8 }), roughness: 0.6 }),
  );
  place(capSign, (CX0 + CX1) / 2, Y + 3.85, CZ0 - 1.65);

  for (const [tx, tz] of [[-114.6, -7.2], [-109.2, -7.2]] as [number, number][]) {
    place(makeCafeSet(0x284c75), tx, Y, tz, r() * 3);
    addCircle(tx, tz, 0.5, Y + 0.8, 'table', false, false);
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

  // ---- The Port Badalona square at the port's corner, in front of the hotel ----
  // The promenade comes in from the beach past the hotel: two rows of palms in white planters
  // first, then the big blue letters on their white plinth at the back of the square (Santtu's
  // walk-through note), facing the promenade, with the kickabout's quay and the masts beyond.
  // The breakwater promenade starts to their left, and a seafood restaurant has a made-up name
  // (businesses in the game parody real ones rather than use them).
  const portSq = env.ground(-214, -206.3, -14, 3.6, Y + 0.004, getPortSquareMat(), 2.4);
  portSq.userData.baked = true;
  root.add(portSq);
  {
    const letters = makeLetterSign([{ text: 'Port', indent: 0.35 }, { text: 'Badalona' }], { color: 0x2f86d6, height: 1.45, depth: 0.32 });
    const sign = new THREE.Group();
    const plinthW = letters.width + 0.5;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(plinthW, 0.55, 1.1), M(0xf1efe9, 0.6));
    plinth.position.y = 0.275;
    sign.add(plinth);
    letters.mesh.position.y = 0.55;
    sign.add(letters.mesh);
    // Facing -x (toward the promenade), reading toward +z: the breakwater is on the left.
    const sz = -7, sx = -207.9;
    place(sign, sx, Y, sz, -Math.PI / 2);
    addBox({ x0: sx - 0.6, x1: sx + 0.6, z0: sz - plinthW / 2, z1: sz + plinthW / 2, top: Y + 0.55 + letters.height, kind: 'statue' });
  }
  const palmRows: [number, number][] = [];
  for (const px of [-212.4, -210.2]) for (const pz of [-11.4, -8.0, -4.6, -1.2]) palmRows.push([px, pz]);
  for (const [i, [px, pz]] of palmRows.entries()) {
    place(makePottedPalm(7 + i), px, Y, pz, i * 1.3);
    addCircle(px, pz, 0.62, Y + 0.8, 'tree', true, false);
  }
  {
    const TX0 = -203, TX1 = -195.5, TZ0 = -0.3, TZ1 = 3.5;
    builder.addBox(TX0, Y, TZ0, TX1, Y + 3.2, TZ1, 0xf2eee4);
    builder.addBox(TX0 - 0.2, Y + 3.2, TZ0 - 0.2, TX1 + 0.2, Y + 3.45, TZ1 + 0.2, 0x2a5aa8);
    builder.addBox(TX0 + 0.6, Y + 0.6, TZ0 - 0.05, TX1 - 0.6, Y + 2.4, TZ0 + 0.01, 0x2c3850);
    builder.addBox(TX0, Y + 2.55, TZ0 - 1.3, TX1, Y + 2.7, TZ0, 0x2a5aa8);
    addBox({ x0: TX0, x1: TX1, z0: TZ0, z1: TZ1, top: Y + 3.6, kind: 'building' });
    const tSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.55, 0.08),
      new THREE.MeshStandardMaterial({ map: signTexture('La Barca Torta', 'Peix · Tapes', '#2a5aa8', { aspect: 4.6 / 0.55 }), roughness: 0.6 }),
    );
    place(tSign, (TX0 + TX1) / 2, Y + 2.95, TZ0 - 1.35);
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
  // Boat-lift crane (Grua) matching the stand-in landmark at x -212..-208, z -25..-21.
  const craneYel = 0xe8b42c, craneBlue = 0x2a5aa8, steelDark = 0x383e4a;
  for (const [lx, lz] of [[-211.8, -24.8], [-208.2, -24.8], [-211.8, -21.2], [-208.2, -21.2]]) {
    builder.addBox(lx - 0.25, Y, lz - 0.25, lx + 0.25, Y + 7.4, lz + 0.25, craneYel);
  }
  builder.addBox(-212.1, Y + 7.4, -25.1, -205.5, Y + 8.3, -20.9, craneYel);
  builder.addBox(-211.6, Y + 8.3, -24.4, -208.4, Y + 9.2, -21.6, craneBlue);
  addBox({ x0: -212.1, x1: -207.9, z0: -25.1, z1: -20.9, top: Y + 9.2, kind: 'crane' });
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
    inst.add('mrock', rockGeo, rockMat, mtx(-215.7 - (Math.abs(z * 5) % 3) * 0.4, MARINA_WATER_Y + s * 0.45, z, z * 0.4, s * 1.25, s * 0.95, s));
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
  }
  for (const lz of [-36, -54, -74, -92]) {
    const lx = BREAKWATER.x1 - 0.35;
    builder.addBox(lx - 0.05, BREAKWATER_Y, lz - 0.05, lx + 0.05, BREAKWATER_Y + 1.45, lz + 0.05, 0x383e4a);
    builder.addBox(lx - 0.16, BREAKWATER_Y + 0.95, lz - 0.16, lx + 0.16, BREAKWATER_Y + 1.38, lz + 0.16, 0xf26c22);
  }
  for (const ax of [-198, -182]) {
    const az = BREAKWATER.armZ0 + 1.05;
    builder.addBox(ax - 0.9, BREAKWATER_Y + 0.42, az - 0.25, ax + 0.9, BREAKWATER_Y + 0.50, az + 0.25, 0x8a5e3c);
    builder.addBox(ax - 0.78, BREAKWATER_Y, az - 0.22, ax - 0.64, BREAKWATER_Y + 0.42, az + 0.22, 0x383e4a);
    builder.addBox(ax + 0.64, BREAKWATER_Y, az - 0.22, ax + 0.78, BREAKWATER_Y + 0.42, az + 0.22, 0x383e4a);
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

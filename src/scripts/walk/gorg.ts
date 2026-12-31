/*
  Phase 7: Canal i Galeria / Gorg (west of the Rambla and north of El Port's railway).
  Features a navigable turquoise canal under Carrer de la Indústria's white road bridge, a grass-verge
  strip kept for the T4, the sunlit Galeria del Canal arcade,
  the Pista streetball court with flats behind it, and a fifth off-leash pipicà.

  Streamable district: builds in small slices when Millie heads west along the
  Rambla and tears down geometry and colliders on unload.
*/
import { freeTree } from './world';
import * as THREE from 'three';
import {
  M,
  makeBench, makeWaterBowl, makeFountain, makePlaneTree, makeCafeSet, cafeChairs, makeHeras,
} from './models';
import { makeLanternPost, makeFingerpost, makeDatePalm } from './props';
import { DirectBuilder } from './meshbuilder';
import { bakeSteps } from './bake';
import { addPanes, makeCanalBridge, makeGaleria, makeHoop, makeQuayWall, type Pane } from './canalParts';
import { makeRowboat } from './boats';
import { buildGorgPark, lawnMat } from './gorgPark';
import { makeShrub } from './foliage';
import { layRoads } from './streetRoads';
import { SEAFRONT_LAYOUT, buildDistrictBlocksSteps, type DistrictData, type InstanceSink } from './layout';
import { signTexture, plasterTextures, rng } from './textures';
import type { ColliderGrid, District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import {
  GORG_CANAL, GORG_COURT, GORG_GALLERY,
  GORG_PIPICA, GORG_WATER_Y, gorgFloor as gorgFloorLocal, gorgSurface as gorgSurfaceLocal, inGorgPipica as inGorgPipicaLocal, onGorgBridge as onGorgBridgeLocal,
} from './gorgGeom';
import { AVENUE_DZ, GORG_DX, shiftX } from './marinaOffset';
import { TRAM_SHELTER } from './tramGeom';
import { buildGorgCanalExtras } from './gorgLandmarks';

/** The metro entrance, in Gorg's local frame (layout data `metros`, id gorg). */

export { GORG_CANAL, GORG_COURT, GORG_PIPICA };

/** Canal i Galeria's predicates in world coordinates (gorgGeom.ts works in the local frame). */
export const gorgFloor = (x: number, z: number) => gorgFloorLocal(x - GORG_DX, z);
export const gorgSurface = (x: number, z: number) => gorgSurfaceLocal(x - GORG_DX, z);
export const inGorgPipica = (x: number, z: number) => inGorgPipicaLocal(x - GORG_DX, z);
export const onGorgBridge = (x: number, z: number) => onGorgBridgeLocal(x - GORG_DX, z);

/** This district's pipicà in its local frame (the layout data holds world positions). */
const PIP = SEAFRONT_LAYOUT.pipica5 ? shiftX(SEAFRONT_LAYOUT.pipica5, -GORG_DX) : GORG_PIPICA;

/** Anchors shared between Gorg geometry (gorg.ts) and runtime events (gorgLife.ts). */
/** Shared anchors in the district's local frame (it shares the port's frame; marinaOffset.ts). */
export const GORG_LOCAL = {
  id: 'gorg',
  x1: -104,
  minX: -220,
  minZ: 14,
  maxZ: 108,
  center: { x: -164, z: 56 },
  pipica: PIP,
  pipicaBench: { x: -139.6, z: (PIP.gateZ0 + PIP.gateZ1) / 2 },
  bowl: { x: -154.5, z: 22.5 },
  drink: { x: -160.2, z: 51.6 },
  shopper: { x: -185.5, z: 60.0 },
  // On the bridge, on its pavement toward the hills.
  bagPos: { x: -169.0, z: 48.6 },
  baller: { x: -135.0, z: 52.8 },
  ballPos: { x: -135.0, z: 64.0 },
  hoopPos: { x: GORG_COURT.hoopX, z: GORG_COURT.hoopZ },
  // Under the shelter of the tram stop up on the avenue, which counts as Gorg's (tramGeom.ts).
  commuter: { x: -147.4, z: TRAM_SHELTER.z0 + 0.7 + AVENUE_DZ },
  lamps: [
    [-112, 16.0], [-134, 16.0], [-158, 16.0], [-182, 16.0], [-206, 16.0],
    [-160, 41.1], [-179.4, 41.1], [-206, 41.1], [-130, 47.7], [-187.0, 47.7],
    [-160, 74.0], [-178.8, 74.0], [-187.0, 86.0], [-135, 76.0],
  ] as [number, number][],
  trees: [
    [-118, 22], [-130, 22], [-192, 22], [-208, 22],
    [-156, 52.4], [-156, 76], [-206, 94], [-184, 94],
  ] as [number, number][],
  pedPaths: [
    // Over the bridge on its sea side, and round by the pipicà across the T4's strip.
    [[-108, 25], [-138, 25], [-138, 40.1], [-160, 40.1], [-180, 40.1], [-186, 25], [-216, 25], [-186, 25], [-180, 40.1], [-160, 40.1], [-138, 40.1], [-138, 25], [-108, 25]],
    [[-106, 48.6], [-138, 48.6], [-160, 48.6], [-180, 48.6], [-180, 88], [-180, 48.6], [-218.6, 48.6], [-180, 48.6], [-160, 48.6], [-138, 48.6], [-106, 48.6]],
    [[-152, 49], [-122, 53], [-122, 76], [-152, 76], [-152, 49]],
  ] as [number, number][][],
};

/** The same anchors in world coordinates (the district is built locally and shifted by GORG_DX). */
export const GORG = shiftX(GORG_LOCAL, GORG_DX);

export interface GorgEnv {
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
    wall: THREE.MeshStandardMaterial;
    litWindow: THREE.Material;
    darkWindow: THREE.Material;
    iron: THREE.Material;
    lampGlass: THREE.MeshStandardMaterial;
  };
  r: () => number;
}

/** Canal i Galeria as a streamable western boulevard district. */
export function makeGorgDistrict(env: GorgEnv): District {
  const d: District = {
    id: GORG_LOCAL.id,
    label: env.layout.label,
    bounds: env.layout.bounds,
    root: new THREE.Group(),
    floor: (x, z) => gorgFloor(x, z),
    surface: (x, z) => gorgSurface(x, z),
    built: false,
    baked: false,
    state: 'standin',
    build: () => buildGorgSteps(env, d),
    bake: () => bakeSteps(d.root, -160),
    unload: () => {
      freeTree(d.root);
      d.root.clear();
    },
  };
  d.root.name = GORG_LOCAL.id;
  // Everything below is built in the local frame; the root carries it into place.
  d.root.position.x = GORG_DX;
  return d;
}

const cachedCourtMats = new Map<number, THREE.MeshStandardMaterial>();
function getCourtMat(color: number) {
  let mat = cachedCourtMats.get(color);
  if (!mat) {
    const p = plasterTextures();
    mat = new THREE.MeshStandardMaterial({
      color, map: p.map, normalMap: p.normalMap, normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: p.roughnessMap, roughness: 0.86,
    });
    mat.userData.noFade = true;
    cachedCourtMats.set(color, mat);
  }
  return mat;
}

function* buildGorgSteps(env: GorgEnv, d: District): Generator<void, void, void> {
  const { groundY: Y, grid, mats, r } = env;
  const root = d.root;
  const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    root.add(o);
    return o;
  };
  const addBox = (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, x0: b.x0 + GORG_DX, x1: b.x1 + GORG_DX, district: GORG_LOCAL.id });
  const addCircle = (x: number, z: number, rr: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => {
    const c: CircleCollider = { x: x + GORG_DX, z, r: rr, top, kind, canPee, canWhirl, marked: false, district: GORG_LOCAL.id };
    if (canWhirl || kind === 'tree' || kind === 'palm') c.obstacle = { x: x + GORG_DX, z, r: rr, kind: 'pole' };
    else if (['bench', 'bin', 'fountain', 'table', 'hoop'].includes(kind)) c.obstacle = { x: x + GORG_DX, z, r: rr, kind: 'furniture' };
    grid.addCircle(c);
  };

  const builder = new DirectBuilder(-160);
  const inst = env.newInstancer();
  const botY = GORG_WATER_Y - 1.1;
  const windows = (panes: Pane[], x: number, z: number) => addPanes(inst, panes, x, Y, z, mats.litWindow, mats.darkWindow);

  // ---- Paving, turquoise canal basin, masonry walls & the road bridge ----
  // East bank (-162..-104) & West bank (-220..-178), plus north canal cap (96..102) and the seam
  // strip (102..108) that runs the paving on to Rambla del Gorg behind the flats.
  for (const [gx0, gx1, gz0, gz1] of [[-162, -104, 14, 102]] as const) {
    root.add(env.ground(gx0, gx1, gz0, gz1, Y + 0.002, mats.panot, mats.panotTile));
  }
  root.add(env.ground(-220, -178, 14, 102, Y + 0.002, mats.panot, mats.panotTile));
  root.add(env.ground(-178, -162, 96, 102, Y + 0.002, mats.panot, mats.panotTile));
  root.add(env.ground(-220, -104, 102, 108, Y + 0.002, mats.panot, mats.panotTile));
  // Backdrop paving east of the district (world x 368..380), up to the railway's far end.
  root.add(env.ground(-104, -92, 66, 108, Y + 0.002, mats.panot, mats.panotTile));
  // Lighter concrete canal promenades flanking the basin.
  root.add(env.ground(-162, -158, 14, 96, Y + 0.004, mats.conc, mats.concTile));
  root.add(env.ground(-182, -178, 14, 96, Y + 0.004, mats.conc, mats.concTile));
  // Pipica 5 sand floor.
  root.add(env.ground(PIP.x0, PIP.x1, PIP.z0, PIP.z1, Y + 0.008, mats.sand, 4));

  // Canal water surface, a dark bed & sunken masonry retaining walls. The water and walls start at
  // z 4, where the port canal ends: the canal runs on under the railway as a culvert (the ballast
  // is its deck). GORG_CANAL.z0 stays 14, since the floor logic and the rails use it.
  const CULVERT_Z0 = 4;
  const canalWater = env.ground(GORG_CANAL.x0, GORG_CANAL.x1, CULVERT_Z0, GORG_CANAL.z1, GORG_WATER_Y, mats.water, 12);
  canalWater.userData.dynamic = true;
  root.add(canalWater);
  root.add(env.ground(GORG_CANAL.x0, GORG_CANAL.x1, CULVERT_Z0, GORG_CANAL.z1, botY, M(0x2a3a3a, 1), 8));

  const wallCol = 0xb9b2a4;
  builder.addBox(GORG_CANAL.x0 - 0.5, botY, CULVERT_Z0, GORG_CANAL.x0 + 0.1, Y - 0.05, 96.2, wallCol, { skipBottom: true });
  builder.addBox(GORG_CANAL.x1 - 0.1, botY, CULVERT_Z0, GORG_CANAL.x1 + 0.5, Y - 0.05, 96.2, wallCol, { skipBottom: true });
  builder.addBox(GORG_CANAL.x0, botY, 95.8, GORG_CANAL.x1, Y + 0.01, 96.4, wallCol, { skipBottom: true });
  const spans = [GORG_CANAL.bridge];
  yield;
  place(makeQuayWall(14, 96, 1, GORG_WATER_Y - Y, spans), GORG_CANAL.x0 + 0.1, Y, 0);
  yield;
  place(makeQuayWall(14, 96, -1, GORG_WATER_Y - Y, spans), GORG_CANAL.x1 - 0.1, Y, 0);
  // Rowing boats tied up along the quays.
  for (const [bx, bz, ry, col] of [[-176.7, 30, 0.05, 0x2f6f9e], [-163.3, 58, Math.PI + 0.04, 0xc8452e], [-176.7, 80, -0.04, 0x3f7a4c]] as const) { yield; place(makeRowboat(col), bx, GORG_WATER_Y + 0.02, bz, ry); }

  // Steel guardrails flanking the canal water, open at the bridge.
  const railDark = 0x383e4a;
  const canalRail = (x0: number, z0: number, x1: number, z1: number) => {
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1), minZ = Math.min(z0, z1), maxZ = Math.max(z0, z1);
    builder.addBox(minX - 0.04, Y + 0.92, minZ - 0.04, maxX + 0.04, Y + 0.97, maxZ + 0.04, railDark);
    for (const wy of [0.22, 0.45, 0.68]) builder.addBox(minX - 0.009, Y + wy, minZ - 0.009, maxX + 0.009, Y + wy + 0.018, maxZ + 0.009, 0x9aa2ab, { cast: false });
    const len = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.round(len / 2.2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
      builder.addBox(px - 0.035, Y, pz - 0.035, px + 0.035, Y + 0.9, pz + 0.035, railDark);
    }
    addBox({ x0: minX - 0.12, x1: maxX + 0.12, z0: minZ - 0.12, z1: maxZ + 0.12, top: Y + 1.8, kind: 'rail' });
  };
  for (const cx of [GORG_CANAL.x0 + 0.05, GORG_CANAL.x1 - 0.05]) {
    canalRail(cx, 14.3, cx, GORG_CANAL.bridge.z0);
    canalRail(cx, GORG_CANAL.bridge.z1, cx, GORG_CANAL.z1);
  }
  canalRail(GORG_CANAL.x0, GORG_CANAL.z1 + 0.05, GORG_CANAL.x1, GORG_CANAL.z1 + 0.05);

  yield;

  // ---- Carrer de la Indústria, over the canal on its white bridge and on toward Barcelona ----
  {
    const br = GORG_CANAL.bridge, mid = (GORG_CANAL.x0 + GORG_CANAL.x1) / 2;
    root.add(env.ground(GORG_CANAL.x0 - 0.1, GORG_CANAL.x1 + 0.1, br.z0 + 0.1, br.z1 - 0.1, Y + 0.004, mats.conc, mats.concTile));
    place(makeCanalBridge(GORG_CANAL.x1 - GORG_CANAL.x0, br.z1 - br.z0), mid, Y, (br.z0 + br.z1) / 2);
    for (const rz of [br.z0 + 0.15, br.z1 - 0.15]) addBox({ x0: GORG_CANAL.x0 - 1.02, x1: GORG_CANAL.x1 + 1.02, z0: rz - 0.22, z1: rz + 0.22, top: Y + 1.5, kind: 'wall' });
    // The road is laid in world coordinates (townRoadsGeom.ts).
    const street = new THREE.Group();
    street.position.x = -GORG_DX;
    root.add(street);
    yield* layRoads(street, { groundY: Y, ground: env.ground, addBox: (b) => grid.addBox({ ...b, district: GORG_LOCAL.id }) }, { x0: 432, x1: 560, z0: 39, z1: 50 });
  }
  yield;

  // ---- The lawns, hedges and the kiosk terrace (gorgPark.ts) ----
  yield* buildGorgPark({ Y, root, lawn: lawnMat(), lamp: mats.lampGlass, ground: env.ground, place, addBox, addCircle });
  yield;

  // ---- Galeria del Canal Shopping Center (west esplanade) ----
  {
    const G = GORG_GALLERY;
    const gal = makeGaleria(G);
    place(gal.group, (G.x0 + G.x1) / 2, Y, (G.z0 + G.z1) / 2);
    windows(gal.panes, (G.x0 + G.x1) / 2, (G.z0 + G.z1) / 2);
    addBox({ x0: G.x0, x1: G.x1 + 0.12, z0: G.z0 - 0.12, z1: G.z1 + 0.12, top: Y + 11.8, kind: 'building' });
    // The fins between its bays (makeGaleria): six bays on the canal and on Carrer de Ponent, four on each end.
    const fin = (i: number, bays: number) => (i === 0 ? 0.16 : i === bays ? -0.16 : 0);
    for (let i = 0; i <= 6; i++) { const z = G.z0 + (i / 6) * (G.z1 - G.z0) + fin(i, 6); addBox({ x0: G.x1, x1: G.x1 + 0.52, z0: z - 0.17, z1: z + 0.17, top: Y + 9.3, kind: 'pillar' }); addBox({ x0: G.x0 - 0.52, x1: G.x0, z0: z - 0.17, z1: z + 0.17, top: Y + 9.3, kind: 'pillar' }); }
    for (let i = 0; i <= 4; i++) {
      const x = G.x0 + (i / 4) * (G.x1 - G.x0) + fin(i, 4);
      addBox({ x0: x - 0.17, x1: x + 0.17, z0: G.z0 - 0.52, z1: G.z0, top: Y + 9.3, kind: 'pillar' });
      addBox({ x0: x - 0.17, x1: x + 0.17, z0: G.z1, z1: G.z1 + 0.52, top: Y + 9.3, kind: 'pillar' });
    }
    const galSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.1, 8.0),
      new THREE.MeshStandardMaterial({ map: signTexture('Galeria del Canal', 'Comerç · Cafès', '#ffb020', { aspect: 8.0 / 1.1 }), roughness: 0.65 }),
    );
    place(galSign, G.x1 + 2.3, Y + 4.62, (G.z0 + G.z1) / 2);
  }
  for (const [tx, tz] of [[-184.5, 54.0], [-184.5, 79.0]] as [number, number][]) {
    // By its place, not by r(): a district is built again on every visit, and the chairs must not turn into someone's way.
    const chairRy = tz * 0.7;
    place(makeCafeSet(0x1fc9b7), tx, Y, tz, chairRy);
    addCircle(tx, tz, 0.5, Y + 0.8, 'table', false, false);
    for (const [cx, cz] of cafeChairs(tx, tz, chairRy)) addCircle(cx, cz, 0.24, Y + 0.87, 'chair', false, false);
  }
  // Arcade planters and waste bins along the Galeria del Canal esplanade.
  for (const pz of [51.6, 57.4, 70, 84]) {
    const px = GORG_GALLERY.x1 + 2.6;
    builder.addBox(px - 0.42, Y, pz - 0.42, px + 0.42, Y + 0.52, pz + 0.42, 0xb86446);
    place(makeShrub(pz, 0.42, 0.4), px, Y + 0.72, pz);
  }
  for (const wz of [63.2, 74.6]) {
    const wx = GORG_GALLERY.x1 + 2.55;
    builder.addBox(wx - 0.22, Y, wz - 0.22, wx + 0.22, Y + 0.82, wz + 0.22, 0x4a5364);
  }
  yield;

  // ---- Streetball court (Pista), and the flats behind it ----
  {
    const C = GORG_COURT;
    const courtOuter = env.ground(C.x0, C.x1, C.z0, C.z1, Y + 0.014, getCourtMat(0x3a6494), 3.2);
    courtOuter.userData.baked = true;
    root.add(courtOuter);
    const courtBorder = env.ground(C.x0 + 0.4, C.x1 - 0.4, C.z0 + 0.4, C.z1 - 0.4, Y + 0.019, getCourtMat(0xc86442), 3.2);
    courtBorder.userData.baked = true;
    root.add(courtBorder);
    const courtInner = env.ground(C.x0 + 1.8, C.x1 - 1.8, C.z0 + 1.8, C.z1 - 1.8, Y + 0.024, getCourtMat(0x3a6494), 3.2);
    courtInner.userData.baked = true;
    root.add(courtInner);
    // White painted court centerline, center square & key lane markings beneath both hoops.
    builder.addBox(-135.08, Y + 0.016, C.z0 + 1.8, -134.92, Y + 0.028, C.z1 - 1.8, 0xf4f1ea);
    place(new THREE.Mesh(new THREE.RingGeometry(1.72, 1.88, 40).rotateX(-Math.PI / 2), M(0xf4f1ea, 0.8)), -135, Y + 0.03, 64);
    for (const [kx0, kx1] of [[C.x0 + 1.8, C.x0 + 5.2], [C.x1 - 5.2, C.x1 - 1.8]] as const) {
      builder.addBox(kx0, Y + 0.016, 61.9, kx1, Y + 0.028, 62.06, 0xf4f1ea);
      builder.addBox(kx0, Y + 0.016, 65.94, kx1, Y + 0.028, 66.1, 0xf4f1ea);
      const freeX = kx0 < -135 ? kx1 : kx0;
      builder.addBox(freeX - 0.08, Y + 0.016, 61.9, freeX + 0.08, Y + 0.028, 66.1, 0xf4f1ea);
    }

    // Two hoops facing across the court along z = 64.
    for (const [hx, dir] of [[C.x0 + 1.2, 1], [C.x1 - 1.2, -1]] as const) {
      place(makeHoop(), hx, Y, 64, dir > 0 ? 0 : Math.PI);
      addCircle(hx, 64, 0.25, Y + 3.5, 'hoop', true, true);
    }
    // Two courtside spectator benches along the south edge of Pista.
    for (const bx of [-141, -129]) {
      const bz = C.z0 - 1.1;
      builder.addBox(bx - 1.1, Y + 0.42, bz - 0.25, bx + 1.1, Y + 0.50, bz + 0.25, 0x8a5e3c);
      builder.addBox(bx - 0.95, Y, bz - 0.20, bx - 0.82, Y + 0.42, bz + 0.20, 0x2a2f3d);
      builder.addBox(bx + 0.82, Y, bz - 0.20, bx + 0.95, Y + 0.42, bz + 0.20, 0x2a2f3d);
      addBox({ x0: bx - 1.12, x1: bx + 1.12, z0: bz - 0.28, z1: bz + 0.28, top: Y + 0.52, kind: 'bench' });
    }
    yield;

    // Flats between the court and Rambla del Gorg, on seeded numbers of their own.
    const boxes: BoxCollider[] = [], flats = buildDistrictBlocksSteps(shiftX(env.layout, -GORG_DX), {
      groundY: Y, builder, wallMat: mats.wall, inst, boxes, litWindowMat: mats.litWindow, darkWindowMat: mats.darkWindow, ironMat: mats.iron, r: rng(318), dx: -GORG_DX,
    });
    while (!flats.next().done) yield;
    for (const q of boxes) addBox(q);
  }
  yield;

  // ---- Fifth Pipicà (east of the canal) ----
  {
    const pFence = 0x2f6b4f;
    const pTop = Y + 1.3;
    const fenceSeg = (x0: number, z0: number, x1: number, z1: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      for (let s = 0; s <= len; s += 0.28) {
        const t = s / len;
        builder.addBox(x0 + (x1 - x0) * t - 0.015, Y, z0 + (z1 - z0) * t - 0.015, x0 + (x1 - x0) * t + 0.015, Y + 1.2, z0 + (z1 - z0) * t + 0.015, pFence, { cast: false });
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
    for (const gz of [PIP.gateZ0, PIP.gateZ1]) {
      builder.addBox(PIP.x1 - 0.08, Y, gz - 0.08, PIP.x1 + 0.08, Y + 1.6, gz + 0.08, pFence);
    }
    const pSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.7, 2.2),
      new THREE.MeshStandardMaterial({ map: signTexture('Pipicà', 'Off-leash area', '#8bcb3c', { aspect: 2.2 / 0.7 }), roughness: 0.7 }),
    );
    place(pSign, PIP.x1 + 0.1, Y + 1.75, PIP.gateZ0 - 1.5);
    place(makeWaterBowl(), GORG_LOCAL.bowl.x, Y, GORG_LOCAL.bowl.z);
    place(makeBench(), GORG_LOCAL.pipicaBench.x + 0.35, Y, GORG_LOCAL.pipicaBench.z, -Math.PI / 2);
    addBox({ x0: GORG_LOCAL.pipicaBench.x + 0.15, x1: GORG_LOCAL.pipicaBench.x + 0.7, z0: GORG_LOCAL.pipicaBench.z - 0.9, z1: GORG_LOCAL.pipicaBench.z + 0.9, top: Y + 0.5, kind: 'bench' });
    // Agility weave poles and dog-park waste bin inside the fifth Pipicà.
    for (let i = 0; i < 4; i++) {
      const wx = PIP.x0 + 2.2 + i * 1.4, wz = (PIP.z0 + PIP.z1) / 2;
      builder.addBox(wx - 0.05, Y, wz - 0.05, wx + 0.05, Y + 0.52, wz + 0.05, 0xf2ede2);
      builder.addBox(wx - 0.05, Y + 0.52, wz - 0.05, wx + 0.05, Y + 1.0, wz + 0.05, i % 2 === 0 ? 0x1fc9b7 : 0x2f6b4f);
    }
    builder.addBox(PIP.x1 - 1.1, Y, PIP.gateZ1 + 0.5, PIP.x1 - 0.66, Y + 0.9, PIP.gateZ1 + 0.94, 0x2f6b4f);
  }
  yield;

  // ---- Trees, lamps, benches, fountains, and outer perimeter fences ----
  for (let i = 0; i < GORG_LOCAL.trees.length; i++) {
    const [tx, tz] = GORG_LOCAL.trees[i];
    const t = i % 2 === 0 ? makePlaneTree(700 + i) : makeDatePalm(700 + i, 9.5 + (i % 3));
    place(t.group, tx, Y, tz, r() * Math.PI);
    addCircle(tx, tz, t.radius, Y + 6, 'tree', true, true);
    if (i % 2 === 1) yield;
  }
  for (const [x, z] of GORG_LOCAL.lamps) {
    const lamp = makeLanternPost();
    lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = mats.lampGlass; });
    place(lamp.group, x, Y, z);
    addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
    addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
  }
  for (const [bx, bz, ry] of [[-147, 50.6, Math.PI], [-160, 56, Math.PI / 2], [-180, 56, -Math.PI / 2], [-134, 24, 0]] as const) {
    place(makeBench(), bx, Y, bz, ry);
    const along = Math.abs(Math.sin(ry)) < 0.5;
    addBox({ x0: bx - (along ? 0.9 : 0.45), x1: bx + (along ? 0.9 : 0.45), z0: bz - (along ? 0.45 : 0.9), z1: bz + (along ? 0.45 : 0.9), top: Y + 0.5, kind: 'bench' });
  }
  place(makeFountain(), GORG_LOCAL.drink.x, Y, GORG_LOCAL.drink.z, Math.PI / 2);
  addCircle(GORG_LOCAL.drink.x, GORG_LOCAL.drink.z, 0.25, Y + 1.1, 'fountain', true, false);
  place(makeFingerpost([
    { title: 'Rambla', sub: 'Centre · Estació', color: '#ffb020', angle: Math.PI },
    { title: 'Galeria · Pista', sub: 'Nord del canal', color: '#1fc9b7', angle: Math.PI / 2 },
  ]), -156, Y, 30.8);
  addCircle(-156, 30.8, 0.14, Y + 3.4, 'pole', true, true);
  yield;
  buildGorgCanalExtras(root, { groundY: Y, addCircle });

  // Outer borders: the west edge is open to La Rambla and to Carrer de Ponent (pepVenturaGeom.ts), the
  // north fence (100.5) has a gap toward Ronda, and the far east edge is closed for now. Behind the
  // fence a strip runs along to Carrer del Progrés.
  // Leave an open approach corridor around x = -165 for Phase 8 Ronda.
  addBox({ x0: -217.6, x1: -178, z0: 100.3, z1: 100.7, top: 9, kind: 'fence' });
  addBox({ x0: -152, x1: -104, z0: 100.3, z1: 100.7, top: 9, kind: 'fence' });
  place(makeHeras(4.0), -104, Y, 37, Math.PI / 2); // across the strip kept for the T4
  // Carrer de la Indústria goes on through it, to the bridge over the railway (farPort.ts).
  for (const [z0, z1] of [[14, 39.2], [49.6, 108]]) addBox({ x0: -104.2, x1: -103.8, z0, z1, top: 9, kind: 'fence' });

  const flush = builder.flushSteps(root);
  while (!flush.next().done) yield;
  inst.build(() => root);
}

/*
  Phase 8: Ronda i Parc (north of Canal i Galeria / Gorg).
  Features a sunken highway trench with ambient traffic below, a wide pedestrian
  footbridge (Pont de vianants), a green urban park with a concrete skate ramp,
  and a sixth off-leash pipicà.

  Streamable district: builds in small slices when Millie heads north from Gorg
  and tears down geometry and colliders on unload.
*/
import { freeTree } from './world';
import * as THREE from 'three';
import {
  makeBench, makeWaterBowl, makeFountain, makePlaneTree, makeHeras,
} from './models';
import { makeGrindRail, makePlayTower, makeQuarterPipe, makeSkateLedge, makeSpringRider, makeSwings } from './yardProps';
import { grassTufts } from './foliage';
import { makeLanternPost, makeFingerpost } from './props';
import { DirectBuilder } from './meshbuilder';
import { bakeSteps } from './bake';
import { SEAFRONT_LAYOUT, type DistrictData, type InstanceSink } from './layout';
import { signTexture, grassTextures, asphaltTextures } from './textures';
import type { ColliderGrid, District } from './world';
import type { BoxCollider, CircleCollider } from './level';
import {
  RONDA_BRIDGE, RONDA_PIPICA, RONDA_SKATE, RONDA_TRENCH, RONDA_TRENCH_Y,
  inRondaPipica as inRondaPipicaLocal, onRondaBridge as onRondaBridgeLocal, rondaFloor as rondaFloorLocal, rondaSurface as rondaSurfaceLocal,
} from './rondaGeom';
import { RONDA_DX, RONDA_DZ, shiftXZ } from './marinaOffset';
import { buildRondaParkExtras, buildRondaRoadExtras } from './rondaLandmarks';
import { RONDA_PATHS } from './rondaLandmarksGeom';
import { evenShadows, joinFenceNets, onRects } from './civicKit';

export { RONDA_BRIDGE, RONDA_PIPICA, RONDA_SKATE, RONDA_TRENCH };

let cachedRondaAsphaltMat: THREE.MeshStandardMaterial | undefined;
function rondaAsphaltMat() {
  if (!cachedRondaAsphaltMat) {
    const a = asphaltTextures();
    cachedRondaAsphaltMat = new THREE.MeshStandardMaterial({
      map: a.map, normalMap: a.normalMap, normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: a.roughnessMap, roughness: 0.92,
    });
    cachedRondaAsphaltMat.userData.noFade = true;
  }
  return cachedRondaAsphaltMat;
}

/** Ronda i Parc's predicates in world coordinates (rondaGeom.ts works in the local frame). */
export const rondaFloor = (x: number, z: number) => rondaFloorLocal(x - RONDA_DX, z - RONDA_DZ);
export const rondaSurface = (x: number, z: number) => rondaSurfaceLocal(x - RONDA_DX, z - RONDA_DZ);
export const inRondaPipica = (x: number, z: number) => inRondaPipicaLocal(x - RONDA_DX, z - RONDA_DZ);
export const onRondaBridge = (x: number, z: number) => onRondaBridgeLocal(x - RONDA_DX, z - RONDA_DZ);

/** This district's pipicà in its local frame (the layout data holds world positions). */
const PIP = SEAFRONT_LAYOUT.pipica6 ? shiftXZ(SEAFRONT_LAYOUT.pipica6, -RONDA_DX, -RONDA_DZ) : RONDA_PIPICA;

/** Anchors shared between Ronda geometry (ronda.ts) and runtime events (rondaLife.ts). */
/** Shared anchors in the district's local frame (it shares the port's frame; marinaOffset.ts). */
export const RONDA_LOCAL = {
  id: 'ronda',
  x1: -104,
  minX: -220,
  minZ: 108,
  maxZ: 196,
  center: { x: -165, z: 150 },
  pipica: PIP,
  pipicaBench: { x: -184.6, z: (PIP.gateZ0 + PIP.gateZ1) / 2 },
  bowl: { x: -193.0, z: 170.5 },
  drink: { x: -172.0, z: 156.0 },
  skater: { x: -158.0, z: 160.5 },
  deckPos: { x: -152.0, z: 124.0 },
  timid: { x: -165.0, z: 134.5 },
  fetcher: { x: -175.0, z: 178.0 },
  ballPos: { x: -160.0, z: 182.0 },
  lamps: [
    [-120, 116], [-148, 116], [-165, 116], [-190, 116], [-210, 116],
    [-165, 128], [-165, 152],
    [-140, 160], [-180, 160], [-200, 160],
    [-140, 186], [-180, 186], [-210, 186],
  ] as [number, number][],
  trees: [
    [-128, 118], [-190, 118], [-210, 122],
    [-130, 160], [-145, 178], [-210, 178], [-175, 188], [-128, 188],
  ] as [number, number][],
  pedPaths: [
    [[-165, 110], [-165, 132], [-165, 148], [-165, 180], [-165, 148], [-165, 110]],
    [[-190, 156], [-190, 175], [-175, 175], [-175, 156]],
    [[-158, 156], [-158, 174], [-150, 174], [-150, 156]],
  ] as [number, number][][],
};

/** The same anchors in world coordinates (the district is built locally and shifted by RONDA_DX, RONDA_DZ). */
export const RONDA = shiftXZ(RONDA_LOCAL, RONDA_DX, RONDA_DZ);

export interface RondaEnv {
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

let lawnMat: THREE.MeshStandardMaterial | undefined;
/** The park lawn's material: created once and reused across rebuilds; walkable ground, so it never fades. */
function rondaLawnMat() {
  if (!lawnMat) {
    const g = grassTextures('#6a8f52');
    lawnMat = new THREE.MeshStandardMaterial({
      map: g.map, normalMap: g.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.95,
    });
    lawnMat.userData.noFade = true;
  }
  return lawnMat;
}

/** Ronda i Parc as a streamable inland overpass district. */
export function makeRondaDistrict(env: RondaEnv): District {
  const d: District = {
    id: RONDA_LOCAL.id,
    label: env.layout.label,
    bounds: env.layout.bounds,
    root: new THREE.Group(),
    floor: (x, z) => rondaFloor(x, z),
    surface: (x, z) => rondaSurface(x, z),
    built: false,
    baked: false,
    state: 'standin',
    build: () => buildRondaSteps(env, d),
    bake: () => bakeSteps(d.root, -160),
    unload: () => {
      freeTree(d.root);
      d.root.clear();
    },
  };
  d.root.name = RONDA_LOCAL.id;
  // Everything below is built in the local frame; the root carries it into place.
  d.root.position.x = RONDA_DX;
  d.root.position.z = RONDA_DZ;
  return d;
}

function* buildRondaSteps(env: RondaEnv, d: District): Generator<void, void, void> {
  const { groundY: Y, grid, mats, r } = env;
  const root = d.root;
  const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    root.add(o);
    return o;
  };
  const addBox = (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, x0: b.x0 + RONDA_DX, x1: b.x1 + RONDA_DX, z0: b.z0 + RONDA_DZ, z1: b.z1 + RONDA_DZ, district: RONDA_LOCAL.id });
  const addCircle = (x: number, z: number, rr: number, top: number, kind: string, canPee: boolean, canWhirl: boolean) => {
    const c: CircleCollider = { x: x + RONDA_DX, z: z + RONDA_DZ, r: rr, top, kind, canPee, canWhirl, marked: false, district: RONDA_LOCAL.id };
    if (canWhirl || kind === 'tree' || kind === 'palm') c.obstacle = { x: x + RONDA_DX, z: z + RONDA_DZ, r: rr, kind: 'pole' };
    else if (['bench', 'bin', 'fountain', 'table'].includes(kind)) c.obstacle = { x: x + RONDA_DX, z: z + RONDA_DZ, r: rr, kind: 'furniture' };
    grid.addCircle(c);
  };

  const builder = new DirectBuilder(-160);
  const inst = env.newInstancer();
  const trenchY = RONDA_TRENCH_Y;
  const T = RONDA_TRENCH;
  const B = RONDA_BRIDGE;
  const railDark = 0x383e4a;
  const wallCol = 0x8a8478;

  // ---- Approach paving (south of trench) & park paving/grass pads ----
  root.add(env.ground(-220, -104, 108, T.z0, Y + 0.002, mats.panot, mats.panotTile));
  // Paving round the lawn but not under it: a few millimeters apart, the two flickered from afar.
  for (const [x0, x1, z0, z1] of [[-220, -218, T.z1, 196], [-112, -104, T.z1, 196], [-218, -112, 192, 196], [-218, -112, T.z1, T.z1 + 0.2]] as const) {
    root.add(env.ground(x0, x1, z0, z1, Y + 0.002, mats.panot, mats.panotTile));
  }
  // The strip east of the trench's end cap (T.x1..-104), which the trench cut-out above skips.
  root.add(env.ground(T.x1, -104, T.z0, T.z1, Y + 0.002, mats.panot, mats.panotTile));
  // Backdrop paving seen over the fences (local frame; world z is RONDA_DZ further inland): east
  // of the district (world x 368..380) and west of it behind Pep Ventura (world x 176..252, up to
  // the C-31's verge at z 256). North of it is Màgica's forecourt (c31.ts).
  root.add(env.ground(-104, -92, 108, 196, Y + 0.002, mats.panot, mats.panotTile));
  root.add(env.ground(-296, -220, 108, 168, Y + 0.002, mats.panot, mats.panotTile));
  yield;
  // Green park lawn north of the trench (visual mesh; friction stays paving).
  // Its own material (not the cached M() one, which props share) so it can opt out of the
  // see-through fade, and kept out of the bake so it does not fall back onto the shared vertex-color material.
  {
    const lawn = env.ground(-218, -112, T.z1 + 0.2, 192, Y + 0.006, rondaLawnMat(), 4);
    lawn.userData.baked = true;
    root.add(lawn);
    yield;
    // Longer grass along the edges, off the walks, the courts and the lawn where the ball flies.
    const keep = [[-168.5, -147.5, 150, 175], [PIP.x0 - 1, PIP.x1 + 1, PIP.z0 - 1, PIP.z1 + 1], [-168, -162, T.z1, 192], [-135, -117, 173, 185], [-219, -208, 162, 170]] as const;
    root.add(grassTufts(61, [[-217, -113, T.z1 + 2.2, 191]], () => Y, 1.1, (x, z) => onRects(RONDA_PATHS, x, z, 0.35) || keep.some(([a, b, c, d]) => x > a && x < b && z > c && z < d)));
  }
  // Pipica 6 sand + skate pad concrete.
  root.add(env.ground(PIP.x0, PIP.x1, PIP.z0, PIP.z1, Y + 0.008, mats.sand, 4));
  root.add(env.ground(RONDA_SKATE.x0, RONDA_SKATE.x1, RONDA_SKATE.z0, RONDA_SKATE.z1, Y + 0.01, mats.conc, mats.concTile));
  yield;

  // ---- Sunken highway trench (cheek walls block Millie from falling in) ----
  const trenchRoad = env.ground(T.x0, T.x1, T.z0, T.z1, trenchY + 0.02, rondaAsphaltMat(), 6);
  trenchRoad.userData.baked = true;
  root.add(trenchRoad);
  // Lane markings on the trench floor.
  for (const lz of [137.2, 140.0, 142.8]) {
    builder.addBox(T.x0 + 2, trenchY + 0.03, lz - 0.04, T.x1 - 2, trenchY + 0.05, lz + 0.04, 0xd8d0c0);
  }
  // Retaining cheek walls (full height to ground) — solid colliders.
  builder.addBox(T.x0, trenchY, T.z0 - 0.45, T.x1, Y + 0.05, T.z0 + 0.15, wallCol, { skipBottom: true });
  builder.addBox(T.x0, trenchY, T.z1 - 0.15, T.x1, Y + 0.05, T.z1 + 0.45, wallCol, { skipBottom: true });
  // The colliders stop at the overpass, which crosses the trench at ground level.
  for (const [cx0, cx1] of [[T.x0, B.x0], [B.x1, T.x1]]) {
    addBox({ x0: cx0, x1: cx1, z0: T.z0 - 0.5, z1: T.z0 + 0.2, top: Y + 1.2, kind: 'wall' });
    addBox({ x0: cx0, x1: cx1, z0: T.z1 - 0.2, z1: T.z1 + 0.5, top: Y + 1.2, kind: 'wall' });
  }
  // End caps of the trench.
  builder.addBox(T.x0 - 0.4, trenchY, T.z0, T.x0 + 0.2, Y + 0.05, T.z1, wallCol, { skipBottom: true });
  builder.addBox(T.x1 - 0.2, trenchY, T.z0, T.x1 + 0.4, Y + 0.05, T.z1, wallCol, { skipBottom: true });
  addBox({ x0: T.x0 - 0.5, x1: T.x0 + 0.25, z0: T.z0, z1: T.z1, top: Y + 1.2, kind: 'wall' });
  addBox({ x0: T.x1 - 0.25, x1: T.x1 + 0.5, z0: T.z0, z1: T.z1, top: Y + 1.2, kind: 'wall' });

  // Safety railings along the trench lip (open under the bridge).
  const trenchRail = (x0: number, z: number, x1: number) => {
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
    builder.addBox(minX - 0.04, Y + 0.88, z - 0.04, maxX + 0.04, Y + 0.96, z + 0.04, railDark);
    const len = Math.abs(x1 - x0);
    const steps = Math.max(1, Math.round(len / 2.2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x0 + (x1 - x0) * t;
      builder.addBox(px - 0.035, Y, z - 0.035, px + 0.035, Y + 0.9, z + 0.035, railDark);
    }
    addBox({ x0: minX - 0.12, x1: maxX + 0.12, z0: z - 0.12, z1: z + 0.12, top: Y + 1.8, kind: 'rail' });
  };
  trenchRail(T.x0, T.z0 + 0.05, B.x0 - 0.2);
  trenchRail(B.x1 + 0.2, T.z0 + 0.05, T.x1);
  trenchRail(T.x0, T.z1 - 0.05, B.x0 - 0.2);
  trenchRail(B.x1 + 0.2, T.z1 - 0.05, T.x1);
  yield;

  // ---- Pont de vianants (wide pedestrian overpass) ----
  root.add(env.ground(B.x0, B.x1, B.z0, B.z1, Y + 0.016, mats.deck, 3));
  builder.addBox(B.x0, trenchY + 0.5, B.z0, B.x1, Y + 0.01, B.z1, 0x9a9384);
  // Bridge pillars down into the trench (outside traffic lanes).
  for (const px of [B.x0 + 1.2, B.x1 - 1.2]) {
    for (const pz of [B.z0 + 1.5, B.z1 - 1.5]) {
      builder.addBox(px - 0.35, trenchY, pz - 0.35, px + 0.35, Y + 0.02, pz + 0.35, 0x6d665a);
    }
  }
  // Side parapets along the overpass.
  for (const rx of [B.x0 + 0.1, B.x1 - 0.1]) {
    builder.addBox(rx - 0.08, Y + 0.02, B.z0, rx + 0.08, Y + 1.05, B.z1, 0xcfc9bb);
    addBox({ x0: rx - 0.15, x1: rx + 0.15, z0: B.z0, z1: B.z1, top: Y + 1.6, kind: 'rail' });
  }
  {
    const bridgeSign = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.7, 0.1),
      new THREE.MeshStandardMaterial({
        map: signTexture('Pont de vianants', 'Ronda · Parc', '#1fc9b7', { aspect: 5.6 / 0.7 }),
        roughness: 0.65,
      }),
    );
    place(bridgeSign, -165, Y + 3.4, B.z0 - 0.4, Math.PI);
  }
  yield;

  // ---- Skate ramp (quarter-pipe silhouette via DirectBuilder) ----
  {
    const S = RONDA_SKATE;
    const w = S.x1 - S.x0 - 4, back = S.z1 - 0.3;
    place(makeQuarterPipe(w), S.rampX, Y, back);
    // The curve's foot is low enough to step on; from knee height up it blocks.
    addBox({ x0: S.rampX - w / 2, x1: S.rampX + w / 2, z0: back - 1.95, z1: back + 0.05, top: Y + 2.5, kind: 'wall' });
    place(makeGrindRail(4), -163, Y, 165.5, 0.12);
    addBox({ x0: -165, x1: -161, z0: 165.2, z1: 165.8, top: Y + 0.46, kind: 'rail' });
    place(makeSkateLedge(), -152.5, Y, 166);
    addBox({ x0: -154.1, x1: -150.9, z0: 165.65, z1: 166.35, top: Y + 0.42, kind: 'ledge' });
    const skateSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.55, 0.08),
      new THREE.MeshStandardMaterial({
        map: signTexture('Pista', 'Patinatge', '#3d73c7', { aspect: 4.2 / 0.55 }),
        roughness: 0.65,
      }),
    );
    place(skateSign, S.x0 + 2.6, Y + 2.4, S.z0 + 0.3);
    for (const x of [S.x0 + 0.7, S.x0 + 4.5]) {
      builder.addBox(x - 0.05, Y, S.z0 + 0.32, x + 0.05, Y + 2.65, S.z0 + 0.42, 0x4a4d52);
      addCircle(x, S.z0 + 0.37, 0.08, Y + 2.6, 'post', true, false);
    }
  }
  yield;

  // ---- Sixth Pipicà ----
  {
    const pFence = 0x2f6b4f;
    const pTop = Y + 1.3;
    const fenceSeg = (x0: number, z0: number, x1: number, z1: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      for (let s = 0; s <= len; s += 0.28) {
        const t = s / Math.max(len, 0.01);
        builder.addBox(
          x0 + (x1 - x0) * t - 0.015, Y, z0 + (z1 - z0) * t - 0.015,
          x0 + (x1 - x0) * t + 0.015, Y + 1.2, z0 + (z1 - z0) * t + 0.015,
          pFence, { cast: false },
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
    for (const gz of [PIP.gateZ0, PIP.gateZ1]) {
      builder.addBox(PIP.x1 - 0.08, Y, gz - 0.08, PIP.x1 + 0.08, Y + 1.6, gz + 0.08, pFence);
    }
    const pSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.7, 2.2),
      new THREE.MeshStandardMaterial({
        map: signTexture('Pipicà', 'Off-leash area', '#8bcb3c', { aspect: 2.2 / 0.7 }),
        roughness: 0.7,
      }),
    );
    place(pSign, PIP.x1 + 0.1, Y + 1.75, PIP.gateZ0 - 1.5);
    place(makeWaterBowl(), RONDA_LOCAL.bowl.x, Y, RONDA_LOCAL.bowl.z);
    place(makeBench(), RONDA_LOCAL.pipicaBench.x + 0.35, Y, RONDA_LOCAL.pipicaBench.z, -Math.PI / 2);
    addBox({
      x0: RONDA_LOCAL.pipicaBench.x + 0.15, x1: RONDA_LOCAL.pipicaBench.x + 0.7,
      z0: RONDA_LOCAL.pipicaBench.z - 0.9, z1: RONDA_LOCAL.pipicaBench.z + 0.9,
      top: Y + 0.5, kind: 'bench',
    });
  }
  yield;

  // ---- Trees, lamps, benches, fountain, fingerpost, perimeter ----
  for (let i = 0; i < RONDA_LOCAL.trees.length; i++) {
    const [tx, tz] = RONDA_LOCAL.trees[i];
    const t = makePlaneTree(800 + i);
    place(t.group, tx, Y, tz, r() * Math.PI);
    addCircle(tx, tz, t.radius, Y + 6, 'tree', true, true);
    yield;
  }
  for (const [x, z] of RONDA_LOCAL.lamps) {
    const lamp = makeLanternPost();
    lamp.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.material === lamp.glass) m.material = mats.lampGlass;
    });
    place(lamp.group, x, Y, z);
    addCircle(x, z, lamp.radius, Y + 9, 'lamp', true, true);
    addCircle(x, z, lamp.foot.r, Y + lamp.foot.h, 'lampFoot', false, false);
  }
  for (const [bx, bz, ry] of [
    [-150, 118, 0], [-180, 118, Math.PI], [-140, 170, Math.PI / 2], [-180, 186, Math.PI],
  ] as const) {
    place(makeBench(), bx, Y, bz, ry);
    const along = Math.abs(Math.sin(ry)) < 0.5;
    addBox({
      x0: bx - (along ? 0.9 : 0.45), x1: bx + (along ? 0.9 : 0.45),
      z0: bz - (along ? 0.45 : 0.9), z1: bz + (along ? 0.45 : 0.9),
      top: Y + 0.5, kind: 'bench',
    });
  }
  place(makeFountain(), RONDA_LOCAL.drink.x, Y, RONDA_LOCAL.drink.z, Math.PI / 2);
  addCircle(RONDA_LOCAL.drink.x, RONDA_LOCAL.drink.z, 0.25, Y + 1.1, 'fountain', true, false);
  // Urban park picnic tables & stone-bordered flowerbeds north of the Ronda trench.
  {
    const timberC = 0x98724e, legC = 0x4b4640;
    for (const [tx, tz] of [[-128, 162], [-146, 178], [-194, 174], [-206, 160]] as const) {
      builder.addBox(tx - 1.0, Y + 0.7, tz - 0.43, tx + 1.0, Y + 0.78, tz + 0.43, timberC);
      for (const dz of [-0.66, 0.66]) {
        builder.addBox(tx - 1.0, Y + 0.41, tz + dz - 0.14, tx + 1.0, Y + 0.47, tz + dz + 0.14, timberC);
      }
      for (const dx of [-0.72, 0.72]) {
        builder.addBox(tx + dx - 0.05, Y, tz - 0.72, tx + dx + 0.05, Y + 0.72, tz + 0.72, legC, { cast: false });
      }
      addBox({ x0: tx - 1.05, x1: tx + 1.05, z0: tz - 0.85, z1: tz + 0.85, top: Y + 0.8, kind: 'table' });
    }
    const bloomCols = [0xe5487a, 0xffc93c, 0x1fc9b7];
    for (const [fx, fz] of [[-136, 158], [-186, 162], [-204, 178]] as const) {
      builder.addBox(fx - 1.7, Y, fz - 0.8, fx + 1.7, Y + 0.22, fz + 0.8, 0xc8bfa8, { cast: false });
      builder.addBox(fx - 1.55, Y + 0.02, fz - 0.65, fx + 1.55, Y + 0.24, fz + 0.65, 0x6e533c, { cast: false });
      for (let k = 0; k < 5; k++) {
        const bx = fx - 1.1 + k * 0.55;
        const bz = fz + (k % 2 === 0 ? -0.24 : 0.24);
        builder.addBox(bx - 0.2, Y + 0.22, bz - 0.2, bx + 0.2, Y + 0.48, bz + 0.2, 0x4f8440, { cast: false });
        builder.addBox(bx - 0.08, Y + 0.44, bz - 0.08, bx + 0.08, Y + 0.56, bz + 0.08, bloomCols[k % bloomCols.length], { cast: false });
      }
      addBox({ x0: fx - 1.75, x1: fx + 1.75, z0: fz - 0.85, z1: fz + 0.85, top: Y + 0.55, kind: 'planter' });
    }
  }
  yield;

  // ---- The rest of the lawn: hedges, a playground, a petanca court, more trees ----
  // The walks (the x -165 spine, the loops by the pipicà and the skate pad) and the open lawn
  // north of the skate pad, where the fetch game plays, stay clear.
  {
    // Clipped hedges along the park side of the trench, open where the footbridge lands.
    const hedgeC = 0x3f6e36;
    for (const [hx0, hx1] of [[-216, B.x0 - 2], [B.x1 + 2, -114]] as const) {
      builder.addBox(hx0, Y, T.z1 + 0.9, hx1, Y + 0.85, T.z1 + 1.8, hedgeC);
      addBox({ x0: hx0, x1: hx1, z0: T.z1 + 0.85, z1: T.z1 + 1.85, top: Y + 0.9, kind: 'hedge' });
    }
    // Children's playground on a rubber pad (x -134..-118, z 174..184).
    const padC = 0xa4553f;
    builder.addBox(-134, Y + 0.01, 174, -118, Y + 0.04, 184, padC, { cast: false });
    place(makeSwings(), -130, Y, 179);
    for (const x of [-132.6, -127.4]) addBox({ x0: x - 0.12, x1: x + 0.12, z0: 178.1, z1: 179.9, top: Y + 2.4, kind: 'frame' });
    place(makePlayTower(0x2f6f9e, 0xffb020, 0xe5487a), -124, Y, 177.2);
    addBox({ x0: -124.85, x1: -123.15, z0: 176.35, z1: 178.05, top: Y + 2.6, kind: 'frame' });
    addBox({ x0: -123.15, x1: -120.7, z0: 176.85, z1: 177.55, top: Y + 0.7, kind: 'frame' });
    // Two spring riders and a sandpit.
    for (const [rx, rz, col] of [[-130, 182.2, 0x8bcb3c], [-127, 182.2, 0xe5487a]] as const) {
      place(makeSpringRider(col), rx, Y, rz, rx * 0.7);
      addCircle(rx, rz, 0.42, Y + 1, 'rider', false, false);
    }
    builder.addBox(-122.6, Y, 180.6, -119.4, Y + 0.25, 183.4, 0x98724e, { cast: false });
    builder.addBox(-122.4, Y + 0.02, 180.8, -119.6, Y + 0.2, 183.2, 0xe2cf9a, { cast: false });
    addBox({ x0: -122.6, x1: -119.4, z0: 180.6, z1: 183.4, top: Y + 0.25, kind: 'planter' });
    // Petanca court: raked gravel in a timber frame, with a bench for the players.
    builder.addBox(-218, Y + 0.01, 163, -210, Y + 0.12, 169, 0x7c5a3a, { cast: false });
    builder.addBox(-217.8, Y + 0.02, 163.2, -210.2, Y + 0.1, 168.8, 0xcdb98f, { cast: false });
    place(makeBench(), -209, Y, 166, Math.PI / 2);
    addBox({ x0: -209.45, x1: -208.55, z0: 165.1, z1: 166.9, top: Y + 0.5, kind: 'bench' });
    // More shade trees where the lawn was bare.
    let seed = 900;
    for (const [tx, tz] of [[-118, 152], [-114, 168], [-214, 152], [-150, 190], [-196, 154], [-114, 190]] as const) {
      const t = makePlaneTree(seed++);
      place(t.group, tx, Y, tz, r() * Math.PI);
      addCircle(tx, tz, t.radius, Y + 6, 'tree', true, true);
      yield;
    }
  }
  place(makeFingerpost([
    { title: 'Ronda', sub: 'Pont · Parc', color: '#ffb020', angle: Math.PI / 2 },
    { title: 'Canal i Galeria', sub: 'Sud', color: '#1fc9b7', angle: Math.PI },
  ]), -165, Y, 112.5);
  addCircle(-165, 112.5, 0.14, Y + 3.4, 'pole', true, true);

  // Outer borders: west, north, east (leave south open toward Gorg). The short panels at z 109 close
  // the gap down to Gorg's edge fences, which end at z 108.
  place(makeHeras(2.0), -220, Y, 109, Math.PI / 2);
  for (let z = 112; z <= 192; z += 4) place(makeHeras(4.0), -220, Y, z, Math.PI / 2);
  addBox({ x0: -220.2, x1: -219.8, z0: 108, z1: 196, top: 9, kind: 'fence' });
  for (let x = -218; x <= -106; x += 4) place(makeHeras(4.0), x, Y, 194.5, 0);
  addBox({ x0: -220, x1: -104, z0: 194.3, z1: 194.7, top: 9, kind: 'fence' });
  place(makeHeras(2.0), -104, Y, 109, Math.PI / 2);
  for (let z = 112; z <= 192; z += 4) place(makeHeras(4.0), -104, Y, z, Math.PI / 2);
  addBox({ x0: -104.2, x1: -103.8, z0: 108, z1: 196, top: 9, kind: 'fence' });

  yield;
  const extras = { groundY: Y, addCircle, addBox, ground: env.ground, lampGlass: mats.lampGlass };
  buildRondaParkExtras(root, extras);
  yield;
  buildRondaRoadExtras(root, extras);
  yield;
  evenShadows(root);
  joinFenceNets(root);

  const flush = builder.flushSteps(root);
  while (!flush.next().done) yield;
  inst.build(() => root);
}

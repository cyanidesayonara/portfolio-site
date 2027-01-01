/*
  Phase 4: Dalt de la Vila, the hilltop old town north of Carrer Major.
  Features a continuous height grid for the Mediterranean hillside, a sloped
  cobble street, two stone stairways, an upper ramp, the Torre Vella, a third pipicà,
  the hilltop church with its always-visible bell tower, a scenic mirador
  overlooking the seafront, and a generic wooden home door.

  All geometry is built in small steps when Millie approaches and torn down
  when she is far away; colliders are tagged "hill" for clean unloading.
*/
import { freeTree } from './world';
import * as THREE from 'three';
import { M, box, cyl, sphere, shadowed, makeBench, makeWaterBowl, makeFountain, makePlaneTree } from './models';
import { makeLanternPost, makeFingerpost } from './props';
import { DirectBuilder } from './meshbuilder';
import { bakeSteps, collapseRig } from './bake';
import { SEAFRONT_LAYOUT, buildDistrictBlocksSteps, type DistrictData, type InstanceSink } from './layout';
import { ownRng, signTexture, grassTextures, rng } from './textures';
import { cypressGeometry, foliageMaterial, makeShrub } from './foliage';
import { HeightGrid, stairFloor, addStairsToBuilder, slopedWall } from './terrain';
import type { ColliderGrid, District } from './world';
import type { BoxCollider, CircleCollider, Surface } from './level';
import { makeChurch } from './church';
import { makeTorreVella } from './torreVella';
import { addPanes } from './canalParts';
import { BASE_Y, HILL_DX, HILL_STAIRS, MID_Y, TOP_Y, shiftX } from './hillOffset';
import { addWallMurals } from './murals';
import { buildHillOldTownExtras } from './hillLandmarks';
import { buildCiutatRomana } from './ciutatRomana';
import { CIUTAT_PED_PATHS, CIUTAT_Y, ciutatRomanaFloor, santFelipFloorX } from './ciutatRomanaGeom';
import { patchGround } from './wear';

/** The third pipicà in the hill's local frame (the layout data holds world positions). */
const PIP = shiftX(SEAFRONT_LAYOUT.pipica3, -HILL_DX);

const [STAIRS_E, STAIRS_TOP] = HILL_STAIRS;

/** Dalt de la Vila's shared positions in its own local frame (church on x 0). */
const HL = {
  id: 'hill',
  z0: 173,
  minX: -40,
  maxX: 40,
  maxZ: 246,
  baseY: BASE_Y,
  midY: MID_Y,
  topY: TOP_Y,
  center: { x: 0, z: 214 },
  climb: { x0: -4, x1: 4, z0: 178, z1: 196 },
  rampTop: { x0: -12, x1: -6.5, z0: 204, z1: 218 },
  stairsE: STAIRS_E,
  stairsTop: STAIRS_TOP,
  pipica: PIP,
  // Beside the gate (not in front of it), so Millie can walk straight out.
  pipicaBench: { x: -11.0, z: PIP.gateZ0 - 2.2 },
  bowl: { x: -23.8, z: 198.4 },
  drink: { x: -14.5, z: 220.5 },
  /** Torre Vella's lot, its walled front garden included. The Museu is on the corner below (plaza.ts). */
  torre: { x0: 16.2, x1: 30, z0: 196, z1: 210 },
  guide: { x: 5.4, z: 164.6 },
  church: { x0: -10, x1: 10, z0: 232, z1: 246 },
  portal: { x: 0, z: 230.2 },
  caretaker: { x: -4.6, z: 230.6 },
  bellPos: { x: 7.75, y: TOP_Y + 21.0, z: 231.95 },
  mirador: { x0: 5.5, x1: 22, z0: 218.2, z1: 221.5 },
  home: { x: -23.3, z: 227.5 },
  lamps: [
    [-4.8, 177.2], [4.8, 177.2], [-3.5, 187], [3.5, 187],
    [-9.0, 196.8], [10.8, 196.8],
    [-22.0, 220.0], [22.0, 220.0], [-12.0, 230.8], [12.0, 230.8],
  ] as [number, number][],
  trees: [
    [-19, 175.5], [8, 175.5], [-21, 224], [21, 224], [-21, 233], [21, 233],
  ] as [number, number][],
  cypresses: [
    [-14, 184], [-10, 190], [8, 185], [18, 186], [-18, 211], [9, 210], [18, 213],
  ] as [number, number][],
  pedPaths: [
    [[-1.6, 174.5], [-1.6, 186], [-1.6, 199.5], [14, 199.5], [14, 187], [14, 175.2], [1.6, 174.8]],
    [[-9.25, 199.5], [-9.25, 221], [0, 224], [18, 224], [18, 228.5], [-16, 228.5], [-9.25, 222]],
    [[2.0, 200], [2.0, 221.5], [14, 221.5], [19, 227], [0, 227], [-2.0, 221], [-2.0, 200], [11.5, 200]],
  ] as [number, number][][],
};

/**
 * Dalt de la Vila's shared positions in world coordinates: the district is built in
 * its local frame and shifted by HILL_DX (hillOffset.ts) along the coast.
 */
const SHIFTED_HL = shiftX(HL, HILL_DX);
export const HILL = {
  ...SHIFTED_HL,
  pedPaths: [...SHIFTED_HL.pedPaths, ...CIUTAT_PED_PATHS],
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smoothVal = (a: number, b: number, t: number) => {
  const k = clamp(t, 0, 1);
  return a + (b - a) * k * k * (3 - 2 * k);
};

// Shared height grids: `physicsGrid` matches walkable slopes, while `meshGrid` dips
// slightly under flat/sloped paving so the grass mesh never z-fights with panots.
const buildHillGrids = () => {
  const phys = new HeightGrid(-48, 48, 172, 254, 2, BASE_Y);
  const vis = new HeightGrid(-48, 48, 172, 254, 2, BASE_Y);
  const profile = (x: number, z: number) => {
    const und = Math.sin(x * 0.16) * 0.3 + Math.cos(x * 0.09 + z * 0.11) * 0.2;
    if (z <= 178) return BASE_Y;
    if (z < 196) {
      const t = (z - 178) / 18;
      return smoothVal(BASE_Y, MID_Y, t) + und * Math.sin(t * Math.PI);
    }
    if (z <= 204) return MID_Y;
    if (z < 218) {
      const t = (z - 204) / 14;
      return smoothVal(MID_Y, TOP_Y, t) + und * Math.sin(t * Math.PI);
    }
    return TOP_Y;
  };
  phys.setRect(-48, 48, 172, 254, profile);
  vis.setRect(-48, 48, 172, 254, profile);

  const lowerSlope = (_x: number, z: number) => BASE_Y + (clamp((z - 178) / 18, 0, 1)) * (MID_Y - BASE_Y);
  const upperSlope = (_x: number, z: number) => MID_Y + (clamp((z - 204) / 14, 0, 1)) * (TOP_Y - MID_Y);
  const eastDrop = (x: number) => smoothVal(TOP_Y, CIUTAT_Y, (x - 36) / 6);

  for (const g of [phys, vis]) {
    g.setRect(-24, 24, 172, 178, () => BASE_Y);
    g.setRect(-4.5, 4.5, 178, 196, lowerSlope);
    g.setRect(11.5, 16.5, 178, 196, lowerSlope);
    g.setRect(-26, 26, 196, 204, () => MID_Y);
    g.setRect(-26, -12.5, 196, 209, () => MID_Y);
    g.setRect(15.5, 31, 196, 211, () => MID_Y);
    g.setRect(-12.5, -6, 204, 218, upperSlope);
    g.setRect(-5, 5, 204, 218, upperSlope);
    g.setRect(-38, 36, 218, 250, () => TOP_Y);
    // Smooth eastern slope from Dalt de la Vila hilltop (local x 36, world x -26) down to Plaça de la Ciutat Romana (local x 42, world x -20).
    g.setRect(36, 42, 212, 252, (x) => eastDrop(x));
    g.setRect(42, 48, 208, 254, () => CIUTAT_Y);
    g.setRect(24, 42, 224, 233, (x) => santFelipFloorX(x + HILL_DX));
  }
  // Sink interior vertices of paved slabs slightly in `vis` to eliminate z-fighting.
  vis.setRect(-21, 21, 173, 177.5, () => BASE_Y - 0.06);
  vis.setRect(-3.6, 3.6, 178, 196, (x, z) => lowerSlope(x, z) - 0.08);
  vis.setRect(12.2, 15.8, 178, 196, (x, z) => lowerSlope(x, z) - 0.12);
  vis.setRect(-25, 25, 196.5, 203.5, () => MID_Y - 0.06);
  vis.setRect(-24.5, -13.5, 197.5, 207.5, () => MID_Y - 0.06);
  vis.setRect(-11.5, -7, 204, 218, (x, z) => upperSlope(x, z) - 0.08);
  vis.setRect(-4, 4, 204, 218, (x, z) => upperSlope(x, z) - 0.12);
  vis.setRect(-23.5, 23.5, 218.5, 236, () => TOP_Y - 0.06);
  vis.setRect(23.5, 42.5, 223.5, 233.5, (x) => santFelipFloorX(x + HILL_DX) - 0.35);
  vis.setRect(41.5, 48, 208, 238.5, () => CIUTAT_Y - 0.16);
  return { phys, vis };
};

const { phys: hillPhysGrid, vis: hillVisGrid } = buildHillGrids();

/** Ground height anywhere on Dalt de la Vila (continuous across roads, stairs and terraces). */
/** East of this (world x) the street is level: no hill, just the metro square off Carrer Major. */
const PLAZA_SIDE_X = -20;

/** Ground height in the hill's local frame (see hillFloor for world positions). */
export function hillFloorLocal(x: number, z: number): number {
  const cr = ciutatRomanaFloor(x + HILL_DX, z);
  if (cr !== null) return cr;
  const sE = stairFloor(STAIRS_E, x, z);
  if (sE !== null) return sE;
  const sT = stairFloor(STAIRS_TOP, x, z);
  if (sT !== null) return sT;
  if (z >= 178 && z <= 196 && x >= HL.climb.x0 && x <= HL.climb.x1) {
    return BASE_Y + ((z - 178) / 18) * (MID_Y - BASE_Y);
  }
  if (z >= 204 && z <= 218 && x >= HL.rampTop.x0 && x <= HL.rampTop.x1) {
    return MID_Y + ((z - 204) / 14) * (TOP_Y - MID_Y);
  }
  if (z <= 178 && x >= -24 && x <= 24) return BASE_Y;
  if (
    (z >= 196 && z <= 204 && x >= -26 && x <= 26)
    || (x >= PIP.x0 && x <= PIP.x1 && z >= PIP.z0 && z <= PIP.z1)
    || (x >= HL.torre.x0 && x <= HL.torre.x1 && z >= HL.torre.z0 && z <= HL.torre.z1)
  ) return MID_Y;
  if (z >= 218 && x >= -38 && x <= 38) return TOP_Y;
  return hillPhysGrid.sample(x, z);
}

/** Ground height anywhere on Dalt de la Vila, in world coordinates. */
export const hillFloor = (x: number, z: number): number => ciutatRomanaFloor(x, z) ?? hillFloorLocal(x - HILL_DX, z);

/** Whether a world position is inside the third pipicà. */
export const inHillPipica = (x: number, z: number) => {
  const lx = x - HILL_DX;
  return lx > PIP.x0 && lx < PIP.x1 && z > PIP.z0 && z < PIP.z1;
};

export interface HillEnv {
  groundY: number;
  grid: ColliderGrid;
  layout: DistrictData;
  ground: (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, tile: number, segX?: number, segZ?: number, heightFn?: (x: number, z: number) => number) => THREE.Mesh;
  newInstancer: () => InstanceSink & { build(assign: (x: number, z: number) => THREE.Object3D): void };
  mats: {
    flag: THREE.Material; flagTile: number;
    panot: THREE.Material; panotTile: number;
    sand: THREE.Material;
    wall: THREE.MeshStandardMaterial;
    litWindow: THREE.Material;
    darkWindow: THREE.Material;
    iron: THREE.Material;
    lampGlass: THREE.MeshStandardMaterial;
  };
}

/** Dalt de la Vila as a streamable hillside district. */
export function makeHillDistrict(env: HillEnv): District {
  const d: District = {
    id: HL.id,
    label: env.layout.label,
    bounds: env.layout.bounds,
    root: new THREE.Group(),
    // The bounds also take in the back half of Plaça de Pompeu Fabra (pompeuFabra.ts), which answers for its own ground.
    floor: (x, z) => ciutatRomanaFloor(x, z) ?? (x > PLAZA_SIDE_X ? BASE_Y : hillFloor(x, z)),
    surface: (x, z): Surface => (inHillPipica(x, z) ? 'sand' : 'paving'),
    built: false,
    baked: false,
    state: 'standin',
    build: () => buildHillSteps(env, d),
    bake: () => bakeSteps(d.root, HL.z0),
    unload: () => {
      freeTree(d.root);
      d.root.clear();
    },
  };
  d.root.name = HL.id;
  // Everything below is built in the hill's local frame; the root carries it into place.
  d.root.position.x = HILL_DX;
  return d;
}

let cachedHillMat: THREE.MeshStandardMaterial | undefined;
function hillTerrainMat() {
  if (!cachedHillMat) {
    const g = grassTextures('#f2f2ec');
    cachedHillMat = patchGround(new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: g.map,
      normalMap: g.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.96,
      metalness: 0.02,
    }), 'grass');
    cachedHillMat.userData.noFade = true;
  }
  return cachedHillMat;
}

let hallMat: THREE.MeshBasicMaterial | undefined;
/** What shows through the home door: any hallway, warm light, a floor, a coat and a ceiling lamp. */
function hallwayMat() {
  if (!hallMat) {
    const c = document.createElement('canvas');
    c.width = 124; c.height = 243;
    const g = c.getContext('2d')!;
    const wall = g.createLinearGradient(0, 0, 0, 243);
    wall.addColorStop(0, '#f6d79a'); wall.addColorStop(1, '#c98f4e');
    g.fillStyle = wall; g.fillRect(0, 0, 124, 243);
    g.fillStyle = '#e7bd7c'; g.fillRect(34, 46, 56, 134); // the far wall
    g.fillStyle = '#8a5a33'; g.beginPath(); g.moveTo(0, 243); g.lineTo(34, 180); g.lineTo(90, 180); g.lineTo(124, 243); g.fill();
    g.fillStyle = '#7a4a2a'; g.fillRect(48, 84, 28, 96); // an inner door
    g.fillStyle = '#4b5d78'; g.fillRect(98, 92, 13, 52); // a coat on a hook
    g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(62, 34, 9, 0, Math.PI * 2); g.fill();
    const glow = g.createRadialGradient(62, 34, 4, 62, 34, 110);
    glow.addColorStop(0, 'rgba(255,240,200,.75)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 124, 243);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    hallMat = new THREE.MeshBasicMaterial({ map });
  }
  return hallMat;
}

let cypressSeed = 1;
/** Mediterranean cypress: a dark spindle bristling with upright foliage sprays (foliage.ts). */
export function makeCypress(height = 6.2, seed = cypressSeed++) {
  const g = new THREE.Group();
  const trunk = cyl(0.11, 0.16, 1.4, M(0x5e4a3a, 0.95), 7);
  trunk.position.y = 0.7;
  g.add(trunk);
  // A dark core keeps the column solid where the cards leave gaps.
  const core = cyl(0.05, 0.42, height * 0.82, M(0x1f3320, 0.95), 8);
  core.position.y = 1.0 + height * 0.41 - 0.2;
  g.add(core);
  g.add(new THREE.Mesh(cypressGeometry(rng(seed * 31), height, 0.75), foliageMaterial('cypress')));
  shadowed(g);
  return g;
}

function* buildHillSteps(env: HillEnv, d: District): Generator<void, void, void> {
  const { groundY, grid, mats } = env, r = ownRng(HL.id);
  const root = d.root;
  const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    root.add(o);
    return o;
  };
  const addBox = (b: Omit<BoxCollider, 'district'>) => grid.addBox({ ...b, x0: b.x0 + HILL_DX, x1: b.x1 + HILL_DX, district: HL.id });
  const addCircle = (x: number, z: number, rr: number, top: number, kind: string, canPee: boolean, canWhirl: boolean, minY?: number) => {
    const wx = x + HILL_DX;
    const c: CircleCollider = { x: wx, z, r: rr, top, kind, canPee, canWhirl, marked: false, district: HL.id };
    if (minY !== undefined) c.minY = minY;
    if (canWhirl || kind === 'tree') c.obstacle = { x: wx, z, r: rr, kind: 'pole' };
    else if (['bench', 'bin', 'fountain', 'table'].includes(kind)) c.obstacle = { x: wx, z, r: rr, kind: 'furniture' };
    grid.addCircle(c);
  };

  // ---- Hillside terrain mesh + paved terraces & sloped roads ----
  const terrain = hillVisGrid.buildMesh(hillTerrainMat(), (x, y, z) => {
    const n = Math.sin(x * 0.22 + z * 0.14) * Math.cos(z * 0.2 - x * 0.11);
    if (z > 178 && z < 218 && Math.abs(x) > 5) {
      return n > 0.2 ? 0x829164 : n < -0.2 ? 0x6f7e52 : 0x79885b;
    }
    if (y > 8) return n > 0.15 ? 0x8f976e : 0x828b64;
    return n > 0.15 ? 0x8d866e : 0x7f7862;
  }, 4);
  root.add(terrain);
  yield;

  // Base terrace, lower sloped street, mid terrace, upper ramp, square, pipicà sand.
  root.add(env.ground(-22, 22, 173, 178, BASE_Y + 0.002, mats.panot, mats.panotTile));
  // The strip east of the hill's blocks, up to the town's blocks (world x -20..-6 since the hill
  // moved to its real place with HILL_DX -62).
  root.add(env.ground(42, 56, 173, 254, BASE_Y + 0.002, mats.panot, mats.panotTile));
  root.add(env.ground(HL.climb.x0, HL.climb.x1, HL.climb.z0, HL.climb.z1, 0, mats.flag, mats.flagTile, 2, 18, (x, z) => hillFloorLocal(x, z) + 0.01));
  yield;
  root.add(env.ground(-26, 26, 196, 204, MID_Y + 0.002, mats.panot, mats.panotTile));
  root.add(env.ground(HL.rampTop.x0, HL.rampTop.x1, HL.rampTop.z0, HL.rampTop.z1, 0, mats.flag, mats.flagTile, 2, 14, (x, z) => hillFloorLocal(x, z) + 0.01));
  root.add(env.ground(-24, 24, 218, 236, TOP_Y + 0.002, mats.flag, mats.flagTile));
  root.add(env.ground(-24, -10, 236, 244, TOP_Y + 0.002, mats.flag, mats.flagTile));
  root.add(env.ground(10, 24, 236, 244, TOP_Y + 0.002, mats.flag, mats.flagTile));
  root.add(env.ground(PIP.x0, PIP.x1, PIP.z0, PIP.z1, MID_Y + 0.008, mats.sand, 4));
  yield;

  // ---- Layout blocks ----
  const builder = new DirectBuilder(HL.z0);
  const inst = env.newInstancer();
  const boxes: BoxCollider[] = [];
  const blocks = buildDistrictBlocksSteps(shiftX(env.layout, -HILL_DX), {
    groundY, builder, wallMat: mats.wall, inst, boxes,
    litWindowMat: mats.litWindow, darkWindowMat: mats.darkWindow, ironMat: mats.iron, r, dx: -HILL_DX,
  });
  while (!blocks.next().done) yield;
  for (const b of boxes) addBox(b);

  // ---- Retaining walls, sloped cheek curbs, mirador balustrade ----
  const stone = 0xc9beaa, coping = 0xdad0be;
  const retainingWall = (x0: number, x1: number, z0: number, z1: number, yBot: number, yTop: number, balustrade = false) => {
    if (balustrade) {
      builder.addBox(x0, yBot, z0, x1, TOP_Y + 0.42, z1, stone, { skipBottom: true });
      for (let x = x0 + 0.2; x < x1 - 0.15; x += 0.45) {
        builder.addBox(x, TOP_Y + 0.42, z0 + 0.08, x + 0.12, TOP_Y + 0.88, z1 - 0.08, coping, { skipBottom: true });
      }
      builder.addBox(x0 - 0.04, TOP_Y + 0.88, z0 - 0.04, x1 + 0.04, TOP_Y + 0.98, z1 + 0.04, coping);
      // Keep the balustrade visually open while tall enough in physics to prevent jumping onto hillside banks.
      addBox({ x0, x1, z0, z1, top: TOP_Y + 1.8, kind: 'wall' });
      return;
    }
    builder.addBox(x0, yBot, z0, x1, yTop, z1, stone, { skipBottom: true });
    builder.addBox(x0 - 0.03, yTop, z0 - 0.03, x1 + 0.03, yTop + 0.08, z1 + 0.03, coping);
    addBox({ x0, x1, z0, z1, top: yTop + 0.9, kind: 'wall' });
  };
  // Bottom garden curbs flanking the lower climb and east stairs.
  retainingWall(-22, -4.35, 177.8, 178.15, BASE_Y - 0.2, BASE_Y + 0.85);
  retainingWall(4.35, 11.65, 177.8, 178.15, BASE_Y - 0.2, BASE_Y + 0.85);
  retainingWall(16.35, 22, 177.8, 178.15, BASE_Y - 0.2, BASE_Y + 0.85);
  // Mid-terrace south retaining walls (leaving openings at the climb x -4..4 and east stairs x 12..16).
  retainingWall(-26, -4, 195.6, 196.0, BASE_Y - 0.2, MID_Y + 0.85);
  retainingWall(4, 12, 195.6, 196.0, BASE_Y - 0.2, MID_Y + 0.85);
  // Mid-terrace north barriers closing gaps around pipica3, ramp, and stairsTop.
  retainingWall(-26, -25, 203.9, 204.3, MID_Y - 0.2, MID_Y + 0.95);
  retainingWall(-13, -12, 203.9, 204.3, MID_Y - 0.2, MID_Y + 0.95);
  retainingWall(-6.15, -4.85, 203.9, 204.3, MID_Y - 0.2, MID_Y + 0.95);
  retainingWall(4.85, 16, 203.9, 204.3, MID_Y - 0.2, MID_Y + 0.95);
  // Hilltop south retaining walls & the scenic Mirador balustrade.
  retainingWall(-24, -12, 217.6, 218.0, MID_Y - 0.2, TOP_Y + 0.92, true);
  retainingWall(-6.5, -4.5, 217.6, 218.0, MID_Y - 0.2, TOP_Y + 0.92, true);
  retainingWall(4.5, 24, 217.6, 218.0, MID_Y - 0.2, TOP_Y + 0.92, true);
  // Side curbs along the lower sloped street and upper west ramp.
  const curbWall = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) => {
    root.add(slopedWall({ x0, x1, z0, z1, y0, y1, height: 0.92, stone, coping }));
    addBox({ x0, x1, z0, z1, top: y1 + 1.6, kind: 'wall' });
  };
  curbWall(-4.35, -4.0, 178, 196, BASE_Y, MID_Y);
  curbWall(4.0, 4.35, 178, 196, BASE_Y, MID_Y);
  curbWall(-12.35, -12.0, 204, 218, MID_Y, TOP_Y);
  curbWall(-6.5, -6.15, 204, 218, MID_Y, TOP_Y);
  yield;

  // ---- Stone stairways ----
  root.add(addStairsToBuilder(builder, STAIRS_E, addBox));
  yield;
  root.add(addStairsToBuilder(builder, STAIRS_TOP, addBox));
  yield;

  // ---- Torre Vella (mid-terrace east, base at MID_Y), its front facing the terrace ----
  const TV = HL.torre;
  const torre = yield* makeTorreVella(TV.z1 - TV.z0, TV.x1 - TV.x0, mats.iron);
  const tz = (TV.z0 + TV.z1) / 2;
  place(torre.group, TV.x0, MID_Y, tz, Math.PI / 2);
  addPanes(inst, torre.panes.map((p) => ({ ...p, x: p.z, z: -p.x, ry: p.ry + Math.PI / 2 })), TV.x0, MID_Y, tz, mats.litWindow, mats.darkWindow);
  addBox({ x0: TV.x0, x1: TV.x1, z0: TV.z0, z1: TV.z1, top: MID_Y + 9, kind: 'building' });
  yield;

  // ---- Església & Campanar (hilltop square, base at TOP_Y) ----
  // Ochre nave and pale stone portal matched to the public look of the hilltop
  // parish church. No saints, reliefs, or town name on screen.
  const CH = HL.church;
  const wallCol = 0xd2a66a, trimCol = 0xe8dfc8, pale = 0xf2ebe0;
  // Main ochre nave.
  builder.addBox(CH.x0, TOP_Y, CH.z0, CH.x1, TOP_Y + 13.6, CH.z1, wallCol);
  // Sides and back: a stone plinth, buttresses, and tall round-headed windows between them.
  {
    const winM = M(0x26303f, 0.25, 0.1), frameM = M(pale, 0.9);
    const bays = (n: number, a0: number, a1: number, put: (s: number, buttress: boolean) => void) => {
      const p = (a1 - a0) / n;
      for (let i = 0; i <= n; i++) { put(a0 + i * p, true); if (i < n) put(a0 + (i + 0.5) * p, false); }
    };
    builder.addBox(CH.x0 - 0.14, TOP_Y - 0.5, CH.z0 + 0.1, CH.x0, TOP_Y + 1.15, CH.z1 + 0.14, stone);
    builder.addBox(CH.x1, TOP_Y - 0.5, CH.z0 + 0.1, CH.x1 + 0.14, TOP_Y + 1.15, CH.z1 + 0.14, stone);
    builder.addBox(CH.x0, TOP_Y - 0.5, CH.z1, CH.x1, TOP_Y + 1.15, CH.z1 + 0.14, stone);
    const head = (x: number, y: number, z: number, ry: number, r: number, m: THREE.Material, d: number) => {
      // Upper half of a disc facing +z, then turned to the wall.
      const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), m);
      g.rotation.y = ry;
      g.position.set(x, y, z);
      root.add(g);
    };
    const windowAt = (x: number, z: number, ry: number) => {
      const nx = Math.sin(ry), t = Math.abs(nx) > 0.5;
      const slab = (hw: number, y0: number, y1: number, d: number, m: THREE.Material) => {
        const b = box(t ? d * 2 : hw * 2, y1 - y0, t ? hw * 2 : d * 2, m);
        b.position.set(x, (y0 + y1) / 2, z); root.add(b);
      };
      slab(0.72, TOP_Y + 4.1, TOP_Y + 8.2, 0.06, frameM); slab(0.95, TOP_Y + 3.9, TOP_Y + 4.12, 0.16, frameM);
      slab(0.5, TOP_Y + 4.3, TOP_Y + 8.2, 0.08, winM);
      head(x, TOP_Y + 8.2, z, ry, 0.72, frameM, 0.12); head(x, TOP_Y + 8.2, z, ry, 0.5, winM, 0.16);
      slab(0.03, TOP_Y + 4.3, TOP_Y + 8.6, 0.1, frameM);
      for (const y of [5.6, 6.9, 8.2]) slab(0.5, TOP_Y + y - 0.03, TOP_Y + y + 0.03, 0.1, frameM);
    };
    bays(4, CH.x0 + 0.4, CH.x1 - 0.4, (s, b) => {
      if (b) builder.addBox(s - 0.4, TOP_Y - 0.5, CH.z1, s + 0.4, TOP_Y + 11.8, CH.z1 + 0.42, trimCol);
      else windowAt(s, CH.z1, 0);
    });
    for (const [x, d] of [[CH.x0, -1], [CH.x1, 1]] as const) bays(3, CH.z0 + 0.6, CH.z1 - 0.4, (s, b) => {
      if (b) builder.addBox(Math.min(x, x + d * 0.42), TOP_Y - 0.5, s - 0.4, Math.max(x, x + d * 0.42), TOP_Y + 11.8, s + 0.4, trimCol);
      else windowAt(x, s, d * Math.PI / 2);
    });
  }
  // Old-town stone gate piers at the foot of the climb + terracotta planters along the terraces.
  for (const gx of [-4.25, 4.25]) {
    builder.addBox(gx - 0.35, BASE_Y, 177.2, gx + 0.35, BASE_Y + 2.1, 177.9, stone);
    builder.addBox(gx - 0.42, BASE_Y + 2.1, 177.13, gx + 0.42, BASE_Y + 2.3, 177.97, coping);
    addBox({ x0: gx - 0.4, x1: gx + 0.4, z0: 177.15, z1: 177.95, top: BASE_Y + 2.4, kind: 'wall' });
  }
  const potMat = M(0xb2563a, 0.85);
  let potN = 0;
  const pot = (px: number, py: number, pz: number) => {
    place(cyl(0.26, 0.19, 0.38, potMat, 10), px, py + 0.19, pz);
    place(makeShrub(potN++, 0.38, 0.34), px, py + 0.66, pz);
    addBox({ x0: px - 0.32, x1: px + 0.32, z0: pz - 0.32, z1: pz + 0.32, top: py + 0.95, kind: 'planter' });
  };
  pot(15.5, MID_Y, 198.0);
  pot(15.5, MID_Y, 202.4);
  pot(-4.9, TOP_Y, 218.5);
  pot(4.9, TOP_Y, 218.5);
  pot(-3.2, TOP_Y, 231.4);
  pot(3.2, TOP_Y, 231.4);
  addBox({ x0: CH.x0, x1: CH.x1, z0: CH.z0, z1: CH.z1, top: TOP_Y + 17, kind: 'building' });

  // Bell tower (Campanar): square shaft, irregular octagon upper, tile cupola.
  // The shaft projects 0.3 m ahead of the nave front (CH.z0) so the two fronts are never
  // coplanar (they z-fought as ochre/cream stripes). Not 0.25: that is the nave trim's front.
  const tx0 = 5.0, tx1 = 10.5, tz0 = 231.7, tz1 = 237.5;
  place(yield* makeChurch({
    halfW: (CH.x1 - CH.x0) / 2, depth: CH.z1 - CH.z0, wallH: 13.6,
    tx: (tx0 + tx1) / 2, tz: (tz0 + tz1) / 2 - CH.z0, tw: tx1 - tx0, td: tz1 - tz0, shaftH: 19,
  }, mats.iron, mats.lampGlass), 0, TOP_Y, CH.z0);
  addBox({ x0: tx0, x1: tx1, z0: tz0, z1: tz1, top: TOP_Y + 30, kind: 'building' });
  yield;

  // ---- Generic Home Door (west townhouse at x = -24, no street/house identifiers) ----
  const hz = HL.home.z;
  builder.addBox(-24.02, TOP_Y, hz - 0.82, -23.86, TOP_Y + 2.65, hz + 0.82, trimCol);
  // The leaf swings open at the end of the walk (ending.ts), on a lit hallway painted on the wall.
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 2.43), hallwayMat());
  hall.userData.dynamic = true; hall.userData.noFade = true;
  place(hall, -23.85, TOP_Y + 1.235, hz, Math.PI / 2);
  const leaf = new THREE.Group();
  leaf.name = 'home-door';
  leaf.userData.dynamic = true;
  const wood = M(0x6f4b30, 0.7), dark = M(0x5a3b25, 0.75), brass = M(0xd8b04a, 0.35, 0.8);
  const part = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); leaf.add(o); };
  part(box(0.06, 2.43, 1.24, wood), 0, 1.215, 0.62);
  for (const [y, h] of [[0.62, 0.8], [1.72, 1.1]]) for (const z of [0.34, 0.9]) part(box(0.02, h, 0.38, dark), 0.032, y, z);
  part(sphere(0.045, brass, 10, 8), 0.07, 1.13, 1.1);
  part(box(0.02, 0.05, 0.3, brass), 0.04, 0.98, 0.62); // letter slot
  shadowed(leaf);
  collapseRig(leaf);
  place(leaf, -23.81, TOP_Y + 0.02, hz - 0.62);
  builder.addBox(-23.82, TOP_Y, hz - 0.65, -23.2, TOP_Y + 0.03, hz + 0.65, 0x9b764e); // doormat
  const porchGlow = box(0.24, 0.3, 0.24, mats.lampGlass);
  porchGlow.userData.dynamic = true;
  place(porchGlow, -23.84, TOP_Y + 2.95, hz);
  // Potted shrub by the doorway.
  place(cyl(0.24, 0.18, 0.36, M(0xb2563a, 0.85), 10), -23.62, TOP_Y + 0.18, hz - 1.25);
  place(makeShrub(9, 0.36, 0.32), -23.62, TOP_Y + 0.62, hz - 1.25);
  yield;

  // ---- Third Pipicà (mid-terrace west, base at MID_Y) ----
  const pFence = 0x2f6b4f, pTop = MID_Y + 1.3;
  const fenceSeg = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0; s <= len; s += 0.25) {
      const t = s / len, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      builder.addBox(x - 0.015, MID_Y, z - 0.015, x + 0.015, MID_Y + 1.2, z + 0.015, pFence, { cast: false });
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
    builder.addBox(PIP.x1 - 0.08, MID_Y, gz - 0.08, PIP.x1 + 0.08, MID_Y + 1.6, gz + 0.08, pFence);
  }
  const pSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.7, 2.2),
    new THREE.MeshStandardMaterial({ map: signTexture('Pipicà', 'Off-leash area', '#8bcb3c', { aspect: 2.2 / 0.7 }), roughness: 0.7 }),
  );
  place(pSign, PIP.x1 + 0.1, MID_Y + 1.75, PIP.gateZ0 - 1.5);
  place(makeWaterBowl(), HL.bowl.x, MID_Y, HL.bowl.z);
  builder.addBox(-22.2, MID_Y, 204.2, -19.2, MID_Y + 0.35, 204.8, 0x7a5a3c);
  addBox({ x0: -22.2, x1: -19.2, z0: 204.2, z1: 204.8, top: MID_Y + 0.35, kind: 'log' });
  // Bench beside the pipicà gate for Millie's human. The seat point (where the
  // human stops, facing the park) stays just clear of the collider's front edge.
  place(makeBench(), HL.pipicaBench.x + 0.35, MID_Y, HL.pipicaBench.z, -Math.PI / 2);
  addBox({ x0: HL.pipicaBench.x + 0.15, x1: HL.pipicaBench.x + 0.7, z0: HL.pipicaBench.z - 0.9, z1: HL.pipicaBench.z + 0.9, top: MID_Y + 0.5, kind: 'bench' });
  yield;

  // ---- Trees, cypresses, lamps, hilltop benches, drinking fountain & fingerpost ----
  for (let i = 0; i < HL.trees.length; i++) {
    const [x, z] = HL.trees[i];
    const y = hillFloorLocal(x, z);
    const t = makePlaneTree(500 + i);
    place(t.group, x, y, z, x * 0.7 + z);
    addCircle(x, z, t.radius, y + 3.4, 'tree', true, true, y - 0.2);
    if (i % 2 === 1) yield;
  }
  for (let i = 0; i < HL.cypresses.length; i++) {
    const [x, z] = HL.cypresses[i];
    const y = hillFloorLocal(x, z);
    place(makeCypress(5.5 + (i % 3) * 0.9), x, y - 0.1, z);
    addCircle(x, z, 0.22, y + 4.0, 'tree', true, false, y - 0.2);
  }
  yield;
  for (const [x, z] of HL.lamps) {
    const y = hillFloorLocal(x, z);
    const lamp = makeLanternPost();
    lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = mats.lampGlass; });
    place(lamp.group, x, y, z);
    addCircle(x, z, lamp.radius, y + 9, 'lamp', true, true, y - 0.2);
    addCircle(x, z, lamp.foot.r, y + lamp.foot.h, 'lampFoot', false, false, y - 0.2);
  }
  // Hilltop benches: two along the mirador looking out to sea, two flanking the church square.
  const bench = (x: number, z: number, facing: '+z' | '-z' | '+x' | '-x', y: number) => {
    const ry = facing === '+z' ? 0 : facing === '-z' ? Math.PI : facing === '+x' ? Math.PI / 2 : -Math.PI / 2;
    place(makeBench(), x, y, z, ry);
    const along = facing === '+z' || facing === '-z';
    addBox({ x0: x - (along ? 0.9 : 0.5), x1: x + (along ? 0.9 : 0.5), z0: z - (along ? 0.5 : 0.9), z1: z + (along ? 0.5 : 0.9), top: y + 0.5, kind: 'bench' });
  };
  bench(10.5, 219.7, '-z', TOP_Y);
  bench(17.5, 219.7, '-z', TOP_Y);
  bench(-15.5, 224.0, '+x', TOP_Y);
  bench(15.5, 224.0, '-x', TOP_Y);
  place(makeFountain(), HL.drink.x, TOP_Y, HL.drink.z, Math.PI / 2);
  addCircle(HL.drink.x, HL.drink.z, 0.25, TOP_Y + 1.1, 'fountain', true, false, TOP_Y - 0.2);
  place(makeFingerpost([
    { title: 'Església · Mirador', sub: 'Dalt', color: '#8bcb3c', angle: Math.PI / 2 },
    { title: 'Torre Vella', sub: 'Plaça de Barberà', color: '#ffb020', angle: 0 },
  ]), -5.2, BASE_Y, 175.4);
  addCircle(-5.2, 175.4, 0.12, BASE_Y + 3.5, 'pole', true, true, BASE_Y - 0.2);
  yield;
  buildHillOldTownExtras(root, {
    baseY: BASE_Y,
    midY: MID_Y,
    topY: TOP_Y,
    floorAt: hillFloorLocal,
    addBox,
    addCircle,
  });
  yield;
  buildCiutatRomana(root, {
    builder,
    ground: env.ground,
    mats,
    addBox,
    addCircle,
  });
  yield;

  addWallMurals(root, 'hill', -HILL_DX);
  yield* builder.flushSteps(root);
  yield;
  inst.build(() => root);
}

/**
 * Always-visible hilltop church silhouette rendered in the horizon group with gentle
 * atmospheric haze. Game loop hides it whenever the live `hill` district is visible.
 */
export function makeChurchLandmark(): THREE.Group {
  const g = new THREE.Group();
  const haze = 0.26;
  const part = (w: number, h: number, d: number, x: number, y: number, z: number, colorHex: number) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, fog: false });
    const base = new THREE.Color(colorHex);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.onBeforeRender = (_r, scene) => {
      const fog = scene.fog as THREE.Fog | null;
      mat.color.copy(base);
      if (fog) mat.color.lerp(fog.color, haze);
    };
    m.userData.always = true;
    m.userData.dynamic = true;
    g.add(m);
  };
  // Hillside green-ochre plinth beneath the hilltop so the church never floats from afar.
  part(72, TOP_Y - 0.12, 30, 0, (TOP_Y - 0.12) / 2, 233, 0x7a8564);
  // Ochre nave + terracotta roof + square shaft + octagon belfry + tile cupola.
  part(20, 14, 14, 0, TOP_Y + 7, 239, 0xd2a66a);
  part(18.4, 2.2, 13.2, 0, TOP_Y + 15.1, 239, 0xb2563a);
  // Shaft front at z 231.7, ahead of the nave front (232) as in the live tower, so they never z-fight.
  part(5.5, 19.2, 5.8, 7.75, TOP_Y + 9.6, 234.6, 0xdfd3ba);
  part(6.2, 5.4, 6.2, 7.75, TOP_Y + 21.9, 234.6, 0xdfd3ba);

  const cupolaGeo = new THREE.SphereGeometry(1.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const cupolaBase = new THREE.Color(0xa33c2e);
  const cupolaMat = new THREE.MeshBasicMaterial({ color: 0xa33c2e, fog: false });
  const cupola = new THREE.Mesh(cupolaGeo, cupolaMat);
  cupola.position.set(7.75, TOP_Y + 27.9, 234.6);
  cupola.onBeforeRender = (_r, scene) => {
    const fog = scene.fog as THREE.Fog | null;
    cupolaMat.color.copy(cupolaBase);
    if (fog) cupolaMat.color.lerp(fog.color, haze);
  };
  cupola.userData.always = true;
  cupola.userData.dynamic = true;
  g.add(cupola);

  g.position.x = HILL_DX;
  g.userData.always = true;
  g.userData.dynamic = true;
  return g;
}

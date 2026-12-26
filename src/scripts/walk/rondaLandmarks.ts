/*
  Details for Ronda i Parc (ronda.ts), in its local frame: earth paths over the lawn, a planted
  footbridge, sign gantries and barriers on the sunken road, seating at the skate pad, a pergola
  by the petanca court and a curb round the playground. Positions: rondaLandmarksGeom.ts.
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, makeBench, shadowed, sphere } from './models';
import { signTexture } from './textures';
import { RONDA_BRIDGE as B, RONDA_TRENCH as T, RONDA_TRENCH_Y } from './rondaGeom';
import { addBikeHoops, addCurbFrame, addPaths, addPergola, addPlanter, addTreeCurb, addWaySign, put, type GroundFn, type LandmarkCtx } from './civicKit';
import {
  RONDA_APPROACH_PLANTERS, RONDA_BLEACHER, RONDA_BOULES, RONDA_BRIDGE_BENCHES, RONDA_BRIDGE_PLANTERS, RONDA_BRIDGE_SIDES,
  RONDA_GANTRIES, RONDA_GANTRY_CLEARANCE, RONDA_HOOPS, RONDA_PATHS, RONDA_PAVED_TREES, RONDA_PERGOLA, RONDA_PLANTER, RONDA_PLAYGROUND, RONDA_SIGN,
  RONDA_WALL_LIGHTS,
} from './rondaLandmarksGeom';

export interface RondaLandmarkCtx extends LandmarkCtx { ground: GroundFn; lampGlass: THREE.Material }

/** The park: paths, seating, shade and planting. */
export function buildRondaParkExtras(root: THREE.Group, ctx: RondaLandmarkCtx): void {
  const { groundY: Y, addBox } = ctx;
  const g = new THREE.Group();
  g.name = 'rondaParkExtras';

  const conc = M(0xc4beb2, 0.9), timber = M(0xa97b4c, 0.8);

  // Stepped seating by the skate pad: two concrete tiers with timber on the seats.
  const S = RONDA_BLEACHER, sw = (S.x1 - S.x0) / 2, len = S.z1 - S.z0, cz = (S.z0 + S.z1) / 2;
  put(g, box(sw, 0.42, len, conc), S.x0 + sw / 2, 0.21, cz);
  put(g, box(sw, 0.84, len, conc), S.x0 + sw * 1.5, 0.42, cz);
  for (const [i, y] of [[0, 0.44], [1, 0.86]] as const) for (let k = 0; k < 3; k++) put(g, box(0.22, 0.05, len - 0.3, timber), S.x0 + sw * i + 0.24 + k * 0.27, y, cz);
  addBox({ x0: S.x0, x1: S.x0 + sw, z0: S.z0, z1: S.z1, top: Y + 0.46, kind: 'bench' });
  addBox({ x0: S.x0 + sw, x1: S.x1, z0: S.z0, z1: S.z1, top: Y + 0.88, kind: 'bench' });

  addPergola(g, RONDA_PERGOLA, ctx, 2.9);
  addCurbFrame(g, RONDA_PLAYGROUND);
  addBikeHoops(g, RONDA_HOOPS.x, RONDA_HOOPS.z, RONDA_HOOPS.n, ctx);
  RONDA_BOULES.forEach(([x, z], i) => put(g, sphere(i ? 0.05 : 0.025, i ? M(0xa9b0b6, 0.3, 0.8) : M(0xe8b92a, 0.6), 10, 8), x, 0.1 + (i ? 0.05 : 0.025), z));

  // The paved approach before the footbridge.
  RONDA_APPROACH_PLANTERS.forEach(([x, z], i) => addPlanter(g, x, z, 4.2, 1.2, ctx, false, 21 + i * 2, i % 2 ? 'cypress' : 'leaves'));
  for (const [x, z] of RONDA_PAVED_TREES) addTreeCurb(g, x, z);
  addWaySign(g, [
    { title: 'Parc', sub: 'Pista · Petanca · Pipicà', color: '#8bcb3c' },
    { title: 'Pont de vianants', sub: 'Ronda', color: '#1fc9b7' },
  ], RONDA_SIGN.x, RONDA_SIGN.z, ctx);

  shadowed(g, true, true);
  // The paths lie flat on the lawn: they take shadows and cast none.
  const paths = new THREE.Group();
  addPaths(paths, ctx.ground, RONDA_PATHS);
  shadowed(paths, false, true);
  g.add(paths);
  bakeStatic(g, 0, false);
  g.position.y = Y;
  root.add(g);
}

/** The sunken road and the footbridge over it. */
export function buildRondaRoadExtras(root: THREE.Group, ctx: RondaLandmarkCtx): void {
  const { groundY: Y, addBox } = ctx;
  const g = new THREE.Group();
  g.name = 'rondaRoadExtras';
  const conc = M(0xb7b1a5, 0.92), steel = M(0x59626d, 0.42, 0.62), handrail = M(0xaeb6bd, 0.32, 0.76), pier = M(0x7a7468, 0.92);
  const road = RONDA_TRENCH_Y - Y;

  // Concrete barriers along both walls, a drip course, and pilasters that break up the long walls.
  for (const [z, s] of [[T.z0 + 0.15, 1], [T.z1 - 0.15, -1]] as const) {
    put(g, box(T.x1 - T.x0 - 0.6, 0.34, 0.62, conc), (T.x0 + T.x1) / 2, road + 0.19, z + s * 0.31);
    put(g, box(T.x1 - T.x0 - 0.6, 0.52, 0.26, conc), (T.x0 + T.x1) / 2, road + 0.6, z + s * 0.16);
    for (const [a, b] of [[T.x0 + 0.3, B.x0], [B.x1, T.x1 - 0.3]]) put(g, box(b - a, 0.16, 0.2, conc), (a + b) / 2, -0.42, z + s * 0.1);
    for (let x = T.x0 + 3; x < T.x1 - 1; x += 5.2) {
      if (x > B.x0 - 0.5 && x < B.x1 + 0.5) continue;
      put(g, box(0.42, 3.0, 0.16, pier), x, road + 2.1, z + s * 0.08);
    }
    // Wall lights; their glass is the town's lamp glass, so they come on after dark.
    for (const x of RONDA_WALL_LIGHTS) {
      put(g, box(0.9, 0.2, 0.12, steel), x, road + 3.1, z + s * 0.06);
      put(g, box(0.78, 0.09, 0.06, ctx.lampGlass), x, road + 3.05, z + s * 0.14);
    }
  }
  // Sign gantries: a lattice beam on two legs that stand against the walls.
  for (const G of RONDA_GANTRIES) {
    const y0 = road + RONDA_GANTRY_CLEARANCE, z0 = T.z0 + 0.95, z1 = T.z1 - 0.95, span = z1 - z0, mid = (z0 + z1) / 2;
    for (const z of [z0, z1]) put(g, box(0.28, RONDA_GANTRY_CLEARANCE + 0.9, 0.28, steel), G.x, road + (RONDA_GANTRY_CLEARANCE + 0.9) / 2, z);
    for (const y of [y0 + 0.06, y0 + 0.82]) put(g, box(0.12, 0.12, span, steel), G.x, y, mid);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const d = put(g, box(0.06, Math.hypot(span / n, 0.7), 0.06, steel), G.x, y0 + 0.44, z0 + (i + 0.5) * (span / n));
      d.rotation.x = (i % 2 ? 1 : -1) * Math.atan2(span / n, 0.7);
    }
    // The signs face the traffic driving toward the towns on them.
    const s = -G.toward;
    G.signs.forEach(([title, sub], k) => {
      const z = mid + (k ? 3.1 : -3.1);
      const mat = new THREE.MeshStandardMaterial({ map: signTexture(title, sub, '#f4f1ea', { bg: '#1c4f9c', fg: '#f4f1ea', aspect: 5.2 / 1.5 }), roughness: 0.5 });
      put(g, box(0.08, 1.6, 5.3, steel), G.x + s * 0.12, y0 + 0.62, z);
      put(g, new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.5), mat), G.x + s * 0.17, y0 + 0.62, z, s * Math.PI / 2);
    });
  }

  // The footbridge: planters and benches along the parapets, and a steel handrail on top of them.
  RONDA_BRIDGE_SIDES.forEach((x, i) => {
    const s = i ? -1 : 1;
    RONDA_BRIDGE_PLANTERS.forEach((z, k) => addPlanter(g, x, z, RONDA_PLANTER.len, RONDA_PLANTER.wid, ctx, true, 31 + i * 7 + k * 3, k === 1 ? 'cypress' : 'leaves'));
    for (const z of RONDA_BRIDGE_BENCHES) {
      put(g, makeBench(), x, 0, z, s * Math.PI / 2);
      addBox({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.92, z1: z + 0.92, top: Y + 0.5, kind: 'bench' });
    }
    const rx = i ? B.x1 - 0.1 : B.x0 + 0.1;
    const rail = put(g, cyl(0.035, 0.035, B.z1 - B.z0, handrail, 10), rx, 1.22, (B.z0 + B.z1) / 2);
    rail.rotation.x = Math.PI / 2;
    for (let z = B.z0 + 0.5; z < B.z1; z += 2.5) put(g, box(0.04, 0.2, 0.04, handrail), rx, 1.12, z);
  });

  shadowed(g, true, true);
  bakeStatic(g, 0, false);
  g.position.y = Y;
  root.add(g);
}

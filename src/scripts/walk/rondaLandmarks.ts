/*
  Details for Palau i Parc (ronda.ts), in its local frame: earth paths over the lawn, seating at the
  skate pad, a pergola by the petanca court and a curb round the playground. Positions:
  rondaLandmarksGeom.ts.
*/
import * as THREE from 'three';
import { M, box, shadowed, sphere } from './models';
import { addBikeHoops, addCurbFrame, addPaths, addPergola, evenShadows, put, type GroundFn, type LandmarkCtx } from './civicKit';
import { RONDA_BLEACHER, RONDA_BOULES, RONDA_HOOPS, RONDA_PATHS, RONDA_PERGOLA, RONDA_PLAYGROUND } from './rondaLandmarksGeom';

export interface RondaLandmarkCtx extends LandmarkCtx { ground: GroundFn }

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
  RONDA_BOULES.forEach(([x, z], i) => put(g, sphere(i ? 0.05 : 0.025, i ? M(0xa9b0b6, 0.3, 0.8) : M(0xe8b92a, 0.6), 10, 8), x, 0.13 + (i ? 0.05 : 0.025), z));

  evenShadows(g);
  // The paths lie flat on the ground: they take shadows and cast none.
  const paths = new THREE.Group();
  addPaths(paths, ctx.ground, RONDA_PATHS);
  shadowed(paths, false, true);
  g.add(paths);
  g.position.y = Y;
  root.add(g);
}

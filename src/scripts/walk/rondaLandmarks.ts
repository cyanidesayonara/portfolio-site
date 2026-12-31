/*
  Details for Palau i Parc (ronda.ts), in its local frame: earth paths over the lawn, the avenue's
  roundabout and crossing, seating at the skate pad, a pergola
  by the petanca court and a curb round the playground. Positions: rondaLandmarksGeom.ts.
*/
import * as THREE from 'three';
import { M, box, cyl, makeBench, makeFountain, shadowed, sphere } from './models';
import { makeShrub } from './foliage';
import { makeStonePine } from './pineTree';
import { makeClippedCypress } from './townHall';
import { avenueAsphalt, layCrossing, roadLines } from './avenue';
import { CROSSING, CROSSINGS, FLARES, ROAD, ROUNDABOUT, STREET_HALF } from './avenueGeom';
import { addBikeHoops, addCurbFrame, addPaths, addPergola, addPlanter, addTreeCurb, addWaySign, evenShadows, put, type GroundFn, type LandmarkCtx } from './civicKit';
import {
  RONDA_APPROACH_PLANTERS, RONDA_BLEACHER, RONDA_BOULES, RONDA_HOOPS, RONDA_PATHS, RONDA_PAVED_TREES, RONDA_PERGOLA, RONDA_PLAYGROUND, RONDA_SIGN,
  TARRADELLAS_BENCHES, TARRADELLAS_FOUNTAIN, TARRADELLAS_HOOPS, TARRADELLAS_PADS, TARRADELLAS_PERGOLA, TARRADELLAS_PICNIC_TABLES,
  TARRADELLAS_PINES, TARRADELLAS_PLANTERS, TARRADELLAS_SEAT_PINE, TARRADELLAS_SEAT_R, TARRADELLAS_TABLE,
} from './rondaLandmarksGeom';

export interface RondaLandmarkCtx extends LandmarkCtx { ground: GroundFn }

/** The park: paths, seating, shade, planting, and Plaça del President Tarradellas pine-grove square. */
export function buildRondaParkExtras(root: THREE.Group, ctx: RondaLandmarkCtx): void {
  const { groundY: Y, addBox, addCircle } = ctx;
  const g = new THREE.Group();
  g.name = 'rondaParkExtras';

  const conc = M(0xc4beb2, 0.9), timber = M(0xa97b4c, 0.8), leg = M(0x4b4640, 0.7), stone = M(0xd8d1c2, 0.86);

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

  // The paved approach to the avenue and Plaça del President Tarradellas pine-grove square.
  RONDA_APPROACH_PLANTERS.forEach(([x, z], i) => addPlanter(g, x, z, 4.2, 1.2, ctx, false, 21 + i * 2, i % 2 ? 'cypress' : 'leaves'));
  for (const [x, z] of RONDA_PAVED_TREES) addTreeCurb(g, x, z);
  addWaySign(g, [
    { title: "Palau d'Esports", sub: 'Pista · Petanca', color: '#8bcb3c' },
    { title: 'Pl. del President Tarradellas', sub: 'Pineda · Gorg', color: '#ffb020' },
    { title: "Av. d'Alfons XIII", sub: 'Tramvia · Rotonda', color: '#1fc9b7' },
  ], RONDA_SIGN.x, RONDA_SIGN.z, ctx);

  // ---- Plaça del President Tarradellas: umbrella stone pines, ring seat, tables, pergola & fountain ----
  TARRADELLAS_PINES.forEach(([px, pz, h], i) => {
    const pine = makeStonePine(1120 + i * 31, h);
    put(g, pine.group, px, 0, pz, (i * 1.37) % Math.PI);
    if (i === TARRADELLAS_SEAT_PINE) {
      // Circular limestone bench seat wrapping the centerpiece umbrella pine.
      const sr = TARRADELLAS_SEAT_R;
      put(g, cyl(sr, sr + 0.05, 0.42, stone, 20), px, 0.21, pz);
      put(g, cyl(sr - 0.46, sr - 0.46, 0.45, M(0x7c6248, 0.96), 16), px, 0.225, pz);
      put(g, cyl(sr + 0.04, sr + 0.04, 0.06, timber, 20), px, 0.45, pz);
      put(g, cyl(sr - 0.42, sr - 0.42, 0.065, M(0x7c6248, 0.96), 16), px, 0.452, pz);
      addCircle(px, pz, sr + 0.05, Y + 0.5, 'bench', true, false);
    } else {
      addTreeCurb(g, px, pz, 0.85);
      addCircle(px, pz, pine.radius, Y + 6.5, 'tree', true, true);
    }
  });

  // Stone chess/domino table and four stools under the west pine canopy.
  {
    const { x: tx, z: tz } = TARRADELLAS_TABLE;
    put(g, cyl(0.18, 0.24, 0.72, conc, 12), tx, 0.36, tz);
    put(g, cyl(0.68, 0.68, 0.08, stone, 18), tx, 0.74, tz);
    put(g, box(0.46, 0.012, 0.46, M(0x4b4640, 0.85)), tx, 0.785, tz);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      put(g, cyl(0.2, 0.22, 0.42, conc, 10), tx + dx * 0.94, 0.21, tz + dz * 0.94);
      put(g, cyl(0.22, 0.22, 0.05, timber, 10), tx + dx * 0.94, 0.44, tz + dz * 0.94);
    }
    addCircle(tx, tz, 1.18, Y + 0.82, 'table', false, false);
  }

  // Drinking fountain at the south-east edge of the west pine grove.
  put(g, makeFountain(), TARRADELLAS_FOUNTAIN.x, 0, TARRADELLAS_FOUNTAIN.z, Math.PI / 2);
  addCircle(TARRADELLAS_FOUNTAIN.x, TARRADELLAS_FOUNTAIN.z, 0.26, Y + 1.1, 'fountain', true, false);

  // Slatted-timber pergola & benches in the pine groves.
  addPergola(g, TARRADELLAS_PERGOLA, ctx, 3.0);
  for (const [bx, bz, ry] of TARRADELLAS_BENCHES) {
    put(g, makeBench(), bx, 0, bz, ry);
    const along = Math.abs(Math.sin(ry)) < 0.5;
    addBox({
      x0: bx - (along ? 0.9 : 0.45), x1: bx + (along ? 0.9 : 0.45),
      z0: bz - (along ? 0.45 : 0.9), z1: bz + (along ? 0.45 : 0.9),
      top: Y + 0.5, kind: 'bench',
    });
  }

  // Timber picnic tables under the east pine grove.
  for (const [tx, tz] of TARRADELLAS_PICNIC_TABLES) {
    put(g, box(2.0, 0.08, 0.86, timber), tx, 0.74, tz);
    for (const dz of [-0.66, 0.66]) put(g, box(2.0, 0.06, 0.28, timber), tx, 0.44, tz + dz);
    for (const dx of [-0.72, 0.72]) put(g, box(0.1, 0.72, 1.44, leg), tx + dx, 0.36, tz);
    addBox({ x0: tx - 1.05, x1: tx + 1.05, z0: tz - 0.85, z1: tz + 0.85, top: Y + 0.8, kind: 'table' });
  }

  // Rosemary & lavender limestone planters and tram-side bike hoops.
  TARRADELLAS_PLANTERS.forEach(([px, pz], i) => addPlanter(g, px, pz, 3.4, 1.1, ctx, true, 41 + i * 5, i % 2 ? 'leaves' : 'cypress'));
  addBikeHoops(g, TARRADELLAS_HOOPS.x, TARRADELLAS_HOOPS.z, TARRADELLAS_HOOPS.n, ctx);

  evenShadows(g);
  // The paths and pine-grove sauló terraces lie flat on the ground: they take shadows and cast none.
  const paths = new THREE.Group();
  addPaths(paths, ctx.ground, [...RONDA_PATHS, ...TARRADELLAS_PADS]);
  shadowed(paths, false, true);
  g.add(paths);
  g.position.y = Y;
  root.add(g);
}

/** The roundabout and the zebra crossing on the avenue (avenue.ts lays the street itself). */
export function buildRondaRoad(root: THREE.Group, ctx: RondaLandmarkCtx): void {
  const { groundY: Y, addCircle } = ctx, R = ROUNDABOUT, C = CROSSING;
  const g = new THREE.Group();
  g.name = 'rondaRoad';
  const paint = roadLines(0.036), curb = M(0xbdb7aa, 0.9), pave = M(0xb9b2a4, 0.92), steel = M(0x8a8f96, 0.4, 0.6), blue = M(0x1c4f9c, 0.5), white = M(0xf0eee6, 0.6);
  const flat = <T extends THREE.Mesh>(o: T) => { o.castShadow = false; o.receiveShadow = true; return o; };
  const lines = new THREE.Group();

  // ---- The roundabout: a disc of asphalt over the street, pavement round it, and a planted middle. ----
  const disc = new THREE.CircleGeometry(R.r, 72).rotateX(-Math.PI / 2), uv = disc.attributes.uv, pos = disc.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 6, pos.getZ(i) / 6);
  const top = flat(new THREE.Mesh(disc, avenueAsphalt()));
  top.userData.baked = true;
  put(lines, top, R.x, 0.024, R.z);
  // The pavement and curb leave the three arms' mouths open: `wide` and `narrow` are half of one, as an angle.
  const wide = Math.asin((ROAD.z1 - ROAD.z) / R.r), narrow = Math.asin((FLARES[0].half + 0.1) / R.r), side = Math.PI / 2 - wide - narrow;
  for (const [from, arc] of [[wide, Math.PI - wide * 2], [Math.PI + wide, side], [Math.PI * 1.5 + narrow, side]] as const) {
    put(lines, flat(new THREE.Mesh(new THREE.RingGeometry(R.r, R.walk, 24, 1, from, arc).rotateX(-Math.PI / 2), pave)), R.x, 0.05, R.z);
    put(lines, flat(new THREE.Mesh(new THREE.TorusGeometry(R.r + 0.08, 0.1, 6, 24, arc).rotateZ(from).rotateX(-Math.PI / 2), curb)), R.x, 0.02, R.z);
  }
  // The two smaller streets open out at their mouths, between slanting curbs.
  for (const f of FLARES) {
    const s = Math.sign(f.z1 - f.z0), under = f.z0 - s * 1.6;
    const pts = [[-f.half, under], [f.half, under], [f.half, f.z0], [STREET_HALF, f.z1], [-STREET_HALF, f.z1], [-f.half, f.z0]].map(([a, b]) => new THREE.Vector2(f.x + a, -b));
    const mouth = flat(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2), avenueAsphalt())), fu = mouth.geometry.attributes.uv;
    for (let i = 0; i < fu.count; i++) fu.setXY(i, fu.getX(i) / 6, fu.getY(i) / 6);
    mouth.userData.baked = true;
    put(lines, mouth, 0, 0.018, 0);
    const slant = Math.hypot(f.half - STREET_HALF, f.z1 - f.z0), turn = Math.atan2(f.half - STREET_HALF, f.z1 - f.z0);
    for (const k of [-1, 1]) put(lines, flat(box(0.2, 0.09, slant, curb)), f.x + k * ((f.half + STREET_HALF) / 2 + 0.1), 0.045, (f.z0 + f.z1) / 2, -k * turn);
  }
  // Dashes between the two lanes, and give-way lines where the street comes in.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, r = 9;
    paint.line(1.2, 0.12, R.x + Math.cos(a) * r, R.z + Math.sin(a) * r, -a + Math.PI / 2);
  }
  for (const s of [-1, 1]) for (let i = s < 0 ? 3 : 0; i < 7; i++) paint.line(0.3, 0.6, R.x - s * (R.r + 1.5), R.z + s * (0.7 + i));
  for (let i = 0; i < 3; i++) paint.line(0.6, 0.3, R.x + 0.5 + i * 0.95, R.z + R.r + 0.4);
  paint.lay(lines);
  // The island: a stone rim, a low mound of grass, shrubs and three clipped cypresses.
  put(g, cyl(R.island, R.island + 0.06, 0.2, curb, 40), R.x, 0.1, R.z);
  put(g, cyl(R.island - 1.4, R.island - 0.3, 0.3, M(0x6a8f52, 0.95), 40), R.x, 0.33, R.z);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    put(g, makeShrub(60 + i, 0.5, 0.42, 'leaves'), R.x + Math.cos(a) * 3.0, 0.66, R.z + Math.sin(a) * 3.0, i * 1.7);
  }
  for (let i = 0; i < 3; i++) { const a = 0.5 + (i / 3) * Math.PI * 2; put(g, makeClippedCypress(4.6), R.x + Math.cos(a) * 1.3, 0.4, R.z + Math.sin(a) * 1.3); }
  addCircle(R.x, R.z, R.island, Y + 1.2, 'planter', true, false);
  // The blue sign that faces whoever drives in: three arrows round a ring.
  for (const s of [-1, 1]) {
    const x = R.x - s * (R.island - 0.55), z = R.z + s * 1.6;
    put(g, cyl(0.035, 0.035, 2.0, steel, 8), x, 1.1, z);
    const plate = put(g, cyl(0.36, 0.36, 0.03, blue, 28), x - s * 0.05, 2.0, z);
    plate.rotation.z = Math.PI / 2;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.3;
      const ring = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 5, 12, 1.35), white), x - s * 0.075, 2.0, z, s * -Math.PI / 2);
      ring.rotation.order = 'YXZ'; ring.rotation.z = a;
      const tip = put(g, new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.13, 3), white), x - s * 0.078, 2.0 + Math.sin(a + 1.42) * 0.21, z + s * -Math.cos(a + 1.42) * -0.21 * 1, s * -Math.PI / 2);
      tip.rotation.order = 'YXZ'; tip.rotation.z = a + 1.42;
      tip.scale.z = 0.3;
    }
  }

  // ---- The zebras round it, and signs and bollards at the one before the Palau. ----
  for (const c of CROSSINGS) layCrossing(lines, 0, c);
  const w = C.x1 - C.x0, mx = (C.x0 + C.x1) / 2;
  for (const s of [-1, 1]) {
    const x = mx + s * (w / 2 + 0.2), z = ROAD.z - s * (ROAD.z1 - ROAD.z + 0.7);
    put(g, cyl(0.04, 0.04, 2.9, steel, 8), x, 1.45, z);
    put(g, box(0.05, 0.62, 0.62, blue), x + s * 0.05, 2.55, z);
    const tri = put(g, new THREE.Mesh(new THREE.CircleGeometry(0.27, 3), white), x + s * 0.08, 2.5, z, s * Math.PI / 2);
    tri.rotation.order = 'YXZ'; tri.rotation.z = Math.PI / 2;
    for (const [a, b, c, d] of [[0, 2.47, 0.05, 0.16], [0, 2.6, 0.06, 0.06]]) put(g, box(0.01, d, c, blue), x + s * 0.088, b, z + a);
    addCircle(x, z, 0.08, Y + 2.9, 'pole', true, true);
  }
  // Bollards keep cars off the pavement either side of it.
  for (const x of [C.x0 - 3, C.x0 - 1.6, C.x1 + 1.6, C.x1 + 3]) {
    const z = ROAD.z0 - 0.7;
    put(g, cyl(0.07, 0.08, 0.9, M(0x2b323c, 0.44, 0.56), 10), x, 0.45, z);
    addCircle(x, z, 0.1, Y + 0.9, 'bollard', true, false);
  }

  evenShadows(g);
  g.add(lines);
  g.position.y = Y;
  root.add(g);
}

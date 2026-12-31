/*
  The roundabout on Avinguda del Marquès de Mont-roig, the mouths of the two smaller streets, the zebras and
  their signs, in the avenue's local frame (avenueGeom.ts).
*/
import * as THREE from 'three';
import { avenueAsphalt, layCrossing, roadLines } from './avenue';
import { CROSSING, CROSSINGS, FLARES, ROAD, ROUNDABOUT, STREET_HALF } from './avenueGeom';
import { evenShadows, put, type LandmarkCtx } from './civicKit';
import { makeShrub } from './foliage';
import { M, box, cyl } from './models';
import { makeClippedCypress } from './townHall';

/** The roundabout and the zebras round it (avenue.ts lays the streets themselves), in the avenue's local frame. */
export function buildRoundabout(root: THREE.Object3D, ctx: LandmarkCtx): void {
  const { groundY: Y, addCircle } = ctx, R = ROUNDABOUT, C = CROSSING;
  const g = new THREE.Group();
  g.name = 'roundabout';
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

  // ---- The zebras round it, and signs and bollards at the one to the square. ----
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

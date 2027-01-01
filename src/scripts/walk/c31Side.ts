/*
  The streets between the avenue's houses and the C-31 (c31SideGeom.ts), from Avinguda del President Companys
  to Carrer de Ponent: five districts, each with its stretch of the motorway (c31.ts). Houses and paving come
  from the layout data (blocksDistrict.ts), roadways from townRoadsGeom.ts.
*/
import * as THREE from 'three';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import { brick } from './brickwork';
import { layC31, slab, beside } from './c31';
import { SIDE, SIDE_X0, besideC31 } from './c31Geom';
import {
  BADALONA_COURT, CAR_PARK31, FIELD, GRADES, LICHANG_LAWNS, LICHANG_SEATS, LICHANG_STAGE, MALDA_FOUNTAIN, MALDA_SEAT, PARK_CARS, QUIET_CARS, RUINS, SANT_JOAN, SANT_PAU_CHURCH, SCHOOL, SCHOOL_COURT31,
  SCHOOL_GATE, SCHOOL_PLAY, SCHOOL_SAND, SCHOOL_YARDS, SIDE_AREAS, SIDE_BENCHES, SIDE_BINS, SIDE_LAMPS, SIDE_PINES, SIDE_PLATES, SIDE_POSTS, SIDE_STREETS, SIDE_TREES, SIDE_Z0, VERGE_LAMPS, VERGE_TREES,
  WEYLER_GREEN, fieldEnd, santJoanX, type SideArea,
} from './c31SideGeom';
import { castleStone } from './canSoleiLandmarks';
import { addCurbFrame, addTreeCurb, evenShadows, put, sauloMat } from './civicKit';
import { grassTufts } from './foliage';
import { hillFloor } from './hill';
import type { DistrictData } from './layout';
import type { DirectBuilder } from './meshbuilder';
import { M, box, cyl, makeBin, makeBollard, makeFountain, shadowed } from './models';
import { layBallCourt, lawn } from './montgatSide';
import { makeStonePine } from './pineTree';
import { plateMat } from './santpauLandmarks';
import { SANTPAU_PLATE_Y } from './santpauLandmarksGeom';
import { streetKit, type StreetKit } from './streetKit';
import { layRoads } from './streetRoads';
import { signTexture } from './textures';
import { makeCar } from './vehicles';
import type { ColliderGrid, District } from './world';
import { makePlayTower, makeSpringRider } from './yardProps';

interface Rect { x0: number; x1: number; z0: number; z1: number }
interface Ctx { root: THREE.Group; g: THREE.Group; env: BlocksEnv; k: StreetKit; builder: DirectBuilder }

/** Flat ground inside a rectangle that walkers and wheels lie on: kept out of the bake, like the streets. */
const lay = ({ root, env }: Ctx, r: Rect, y: number, m: THREE.Material, tile: number) => { const f = env.ground(r.x0, r.x1, r.z0, r.z1, env.groundY + y, m, tile); f.userData.baked = true; root.add(f); };

/** Green railings on a low wall between two points, along x or along z. */
function railing({ builder, k, env }: Ctx, x0: number, z0: number, x1: number, z1: number) {
  const Y = env.groundY, along = x1 - x0 > z1 - z0, len = along ? x1 - x0 : z1 - z0, green = 0x2f5a3a, top = Y + 2;
  const at = (a: number, b: number, y0: number, y1: number, t: number, color: number, cast = true) => (along ? builder.addBox(x0 + a, y0, z0 - t, x0 + b, y1, z0 + t, color, { cast }) : builder.addBox(x0 - t, y0, z0 + a, x0 + t, y1, z0 + b, color, { cast }));
  at(0, len, Y, Y + 0.45, 0.15, 0xcfc6b4);
  for (let s = 0.1; s < len; s += 0.16) at(s - 0.012, s + 0.012, Y + 0.45, top - 0.06, 0.012, green, false);
  for (const y of [0.6, 1.9]) at(0, len, Y + y, Y + y + 0.05, 0.022, green);
  for (let s = 0; s <= len + 0.01; s += len / Math.max(1, Math.round(len / 3.4))) at(s - 0.05, s + 0.05, Y, top, 0.05, green);
  k.addBox({ x0: x0 - 0.15, x1: x1 + 0.15, z0: z0 - 0.15, z1: z1 + 0.15, top, kind: 'fence' });
}

/** Dalt de la Vila's wall on its inland side, up to the houses' yards behind the church, seen over the roofs and from the school. */
function hillBack({ g, k, env }: Ctx) {
  const Y = env.groundY, z = 254.25, x0 = -110, x1 = -14, step = 3, n = Math.round((x1 - x0) / step), T = 2.4, pos: number[] = [], uv: number[] = [];
  const top = (x: number) => Math.max(0.4, hillFloor(Math.min(-14.1, Math.max(-109.9, x)), 253.5) - Y) + 0.8;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * step, b = a + step, h = top(a), q = top(b);
    for (const [x, y] of [[a, 0], [b, 0], [b, q], [a, 0], [b, q], [a, h]]) { pos.push(x, y, z); uv.push(x / T, y / T); }
    const cap = put(g, box(Math.hypot(step, q - h) + 0.04, 0.16, 0.62, M(0xd9cfb8, 0.88)), (a + b) / 2, (h + q) / 2, z - 0.1);
    cap.rotation.z = Math.atan2(q - h, step);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  g.add(shadowed(new THREE.Mesh(geo, castleStone()), true, true));
  // Its foot by Avinguda del President Companys, where the first house stands against it.
  const wall = put(g, box(0.5, 4.2, 2.1, M(0xcfc6b4, 0.92)), -109.75, 2.1, 255);
  wall.receiveShadow = true;
  k.addBox({ x0: -110, x1: -109.5, z0: 253.95, z1: 256.05, top: Y + 4.2, kind: 'wall' });
}

function* santFelip(c: Ctx) {
  const { root, g, env, k } = c, Y = env.groundY;
  hillBack(c);
  // Avinguda del President Companys' paving, over the last meters of its own district.
  slab(root, SIDE_X0, -110, () => 253.9, () => SIDE_Z0, Y + 0.002, env.mats.panot, env.mats.panotTile);
  // The street's end toward Montgat: a railing where the pavement stops at the green bank.
  railing(c, SIDE_X0 + 0.2, SIDE_Z0 + 0.2, SIDE_X0 + 0.2, besideC31(SIDE_X0, SIDE.walk) + 0.3);
  // ---- The school: its yard with a hoop, sand for the small ones, and the railings with their gate ----
  const [A, B] = SCHOOL_YARDS, G = SCHOOL_GATE;
  for (const r of SCHOOL_YARDS) lay(c, r, 0.004, M(0xb9a992, 0.94), 4);
  layBallCourt(g, env, k, SCHOOL_COURT31, [1]);
  lay(c, SCHOOL_SAND, 0.012, sauloMat(), 6);
  addCurbFrame(g, SCHOOL_SAND);
  const P = SCHOOL_PLAY;
  put(g, makePlayTower(0x3d73c7, 0xffc93c, 0xd8432f), P.tower.x, 0.02, P.tower.z, Math.PI / 2);
  k.addBox({ x0: P.tower.x - 0.9, x1: P.tower.x + 0.9, z0: P.tower.z - 0.9, z1: P.tower.z + 0.9, top: Y + 2.4, kind: 'play' });
  put(g, makeSpringRider(0xf26c22), P.rider.x, 0.02, P.rider.z, 2.2);
  k.addCircle(P.rider.x, P.rider.z, 0.4, Y + 0.9, 'play', false, false);
  railing(c, A.x0 + 0.15, A.z1, G.x0, A.z1); railing(c, G.x1, A.z1, A.x1, A.z1);
  railing(c, B.x0, A.z1, B.x0, B.z1); railing(c, B.x0, B.z1, B.x1 - 0.15, B.z1);
  railing(c, A.x0 + 0.15, A.z0, A.x0 + 0.15, A.z1); railing(c, B.x1 - 0.15, B.z0, B.x1 - 0.15, B.z1);
  const sign = new THREE.MeshStandardMaterial({ map: signTexture('Escola', '', '#3d73c7', { aspect: 3.4 / 0.72 }), roughness: 0.7 });
  put(g, new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.72, 0.08), sign), -37.9, 3.05, SCHOOL.z1 + 0.06);
  // The way in below it: double doors in a dark frame.
  put(g, box(2.5, 2.6, 0.06, M(0x39424c, 0.6)), -37.9, 1.3, SCHOOL.z1 + 0.03);
  for (const s of [-0.58, 0.58]) put(g, box(1.06, 2.4, 0.05, M(0x3d73c7, 0.55)), -37.9 + s, 1.22, SCHOOL.z1 + 0.07);
  yield;
  // ---- Cars left along the quiet end of the street ----
  for (const [i, x] of QUIET_CARS.entries()) {
    const z = besideC31(x, SIDE.curbB - 0.98), ry = -Math.atan2(besideC31(x + 1, 0) - besideC31(x - 1, 0), 2);
    put(g, makeCar('car', i * 5 + 2, false), x, 0.012, z, ry);
    k.addBox({ x0: x - 2, x1: x + 2, z0: z - 1.15, z1: z + 1.15, top: Y + 1.4, kind: 'car' });
    if (i % 3 === 2) yield;
  }
}

function* collIPujol(c: Ctx) {
  const { root, g, env, k } = c, Y = env.groundY, F = FIELD;
  // A bit of wall where the hill's last yard meets the first house on Martí Pujol.
  put(g, box(0.4, 3.4, 2.2, M(0xe0d6c2, 0.92)), 39.2, 1.7, 255);
  k.addBox({ x0: 39, x1: 39.4, z0: 253.9, z1: 256.1, top: Y + 3.4, kind: 'wall' });
  // ---- The field: dry ground and weeds, trodden where people cut across it ----
  slab(root, F.x0, F.x1, () => F.z0, fieldEnd, Y + 0.008, sauloMat(), 6);
  const PATH: readonly (readonly [number, number, number, number])[] = [[118, 286, 104, 320], [104, 320, 96, 318], [118, 290, 144, 304]];
  const near = (x: number, z: number) => PATH.some(([ax, az, bx, bz]) => { const l = (bx - ax) ** 2 + (bz - az) ** 2, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)); return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < 1.3; });
  root.add(grassTufts(3101, [[F.x0 + 0.5, F.x1 - 0.5, F.z0 + 0.5, 329]], () => Y, 0.95, (x, z) => z > fieldEnd(x) - 0.4 || near(x, z)));
  yield;
  // What is left of a house on its corner.
  const stone = castleStone();
  for (const [i, r] of RUINS.entries()) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, along = w > d, len = along ? w : d, n = Math.max(1, Math.round(len / 1.1));
    for (let q = 0; q < n; q++) {
      const h = r.h * (0.62 + 0.38 * Math.abs(Math.sin(q * 2.3 + i * 1.7))), s = len / n, a = (q + 0.5) * s, geo = new THREE.BoxGeometry(along ? s : w, h, along ? d : s), uv = geo.attributes.uv;
      for (let v = 0; v < uv.count; v++) uv.setXY(v, uv.getX(v) * 0.45 + q * 0.45, (uv.getY(v) * h) / 2.4);
      put(g, shadowed(new THREE.Mesh(geo, stone), true, true), along ? r.x0 + a : (r.x0 + r.x1) / 2, h / 2, along ? (r.z0 + r.z1) / 2 : r.z0 + a);
    }
    k.addBox({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, top: Y + r.h * 0.9, kind: 'wall' });
  }
  yield;
}

/** A half ring of steps, open toward the sea. */
function halfRing({ g, k, env }: Ctx, S: typeof MALDA_SEAT) {
  const stone = M(0xcfc8ba, 0.9), red = M(0xa85b45, 0.92);
  for (let t = 0; t < S.tiers; t++) {
    const a = S.r + t * S.tread, b = S.r + S.tiers * S.tread, h = (t + 1) * S.rise, shape = new THREE.Shape();
    shape.absarc(0, 0, t === S.tiers - 1 ? b : a + S.tread, 0, Math.PI, false);
    shape.absarc(0, 0, a, Math.PI, 0, true);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2);
    put(g, shadowed(new THREE.Mesh(geo, t ? red : stone), true, true), S.x, h, S.z);
    const r = S.tread / 2, m = Math.round((Math.PI * (a + r)) / 0.62);
    for (let i = 0; i <= m; i++) { const u = (i / m) * Math.PI; k.addCircle(S.x + Math.cos(u) * (a + r), S.z + Math.sin(u) * (a + r), r, env.groundY + h, 'ledge', false, false); }
  }
}

function* baroDeMalda(c: Ctx) {
  const { root, g, env, k } = c, Y = env.groundY;
  // ---- The car park: packed earth and a few cars ----
  lay(c, CAR_PARK31, 0.008, sauloMat(), 6);
  for (const [x, z, ry, paint] of PARK_CARS) {
    put(g, makeCar('car', paint, false), x, 0.02, z, ry);
    k.addBox({ x0: x - 0.9, x1: x + 0.9, z0: z - 2.05, z1: z + 2.05, top: Y + 1.4, kind: 'car' });
  }
  root.add(grassTufts(3102, [[CAR_PARK31.x0 + 0.2, CAR_PARK31.x1 - 0.2, CAR_PARK31.z0 + 0.2, CAR_PARK31.z1 - 0.2]], () => Y, 0.28));
  yield;
  // ---- The Rambla de Sant Joan: a band of terracotta up its middle, between the trees ----
  const tiles = brick('#b0684f', '#cbb6a2', 0xf4e2d6).clone(), S = SANT_JOAN, pos: number[] = [], uv: number[] = [];
  tiles.userData.noFade = true;
  for (const [z, s] of [[S.z0, -1], [S.z1, -1], [S.z1, 1], [S.z0, -1], [S.z1, 1], [S.z0, 1]] as const) { const x = santJoanX(z) + s * 3.4; pos.push(x, Y + 0.006, z); uv.push(x / 1.5, -z / 1.5); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const band = new THREE.Mesh(geo, tiles);
  band.receiveShadow = true;
  band.userData.baked = true;
  root.add(band);
  halfRing(c, MALDA_SEAT);
  put(g, makeFountain(), MALDA_FOUNTAIN[0], 0, MALDA_FOUNTAIN[1], -Math.PI / 2);
  k.addCircle(MALDA_FOUNTAIN[0], MALDA_FOUNTAIN[1], 0.26, Y + 1.1, 'fountain', true, false);
  yield;
}

function* magLiChang(c: Ctx) {
  const { root, g, env, k } = c, Y = env.groundY, S = LICHANG_STAGE, conc = M(0xc9c3b6, 0.9);
  for (const [i, r] of LICHANG_LAWNS.entries()) {
    lay(c, r, 0.01, lawn(), 4);
    addCurbFrame(g, r);
    root.add(grassTufts(3110 + i, [[r.x0 + 0.3, r.x1 - 0.3, r.z0 + 0.3, r.z1 - 0.3]], () => Y, 1.6));
  }
  for (const r of LICHANG_SEATS) {
    put(g, box(r.x1 - r.x0, 0.46, r.z1 - r.z0, conc), (r.x0 + r.x1) / 2, 0.23, (r.z0 + r.z1) / 2);
    k.addBox({ ...r, top: Y + 0.46, kind: 'bench' });
  }
  // The half round: pale paving with a red rim, its straight side toward the street by the motorway.
  for (const [r, y, m] of [[S.r, 0.014, M(0xa85b45, 0.92)], [S.r - 0.5, 0.02, M(0xd8d1c2, 0.9)]] as const) {
    const o = new THREE.Mesh(new THREE.CircleGeometry(r, 32, 0, Math.PI).rotateX(-Math.PI / 2), m);
    o.receiveShadow = true;
    put(g, o, S.x, y, S.z);
  }
  yield;
}

/** Steps to sit on. */
function grades({ g, k, env }: Ctx) {
  const conc = M(0xc4beb2, 0.92), area = SIDE_AREAS.placabadalona;
  for (const q of GRADES) if (q.x0 >= area.x0 && q.x0 < area.x1) for (let i = 0; i < q.rows; i++) {
    const deep = (q.along === 'x' ? q.z1 - q.z0 : q.x1 - q.x0) / q.rows, h = (i + 1) * q.rise;
    const r = q.along === 'x' ? { x0: q.x0, x1: q.x1, z0: q.z0 + i * deep, z1: q.z0 + (i + 1) * deep } : { x0: q.x0 + i * deep, x1: q.x0 + (i + 1) * deep, z0: q.z0, z1: q.z1 };
    put(g, shadowed(box(r.x1 - r.x0, h, r.z1 - r.z0, conc), true, true), (r.x0 + r.x1) / 2, h / 2, (r.z0 + r.z1) / 2);
    k.addBox({ ...r, top: env.groundY + h, kind: 'ledge' });
  }
}

/** The round church of Sant Pau: a plain drum with tall narrow windows, a lantern on its roof and a cross. */
function santPau({ g, k, env }: Ctx) {
  const C = SANT_PAU_CHURCH, wall = brick('#b0785c', '#cdb9a4', 0xf1e2d4).clone(), stone = M(0xd8d1c2, 0.88), glass = M(0x1d2733, 0.25, 0.3);
  const drum = new THREE.CylinderGeometry(C.r, C.r, C.h, 48, 1, true), uv = drum.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round((Math.PI * 2 * C.r) / 1.5), uv.getY(i) * (C.h / 1.5));
  put(g, shadowed(new THREE.Mesh(drum, wall), true, true), C.x, C.h / 2, C.z);
  put(g, cyl(C.r + 0.18, C.r + 0.18, 0.34, stone, 48), C.x, C.h + 0.1, C.z);
  put(g, cyl(C.r + 0.1, C.r + 0.1, 0.5, stone, 48), C.x, 0.25, C.z);
  put(g, cyl(0.5, C.r - 0.1, 1.1, M(0x9b958a, 0.9), 48), C.x, C.h + 0.75, C.z);
  put(g, cyl(2.2, 2.2, 1.9, glass, 24), C.x, C.h + 1.5, C.z);
  put(g, cyl(2.5, 2.5, 0.2, stone, 24), C.x, C.h + 2.5, C.z);
  put(g, box(0.16, 2.2, 0.16, stone), C.x, C.h + 3.6, C.z); put(g, box(1.1, 0.16, 0.16, stone), C.x, C.h + 4.05, C.z);
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
    if (dz > 0.9) continue; // the doors
    put(g, box(0.7, 4.6, 0.12, stone), C.x + dx * C.r, 3.8, C.z + dz * C.r, a);
    put(g, box(0.44, 4.3, 0.16, glass), C.x + dx * C.r, 3.8, C.z + dz * C.r, a);
  }
  const front = C.z + C.r;
  put(g, box(3.4, 3.3, 1, stone), C.x, 1.65, front - 0.2); put(g, box(2.5, 2.7, 0.1, M(0x5b3a28, 0.7)), C.x, 1.35, front + 0.3);
  put(g, box(0.05, 2.7, 0.12, M(0x2a1c14, 0.8)), C.x, 1.35, front + 0.32);
  const name = new THREE.MeshStandardMaterial({ map: signTexture('Sant Pau', '', '#6d665a', { aspect: 3.1 / 0.56 }), roughness: 0.8 });
  put(g, new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.56, 0.05), name), C.x, 2.99, front + 0.32);
  k.addCircle(C.x, C.z, C.r + 0.1, env.groundY + C.h, 'building', false, false);
  k.addBox({ x0: C.x - 1.7, x1: C.x + 1.7, z0: front - 0.6, z1: front + 0.3, top: env.groundY + 3.3, kind: 'building' });
}

function* badalona(c: Ctx) {
  const { root, g, env, k } = c, Y = env.groundY, W = WEYLER_GREEN;
  santPau(c);
  yield;
  layBallCourt(g, env, k, BADALONA_COURT);
  grades(c);
  lay(c, W, 0.01, lawn(), 4);
  addCurbFrame(g, W);
  root.add(grassTufts(3120, [[W.x0 + 0.3, W.x1 - 0.3, W.z0 + 0.3, W.z1 - 0.3]], () => Y, 1.6));
  yield;
}

const BUILD: Record<SideArea, (c: Ctx) => Generator<void, void, void>> = { santfelip: santFelip, collipujoldalt: collIPujol, barodemalda: baroDeMalda, lichang: magLiChang, placabadalona: badalona };

/** Trees, lamps, benches and the rest that stands along the streets from x0 to x1. */
function* furniture({ g, k, env }: Ctx, x0: number, x1: number) {
  const mine = <T extends readonly [number, number, ...unknown[]]>(l: readonly T[]) => l.filter(([x]) => x >= x0 && x < x1), Y = env.groundY, seed = 3200 + Math.round(x0);
  yield* k.planes(g, mine(VERGE_TREES), seed);
  yield* k.planes(g, mine(SIDE_TREES), seed + 40);
  for (const [x, z] of mine(SIDE_TREES)) if (!(x > SCHOOL.x0 && x < SCHOOL.x1)) addTreeCurb(g, x, z);
  for (const [i, [x, z, h]] of mine(SIDE_PINES).entries()) {
    const pine = makeStonePine(seed + 90 + i * 17, h);
    put(g, pine.group, x, 0, z, i * 1.9);
    k.addCircle(x, z, pine.radius, Y + 6, 'tree', true, true);
    yield;
  }
  for (const [x, z, ry] of mine(SIDE_BENCHES)) k.bench(g, x, z, ry);
  for (const [x, z] of mine(SIDE_BINS)) { put(g, makeBin(), x, 0, z); k.addCircle(x, z, 0.25, Y + 0.9, 'bin', true, false); }
  for (const [x, z] of mine(SIDE_POSTS)) { put(g, makeBollard(), x, 0, z); k.addCircle(x, z, 0.12, Y + 0.9, 'pole', true, false); }
  for (const p of SIDE_PLATES) { const x = p.x + Math.sin(p.ry) * 0.03; if (x >= x0 && x < x1) put(g, new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.05), plateMat(p.name)), x, SANTPAU_PLATE_Y, p.z + Math.cos(p.ry) * 0.03, p.ry); }
  yield* k.lamps(g, [...mine(SIDE_LAMPS), ...mine(VERGE_LAMPS)]);
}

export function makeC31SideDistricts(env: BlocksEnv, layoutOf: (id: string) => DistrictData, lampGlass: THREE.MeshStandardMaterial): District[] {
  const grid: ColliderGrid = env.grid, Y = env.groundY;
  return (Object.keys(SIDE_AREAS) as SideArea[]).map((id) => {
    const area = SIDE_AREAS[id], { panot, panotTile } = env.mats;
    return makeBlocksDistrict({
      ...env, layout: layoutOf(id), bakeZ: 300,
      surface: (x, z) => (x > FIELD.x0 && x < FIELD.x1 && z > FIELD.z0 && z < fieldEnd(x) ? 'sand' : x > CAR_PARK31.x0 && x < CAR_PARK31.x1 && z > CAR_PARK31.z0 && z < CAR_PARK31.z1 ? 'sand' : 'paving'),
      *extra(root, builder) {
        const k = streetKit(grid, Y, lampGlass, id), g = new THREE.Group(), c: Ctx = { root, g, env, k, builder };
        g.position.y = Y;
        root.add(g);
        // Paving from wall to wall under it all, up to the street's curb; Martí Pujol's reaches down to the avenue.
        slab(root, area.x0, area.x1, () => SIDE_Z0, beside(SIDE.curbA), Y - 0.006, panot, panotTile);
        if (id === 'collipujoldalt') slab(root, SIDE_STREETS.pujol.x0, SIDE_STREETS.pujol.x1, () => 239, () => SIDE_Z0, Y - 0.006, panot, panotTile);
        yield* layC31(root, { ...env, addBox: k.addBox, lampGlass }, area.x0, area.x1);
        yield* layRoads(root, { ...env, addBox: k.addBox }, { x0: area.x0, x1: area.x1, z0: SIDE_Z0, z1: 350 });
        yield* BUILD[id](c);
        yield* furniture(c, area.x0, area.x1);
        evenShadows(g);
      },
    });
  });
}

/** What stands on the pavement behind Carrer de Ponent's last houses and the Palau, which other districts hold. */
export function* layC31End(root: THREE.Object3D, env: BlocksEnv, k: StreetKit, x0: number, x1: number): Generator<void, void, void> {
  const g = new THREE.Group(), Y = env.groundY;
  g.position.y = Y;
  root.add(g);
  const mine = <T extends readonly [number, number, ...unknown[]]>(l: readonly T[]) => l.filter(([x]) => x >= x0 && x < x1);
  yield* k.planes(g, mine(VERGE_TREES), 3700);
  for (const [x, z, ry] of mine(SIDE_BENCHES)) k.bench(g, x, z, ry);
  yield* k.lamps(g, mine(VERGE_LAMPS));
}

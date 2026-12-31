/*
  Three.js builder for Dalt de la Vila's eastern hillside extension (loaded inside `hill.ts`
  in the hill's local frame, where local x = world x - HILL_DX):
  - Plaça de la Ciutat Romana: warm pale stone civic square with inlaid Roman cardo/decumanus
    paving bands, limestone tree curbs, six shade trees, benches, drinking fountain, civic stele,
    spring riders and perimeter stone bollards.
  - Carrer de Sant Josep i de Rosés: sloped hillside street climbing from Avinguda d'en Martí
    Pujol up alongside Plaça de la Ciutat Romana, with dark asphalt carriageway, granite curbs,
    zebra crossings, panot sidewalks, street trees, lanterns, bus stop post, street plaque and
    slope-aligned parked cars.
  - Carrer de Sant Felip i de Rosés: cobbled old-town lane linking Plaça de la Ciutat Romana up
    to Plaça de l'Església, with sloped stone cheek walls, lanterns and terracotta planters.
  - Solid limestone retaining plinths under all stepped hillside buildings so nothing floats.
*/
import * as THREE from 'three';
import { avenueAsphalt } from './avenue';
import { DirectBuilder } from './meshbuilder';
import { M, box, makeBench, makeFountain, makePlaneTree } from './models';
import { makeLanternPost, makePlanterPot } from './props';
import { makeCar } from './vehicles';
import { BASE_Y, HILL_DX, TOP_Y } from './hillOffset';
import {
  CIUTAT_BENCHES,
  CIUTAT_BOLLARDS,
  CIUTAT_DRINK,
  CIUTAT_LAMPS,
  CIUTAT_PLINTHS,
  CIUTAT_RIDERS,
  CIUTAT_SQUARE,
  CIUTAT_STELE,
  CIUTAT_TREES,
  CIUTAT_Y,
  ROSES_BUS_POST,
  ROSES_PARKED,
  ROSES_ROAD,
  ROSES_SLOPE_RAD,
  ROSES_TREES,
  ROSES_ZEBRAS,
  SANT_FELIP,
  SANT_JOSEP_ROSES,
  rosesFloorX,
  santFelipFloorX,
} from './ciutatRomanaGeom';
import type { BoxCollider } from './level';

export interface CiutatRomanaCtx {
  builder: DirectBuilder;
  ground: (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    mat: THREE.Material,
    tile: number,
    segX?: number,
    segZ?: number,
    heightFn?: (x: number, z: number) => number,
  ) => THREE.Mesh;
  mats: {
    flag: THREE.Material;
    flagTile: number;
    panot: THREE.Material;
    panotTile: number;
    lampGlass: THREE.MeshStandardMaterial;
  };
  addBox: (b: Omit<BoxCollider, 'district'>) => void;
  addCircle: (
    x: number,
    z: number,
    r: number,
    top: number,
    kind: string,
    canPee: boolean,
    canWhirl: boolean,
    minY?: number,
  ) => void;
}

const lx = (wx: number) => wx - HILL_DX;

/** Builds a solid axis-aligned trapezoidal wall prism whose top slopes linearly from yTop0 at x0 to yTop1 at x1. */
function slopedPrism(
  x0: number, x1: number, yBot: number, yTop0: number, yTop1: number, z0: number, z1: number, mat: THREE.Material,
): THREE.Mesh {
  const pos: number[] = [], idx: number[] = [];
  const quad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => {
    const k = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  // Top sloped face
  quad([x0, yTop0, z1], [x1, yTop1, z1], [x1, yTop1, z0], [x0, yTop0, z0]);
  // +z face
  quad([x0, yBot, z1], [x1, yBot, z1], [x1, yTop1, z1], [x0, yTop0, z1]);
  // -z face
  quad([x1, yBot, z0], [x0, yBot, z0], [x0, yTop0, z0], [x1, yTop1, z0]);
  // -x face
  quad([x0, yBot, z0], [x0, yBot, z1], [x0, yTop0, z1], [x0, yTop0, z0]);
  // +x face
  quad([x1, yBot, z1], [x1, yBot, z0], [x1, yTop1, z0], [x1, yTop1, z1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Builds Plaça de la Ciutat Romana, Carrer de Sant Josep i de Rosés, and Carrer de Sant Felip i de Rosés inside `hill.ts`. */
export function buildCiutatRomana(root: THREE.Group, ctx: CiutatRomanaCtx): void {
  const { builder, ground, mats, addBox, addCircle } = ctx;
  const stone = 0xc9beaa, paleStone = 0xdfd5c0, darkStone = 0x9b907c, curbCol = 0xc2bab0;
  const earth = 0x7c6248, lineCol = 0xe8e4da, ironCol = 0x2a3038;

  // ---- 1. Ground surfaces: lane ramp, level civic square, sloped street & sidewalks ----
  // Carrer de Sant Felip i de Rosés (cobbled flagstone ramp from TOP_Y down to CIUTAT_Y).
  root.add(
    ground(
      lx(SANT_FELIP.x0), lx(SANT_FELIP.x1), SANT_FELIP.z0, SANT_FELIP.z1,
      0, mats.flag, mats.flagTile, 18, 2,
      (x) => santFelipFloorX(x + HILL_DX) + 0.008,
    ),
  );

  // Plaça de la Ciutat Romana (level flagstone esplanade at CIUTAT_Y).
  root.add(
    ground(
      lx(CIUTAT_SQUARE.x0), lx(CIUTAT_SQUARE.x1), CIUTAT_SQUARE.z0, CIUTAT_SQUARE.z1,
      CIUTAT_Y + 0.004, mats.flag, mats.flagTile,
    ),
  );

  // Inlaid pale-and-dark Roman cardo/decumanus paving bands across Plaça de la Ciutat Romana.
  const sqX0 = lx(CIUTAT_SQUARE.x0), sqX1 = lx(CIUTAT_SQUARE.x1);
  const sqMidX = (sqX0 + sqX1) / 2, sqMidZ = (CIUTAT_SQUARE.z0 + CIUTAT_SQUARE.z1) / 2;
  builder.addBox(sqX0 + 1.2, CIUTAT_Y + 0.006, sqMidZ - 0.24, sqX1 - 1.2, CIUTAT_Y + 0.016, sqMidZ + 0.24, darkStone, { cast: false });
  builder.addBox(sqMidX - 0.24, CIUTAT_Y + 0.006, CIUTAT_SQUARE.z0 + 1.2, sqMidX + 0.24, CIUTAT_Y + 0.016, CIUTAT_SQUARE.z1 - 1.2, darkStone, { cast: false });
  builder.addBox(sqMidX - 2.6, CIUTAT_Y + 0.006, sqMidZ - 2.6, sqMidX + 2.6, CIUTAT_Y + 0.014, sqMidZ + 2.6, paleStone, { cast: false });
  for (const dz of [-2.6, 2.6]) {
    builder.addBox(sqMidX - 2.74, CIUTAT_Y + 0.008, sqMidZ + dz - 0.14, sqMidX + 2.74, CIUTAT_Y + 0.018, sqMidZ + dz + 0.14, darkStone, { cast: false });
  }
  for (const dx of [-2.6, 2.6]) {
    builder.addBox(sqMidX + dx - 0.14, CIUTAT_Y + 0.008, sqMidZ - 2.74, sqMidX + dx + 0.14, CIUTAT_Y + 0.018, sqMidZ + 2.74, darkStone, { cast: false });
  }

  // Carrer de Sant Josep i de Rosés: sloped panot sidewalks + dark asphalt carriageway.
  const rosesHeight = (x: number) => rosesFloorX(x + HILL_DX);
  // North panot sidewalk (z 235.5..237.5) and south panot sidewalk (z 228.5..230.5).
  root.add(
    ground(
      lx(SANT_JOSEP_ROSES.x0), lx(SANT_JOSEP_ROSES.x1), ROSES_ROAD.z1, SANT_JOSEP_ROSES.z1,
      0, mats.panot, mats.panotTile, 28, 1,
      (x) => rosesHeight(x) + 0.008,
    ),
  );
  root.add(
    ground(
      lx(SANT_JOSEP_ROSES.x0), lx(SANT_JOSEP_ROSES.x1), SANT_JOSEP_ROSES.z0, ROSES_ROAD.z0,
      0, mats.panot, mats.panotTile, 28, 1,
      (x) => rosesHeight(x) + 0.008,
    ),
  );
  // Sloped asphalt carriageway (z 230.5..235.5) with one shared road material.
  const roadMesh = ground(
    lx(ROSES_ROAD.x0), lx(ROSES_ROAD.x1), ROSES_ROAD.z0, ROSES_ROAD.z1,
    0, avenueAsphalt(), 5, 28, 2,
    (x) => rosesHeight(x) + 0.012,
  );
  roadMesh.userData.baked = true;
  root.add(roadMesh);

  // Continuous granite curbs along both sides of Carrer de Sant Josep i de Rosés's carriageway.
  const curbMat = M(curbCol, 0.88);
  const slopeDx = ROSES_ROAD.slopeX1 - ROSES_ROAD.slopeX0;
  const slopeDy = CIUTAT_Y - BASE_Y;
  const slopeLen = Math.hypot(slopeDx, slopeDy) + 0.14;
  const slopeMidX = lx((ROSES_ROAD.slopeX0 + ROSES_ROAD.slopeX1) / 2);
  const slopeMidY = (CIUTAT_Y + BASE_Y) / 2;
  for (const cz of [ROSES_ROAD.z0, ROSES_ROAD.z1]) {
    // Level upper curb along the plaza.
    builder.addBox(lx(ROSES_ROAD.x0), CIUTAT_Y - 0.02, cz - 0.09, lx(ROSES_ROAD.slopeX0) + 0.04, CIUTAT_Y + 0.06, cz + 0.09, curbCol, { cast: false });
    // Continuous sloped granite curb descending cleanly to Avinguda d'en Martí Pujol.
    const beam = box(slopeLen, 0.16, 0.18, curbMat);
    beam.position.set(slopeMidX, slopeMidY - 0.015, cz);
    beam.rotation.z = ROSES_SLOPE_RAD;
    beam.castShadow = false;
    root.add(beam);
  }

  // Painted white zebra stripes & dashed center line on Carrer de Sant Josep i de Rosés.
  const lineMat = M(lineCol, 0.85);
  for (const zbr of ROSES_ZEBRAS) {
    const ym = rosesFloorX((zbr.x0 + zbr.x1) / 2);
    const rot = zbr.x0 >= ROSES_ROAD.slopeX0 ? ROSES_SLOPE_RAD : 0;
    for (let z = ROSES_ROAD.z0 + 0.5; z <= ROSES_ROAD.z1 - 0.45; z += 0.8) {
      const stripe = box(zbr.x1 - zbr.x0, 0.016, 0.42, lineMat);
      stripe.position.set(lx((zbr.x0 + zbr.x1) / 2), ym + 0.022, z);
      stripe.rotation.z = rot;
      stripe.castShadow = false;
      root.add(stripe);
    }
  }
  for (let wx = -15.5; wx <= 33.5; wx += 4.2) {
    if (wx > 2.0 && wx < 6.4) continue;
    const dash = box(1.8, 0.014, 0.12, lineMat);
    dash.position.set(lx(wx), rosesFloorX(wx) + 0.02, (ROSES_ROAD.z0 + ROSES_ROAD.z1) / 2);
    dash.rotation.z = wx >= ROSES_ROAD.slopeX0 ? ROSES_SLOPE_RAD : 0;
    dash.castShadow = false;
    root.add(dash);
  }

  // ---- 2. Retaining walls, cheek curbs & solid building foundation plinths ----
  // Solid limestone plinths underneath every stepped building and raised plaza apron so nothing floats.
  for (const p of CIUTAT_PLINTHS) {
    builder.addBox(lx(p.x0), BASE_Y - 0.2, p.z0, lx(p.x1), p.yTop + 0.04, p.z1, stone, { skipBottom: true });
    builder.addBox(lx(p.x0) - 0.04, p.yTop - 0.06, p.z0 - 0.04, lx(p.x1) + 0.04, p.yTop + 0.06, p.z1 + 0.04, paleStone);
  }
  // West retaining wall of Plaça de la Ciutat Romana (z 210..224.5) and NW corner return (z 232.5..237.5).
  builder.addBox(lx(-20.55), BASE_Y - 0.2, 210.0, lx(-20.0), CIUTAT_Y + 1.05, 224.5, stone, { skipBottom: true });
  builder.addBox(lx(-20.62), CIUTAT_Y + 1.05, 209.96, lx(-19.95), CIUTAT_Y + 1.16, 224.54, paleStone);
  addBox({ x0: lx(-20.6), x1: lx(-19.95), z0: 210.0, z1: 224.5, top: CIUTAT_Y + 2.0, kind: 'wall' });

  builder.addBox(lx(-20.55), BASE_Y - 0.2, 232.5, lx(-20.0), CIUTAT_Y + 1.1, 237.6, stone, { skipBottom: true });
  builder.addBox(lx(-20.62), CIUTAT_Y + 1.1, 232.46, lx(-19.95), CIUTAT_Y + 1.21, 237.64, paleStone);
  addBox({ x0: lx(-20.6), x1: lx(-19.95), z0: 232.5, z1: 237.6, top: CIUTAT_Y + 2.2, kind: 'wall' });

  // Foundation plinths under blocks[5] flanking Carrer de Sant Felip i de Rosés (x -38..-26) down to CIUTAT_Y.
  builder.addBox(lx(-38.0), CIUTAT_Y - 0.6, 218.0, lx(-26.0), TOP_Y + 0.02, 224.55, stone, { skipBottom: true });
  builder.addBox(lx(-38.0), CIUTAT_Y - 0.6, 232.45, lx(-26.0), TOP_Y + 0.02, 236.2, stone, { skipBottom: true });

  // Continuous sloped old-town limestone cheek walls along Carrer de Sant Felip i de Rosés (x -26.0..-19.95).
  const wallMat = M(stone, 0.92), copeMat = M(paleStone, 0.86);
  const fY0 = santFelipFloorX(-26.05) + 1.15;
  const fY1 = santFelipFloorX(-19.95) + 1.08;
  const felipLen = Math.hypot(6.18, fY1 - fY0);
  const felipAng = Math.atan2(fY1 - fY0, 6.1);
  for (const [z0, z1] of [[223.85, 224.55], [232.45, 233.15]] as const) {
    root.add(slopedPrism(lx(-26.05), lx(-19.95), BASE_Y - 0.2, fY0, fY1, z0, z1, wallMat));
    const cope = box(felipLen, 0.12, z1 - z0 + 0.12, copeMat);
    cope.position.set(lx(-23.0), (fY0 + fY1) / 2 + 0.05, (z0 + z1) / 2);
    cope.rotation.z = felipAng;
    root.add(cope);
    // Anchor stone end-piers at the mouth onto Plaça de la Ciutat Romana
    builder.addBox(lx(-20.42), BASE_Y - 0.2, z0 - 0.05, lx(-19.88), fY1 + 0.24, z1 + 0.05, stone, { skipBottom: true });
    builder.addBox(lx(-20.48), fY1 + 0.24, z0 - 0.1, lx(-19.82), fY1 + 0.34, z1 + 0.1, paleStone);
    addBox({ x0: lx(-26.1), x1: lx(-19.85), z0: z0 - 0.05, z1: z1 + 0.05, top: TOP_Y + 1.2, kind: 'wall' });
  }

  // ---- 3. Plaça de la Ciutat Romana furniture: trees, curbs, benches, fountain, stele, riders, bollards ----
  for (let i = 0; i < CIUTAT_TREES.length; i++) {
    const [wx, wz] = CIUTAT_TREES[i];
    const tx = lx(wx);
    // Warm limestone tree curb & soil bed
    builder.addBox(tx - 0.68, CIUTAT_Y, wz - 0.68, tx + 0.68, CIUTAT_Y + 0.02, wz + 0.68, earth, { cast: false });
    for (const s of [-1, 1] as const) {
      builder.addBox(tx - 0.83, CIUTAT_Y, wz + s * 0.755 - 0.075, tx + 0.83, CIUTAT_Y + 0.09, wz + s * 0.755 + 0.075, paleStone);
      builder.addBox(tx + s * 0.755 - 0.075, CIUTAT_Y, wz - 0.68, tx + s * 0.755 + 0.075, CIUTAT_Y + 0.09, wz + 0.68, paleStone);
    }
    const tree = makePlaneTree(720 + i * 17);
    tree.group.position.set(tx, CIUTAT_Y, wz);
    tree.group.rotation.y = (i * 1.1) % Math.PI;
    root.add(tree.group);
    addCircle(tx, wz, tree.radius, CIUTAT_Y + 3.4, 'tree', true, true, CIUTAT_Y - 0.2);
  }

  for (const [wx, wz, ry] of CIUTAT_BENCHES) {
    const bx = lx(wx);
    const b = makeBench();
    b.position.set(bx, CIUTAT_Y, wz);
    b.rotation.y = ry;
    root.add(b);
    const alongX = Math.abs(Math.cos(ry)) > 0.5;
    addBox({
      x0: bx - (alongX ? 0.9 : 0.45), x1: bx + (alongX ? 0.9 : 0.45),
      z0: wz - (alongX ? 0.45 : 0.9), z1: wz + (alongX ? 0.45 : 0.9),
      top: CIUTAT_Y + 0.55, kind: 'bench',
    });
  }

  // Drinking fountain
  const drX = lx(CIUTAT_DRINK.x);
  const drink = makeFountain();
  drink.position.set(drX, CIUTAT_Y, CIUTAT_DRINK.z);
  drink.rotation.y = Math.PI / 2;
  root.add(drink);
  addCircle(drX, CIUTAT_DRINK.z, 0.26, CIUTAT_Y + 1.1, 'fountain', true, false, CIUTAT_Y - 0.2);

  // Roman-heritage limestone stele marking Plaça de la Ciutat Romana
  {
    const sx = lx(CIUTAT_STELE.x), sz = CIUTAT_STELE.z;
    builder.addBox(sx - 0.62, CIUTAT_Y, sz - 0.42, sx + 0.62, CIUTAT_Y + 0.16, sz + 0.42, darkStone);
    builder.addBox(sx - 0.48, CIUTAT_Y + 0.16, sz - 0.28, sx + 0.48, CIUTAT_Y + 1.48, sz + 0.28, paleStone);
    builder.addBox(sx - 0.56, CIUTAT_Y + 1.48, sz - 0.34, sx + 0.56, CIUTAT_Y + 1.62, sz + 0.34, stone);
    addBox({ x0: sx - 0.66, x1: sx + 0.66, z0: sz - 0.46, z1: sz + 0.46, top: CIUTAT_Y + 1.7, kind: 'monument' });
  }

  // Two spring riders in the quiet east corner of the square (built in DirectBuilder: zero extra draw calls)
  for (const [i, [wx, wz]] of CIUTAT_RIDERS.entries()) {
    const rx = lx(wx), accent = i === 0 ? 0xd85c3a : 0x2f7d8a;
    builder.addBox(rx - 0.18, CIUTAT_Y, wz - 0.18, rx + 0.18, CIUTAT_Y + 0.08, wz + 0.18, 0x3a4048);
    builder.addBox(rx - 0.08, CIUTAT_Y + 0.08, wz - 0.08, rx + 0.08, CIUTAT_Y + 0.42, wz + 0.08, 0x282d34);
    builder.addBox(rx - 0.12, CIUTAT_Y + 0.4, wz - 0.34, rx + 0.12, CIUTAT_Y + 0.72, wz + 0.34, accent);
    builder.addBox(rx - 0.13, CIUTAT_Y + 0.72, wz - 0.06, rx + 0.13, CIUTAT_Y + 0.8, wz + 0.22, 0xf0c24b);
    builder.addBox(rx - 0.18, CIUTAT_Y + 0.74, wz - 0.24, rx + 0.18, CIUTAT_Y + 0.78, wz - 0.2, 0xd8dde2);
    addCircle(rx, wz, 0.42, CIUTAT_Y + 0.9, 'pole', true, false, CIUTAT_Y - 0.2);
  }

  // Low limestone bollards separating Plaça de la Ciutat Romana from Carrer de Sant Josep i de Rosés
  for (const wx of CIUTAT_BOLLARDS) {
    const bx = lx(wx), bz = 228.75;
    builder.addBox(bx - 0.14, CIUTAT_Y, bz - 0.14, bx + 0.14, CIUTAT_Y + 0.68, bz + 0.14, paleStone);
    builder.addBox(bx - 0.16, CIUTAT_Y + 0.68, bz - 0.16, bx + 0.16, CIUTAT_Y + 0.76, bz + 0.16, darkStone);
    addCircle(bx, bz, 0.18, CIUTAT_Y + 0.8, 'pole', true, false, CIUTAT_Y - 0.2);
  }

  // ---- 4. Carrer de Sant Josep i de Rosés streetscape: trees, lamps, bus post, cars, plaques ----
  for (let i = 0; i < ROSES_TREES.length; i++) {
    const [wx, wz] = ROSES_TREES[i];
    const tx = lx(wx), ty = rosesFloorX(wx);
    builder.addBox(tx - 0.52, ty - 0.08, wz - 0.52, tx + 0.52, ty + 0.04, wz + 0.52, earth, { cast: false });
    builder.addBox(tx - 0.62, ty - 0.08, wz - 0.62, tx + 0.62, ty + 0.08, wz - 0.5, paleStone);
    builder.addBox(tx - 0.62, ty - 0.08, wz + 0.5, tx + 0.62, ty + 0.08, wz + 0.62, paleStone);
    const tree = makePlaneTree(760 + i * 23);
    tree.group.position.set(tx, ty, wz);
    tree.group.rotation.y = (i * 0.9) % Math.PI;
    tree.group.scale.setScalar(0.84);
    root.add(tree.group);
    addCircle(tx, wz, tree.radius * 0.85, ty + 3.0, 'tree', true, true, ty - 0.3);
  }

  // Street lamps along the square, Carrer de Sant Josep i de Rosés and Carrer de Sant Felip i de Rosés
  for (const [wx, wz] of CIUTAT_LAMPS) {
    const x = lx(wx);
    const y = wx < SANT_FELIP.x1 ? santFelipFloorX(wx) : wz >= SANT_JOSEP_ROSES.z0 ? rosesFloorX(wx) : CIUTAT_Y;
    const lamp = makeLanternPost();
    lamp.group.traverse((o) => { const m = o as THREE.Mesh; if (m.material === lamp.glass) m.material = mats.lampGlass; });
    lamp.group.position.set(x, y, wz);
    root.add(lamp.group);
    addCircle(x, wz, lamp.radius, y + 9, 'lamp', true, true, y - 0.3);
    addCircle(x, wz, lamp.foot.r, y + lamp.foot.h, 'lampFoot', false, false, y - 0.3);
  }

  // Neighborhood bus stop post on Carrer de Sant Josep i de Rosés
  const busX = lx(ROSES_BUS_POST.x), busZ = ROSES_BUS_POST.z, busY = rosesFloorX(ROSES_BUS_POST.x);
  builder.addBox(busX - 0.05, busY, busZ - 0.05, busX + 0.05, busY + 2.8, busZ + 0.05, ironCol);
  builder.addBox(busX - 0.06, busY + 2.2, busZ - 0.36, busX + 0.06, busY + 2.72, busZ + 0.36, 0xe0a82e);
  addCircle(busX, busZ, 0.14, busY + 2.8, 'pole', true, true, busY - 0.2);

  // Slope-aligned parked cars along the north curb of Carrer de Sant Josep i de Rosés
  for (const c of ROSES_PARKED) {
    const cx = lx(c.x), cy = rosesFloorX(c.x);
    const car = makeCar('car', c.paint, false);
    car.position.set(cx, cy + 0.01, c.z);
    // ZYX applies world-Z slope pitch after Y=PI heading so all four tires sit flush on the hill.
    car.rotation.order = 'ZYX';
    car.rotation.y = Math.PI;
    if (c.x >= ROSES_ROAD.slopeX0) car.rotation.z = ROSES_SLOPE_RAD;
    root.add(car);
    addBox({ x0: cx - 2.05, x1: cx + 2.05, z0: c.z - 0.88, z1: c.z + 0.88, top: cy + 1.5, kind: 'car' });
  }

  // Terracotta planters flanking the old-town mouth of Carrer de Sant Felip i de Rosés
  for (const [wx, wz, col] of [[-21.2, 225.3, 0xe5487a], [-21.2, 231.7, 0xffb020], [-36.8, 225.3, 0xe5487a], [-36.8, 231.7, 0xffb020]] as const) {
    const px = lx(wx), py = santFelipFloorX(wx);
    const pot = makePlanterPot(col);
    pot.position.set(px, py, wz);
    root.add(pot);
    addCircle(px, wz, 0.34, py + 0.9, 'planter', true, false, py - 0.2);
  }

  // Single batched canvas atlas + mesh for all 6 plaques (stele, bus stop, and street plaques -> 1 draw call).
  const signs: { title: string; sub: string; bg: string; w: number; h: number; x: number; y: number; z: number; ry: number }[] = [
    { title: 'Pl. de la Ciutat Romana', sub: 'Baetulo · Dalt de la Vila', bg: '#5c4e3d', w: 0.84, h: 0.56, x: lx(CIUTAT_STELE.x) + 0.49, y: CIUTAT_Y + 1.02, z: CIUTAT_STELE.z, ry: Math.PI / 2 },
    { title: 'Bus · B2 / B29', sub: 'Sant Josep i de Rosés', bg: '#1e242c', w: 0.68, h: 0.44, x: busX + 0.068, y: busY + 2.46, z: busZ, ry: Math.PI / 2 },
    { title: 'Bus · B2 / B29', sub: 'Sant Josep i de Rosés', bg: '#1e242c', w: 0.68, h: 0.44, x: busX - 0.068, y: busY + 2.46, z: busZ, ry: -Math.PI / 2 },
    { title: 'C. de Sant Josep i de Rosés', sub: 'Dalt de la Vila', bg: '#224578', w: 1.55, h: 0.56, x: lx(36.8), y: 3.25, z: 237.42, ry: Math.PI },
    { title: 'C. de Sant Josep i de Rosés', sub: 'Pl. de la Ciutat Romana', bg: '#224578', w: 1.55, h: 0.56, x: lx(-4.0), y: CIUTAT_Y + 3.25, z: 237.42, ry: Math.PI },
    { title: 'C. de Sant Felip i de Rosés', sub: 'Pl. de la Ciutat Romana', bg: '#224578', w: 1.55, h: 0.56, x: lx(-37.2), y: TOP_Y + 3.25, z: 232.42, ry: Math.PI },
  ];
  const rowH = 128, atlasW = 512, atlasH = rowH * signs.length;
  const canvas = document.createElement('canvas');
  canvas.width = atlasW; canvas.height = atlasH;
  const g2 = canvas.getContext('2d')!;
  const pos: number[] = [], norm: number[] = [], uvs: number[] = [], idx: number[] = [];
  for (let i = 0; i < signs.length; i++) {
    const s = signs[i];
    const y0 = i * rowH;
    g2.fillStyle = s.bg;
    g2.fillRect(0, y0, atlasW, rowH);
    g2.strokeStyle = 'rgba(244,241,234,0.85)';
    g2.lineWidth = 5;
    g2.strokeRect(8, y0 + 8, atlasW - 16, rowH - 16);
    g2.fillStyle = '#f4f1ea';
    g2.textAlign = 'center';
    g2.textBaseline = 'middle';
    g2.font = '700 32px system-ui, sans-serif';
    g2.fillText(s.title, atlasW / 2, y0 + rowH * 0.38, atlasW - 32);
    g2.fillStyle = 'rgba(244,241,234,0.85)';
    g2.font = '500 22px system-ui, sans-serif';
    g2.fillText(s.sub, atlasW / 2, y0 + rowH * 0.72, atlasW - 32);

    const hw = s.w / 2, hh = s.h / 2;
    const c = Math.cos(s.ry), sn = Math.sin(s.ry);
    const nx = sn, nz = c;
    const vBase = pos.length / 3;
    const vTop = 1 - y0 / atlasH, vBot = 1 - (y0 + rowH) / atlasH;
    const corners: [number, number, number, number][] = [
      [-hw, -hh, 0, vBot], [hw, -hh, 1, vBot], [hw, hh, 1, vTop], [-hw, hh, 0, vTop],
    ];
    for (const [cx, cy, u, v] of corners) {
      pos.push(s.x + cx * c, s.y + cy, s.z - cx * sn);
      norm.push(nx, 0, nz);
      uvs.push(u, v);
    }
    idx.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const signGeo = new THREE.BufferGeometry();
  signGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  signGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  signGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  signGeo.setIndex(idx);
  const signMesh = new THREE.Mesh(signGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  signMesh.userData.baked = true;
  root.add(signMesh);
}

/*
  Past the port (farCoastGeom.ts): the roundabout on Carrer d'Eduard Maristany, the jetty with its two rows of
  low houses, the second basin and its yard, the cove, and the road bridge over the street and the railway,
  which comes down on the inland side to Carrer de la Indústria. One streamed district, in world coordinates.
*/
import * as THREE from 'three';
import { avenueAsphalt, joinRoads, roadLines } from './avenue';
import type { Pt } from './avenueGeom';
import { bakeSteps } from './bake';
import { makeMooredBoat } from './boats';
import { addPanes, type Pane } from './canalParts';
import { signSheet } from './civicKit';
import { layCoastRoad } from './coastStreet';
import { FAR_INDUSTRIA, BRIDGE_LINE, COAST_ROUND, FAR, FAR_LAMPS, FAR_QUAY, FAR_ZEBRA, GROYNE, JETTY, JETTY_LANE, JETTY_ROWS, JETTY_TREES, LINK, LOOP, LOOP_LINE, MARISTANY_Z, PIER2, PONTOON2, TOWER_HOUSE, YARD2, YARD2_HALL, beachY, bridgeY, farGround, landEdge } from './farCoastGeom';
import { V, dense, edgeRail, lay, layCurved, makePierLight, paint, placer, quayEdge, ribbon, rocks, type FarEnv } from './farKit';
import { makeShrub } from './foliage';
import { buildDistrictBlocksSteps, type DistrictData } from './layout';
import type { BoxCollider } from './level';
import { DirectBuilder } from './meshbuilder';
import { M, box, cyl, rod, makeBeachUmbrella, makeBench, makeBin, makeCafeSet, makePalm, makeTowel } from './models';
import { makeCoastalTree, makePlanterPot, makeTamarisk } from './props';
import { tunnelConcrete } from './seaRoad';
import { layRoads } from './streetRoads';
import { grassTextures, rng, signTexture } from './textures';
import { makeCar } from './vehicles';
import { freeTree, type District } from './world';
import { patchGround } from './wear';

/** Made-up names for who is on the jetty, from the street out: the lane between them reads them face to face. */
const NAMES: readonly [string, string, string][] = [
  ['Rem Boga-boga', 'Club de rem', '#1d5f86'], ['Cafè del Moll Tort', 'Cafès · Entrepans', '#8a5a2a'],
  ['Vent en Contra', 'Escola de vela', '#c8503a'], ['La Gavina Lladre', 'Peix fregit', '#d08a1e'],
  ['Motors Ofegats', 'Reparació', '#3a4a5a'], ['Xarxes i Nusos', 'Cordes · Xarxes', '#2f5a3a'],
  ['Gelats Mar Dolça', 'Gelateria', '#b8486e'], ['El Pop Despentinat', 'Arrossos · Tapes', '#6a4a8a'],
];
let turf: THREE.MeshStandardMaterial | undefined;
export const farTurf = () => { if (!turf) { const t = grassTextures(); turf = patchGround(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.95 }), 'grass'); turf.userData.noFade = true; } return turf; };

export function makeFarPortDistrict(env: FarEnv & { layout: DistrictData }): District {
  const Y = env.groundY, root = new THREE.Group(), L = env.layout;
  const d: District = {
    id: L.id, label: L.label, bounds: L.bounds, root,
    floor: (x, z, y) => (z > 4 ? (farGround(x, z, y, Y, env.waterY).kind === 'paving' ? farGround(x, z, y, Y, env.waterY).y : Y) : farGround(x, z, y, Y, env.waterY).y),
    surface: (x, z, y) => (z > 4 ? 'paving' : farGround(x, z, y, Y, env.waterY).kind),
    built: false, baked: false, state: 'standin',
    build, bake: () => bakeSteps(root, -20), unload: () => { freeTree(root); root.clear(); },
  };
  root.name = L.id;

  function* build(): Generator<void, void, void> {
    const { grid, mats, ground } = env, { addBox, addCircle, place, lamp } = placer(env, L.id, root);
    const builder = new DirectBuilder(-20), inst = env.newInstancer(), bed = env.waterY - 1.2, r = rng(4711);
    const pave = (x0: number, x1: number, z0: number, z1: number, y = 0.002) => root.add(ground(x0, x1, z0, z1, Y + y, mats.panot, mats.panotTile));

    // ---- Ground ----
    pave(FAR.x0, 680, FAR_QUAY, 4);
    root.add(ground(JETTY.x0, JETTY.x1, JETTY.z0, FAR_QUAY, Y + 0.002, mats.conc, mats.concTile), ground(YARD2.x0, YARD2.x1, YARD2.z0, FAR_QUAY, Y + 0.002, mats.conc, mats.concTile), ground(PIER2.x0, PIER2.x1, PIER2.z0, PIER2.z1, Y + 0.002, mats.conc, mats.concTile));
    pave(YARD2.x1, 682, landEdge(640), FAR_QUAY);
    root.add(ground(YARD2.x1, 682, -96, landEdge(640), 0, mats.sand, 6, 8, 30, (x, z) => beachY(x, z, Y, env.waterY)));
    // Carrer d'Eduard Maristany, open where the roundabout is and where the street comes up from the cove.
    const flat = (a: number, b: number): Pt[] => [[a, MARISTANY_Z], [b, MARISTANY_Z]], C = COAST_ROUND;
    layCoastRoad(root, Y, flat(FAR.x0, C.x - 7), { back: 3.7, bank: 0, stops: C.x - 9 });
    layCoastRoad(root, Y, flat(C.x + 7, LOOP.x1 - 4.4), { back: 3.7, bank: 0, stops: YARD2.x0 });
    layCoastRoad(root, Y, flat(LOOP.x1 + 4.4, 682), { back: 3.7, bank: 0, stops: 0 });
    root.add(ground(LOOP.x1 - 4.5, LOOP.x1 + 4.5, MARISTANY_Z - 2.3, MARISTANY_Z + 2.3, Y + 0.013, avenueAsphalt(), 6));
    yield;
    {
      // The roundabout: a ring of asphalt round an island with a palm in a bed of green.
      const ring = lay(root, new THREE.CircleGeometry(C.out, 48).rotateX(-Math.PI / 2).translate(C.x, Y + 0.0145, C.z), avenueAsphalt());
      const uv = ring.geometry.attributes.uv, p = ring.geometry.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6);
      ring.userData.baked = true;
      const circle: Pt[] = Array.from({ length: 49 }, (_, i): Pt => { const a = (i / 48) * Math.PI * 2; return [C.x + Math.cos(a) * C.out, C.z + Math.sin(a) * C.out]; });
      const stone = M(0xc9c0ae, 0.9), at = (y: number) => () => Y + y;
      // Its curb, but not over the street that runs into it.
      for (let i = 0; i < 48; i++) { const piece = circle.slice(i, i + 2); if (Math.abs((piece[0][1] + piece[1][1]) / 2 - C.z) < 2.4) continue; lay(root, ribbon(piece, 0, -0.16, at(0.1), at(0.1)), stone); lay(root, ribbon(piece, 0, 0, at(0.014), at(0.1)), stone); }
      place(cyl(C.island, C.island + 0.05, 0.2, stone, 36), C.x, Y + 0.1, C.z);
      const hump = new THREE.SphereGeometry(C.island * 1.55, 32, 10, 0, Math.PI * 2, 0, 0.68); hump.translate(0, -C.island * 1.55 * Math.cos(0.68), 0);
      place(new THREE.Mesh(hump, farTurf()), C.x, Y + 0.2, C.z).receiveShadow = true;
      place(makePalm(8101, 9.5).group, C.x, Y + 0.6, C.z);
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; place(makeShrub(8110 + k, 0.46), C.x + Math.cos(a) * 1.7, Y + 0.45, C.z + Math.sin(a) * 1.7); }
      addCircle(C.x, C.z, C.island, Y + 1.2, 'planter', true);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, l = lay(root, new THREE.PlaneGeometry(0.9, 0.1).rotateX(-Math.PI / 2).rotateY(-a + Math.PI / 2).translate(C.x + Math.cos(a) * 6.9, Y + 0.026, C.z + Math.sin(a) * 6.9), paint()); l.castShadow = false; }
    }
    yield;

    // ---- Quay walls and rails round both basins ----
    const wall = (x0: number, z0: number, x1: number, z1: number) => quayEdge(builder, x0, z0, x1, z1, Y, bed);
    wall(FAR.x0, FAR_QUAY, JETTY.x0, FAR_QUAY + 0.5); wall(JETTY.x1, FAR_QUAY, YARD2.x0, FAR_QUAY + 0.5);
    wall(JETTY.x0, JETTY.z0, JETTY.x0 + 0.5, FAR_QUAY); wall(JETTY.x1 - 0.5, JETTY.z0, JETTY.x1, FAR_QUAY); wall(JETTY.x0, JETTY.z0, JETTY.x1, JETTY.z0 + 0.5);
    wall(YARD2.x0, YARD2.z0, YARD2.x0 + 0.5, FAR_QUAY); wall(YARD2.x0, YARD2.z0, PIER2.x0, YARD2.z0 + 0.5);
    wall(PIER2.x0, PIER2.z0, PIER2.x0 + 0.5, PIER2.z1); wall(PIER2.x1 - 0.5, PIER2.z0, PIER2.x1, landEdge(640)); wall(PIER2.x0, PIER2.z0, PIER2.x1, PIER2.z0 + 0.5);
    const rail = (x0: number, z0: number, x1: number, z1: number) => edgeRail(builder, addBox, x0, z0, x1, z1, Y);
    const q = FAR_QUAY + 0.2;
    rail(FAR.x0, q, JETTY.x0, q); rail(JETTY.x1, q, YARD2.x0, q);
    rail(JETTY.x0 + 0.2, JETTY.z0 + 0.2, JETTY.x0 + 0.2, q); rail(JETTY.x1 - 0.2, JETTY.z0 + 0.2, JETTY.x1 - 0.2, q); rail(JETTY.x0 + 0.2, JETTY.z0 + 0.2, JETTY.x1 - 0.2, JETTY.z0 + 0.2);
    rail(YARD2.x0 + 0.2, YARD2.z0 + 0.2, YARD2.x0 + 0.2, q); rail(YARD2.x0 + 0.2, YARD2.z0 + 0.2, PONTOON2.x0, YARD2.z0 + 0.2); rail(PONTOON2.x1, YARD2.z0 + 0.2, PIER2.x0, YARD2.z0 + 0.2);
    rail(PIER2.x0 + 0.2, PIER2.z0 + 0.2, PIER2.x0 + 0.2, YARD2.z0); rail(PIER2.x0 + 0.2, PIER2.z0 + 0.2, PIER2.x1 - 0.2, PIER2.z0 + 0.2);
    // Toward the open sea the pier has a wall, and rocks outside it.
    builder.addBox(PIER2.x1 - 0.55, Y, PIER2.z0 + 0.2, PIER2.x1, Y + 1.15, landEdge(640) + 1, 0xcfc8ba); addBox({ x0: PIER2.x1 - 0.6, x1: PIER2.x1 + 0.1, z0: PIER2.z0, z1: landEdge(640) + 1, top: Y + 1.9, kind: 'wall' });
    const sand = (x: number, z: number) => beachY(x, z, Y, env.waterY);
    const stone = (x: number, z: number, rr: number, top: number) => { if (z > -84) addCircle(x, z, rr, top, 'rock', true); };
    rocks(inst, [[PIER2.x1 + 1.3, landEdge(640) - 2], [PIER2.x1 + 1.3, PIER2.z0 - 1]], 2, env.waterY, stone, sand);
    rocks(inst, [[PIER2.x1 + 1, PIER2.z0 - 1.6], [PIER2.x0 - 1.4, PIER2.z0 - 1.6], [PIER2.x0 - 1.6, PIER2.z0 + 6]], 1, env.waterY);
    rocks(inst, [[JETTY.x1 + 1.2, JETTY.z0 - 1.4], [JETTY.x0 - 1.2, JETTY.z0 - 1.4]], 1, env.waterY);
    place(makePierLight(0xc8322a), PIER2.x0 + 1.7, Y, PIER2.z0 + 1.9); addCircle(PIER2.x0 + 1.7, PIER2.z0 + 1.9, 0.7, Y + 4.4, 'post', true);
    yield;

    // ---- The jetty: two rows of low houses, a lane of trees between them, and a square at its end ----
    const panes: Pane[] = [], bodies = [0xf1ece0, 0xe7d3b0, 0xf1ece0, 0xc9dbe0, 0xe9e2d3, 0xf1ece0, 0xe3b9a0, 0xf1ece0];
    const signs = signSheet(NAMES.map(([a, b, c]) => signTexture(a, b, c, { bg: '#f6f2e8', aspect: 6.5 })), 0.6);
    for (const [k, h] of JETTY_ROWS.entries()) {
      const f = h.face > 0 ? h.x1 : h.x0, back = h.face > 0 ? h.x0 : h.x1, H = 3.7, bar = new THREE.Color(NAMES[k][2]).getHex(), ry = h.face > 0 ? Math.PI / 2 : -Math.PI / 2;
      builder.addBox(h.x0, Y, h.z0, h.x1, Y + H, h.z1, bodies[k]);
      builder.addBox(h.x0 - 0.03, Y, h.z0 - 0.03, h.x1 + 0.03, Y + 0.35, h.z1 + 0.03, 0xb1aa9d);
      builder.addBox(h.x0 - 0.12, Y + H, h.z0 - 0.12, h.x1 + 0.12, Y + H + 0.22, h.z1 + 0.12, 0xf4f0e6);
      // A roof walk with a rail on every other one, a flat roof with its machines on the rest.
      if (k % 4 < 2) for (const y of [0.5, 0.95]) { builder.addBox(h.x0 + 0.1, Y + H + 0.2 + y, h.z0 + 0.1, h.x1 - 0.1, Y + H + 0.24 + y, h.z0 + 0.14, 0x9aa3a8); builder.addBox(h.x0 + 0.1, Y + H + 0.2 + y, h.z1 - 0.14, h.x1 - 0.1, Y + H + 0.24 + y, h.z1 - 0.1, 0x9aa3a8); builder.addBox(f - h.face * 0.12 - 0.02, Y + H + 0.2 + y, h.z0 + 0.1, f - h.face * 0.12 + 0.02, Y + H + 0.24 + y, h.z1 - 0.1, 0x9aa3a8); }
      else { builder.addBox(h.x0 + 1, Y + H + 0.2, h.z0 + 2, h.x0 + 2.4, Y + H + 1.1, h.z0 + 3.6, 0xb9bdbd); builder.addBox(h.x0 + 1.2, Y + H + 0.2, h.z1 - 3.4, h.x0 + 2.2, Y + H + 0.8, h.z1 - 2.4, 0xb9bdbd); }
      const bay = (h.z1 - h.z0 - 0.6) / 4;
      for (let i = 0; i < 4; i++) {
        const z = h.z0 + 0.3 + bay * (i + 0.5), door = i === (k % 3) + 1, foot = door ? 0.06 : 0.6;
        panes.push({ x: f + h.face * 0.05, y: Y + (foot + 2.55) / 2, z, ry, w: bay - 0.5, h: 2.55 - foot, lit: true });
        for (const e of [-1, 1]) builder.addBox(f - 0.05, Y + foot, z + e * (bay / 2 - 0.2) - 0.05, f + h.face * 0.1 + 0.05, Y + 2.62, z + e * (bay / 2 - 0.2) + 0.05, bar);
        panes.push({ x: back - h.face * 0.05, y: Y + 1.9, z, ry: -ry, w: 1.2, h: 1.1, lit: i % 2 === 0 });
      }
      const s = signs(k, 4.6, 4.6 / 6.5); place(s, f + h.face * 0.06, Y + 3.12, (h.z0 + h.z1) / 2, ry);
      // An awning over the front, striped in the house's color.
      if (k % 2) for (let i = 0; i < 12; i++) builder.addBox(Math.min(f, f + h.face * 1.15), Y + 2.62 - 0.02, h.z0 + 0.5 + i * 0.97, Math.max(f, f + h.face * 1.15), Y + 2.68, h.z0 + 0.5 + i * 0.97 + 0.97, i % 2 ? 0xf4f0e6 : bar);
      for (const [z, e] of [[h.z0, -1], [h.z1, 1]] as const) { const t = Math.PI * (e < 0 ? 1 : 0), cx = (h.x0 + h.x1) / 2; panes.push({ x: cx, y: Y + 1.95, z: z + e * 0.05, ry: t, w: 1.7, h: 1.5, lit: k % 3 !== 0 }); builder.addBox(cx - 1.1, Y + 1.02, Math.min(z, z + e * 0.14), cx + 1.1, Y + 1.12, Math.max(z, z + e * 0.14), 0xf4f0e6); builder.addBox(cx - 1.05, Y + 2.76, Math.min(z, z + e * 0.1), cx + 1.05, Y + 2.94, Math.max(z, z + e * 0.1), bar); }
      addBox({ x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1, top: Y + H, kind: 'building' });
      if (k % 2 === 0) yield;
    }
    for (const [i, z] of JETTY_TREES.entries()) {
      const t = makeTamarisk(8200 + i), x = JETTY_LANE + (i % 2 ? 0.9 : -0.9);
      builder.addBox(x - 0.6, Y + 0.004, z - 0.6, x + 0.6, Y + 0.02, z + 0.6, 0x7c6248, { cast: false });
      place(t.group, x, Y, z, i * 1.7); addCircle(x, z, t.radius, Y + 4, 'tree', true, true);
      if (i % 3 === 2) yield;
    }
    // Outside the café and the fried fish: tables on the quay behind them, over the water.
    for (const [x, z, c] of [[570.7, -24, 0x8a5a2a], [570.7, -29, 0x8a5a2a], [570.7, -38.6, 0xd08a1e], [570.7, -43.6, 0xd08a1e], [559, -80.4, 0x6a4a8a], [567, -80.4, 0x6a4a8a]] as const) { place(makeCafeSet(c), x, Y, z, r() * 3); addCircle(x, z, 0.95, Y + 0.85, 'table'); }
    for (const [x, z, ry] of [[JETTY_LANE, -82.6, 0], [556, -81, Math.PI / 2], [570, -81, -Math.PI / 2]] as const) { place(makeBench(), x, Y, z, ry); addCircle(x, z, 0.75, Y + 0.5, 'bench'); }
    place(makeBin(), 561.4, Y, -78, 0); addCircle(561.4, -78, 0.3, Y + 0.9, 'bin', true);
    // Boats tied up along both sides of it, and in the second basin.
    const boats: [number, number, number, number, 'sail' | 'fisher'][] = [
      [549.2, -20, 0, 0x284c75, 'sail'], [549.2, -27, 0, 0xc8322a, 'sail'], [549.2, -36, 0, 0x2f8fa8, 'fisher'], [549.2, -45, 0, 0xd8dbdc, 'sail'], [549.2, -55, 0, 0x5f7a5a, 'sail'], [549.2, -66, 0, 0x284c75, 'sail'],
      [577, -19, Math.PI, 0xd8dbdc, 'sail'], [577, -26, Math.PI, 0xc8322a, 'fisher'], [577, -33, Math.PI, 0x284c75, 'sail'], [577, -47, Math.PI, 0x2f8fa8, 'sail'], [577, -56, Math.PI, 0x5f7a5a, 'sail'], [577, -65, Math.PI, 0xc8322a, 'sail'],
      [599.4, -46, 0, 0x2f8fa8, 'sail'], [599.4, -54, 0, 0xd8dbdc, 'fisher'], [599.4, -62, 0, 0x284c75, 'sail'], [610, -48, Math.PI, 0xc8322a, 'sail'], [610, -57, Math.PI, 0x5f7a5a, 'sail'], [610, -66, Math.PI, 0x284c75, 'fisher'],
    ];
    for (const [i, [x, z, ry, c, kind]] of boats.entries()) { place(makeMooredBoat(c, kind), x, env.waterY, z, ry); if (i % 3 === 2) yield; }

    // ---- The yard: a gray hall with solar panels, boats laid up, and the lift that carries them ----
    {
      const H = YARD2_HALL, gray = 0xc4c8c8;
      builder.addBox(H.x0, Y, H.z0, H.x1, Y + H.h, H.z1, gray);
      for (let x = H.x0 + 0.6; x < H.x1; x += 0.6) builder.addBox(x - 0.03, Y + 0.3, H.z0 - 0.04, x + 0.03, Y + H.h - 0.2, H.z1 + 0.04, 0xb1b6b6, { cast: false });
      builder.addBox(H.x0 - 0.15, Y + H.h, H.z0 - 0.15, H.x1 + 0.15, Y + H.h + 0.3, H.z1 + 0.15, 0x8d9494);
      // Panels in rows, tipped toward the sun.
      for (let i = 0; i < 8; i++) for (const z of [H.z0 + 2.4, H.z0 + 5.6, H.z0 + 8.8]) { const p = place(box(2.7, 0.06, 1.8, M(0x1c2f52, 0.25, 0.4)), H.x0 + 2.2 + i * 3.1, Y + H.h + 0.75, z); p.rotation.x = -0.35; }
      // Doors toward the water, one of them open on the dark inside.
      for (const [i, x] of [H.x0 + 5, H.x0 + 13, H.x0 + 21].entries()) { builder.addBox(x - 3, Y, H.z0 - 0.1, x + 3, Y + 5.4, H.z0 + 0.02, i === 1 ? 0x22282c : 0x4a7f98); for (let y = 0.6; y < 5.4 && i !== 1; y += 0.6) builder.addBox(x - 3, Y + y, H.z0 - 0.13, x + 3, Y + y + 0.05, H.z0 - 0.08, 0x3a6a80, { cast: false }); }
      for (let i = 0; i < 6; i++) panes.push({ x: H.x0 + 2.4 + i * 4.2, y: Y + 5.5, z: H.z1 + 0.06, ry: 0, w: 2.4, h: 1.1, lit: i % 3 === 0 });
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.1), new THREE.MeshStandardMaterial({ map: signTexture('Mestres d’Aixa Fuita', 'Varador · Avarada', '#2c5f7c', { bg: '#eef0ee', aspect: 7 / 1.1 }), roughness: 0.7 }));
      place(sg, (H.x0 + H.x1) / 2, Y + 3.6, H.z1 + 0.07);
      addBox({ x0: H.x0, x1: H.x1, z0: H.z0, z1: H.z1, top: Y + H.h, kind: 'building' });
      const wood = M(0x8a6844, 0.9);
      for (const [x, z, ry, c, kind] of [[596, -31.4, 0, 0x284c75, 'sail'], [605.6, -31.8, 0.06, 0xc8322a, 'sail'], [615, -31.2, -0.05, 0x2f8fa8, 'fisher'], [613, -36.6, 0, 0x5f7a5a, 'sail']] as const) {
        place(makeMooredBoat(c, kind), x, Y + 0.78, z, ry + Math.PI / 2); // along the yard, as its cradle stands
        for (const s of [-1.35, 0.95]) { place(box(0.2, 0.42, 1.5, wood), x + s, Y + 0.21, z); for (const e of [-1, 1]) place(box(0.12, 0.85, 0.12, wood), x + s, Y + 0.42, z + e * 0.72); }
        addBox({ x0: x - (kind === 'sail' ? 3.7 : 3.1), x1: x + (kind === 'sail' ? 2.6 : 2.9), z0: z - 1.1, z1: z + 1.1, top: Y + 2.4, kind: 'boat' });
      }
      // The lift: a blue frame on wheels astride a boat in its slings, high enough to walk under.
      const blue = M(0x2466a8, 0.5, 0.2), X = 592.4, Z = -20.5, wx = 1.9, wz = 3.4;
      for (const ex of [-1, 1]) { for (const ez of [-1, 1]) { place(box(0.34, 5.2, 0.34, blue), X + ex * wx, Y + 3.2, Z + ez * wz); const w = place(cyl(0.5, 0.5, 0.34, M(0x1c1e20, 0.9), 16), X + ex * wx, Y + 0.5, Z + ez * wz); w.rotation.z = Math.PI / 2; addCircle(X + ex * wx, Z + ez * wz, 0.45, Y + 5.6, 'pole', true, true); } place(box(0.36, 0.42, wz * 2 + 0.6, blue), X + ex * wx, Y + 5.8, Z); }
      place(box(wx * 2 + 0.3, 0.42, 0.36, blue), X, Y + 5.8, Z + wz);
      const up = place(makeMooredBoat(0xd8dbdc, 'fisher'), X, Y + 2.6, Z); up.userData.hung = true;
      for (const ez of [-1.4, 1.2]) for (const ex of [-1, 1]) root.add(rod(V(X + ex * wx, Y + 5.7, Z + ez), V(X + ex * 0.9, Y + 2.9, Z + ez), 0.035, M(0xd8a52a, 0.8), 5));
    }
    yield;
    {
      // The pontoon in the second basin, down a gangway.
      const P = PONTOON2, low = env.waterY + 1.1, g = box(P.x1 - P.x0 - 0.3, 0.1, 6.2, mats.deck);
      place(g, (P.x0 + P.x1) / 2, (Y + low) / 2 - 0.05, P.z1 - 3).rotation.x = -Math.atan2(Y - low, 6);
      root.add(ground(P.x0, P.x1, P.z0, P.z1 - 5.9, low + 0.01, mats.deck, 3));
      builder.addBox(P.x0, env.waterY - 0.1, P.z0, P.x1, low - 0.01, P.z1 - 6, 0x3b4048);
      for (const [a, b, c, e] of [[P.x0 - 0.18, P.x0 + 0.05, P.z0, P.z1], [P.x1 - 0.05, P.x1 + 0.18, P.z0, P.z1], [P.x0, P.x1, P.z0 - 0.18, P.z0 + 0.05]]) addBox({ x0: a, x1: b, z0: c, z1: e, top: Y + 1.8, kind: 'rail', minY: env.waterY - 1 });
      for (let z = P.z0 + 2; z < P.z1 - 7; z += 6) for (const x of [P.x0 + 0.18, P.x1 - 0.18]) builder.addBox(x - 0.06, low, z - 0.14, x + 0.06, low + 0.14, z + 0.14, 0xf2c230);
    }

    // ---- The white house with the tower, in the loop of the bridge's street ----
    layCurved(root, Y, LOOP_LINE, LINK.road, 1.7, mats.panot);
    {
      const T = TOWER_HOUSE, white = 0xf4f1ea, w = T.wing, H = T.h;
      const wings: [number, number, number, number][] = [[T.x0, T.z1 - w, T.x1, T.z1], [T.x0, T.z0, T.x0 + w, T.z1 - w], [T.x1 - w, T.z0 + 9, T.x1, T.z1 - w]];
      for (const [x0, z0, x1, z1] of wings) {
        builder.addBox(x0, Y, z0, x1, Y + H, z1, white); builder.addBox(x0 - 0.05, Y, z0 - 0.05, x1 + 0.05, Y + 0.4, z1 + 0.05, 0xb9b2a4);
        for (const [a, b, c, e] of [[x0, z0, x1, z0 + 0.25], [x0, z1 - 0.25, x1, z1], [x0, z0, x0 + 0.25, z1], [x1 - 0.25, z0, x1, z1]]) builder.addBox(a, Y + H, b, c, Y + H + 0.8, e, white);
        builder.addBox(x0 - 0.08, Y + 3.6, z0 - 0.08, x1 + 0.08, Y + 3.75, z1 + 0.08, 0x3d73a8);
        addBox({ x0, x1, z0, z1, top: Y + H, kind: 'building' });
      }
      const row = (n: number, at: (t: number) => [number, number], ry: number) => { for (let i = 0; i < n; i++) { const [x, z] = at((i + 0.5) / n); for (const y of [1.75, 5.3]) panes.push({ x, y: Y + y, z, ry, w: 1.5, h: y < 2 ? 2.4 : 1.9, lit: (i + (y < 2 ? 0 : 1)) % 2 === 0 }); } };
      row(8, (t) => [T.x0 + t * (T.x1 - T.x0), T.z1 + 0.05], 0); row(3, (t) => [T.x0 + w + t * (T.x1 - T.x0 - 2 * w), T.z1 - w - 0.05], Math.PI);
      row(7, (t) => [T.x0 - 0.05, T.z0 + t * (T.z1 - T.z0)], -Math.PI / 2); row(5, (t) => [T.x1 + 0.05, T.z0 + 9 + t * (T.z1 - T.z0 - 9)], Math.PI / 2);
      row(4, (t) => [T.x0 + w + 0.05, T.z0 + t * (T.z1 - w - T.z0)], Math.PI / 2); row(3, (t) => [T.x1 - w - 0.05, T.z0 + 9 + t * (T.z1 - w - T.z0 - 9)], -Math.PI / 2);
      const U = T.tower, h = U.half;
      builder.addBox(U.x - h, Y + H, U.z - h, U.x + h, Y + U.h, U.z + h, white);
      for (const y of [H + 1, U.h - 2.6]) builder.addBox(U.x - h - 0.08, Y + y, U.z - h - 0.08, U.x + h + 0.08, Y + y + 0.18, U.z + h + 0.08, 0x3d73a8);
      builder.addBox(U.x - h - 0.35, Y + U.h, U.z - h - 0.35, U.x + h + 0.35, Y + U.h + 0.3, U.z + h + 0.35, 0xe6e1d4);
      builder.addBox(U.x - 1.3, Y + U.h + 0.3, U.z - 1.3, U.x + 1.3, Y + U.h + 1.9, U.z + 1.3, white);
      root.add(rod(V(U.x, Y + U.h + 1.9, U.z), V(U.x, Y + U.h + 6, U.z), 0.05, M(0xd8dbdc, 0.4, 0.5), 6));
      for (const [dx, dz, ry] of [[0, -h - 0.05, Math.PI], [0, h + 0.05, 0], [-h - 0.05, 0, -Math.PI / 2], [h + 0.05, 0, Math.PI / 2]] as const) { panes.push({ x: U.x + dx, y: Y + 10.8, z: U.z + dz, ry, w: 1, h: 1.8, lit: true }); panes.push({ x: U.x + dx, y: Y + 13.6, z: U.z + dz, ry, w: 3.4, h: 1, lit: true }); }
      // Its court, open toward the sea: grass and pines behind a low white wall.
      root.add(ground(T.x0 + w, T.x1 - w, T.z0, T.z1 - w, Y + 0.02, farTurf(), 3), ground(T.x1 - w, T.x1, T.z0, T.z0 + 9, Y + 0.02, farTurf(), 3));
      builder.addBox(T.x0 + w, Y, T.z0, T.x1, Y + 0.9, T.z0 + 0.3, white); builder.addBox(T.x1 - 0.3, Y, T.z0, T.x1, Y + 0.9, T.z0 + 9, white);
      addBox({ x0: T.x0 + w, x1: T.x1, z0: T.z0, z1: T.z0 + 9, top: Y + 1.7, kind: 'wall' });
      for (const [i, [x, z]] of ([[651.4, -39], [656, -33], [661.6, -38.6]] as const).entries()) place(makeCoastalTree(8300 + i).group, x, Y, z, i * 2);
    }
    yield;

    // ---- The bridge: deck, pavements, walls and what holds it up ----
    {
      const line = dense(BRIDGE_LINE, 1.1), at: number[] = [0];
      for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
      const total = at[at.length - 1], full = LINK.half, h = (i: number, up = 0) => Y + bridgeY(at[i] * (at[at.length - 1] / total)) + up, conc = tunnelConcrete(), curb = M(0xc9c0ae, 0.9), pale = M(0xe9e5da, 0.85);
      lay(root, ribbon(line, LINK.road, -LINK.road, (i) => h(i, 0.014), (i) => h(i, 0.014)), avenueAsphalt()).userData.baked = true;
      for (let i = 2; i + 3 < line.length; i += 5) lay(root, ribbon(line.slice(i, i + 3), 0.06, -0.06, (k) => h(i + k, 0.03), (k) => h(i + k, 0.03)), paint());
      const span = line.map(([, z], i) => at[i] < 70 && z > LINK.open0 && z < LINK.open1), i0 = span.indexOf(true), i1 = span.lastIndexOf(true);
      for (const s of [-1, 1]) {
        // A face (from the road outward) at offsets a, b: turned the right way on either side.
        const f = (a: number, b: number, ya: (i: number) => number, yb: (i: number) => number, m: THREE.Material, from = 0, to = line.length, cast = false) => { const l = line.slice(from, to), A = (i: number) => ya(i + from), B = (i: number) => yb(i + from); return lay(root, s > 0 ? ribbon(l, b, a, B, A, true, 3) : ribbon(l, -a, -b, A, B, true, 3), m, cast); };
        const R = LINK.road;
        f(R, R, (i) => h(i, 0.014), (i) => h(i, 0.12), curb); f(R, R + 0.16, (i) => h(i, 0.12), (i) => h(i, 0.12), curb); f(R + 0.16, full - 0.3, (i) => h(i, 0.12), (i) => h(i, 0.12), mats.panot);
        // The wall: inside, top and outside, which goes down to the ground, or to the slab's edge where it is open.
        const top = (i: number) => h(i, Math.min(1.05, 0.25 + bridgeY(at[i]) * 1.2)), foot = (i: number) => (i >= i0 && i <= i1 ? h(i, -1.0) : Math.min(h(i, -0.05), Y - 0.4));
        f(full - 0.3, full - 0.3, (i) => h(i, 0.12), top, pale, 0, undefined, true); f(full - 0.3, full, top, top, pale); f(full, full, top, (i) => h(i, -0.05), pale, 0, undefined, true);
        f(full, full, (i) => h(i, -0.05), foot, conc, 0, i0 + 1, true); f(full, full, (i) => h(i, -0.05), foot, conc, i0, i1 + 1); f(full, full, (i) => h(i, -0.05), (i) => Math.min(h(i, -0.05), Y - 0.4), conc, i1, undefined, true);
        // What a walker cannot go through: along the straight part long boxes, round the bend small ones.
        let k = 0;
        while (k < line.length - 1) {
          const straight = line[k][0] === LINK.x && at[k] < 60, e = Math.min(line.length - 1, k + (straight ? 3 : 1)), [ax, az] = line[k], [bx, bz] = line[e], l = Math.hypot(bx - ax, bz - az), ox = (-(bz - az) / l) * s * (full - 0.12), oz = ((bx - ax) / l) * s * (full - 0.12), y1 = Math.max(h(k), h(e)), open = k >= i0 - 1 && e <= i1 + 1;
          if (bridgeY(at[e]) > 0.12) addBox({ x0: Math.min(ax, bx) + ox - 0.16, x1: Math.max(ax, bx) + ox + 0.16, z0: Math.min(az, bz) + oz - 0.16, z1: Math.max(az, bz) + oz + 0.16, top: y1 + 1.7, kind: 'rail', ...(open ? { minY: Math.min(h(k), h(e)) - 1.0 } : {}) });
          k = e;
        }
      }
      // Its underside, the two faces the span rests on, and three columns between the street and the strip for the tram.
      lay(root, ribbon(line.slice(i0, i1 + 1), full, -full, (i) => h(i + i0, -1.0), (i) => h(i + i0, -1.0), false), conc, true);
      for (const [z, hy, k] of [[LINK.open0, h(i0), -1], [LINK.open1, h(i1), 1]] as const) { place(box(full * 2, hy - Y - 0.6, 0.4, conc), LINK.x, (hy + Y - 1.4) / 2, z + k * 0.2); addBox({ x0: LINK.x - full, x1: LINK.x + full, z0: z + (k < 0 ? -0.5 : 0), z1: z + (k < 0 ? 0 : 0.5), top: hy - 1.6, kind: 'wall' }); }
      const zc = -2.95;
      for (const e of [-1, 0, 1]) { place(cyl(0.38, 0.38, 6, conc, 18), LINK.x + e * 3.2, Y + 2.8, zc).castShadow = true; addCircle(LINK.x + e * 3.2, zc, 0.42, Y + 5, 'pillar', true, true); }
      place(box(full * 2 - 0.6, 0.55, 0.9, conc), LINK.x, Y + bridgeY(43) - 1.22, zc);
      // Grass in the bend, up against it.
      root.add(ground(636, 672, 14.3, 39.2, Y - 0.005, farTurf(), 3));
      for (const [i, [x, z]] of ([[646, 33.5], [654, 34], [660, 33], [669, 17.6]] as const).entries()) place(makeCoastalTree(8330 + i).group, x, Y, z, i * 1.3);
    }
    yield;

    // ---- Along the street by the cove, and the beach ----
    for (const x of [651, 668]) { place(makeBench(), x, Y, -56.6, Math.PI); addBox({ x0: x - 0.9, x1: x + 0.9, z0: -57.1, z1: -56.1, top: Y + 0.5, kind: 'bench', face: [0, -1] }); }
    for (const [i, x] of [643, 657, 674].entries()) { const p = makePalm(8350 + i, 7.5 + i); place(p.group, x, Y, -57, i); addCircle(x, -57, p.radius, Y + 6, 'tree', true, true); }
    for (const [i, [x, z, a, b]] of ([[638, -66, 0xe5487a, 0xf4f1ea], [651, -68, 0x2f8fa8, 0xf4f1ea], [666, -65.4, 0xf2c230, 0x3d73c7]] as const).entries()) {
      const y = beachY(x, z, Y, env.waterY); place(makeBeachUmbrella(a, b), x, y, z, i); addCircle(x, z, 0.12, y + 2.2, 'pole', true, true);
      const t = place(makeTowel([0x1fc9b7, 0xe5487a, 0xf2c230][i]), x + 1.5, beachY(x, z - 0.4, Y, env.waterY) + 0.03, z - 0.4, 0.2 + i); t.rotation.order = 'YXZ';
    }
    // Rocks close the cove off on the far side.
    {
      const G = GROYNE, x = (G.x0 + G.x1) / 2;
      rocks(inst, [[x + 1.6, G.z1], [x + 1.6, G.z0]], 3, env.waterY, stone, sand); rocks(inst, [[x + 0.2, G.z1 + 1], [x + 0.2, G.z0 + 1]], 1, env.waterY + 0.7, stone, sand);
    }
    for (const [x, z] of FAR_LAMPS) if (x < 680) lamp(x, z, Y, z < -20 ? -Math.PI / 2 : z > -12 ? -Math.PI / 2 : 0);
    for (const [i, x] of [550, 568, 591, 603, 615, 643, 655].entries()) { const t = makeTamarisk(8400 + i); place(t.group, x, Y, -10.4, i); addCircle(x, -10.4, t.radius, Y + 4, 'tree', true, true); builder.addBox(x - 0.6, Y + 0.004, -11, x + 0.6, Y + 0.02, -9.8, 0x7c6248, { cast: false }); if (i % 3 === 2) yield; }
    const z = roadLines(Y + 0.027); for (let k = -2.3; k <= 2.31; k += 0.92) z.line(0.46, 2.2, LOOP.x1 + k, FAR_ZEBRA); z.lay(root);

    // ---- Carrer de la Indústria: its road, and the houses and sheds along it ----
    const I = FAR_INDUSTRIA;
    pave(FAR.x0, 680, I.z0, I.z1); pave(FAR.x0, 626.6, 14, 23.8); pave(625.4, 636, 14.3, 39.2, -0.02); pave(672, 680, 14, 39.2, -0.02);
    yield* layRoads(root, { groundY: Y, ground, addBox }, { x0: FAR.x0, x1: I.x1, z0: 39, z1: 50 });
    const solid: BoxCollider[] = [];
    const blocks = buildDistrictBlocksSteps(L, { groundY: Y, builder, wallMat: mats.wall, inst, boxes: solid, litWindowMat: mats.litWindow, darkWindowMat: mats.darkWindow, ironMat: mats.iron, r });
    while (!blocks.next().done) yield;
    for (const b of solid) grid.addBox(b);
    for (const [i, x] of [558, 580, 600, 618].entries()) { place(makeCar('car', i * 5 + 2, false), x, Y + 0.012, I.z1 - 1.0 + 0.1, i % 2 ? Math.PI : 0); }
    for (const [i, x] of [554, 566, 588, 608, 625].entries()) { place(makePlanterPot([0xe5487a, 0xf2c230, 0xf4f1ea][i % 3]), x, Y, I.z0 + 0.8); addCircle(x, I.z0 + 0.8, 0.4, Y + 0.9, 'planter', true); }

    addPanes(inst, panes, 0, 0, 0, mats.litWindow, mats.darkWindow);
    const flush = builder.flushSteps(root);
    while (!flush.next().done) yield;
    inst.build(() => root);
    joinRoads(root);
  }
  return d;
}

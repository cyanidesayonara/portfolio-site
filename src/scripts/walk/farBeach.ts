/*
  Between the cove and the power station (farCoastGeom.ts): four blocks of flats round courts with pools, the
  streets between them, a promenade, a strip of park and the beach; then a stand of eucalyptus and an empty lot.
  One streamed district, in world coordinates; the houses themselves are in data/seafront.json.
*/
import * as THREE from 'three';
import { joinRoads } from './avenue';
import { bakeSteps } from './bake';
import { sauloMat } from './civicKit';
import { layCoastRoad } from './coastStreet';
import { COURTS, COURT_BAR, COURT_WING, FAR_BOWL, FAR_DRINK, FAR_LAMPS, FAR_QUAY, GUM_STRIP, GUM_TREES, LOT, MARISTANY_Z, PARK_TREES, PROMENADE, beachY, farGround, landEdge } from './farCoastGeom';
import { V, placer, type FarEnv } from './farKit';
import { farTurf } from './farPort';
import { grassTufts, makeShrub } from './foliage';
import { buildDistrictBlocksSteps, type DistrictData } from './layout';
import type { BoxCollider } from './level';
import { DirectBuilder } from './meshbuilder';
import { M, box, cyl, rod, makeBeachUmbrella, makeBench, makeBin, makeFountain, makeHeras, makePalm, makePlaneTree, makeTowel, makeWaterBowl } from './models';
import { makeTamarisk } from './props';
import { rng } from './textures';
import { freeTree, type District } from './world';
import { makeEucalyptus } from './eucalyptus';

export function makeFarBeachDistrict(env: FarEnv & { layout: DistrictData }): District {
  const Y = env.groundY, root = new THREE.Group(), L = env.layout;
  const d: District = {
    id: L.id, label: L.label, bounds: L.bounds, root,
    floor: (x, z, y) => farGround(x, z, y, Y, env.waterY).y,
    surface: (x, z, y) => farGround(x, z, y, Y, env.waterY).kind,
    built: false, baked: false, state: 'standin',
    build, bake: () => bakeSteps(root, -30), unload: () => { freeTree(root); root.clear(); },
  };
  root.name = L.id;

  function* build(): Generator<void, void, void> {
    const { grid, mats, ground } = env, { addBox, addCircle, place, lamp } = placer(env, L.id, root), X0 = L.bounds.x0, X1 = L.bounds.x1;
    const builder = new DirectBuilder(-30), inst = env.newInstancer(), r = rng(5011), P = PROMENADE;
    const pave = (x0: number, x1: number, z0: number, z1: number) => root.add(ground(x0, x1, z0, z1, Y + 0.002, mats.panot, mats.panotTile));

    // ---- Ground: paving by the street and between the blocks, the promenade, grass by the beach, and the beach ----
    pave(X0, X1, FAR_QUAY, 4);
    pave(X0, GUM_STRIP.x0, P.z1, FAR_QUAY); pave(GUM_STRIP.x0, X1, P.z1, LOT.z0); pave(GUM_STRIP.x0, X1, GUM_STRIP.z1, FAR_QUAY + 1.01);
    root.add(ground(X0, X1, P.z0, P.z1, Y + 0.004, mats.conc, mats.concTile));
    root.add(ground(X0, X1, -112, -62, 0, mats.sand, 6, 24, 40, (x, z) => (z > landEdge(x) - 0.01 ? Y - 0.02 : beachY(x, z, Y, env.waterY))));
    root.add(ground(X0, 807, -62.9, P.z0, Y + 0.006, farTurf(), 3), ground(807, X1, -62.9, P.z0, Y + 0.003, mats.sand, 6));
    root.add(ground(GUM_STRIP.x0, GUM_STRIP.x1, GUM_STRIP.z0, GUM_STRIP.z1, Y + 0.012, sauloMat(), 6), ground(LOT.x0, LOT.x1, LOT.z0, LOT.z1, Y + 0.008, mats.sand, 6));
    layCoastRoad(root, Y, [[X0, MARISTANY_Z], [X1, MARISTANY_Z]], { back: 3.7, bank: 0, stops: 0 });
    yield;
    // A path of earth winds through the grass, with its curb along the promenade.
    builder.addBox(X0, Y, P.z0 - 0.12, 807, Y + 0.09, P.z0, 0xc9c0ae);
    for (let i = 0; i < 25; i++) { const x = 684 + i * 5, z = -59 - Math.sin(i * 0.7) * 1.7, x2 = x + 5, z2 = -59 - Math.sin((i + 1) * 0.7) * 1.7, l = Math.hypot(x2 - x, z2 - z), p = new THREE.Mesh(new THREE.PlaneGeometry(l + 0.5, 1.5).rotateX(-Math.PI / 2).rotateY(-Math.atan2(z2 - z, x2 - x)), sauloMat()); p.receiveShadow = true; place(p, (x + x2) / 2, Y + 0.014 + (i % 2) * 0.002, (z + z2) / 2); }
    root.add(...[grassTufts(5020, [[684, 806, -62.6, P.z0 - 0.4]], () => Y, 0.35)].flat() as THREE.Object3D[]);
    yield;

    // ---- The blocks of flats, and their courts ----
    const solid: BoxCollider[] = [];
    const blocks = buildDistrictBlocksSteps(L, { groundY: Y, builder, wallMat: mats.wall, inst, boxes: solid, litWindowMat: mats.litWindow, darkWindowMat: mats.darkWindow, ironMat: mats.iron, r });
    while (!blocks.next().done) yield;
    for (const b of solid) grid.addBox(b);
    for (const [i, c] of COURTS.entries()) {
      const x0 = c.x0 + COURT_WING, x1 = c.x1 - COURT_WING, z0 = c.z0, z1 = c.z1 - COURT_BAR, mid = (x0 + x1) / 2;
      root.add(ground(x0, x1, z0 + 0.3, z1, Y + 0.02, farTurf(), 3));
      // The pool, its stone edge and two sunshades, behind a railing one can look through.
      const pz0 = z0 + 5.5, pz1 = z0 + 15, w = 1.9;
      builder.addBox(mid - w - 0.7, Y, pz0 - 0.7, mid + w + 0.7, Y + 0.1, pz1 + 0.7, 0xe7e0d0);
      const water = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, pz1 - pz0).rotateX(-Math.PI / 2), M(0x3fb6cf, 0.08)); place(water, mid, Y + 0.115, (pz0 + pz1) / 2);
      place(makeBeachUmbrella(0xf4f1ea, i % 2 ? 0x2f8fa8 : 0xd9b77a), x0 + 0.9, Y + 0.02, pz1 + 2.2, i);
      place(makePalm(5030 + i, 6.5).group, x1 - 1.1, Y, z1 - 2.4, i * 2);
      builder.addBox(x0, Y, z0, x1, Y + 0.5, z0 + 0.25, 0xe9e4d8);
      for (let x = x0 + 0.1; x < x1; x += 0.16) builder.addBox(x - 0.012, Y + 0.5, z0 + 0.11, x + 0.012, Y + 1.7, z0 + 0.14, 0x3a4046, { cast: false });
      builder.addBox(x0, Y + 1.66, z0 + 0.09, x1, Y + 1.72, z0 + 0.16, 0x3a4046);
      addBox({ x0, x1, z0, z1: z0 + 0.3, top: Y + 2.4, kind: 'fence' });
      for (let k = 0; k < 4; k++) place(makeShrub(5040 + i * 4 + k, 0.5), x0 + 1 + k * 1.9, Y, z0 + 0.95);
      yield;
    }

    // ---- Trees: planes along the street, palms on the promenade, tamarisks in the park, eucalyptus on their strip ----
    for (let i = 0; i < 9; i++) { const x = 687.5 + i * 11.8; if (GUM_TREES.some(([gx]) => Math.abs(gx - x) < 1)) continue; const t = makePlaneTree(5060 + i); place(t.group, x, Y, -10.5, i * 1.3); addCircle(x, -10.5, t.radius, Y + 5, 'tree', true, true); if (i % 3 === 2) yield; }
    for (let i = 0; i < 12; i++) { const x = 686 + i * 11.6, p = makePalm(5080 + i, 7 + (i % 3)); place(p.group, x, Y, -47.4, i); addCircle(x, -47.4, p.radius, Y + 6, 'tree', true, true); if (i % 3 === 2) yield; }
    for (const [i, [x, z]] of PARK_TREES.entries()) { const t = makeTamarisk(5100 + i); place(t.group, x, Y, z, i * 2.1); addCircle(x, z, t.radius, Y + 4, 'tree', true, true); if (i % 4 === 3) yield; }
    for (const [i, [x, z]] of GUM_TREES.entries()) { const t = makeEucalyptus(5140 + i); place(t.group, x, Y, z, i * 1.9); addCircle(x, z, t.radius, Y + 7, 'tree', true, true); if (i % 3 === 2) yield; }
    for (const [i, x] of [694, 708, 723, 741, 756, 772, 792, 815].entries()) { place(makeBench(), x, Y, P.z0 + 0.55, Math.PI); addBox({ x0: x - 0.9, x1: x + 0.9, z0: P.z0 + 0.1, z1: P.z0 + 1, top: Y + 0.5, kind: 'bench', face: [0, -1] }); if (i % 3 === 1) { place(makeBin(), x + 1.6, Y, P.z0 + 0.5); addCircle(x + 1.6, P.z0 + 0.5, 0.3, Y + 0.9, 'bin', true); } }
    place(makeFountain(), FAR_DRINK.x, Y, FAR_DRINK.z); addCircle(FAR_DRINK.x, FAR_DRINK.z, 0.25, Y + 1.1, 'fountain', true);
    place(makeWaterBowl(), FAR_BOWL.x, Y, FAR_BOWL.z);
    for (const [x, z] of FAR_LAMPS) if (x >= X0 && x < X1) lamp(x, z, Y, -Math.PI / 2);
    yield;

    // ---- On the sand: a net, umbrellas and towels ----
    { const y = beachY(742, -72, Y, env.waterY), rope = M(0xf4f1ea, 0.9), post = M(0xd8dbdc, 0.4, 0.5);
      for (const z of [-68, -76]) { place(cyl(0.05, 0.05, 2.6, post, 8), 742, y + 1.3, z); addCircle(742, z, 0.1, y + 2.4, 'pole', true, true); }
      for (const h of [1.5, 1.72, 1.94, 2.16, 2.38]) root.add(rod(V(742, y + h, -68), V(742, y + h, -76), 0.012, rope, 4));
      for (let k = 0; k <= 20; k++) root.add(rod(V(742, y + 1.5, -68 - k * 0.4), V(742, y + 2.38, -68 - k * 0.4), 0.008, rope, 3)); }
    for (const [i, [x, z]] of ([[696, -70], [711, -73], [725, -69.5], [757, -71.5], [770, -74], [789, -72]] as const).entries()) {
      const y = beachY(x, z, Y, env.waterY); place(makeBeachUmbrella([0xe5487a, 0xffb020, 0x3d73c7, 0x1fc9b7, 0xf26c22, 0x8bcb3c][i], 0xf4f1ea), x, y, z, i); addCircle(x, z, 0.12, y + 2.2, 'pole', true, true);
      place(makeTowel([0x3d73c7, 0xe5487a, 0x1fc9b7, 0xf2c230, 0xf4f1ea, 0xd8432f][i]), x + 1.4, beachY(x + 1.4, z, Y, env.waterY) + 0.03, z, 0.3 * i);
    }

    // ---- The empty lot: a fence along the street, weeds, heaps of rubble and a pile of old pipes ----
    for (let x = LOT.x0 + 1.75; x < LOT.x1 - 1; x += 3.5) place(makeHeras(3.5), x, Y, LOT.z1);
    addBox({ x0: LOT.x0, x1: LOT.x1, z0: LOT.z1 - 0.1, z1: LOT.z1 + 0.1, top: Y + 3, kind: 'fence' });
    root.add(...[grassTufts(5170, [[LOT.x0 + 0.5, LOT.x1 - 0.5, LOT.z0 + 0.5, LOT.z1 - 0.5]], () => Y, 0.5)].flat() as THREE.Object3D[]);
    for (const [x, z, s] of [[804, -20, 1.5], [818, -34, 2.1], [822, -17, 1.2]] as const) { for (let k = 0; k < 9; k++) { const a = r() * 6.3, q = r() * s, b = box(0.4 + r() * 0.5, 0.3 + r() * 0.4, 0.4 + r() * 0.5, M([0xb8b0a2, 0xa49c90, 0xb0664a][k % 3], 0.95)); place(b, x + Math.cos(a) * q, Y + 0.12 + (s - q) * 0.35, z + Math.sin(a) * q).rotation.set(r(), r() * 3, r()); } addCircle(x, z, s * 0.9, Y + s * 0.6, 'mound', true); }
    for (let k = 0; k < 6; k++) { const row = k < 3 ? 0 : k < 5 ? 1 : 2, i = row ? (row === 1 ? k - 3 : 0) : k; const p = place(cyl(0.45, 0.45, 5, M(0x9a948a, 0.9), 18), 807 + (i + row * 0.5) * 0.92, Y + 0.45 + row * 0.78, -31); p.rotation.x = Math.PI / 2; }
    addBox({ x0: 806.5, x1: 809.4, z0: -33.5, z1: -28.5, top: Y + 2.2, kind: 'crates' });

    const flush = builder.flushSteps(root);
    while (!flush.next().done) yield;
    inst.build(() => root);
    joinRoads(root);
  }
  return d;
}

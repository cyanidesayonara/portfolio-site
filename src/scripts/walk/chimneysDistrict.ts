/*
  The grounds of Les Tres Xemeneies (xemeneiesGeom.ts): the paving round the hall and the towers, what is left in
  the hall, the old pipes in the towers' slots, the switchyard behind them, the fence with its gates, and the
  beach in front. The shell itself (xemeneies.ts) always stands, for it is seen from all over town.
*/
import * as THREE from 'three';
import { joinRoads } from './avenue';
import { bakeSteps } from './bake';
import { layCoastRoad } from './coastStreet';
import { FAR_LAMPS, FAR_QUAY, MARISTANY_Z, beachY, farGround } from './farCoastGeom';
import { V, placer, rocks, type FarEnv } from './farKit';
import { grassTufts } from './foliage';
import { DirectBuilder } from './meshbuilder';
import { M, box, cyl, rod, makeBench, makeHeras } from './models';
import { xemConcrete, xemPlain } from './xemeneies';
import { XEM_BAY, XEM_BAYS, XEM_BODY, XEM_HALL, XEM_PASS, XEM_SITE, XEM_TOWERS, xemSolids } from './xemeneiesGeom';
import { freeTree, type District } from './world';

export const XEM_ID = 'xemeneies';
/** The gate toward the street, and the ones the promenade comes in and goes on by. */
export const XEM_GATE = { x0: 879, x1: 887 } as const;

export function makeChimneysDistrict(env: FarEnv): District {
  const Y = env.groundY, root = new THREE.Group(), S = XEM_SITE;
  const d: District = {
    id: XEM_ID, label: 'Les Tres Xemeneies', bounds: { x0: S.x0, x1: S.x1, z0: -106, z1: 4 }, root,
    floor: (x, z, y) => farGround(x, z, y, Y, env.waterY).y,
    surface: (x, z, y) => farGround(x, z, y, Y, env.waterY).kind,
    built: false, baked: false, state: 'standin',
    build, bake: () => bakeSteps(root, -40), unload: () => { freeTree(root); root.clear(); },
  };
  root.name = XEM_ID;

  function* build(): Generator<void, void, void> {
    const { mats, ground } = env, { addBox, addCircle, place, lamp } = placer(env, XEM_ID, root), builder = new DirectBuilder(-40), inst = env.newInstancer();
    const H = XEM_HALL, B = XEM_BODY;
    for (const b of xemSolids()) addBox({ ...b, top: Y + b.top, kind: 'building' });

    // ---- Ground ----
    root.add(ground(S.x0, S.x1, FAR_QUAY, 4, Y + 0.002, mats.panot, mats.panotTile));
    root.add(ground(S.x0, S.x1, -70, FAR_QUAY, Y + 0.003, mats.conc, mats.concTile));
    root.add(ground(S.x0, S.x1, S.z0, -70, Y + 0.001, mats.sand, 6));
    root.add(ground(S.x0, S.x1, -114, S.z0, 0, mats.sand, 6, 12, 30, (x, z) => beachY(x, z, Y, env.waterY)));
    layCoastRoad(root, Y, [[S.x0, MARISTANY_Z], [S.x1, MARISTANY_Z]], { back: 3.7, bank: 0, stops: 0 });
    // The slabs of the forecourt, by the joints between them.
    const joint = 0x8d877c;
    for (let x = S.x0 + 6; x < S.x1; x += 9.4) builder.addBox(x - 0.03, Y, -70, x + 0.03, Y + 0.008, -47.6, joint, { cast: false });
    for (const z of [-69.9, -46]) builder.addBox(S.x0, Y, z - 0.03, S.x1, Y + 0.008, z + 0.03, joint, { cast: false });
    root.add(...[grassTufts(6001, [[S.x0 + 1, S.x1 - 1, -83, -71], [S.x0 + 1, 840, -44, -12], [926, S.x1 - 1, -44, -12]], () => Y, 0.32)].flat() as THREE.Object3D[]);
    yield;

    // ---- In the hall: posts along both walls, the crane's rails and the crane, and the plinths the turbines stood on ----
    {
      const conc = xemConcrete(0x9c978e, 'inside'), steel = M(0x6d4a36, 0.85, 0.25), yellow = M(0xb98f2e, 0.75, 0.15);
      root.add(ground(H.x0 + 0.1, H.x1 - 0.1, H.z0 + 0.1, H.z1 - 0.1, Y + 0.012, mats.conc, mats.concTile));
      for (let i = 0; i <= XEM_BAYS * 2; i++) {
        const x = Math.min(H.x1 - 1.4, Math.max(H.x0 + 1.4, H.x0 + (i * XEM_BAY) / 2));
        for (const [z, s] of [[H.z0 + H.wall, 1], [H.z1 - H.wall, -1]] as const) {
          place(box(0.8, H.h, 0.9, conc), x, Y + H.h / 2, z + s * 0.45);
          addBox({ x0: x - 0.4, x1: x + 0.4, z0: Math.min(z, z + s * 0.9), z1: Math.max(z, z + s * 0.9), top: Y + H.h, kind: 'pillar' });
        }
        // The beam across, under the roof.
        place(box(0.6, 1, H.z1 - H.z0 - 2, conc), x, Y + H.h - 0.55, (H.z0 + H.z1) / 2);
        if (i % 4 === 3) yield;
      }
      for (const z of [H.z0 + H.wall + 1.1, H.z1 - H.wall - 1.1]) place(box(H.x1 - H.x0 - 2, 0.5, 0.35, steel), (H.x0 + H.x1) / 2, Y + 9.8, z);
      const cx = 909, zz = (H.z0 + H.z1) / 2, wide = H.z1 - H.z0 - 4;
      for (const e of [-1, 1]) place(box(0.45, 1.05, wide, yellow), cx + e * 1.1, Y + 10.6, zz);
      place(box(2.9, 0.8, 2.2, steel), cx, Y + 11.4, zz + 2.4);
      root.add(rod(V(cx, Y + 11, zz + 2.4), V(cx, Y + 7.2, zz + 2.4), 0.05, M(0x24272b, 0.6, 0.5), 6)); place(box(0.5, 0.7, 0.4, yellow), cx, Y + 6.9, zz + 2.4);
      for (const x of [852, 883, 914]) {
        const w = 5, q = 2.4, z = zz + 0.6;
        place(box(w * 2, 1.15, q * 2, conc), x, Y + 0.57, z); place(box(w * 2 - 2.4, 0.5, 1.3, xemPlain(0x4e4a44)), x, Y + 1.2, z);
        for (const e of [-1, 1]) for (const f of [-1, 1]) { const b = place(cyl(0.09, 0.09, 0.6, steel, 8), x + e * (w - 0.6), Y + 1.4, z + f * (q - 0.5)); b.castShadow = true; }
        addBox({ x0: x - w, x1: x + w, z0: z - q, z1: z + q, top: Y + 1.2, kind: 'plinth' });
      }
    }
    yield;

    // ---- Pipes in each tower's closed slot, seen through the open one, and up between the towers and the hall ----
    {
      const rust = M(0x8a5638, 0.8, 0.3), gray = M(0x7d8184, 0.6, 0.4);
      for (const [i, x] of XEM_TOWERS.entries()) {
        for (const [k, r] of [0.42, 0.3, 0.42].entries()) place(cyl(r, r, XEM_PASS.h, k === 1 ? gray : rust, 14), x - 4 + k * 4, Y + XEM_PASS.h / 2, XEM_PASS.z0 - r + 0.62);
        for (const e of [-1, 1]) { const px = x + e * 3.6, p = place(cyl(0.55, 0.55, 5.6, gray, 16), px, Y + 9.6, (H.z1 + B.z - B.d) / 2 + 0.6); p.rotation.x = Math.PI / 2; place(cyl(0.66, 0.66, 0.24, rust, 16), px, Y + 9.6, H.z1 + 0.62).rotation.x = Math.PI / 2; }
        // A steel landing on two legs at a door on the land side, with no stair up to it.
        const sx = x + 5.2, sz = B.z + B.d - 0.2;
        place(box(1.4, 0.1, 3.4, rust), sx, Y + 4.4, sz); for (const f of [-1, 1]) place(cyl(0.06, 0.06, 4.4, rust, 6), sx + 0.6 * f, Y + 2.2, sz + 1.6);
        for (const f of [-1, 1]) addCircle(sx + 0.6 * f, sz + 1.6, 0.08, Y + 4.4, 'post', true, false);
        if (i === 1) yield;
      }
    }

    // ---- The switchyard: steel portals, wires and transformers, behind a fence of their own ----
    {
      const steel = M(0x9aa3a8, 0.5, 0.6), porcelain = M(0x6a3a28, 0.35), box0 = M(0x76807c, 0.7, 0.2), yz = [-19.4, -14.6] as const, x0 = 853, x1 = 877;
      for (const z of yz) for (let x = x0; x <= x1; x += 8) for (const e of [-0.35, 0.35]) root.add(rod(V(x + e, Y, z), V(x, Y + 7.6, z), 0.06, steel, 5));
      for (const z of yz) {
        for (const y of [7.1, 7.6]) root.add(rod(V(x0, Y + y, z), V(x1, Y + y, z), 0.05, steel, 5));
        for (let x = x0; x < x1; x += 1.6) root.add(rod(V(x, Y + (Math.round((x - x0) / 1.6) % 2 ? 7.1 : 7.6), z), V(x + 1.6, Y + (Math.round((x - x0) / 1.6) % 2 ? 7.6 : 7.1), z), 0.025, steel, 4));
      }
      for (let x = x0 + 2; x < x1; x += 4) {
        for (const [k, z] of yz.entries()) for (let j = 0; j < 4; j++) place(cyl(0.12, 0.12, 0.08, porcelain, 8), x, Y + 6.95 - j * 0.16, z + (k ? -0.15 : 0.15));
        root.add(rod(V(x, Y + 6.35, yz[0] + 0.15), V(x, Y + 5.9, -17), 0.018, steel, 4), rod(V(x, Y + 5.9, -17), V(x, Y + 6.35, yz[1] - 0.15), 0.018, steel, 4));
      }
      for (const x of [857, 865, 873]) { place(box(2.6, 1.9, 1.6, box0), x, Y + 1.15, -17); for (let i = 0; i < 7; i++) place(box(0.1, 1.5, 0.5, box0), x - 1.1 + i * 0.36, Y + 1.1, -15.95); for (let j = -1; j <= 1; j++) place(cyl(0.09, 0.13, 0.8, porcelain, 8), x + j * 0.7, Y + 2.5, -17); }
      // Its gravel, and mesh all round.
      root.add(ground(850.6, 878.2, -20.6, -13.2, Y + 0.012, env.mats.sand, 4));
      for (let x = 852.3; x < 878; x += 3.45) for (const z of [-20.6, -13.2]) place(makeHeras(3.45), x, Y, z);
      for (const x of [850.6, 878.2]) for (const z of [-18.75, -15.05]) place(makeHeras(3.7), x, Y, z, Math.PI / 2);
      addBox({ x0: 850.5, x1: 878.3, z0: -20.7, z1: -13.1, top: Y + 3, kind: 'fence' });
    }
    yield;

    // ---- The wall and fence along the street, open at the gate; the fence at the far end, where the walk ends ----
    {
      const Z = S.z1 - 0.3, wall = xemConcrete(0xb4aea2, 'fence');
      for (const [a, b] of [[S.x0, XEM_GATE.x0], [XEM_GATE.x1, S.x1]]) { place(box(b - a, 1.5, 0.3, wall), (a + b) / 2, Y + 0.75, Z).castShadow = true; for (let x = a + 1; x < b; x += 2.4) builder.addBox(x - 0.03, Y + 1.5, Z - 0.03, x + 0.03, Y + 2.5, Z + 0.03, 0x4c5358); for (const y of [1.8, 2.45]) builder.addBox(a, Y + y, Z - 0.02, b, Y + y + 0.04, Z + 0.02, 0x4c5358); addBox({ x0: a, x1: b, z0: Z - 0.2, z1: Z + 0.2, top: Y + 3, kind: 'wall' }); }
      for (const [x, e] of [[XEM_GATE.x0, 1], [XEM_GATE.x1, -1]] as const) { place(box(0.7, 3, 0.7, wall), x, Y + 1.5, Z).castShadow = true; addBox({ x0: x - 0.35, x1: x + 0.35, z0: Z - 0.35, z1: Z + 0.35, top: Y + 3, kind: 'pillar' });
        // Its leaves stand open into the yard.
        const lx = x + e * 0.5; for (let i = 0; i < 12; i++) builder.addBox(lx - 0.02, Y + 0.12, Z - 0.6 - i * 0.28, lx + 0.02, Y + 2.4, Z - 0.56 - i * 0.28, 0x3a5a4a); for (const y of [0.14, 1.2, 2.34]) builder.addBox(lx - 0.03, Y + y, Z - 3.8, lx + 0.03, Y + y + 0.07, Z - 0.5, 0x3a5a4a); addBox({ x0: lx - 0.1, x1: lx + 0.1, z0: Z - 3.8, z1: Z - 0.4, top: Y + 3, kind: 'fence' }); }
      place(box(0.3, 1.5, -46.4 * -1 + S.z1 - 0.4, wall), S.x0 + 0.3, Y + 0.75, (-45.6 + Z) / 2).scale.z = (Z + 45.6) / (46.4 + S.z1 - 0.4); addBox({ x0: S.x0 + 0.1, x1: S.x0 + 0.5, z0: -45.6, z1: Z, top: Y + 3, kind: 'wall' });
      for (let z = -100; z < 3; z += 3.5) place(makeHeras(3.5), S.x1 - 0.25, z < S.z0 ? beachY(930, z, Y, env.waterY) : Y, z, Math.PI / 2);
    }
    // Concrete blocks and benches in the forecourt, and rocks at the edge of the sand by the far fence.
    for (const [i, x] of [844, 858, 872.4, 893.6, 908, 922].entries()) { if (i % 2) { place(box(1.6, 0.9, 0.9, xemConcrete(0xb4aea2, 'fence')), x, Y + 0.45, -74 - (i % 3)).castShadow = true; addBox({ x0: x - 0.8, x1: x + 0.8, z0: -74.5 - (i % 3), z1: -73.5 - (i % 3), top: Y + 0.9, kind: 'crates' }); } else { place(makeBench(), x, Y, -75.5, Math.PI); addBox({ x0: x - 0.9, x1: x + 0.9, z0: -76, z1: -75, top: Y + 0.5, kind: 'bench', face: [0, -1] }); } }
    rocks(inst, [[S.x1 - 2.2, -86], [S.x1 - 2.2, -104]], 2, env.waterY, (x, z, r, top) => addCircle(x, z, r, top, 'rock', true), (x, z) => beachY(x, z, Y, env.waterY));
    for (const [x, z] of FAR_LAMPS) if (x >= S.x0) lamp(x, z, Y, -Math.PI / 2);
    for (const x of [856, 910, 932]) lamp(x, -9.4, Y, -Math.PI / 2);

    const flush = builder.flushSteps(root);
    while (!flush.next().done) yield;
    inst.build(() => root);
    joinRoads(root);
  }
  return d;
}

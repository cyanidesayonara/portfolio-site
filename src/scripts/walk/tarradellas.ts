/*
  Between the avenue and the Palau (district ids `tarradellas` and `ponentdalt`): Avinguda del Marquès de
  Mont-roig with its roundabout, zebras and tram stop, Plaça del President Tarradellas and its pine grove, the
  flats, garden and pipicà across Carrer de Pau Claris, Avinguda d'Alfons XIII, and the last stretch of Carrer
  de Ponent. Houses and paving come from the layout data (blocksDistrict.ts). Shapes: tarradellasGeom.ts.
*/
import * as THREE from 'three';
import { avenueAsphalt, layAvenue, layStreet } from './avenue';
import { ALFONS, ARM_LINES, AVENUE_WIDTH, AVENUE_X0, CROSSING, CROSSINGS, FLARES, ROAD, ROUNDABOUT, streetWorld } from './avenueGeom';
import { bakeSteps } from './bake';
import { makeBlocksDistrict, type BlocksEnv } from './blocksDistrict';
import { addBikeHoops, addPaths, addPergola, addPlanter, addTreeCurb, addWaySign, evenShadows, put } from './civicKit';
import { AVENUE_DZ, RONDA_DX } from './marinaOffset';
import type { DirectBuilder } from './meshbuilder';
import { M, box, cyl, makeFountain, makeHeras, makeWaterBowl, shadowed } from './models';
import { makeStonePine } from './pineTree';
import { makeFingerpost } from './props';
import { buildRoundabout } from './roundabout';
import { streetKit, type StreetKit } from './streetKit';
import { layRoads } from './streetRoads';
import { layC31, slab, beside } from './c31';
import { layC31End } from './c31Side';
import { SIDE } from './c31Geom';
import {
  PONENT_DALT, PONENT_DALT_LAMPS, PONENT_DALT_TREES, TAR, TAR_BEDS, TAR_BENCHES, TAR_BOWL, TAR_FINGERPOST, TAR_FOUNTAIN, TAR_HOOPS, TAR_LAMPS, TAR_PADS, TAR_PEN_BENCH, TAR_PERGOLA,
  TAR_PICNIC, TAR_PINES, TAR_PIPICA, TAR_PLANES, TAR_PLANTERS, TAR_SEAT_PINE, TAR_SEAT_R, TAR_SIGN, TAR_STREET_TREES, TAR_STRIPS, TAR_STRIP_TREES, TAR_TABLE, inTarPipica,
} from './tarradellasGeom';
import { signTexture } from './textures';
import { buildTramStop, layTramway } from './tramStop';
import { TRAM_STRIP } from './tramGeom';
import { AVENUE_BACK_MOUTHS } from './townRoadsGeom';
import type { District } from './world';

/** Where the paving meets what lies toward Sant Adrià (townEdges.ts). */
const EDGE_X = 560;

export interface TarradellasEnv extends BlocksEnv {
  lampGlass: THREE.MeshStandardMaterial;
  sand: THREE.Material;
  conc: THREE.Material;
  concTile: number;
}

/** The sixth pipicà: sand in a green fence, open at its gate. */
function buildPen(g: THREE.Object3D, builder: DirectBuilder, env: TarradellasEnv, k: StreetKit) {
  const Y = env.groundY, P = TAR_PIPICA, green = 0x2f6b4f, top = Y + 1.3;
  const fence = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0; s <= len; s += 0.28) {
      const x = x0 + ((x1 - x0) * s) / len, z = z0 + ((z1 - z0) * s) / len;
      builder.addBox(x - 0.015, Y, z - 0.015, x + 0.015, Y + 1.2, z + 0.015, green, { cast: false });
    }
    builder.addBox(x0 - 0.03, top - 0.08, z0 - 0.03, x1 + 0.03, top - 0.02, z1 + 0.03, green);
    k.addBox({ x0: x0 - 0.1, x1: x1 + 0.1, z0: z0 - 0.1, z1: z1 + 0.1, top, kind: 'fence' });
  };
  fence(P.x0, P.z0, P.x1, P.z0);
  fence(P.x0, P.z1, P.x1, P.z1);
  fence(P.x0, P.z0, P.x0, P.z1);
  fence(P.x1, P.z0, P.x1, P.gateZ0);
  fence(P.x1, P.gateZ1, P.x1, P.z1);
  for (const z of [P.gateZ0, P.gateZ1]) builder.addBox(P.x1 - 0.08, Y, z - 0.08, P.x1 + 0.08, Y + 1.6, z + 0.08, green);
  const sign = new THREE.MeshStandardMaterial({ map: signTexture('Pipicà', 'Off-leash area', '#8bcb3c', { aspect: 2.2 / 0.7 }), roughness: 0.7 });
  put(g, new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 2.2), sign), P.x1 + 0.1, 1.75, P.gateZ0 - 1.5);
  put(g, makeWaterBowl(), TAR_BOWL.x, 0, TAR_BOWL.z);
  k.bench(g, TAR_PEN_BENCH.x + 0.4, TAR_PEN_BENCH.z, -Math.PI / 2);
}

/** The pine groves on both sides of Carrer de Pau Claris: pines, a ring seat, tables, a pergola, planters and a fountain. */
function* buildGroves(g: THREE.Group, env: TarradellasEnv, k: StreetKit) {
  const Y = env.groundY, conc = M(0xc4beb2, 0.9), timber = M(0xa97b4c, 0.8), leg = M(0x4b4640, 0.7), stone = M(0xd8d1c2, 0.86), earth = M(0x7c6248, 0.96);
  for (const [i, [x, z, h]] of TAR_PINES.entries()) {
    const pine = makeStonePine(1120 + i * 31, h);
    put(g, pine.group, x, 0, z, (i * 1.37) % Math.PI);
    if (i === TAR_SEAT_PINE) {
      const r = TAR_SEAT_R;
      put(g, cyl(r, r + 0.05, 0.42, stone, 20), x, 0.21, z);
      put(g, cyl(r - 0.46, r - 0.46, 0.45, earth, 16), x, 0.225, z);
      put(g, cyl(r + 0.04, r + 0.04, 0.06, timber, 20), x, 0.45, z);
      put(g, cyl(r - 0.42, r - 0.42, 0.065, earth, 16), x, 0.452, z);
      k.addCircle(x, z, r + 0.05, Y + 0.5, 'bench', true, false);
    } else {
      addTreeCurb(g, x, z, 0.85);
      k.addCircle(x, z, pine.radius, Y + 6.5, 'tree', true, true);
    }
    yield;
  }
  {
    const [x, z] = TAR_TABLE;
    put(g, cyl(0.18, 0.24, 0.72, conc, 12), x, 0.36, z);
    put(g, cyl(0.68, 0.68, 0.08, stone, 18), x, 0.74, z);
    put(g, box(0.46, 0.012, 0.46, M(0x4b4640, 0.85)), x, 0.785, z);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      put(g, cyl(0.2, 0.22, 0.42, conc, 10), x + dx * 0.94, 0.21, z + dz * 0.94);
      put(g, cyl(0.22, 0.22, 0.05, timber, 10), x + dx * 0.94, 0.44, z + dz * 0.94);
    }
    k.addCircle(x, z, 1.18, Y + 0.82, 'table', false, false);
  }
  put(g, makeFountain(), TAR_FOUNTAIN[0], 0, TAR_FOUNTAIN[1], Math.PI / 2);
  k.addCircle(TAR_FOUNTAIN[0], TAR_FOUNTAIN[1], 0.26, Y + 1.1, 'fountain', true, false);
  addPergola(g, TAR_PERGOLA, k, 3.0);
  for (const [x, z] of TAR_PICNIC) {
    put(g, box(2.0, 0.08, 0.86, timber), x, 0.74, z);
    for (const dz of [-0.66, 0.66]) put(g, box(2.0, 0.06, 0.28, timber), x, 0.44, z + dz);
    for (const dx of [-0.72, 0.72]) put(g, box(0.1, 0.72, 1.44, leg), x + dx, 0.36, z);
    k.addBox({ x0: x - 1.05, x1: x + 1.05, z0: z - 0.85, z1: z + 0.85, top: Y + 0.8, kind: 'table' });
  }
  TAR_BEDS.forEach(([x, z], i) => addPlanter(g, x, z, 3.4, 1.1, k, true, 41 + i * 5, i % 2 ? 'leaves' : 'cypress'));
  TAR_PLANTERS.forEach(([x, z], i) => addPlanter(g, x, z, 4.2, 1.2, k, false, 21 + i * 2, i % 2 ? 'cypress' : 'leaves'));
  for (const [x, z, n] of TAR_HOOPS) addBikeHoops(g, x, z, n, k);
}

export function makeTarradellasDistricts(env: TarradellasEnv, ponent: BlocksEnv['layout']): District[] {
  const { grid, groundY: Y, ground, mats } = env;

  const square = makeBlocksDistrict({
    ...env,
    surface: (x, z) => (inTarPipica(x, z) ? 'sand' : 'paving'),
    *extra(root, builder) {
      const k = streetKit(grid, Y, env.lampGlass, env.layout.id);
      // ---- The avenue, in its own frame ----
      for (const [x0, x1, z0, z1] of [[TAR.x0, EDGE_X, TAR.z0, ROAD.z0 + AVENUE_DZ], [TAR.x0, EDGE_X, ROAD.z1 + AVENUE_DZ, 239], [TAR.x1, EDGE_X, 239, TAR.z1]] as const) root.add(ground(x0, x1, z0, z1, Y + 0.002, mats.panot, mats.panotTile));
      const av = new THREE.Group();
      av.position.set(RONDA_DX, 0, AVENUE_DZ);
      root.add(av);
      const at = {
        groundY: Y,
        addBox: (b: Parameters<StreetKit['addBox']>[0]) => k.addBox({ ...b, x0: b.x0 + RONDA_DX, x1: b.x1 + RONDA_DX, z0: b.z0 + AVENUE_DZ, z1: b.z1 + AVENUE_DZ }),
        addCircle: (x: number, z: number, ...rest: [number, number, string, boolean, boolean]) => k.addCircle(x + RONDA_DX, z + AVENUE_DZ, ...rest),
      };
      const mouth = FLARES[1], end = EDGE_X - RONDA_DX, gap = (c: { x0: number; x1: number }) => [c.x0 - 1.4, c.x1 + 1.4] as const;
      layAvenue(av, ground, Y, ROAD.x0, end, ROAD.z, [gap(CROSSING), gap(CROSSINGS[1]), [ROUNDABOUT.x - ROUNDABOUT.r - 1, ROUNDABOUT.x + ROUNDABOUT.r + 1]],
        [[mouth.x - mouth.half - 0.2, mouth.x + mouth.half + 0.2]], TRAM_STRIP.x0, AVENUE_BACK_MOUTHS.map(([a, b]) => [a - RONDA_DX, b - RONDA_DX] as const));
      // The tram's line down the middle toward Barcelona, and its last stop.
      const tram = { Y, root: av, dx: 0, dz: 0, ground, pave: env.conc, tile: env.concTile };
      layTramway(tram, TRAM_STRIP.x0, end);
      buildTramStop(tram, at, env.lampGlass);
      yield;
      // Carrer de Pau Claris as far as the park, and Carrer d'Antoni Bori down to Rambla del Gorg.
      layStreet(root, Y, streetWorld(ARM_LINES.magica), (x, z) => z < TAR.z1 + 0.6 && x < 480);
      layStreet(root, Y, streetWorld(ARM_LINES.sea), (_x, z) => z > TAR.z0 && z < ROAD.z0 + AVENUE_DZ + 0.5);
      buildRoundabout(av, at);
      yield;
      // How the avenue runs on toward Montgat before the districts there are up (they lay it over this).
      const on = ground(AVENUE_X0, TAR.x0, ROAD.z + AVENUE_DZ - AVENUE_WIDTH / 2, ROAD.z + AVENUE_DZ + AVENUE_WIDTH / 2, Y - 0.04, avenueAsphalt(), 6);
      on.userData.baked = true;
      root.add(on);
      // Avinguda d'Alfons XIII and Sagarra.
      yield* layRoads(root, { groundY: Y, ground, addBox: k.addBox }, { x0: TAR.x0, x1: EDGE_X, z0: 239, z1: TAR.z1 + 0.5 });
      yield;

      // ---- The square, the garden and the pen ----
      const g = new THREE.Group();
      yield* buildGroves(g, env, k);
      for (const [i, s] of TAR_STRIPS.entries()) addPlanter(g, s.x, (s.z0 + s.z1) / 2, s.z1 - s.z0, s.x1 - s.x0, k, true, 70 + i * 20, 'leaves');
      yield* k.streetTrees(g, TAR_STRIP_TREES, 1700);
      yield* k.planes(g, TAR_PLANES, 1720, true);
      yield* k.streetTrees(g, TAR_STREET_TREES, 1740);
      for (const [x, z, ry] of TAR_BENCHES) k.bench(g, x, z, ry);
      const sand = ground(TAR_PIPICA.x0, TAR_PIPICA.x1, TAR_PIPICA.z0, TAR_PIPICA.z1, Y + 0.008, env.sand, 4);
      root.add(sand);
      buildPen(g, builder, env, k);
      // Works fences over the pavements where the town ends on the Barcelona side; the roads go on between them.
      for (const [z0, z1] of [[212, 217], [235.4, 241], [275, 279.6], [286.4, 289]]) {
        put(g, makeHeras(z1 - z0), TAR.x1, 0, (z0 + z1) / 2, Math.PI / 2);
        k.addBox({ x0: TAR.x1 - 0.2, x1: TAR.x1 + 0.2, z0, z1, top: Y + 9, kind: 'fence' });
      }
      yield;
      addWaySign(g, [
        { title: "Palau d'Esports", sub: 'Pista · Petanca', color: '#8bcb3c' },
        { title: 'Pl. del President Tarradellas', sub: 'Pineda · Pipicà', color: '#ffb020' },
        { title: "Av. d'Alfons XIII", sub: 'Palau · Parc', color: '#1fc9b7' },
      ], TAR_SIGN[0], TAR_SIGN[1], k);
      put(g, makeFingerpost([
        { title: "Palau d'Esports", sub: 'Alfons XIII · Parc', color: '#ffb020', angle: Math.PI / 2 },
        { title: 'Canal i Galeria', sub: 'Sud', color: '#1fc9b7', angle: Math.PI },
      ]), TAR_FINGERPOST[0], 0, TAR_FINGERPOST[1]);
      k.addCircle(TAR_FINGERPOST[0], TAR_FINGERPOST[1], 0.14, Y + 3.4, 'pole', true, true);
      yield* k.lamps(g, TAR_LAMPS);
      evenShadows(g);
      yield* bakeSteps(g, 0, 40);
      // The groves' floors lie flat on the ground: they take shadows and cast none.
      const pads = new THREE.Group();
      addPaths(pads, ground, TAR_PADS);
      shadowed(pads, false, true);
      g.add(pads);
      g.position.y = Y;
      root.add(g);
    },
  });

  // Carrer de Ponent's last stretch, and the houses round its end.
  const upper = makeBlocksDistrict({
    ...env,
    layout: ponent,
    *extra(root) {
      const k = streetKit(grid, Y, env.lampGlass, ponent.id), g = new THREE.Group();
      yield* layRoads(root, { groundY: Y, ground, addBox: k.addBox }, { x0: PONENT_DALT.x0, x1: TAR.x0, z0: 256, z1: ALFONS.z + 6 });
      // Behind the last houses the motorway goes by, and the street along it (c31.ts).
      const { x0, x1 } = ponent.bounds;
      slab(root, x0, x1, () => 336, beside(SIDE.curbA), Y - 0.006, mats.panot, mats.panotTile);
      yield* layC31(root, { ...env, addBox: k.addBox }, x0, x1);
      yield* layC31End(root, env, k, x0, x1);
      yield* k.streetTrees(g, PONENT_DALT_TREES, 1760);
      yield* k.lamps(g, PONENT_DALT_LAMPS);
      evenShadows(g);
      yield* bakeSteps(g, 0, 40);
      g.position.y = Y;
      root.add(g);
    },
  });
  return [square, upper];
}

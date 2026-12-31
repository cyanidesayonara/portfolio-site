/*
  The Montgat end of the promenade: a rock revetment along the foot of the sea wall, lifebuoy
  posts at the ramps and a wayfinding sign where the walk ends. Built with the resident level
  (level.ts), whose districts bake it. Uses its own seeded generator, never the shared one.
*/
import * as THREE from 'three';
import { M, box, cyl, makeBench } from './models';
import { makeShrub } from './foliage';
import { makeStonePine } from './pineTree';
import { rng } from './textures';
import { addPergola, addWaySign, evenShadows, put, type LandmarkCtx } from './civicKit';
import {
  MONTGAT_DECK_BENCHES,
  MONTGAT_DUNE_PLANTERS,
  MONTGAT_LIFEBUOYS,
  MONTGAT_PINES,
  MONTGAT_RIPRAP,
  MONTGAT_RIPRAP_TOP,
  MONTGAT_ROPE_RAIL,
  MONTGAT_SHOWER_SCREENS,
  MONTGAT_SIGN,
  MONTGAT_TAMARISK_PITS,
  MONTGAT_WEST_PERGOLA,
  MONTGAT_WOOD_CURB_SPANS,
} from './montgatLandmarksGeom';

export function buildMontgatExtras(root: THREE.Object3D, ctx: LandmarkCtx & { sandFloor: (z: number) => number }): void {
  const { groundY: Y, addCircle, addBox, sandFloor } = ctx;
  const g = new THREE.Group();
  g.name = 'montgatExtras';
  const r = rng(1907);
  const rockM = [M(0xb8b4aa, 0.95), M(0xa39e94, 0.95), M(0xc9c4b8, 0.95)];
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  for (const p of MONTGAT_RIPRAP) {
    let k = 0;
    for (let x = p.x0 + 0.6; x < p.x1 - 0.3; x += 1.02, k++) {
      for (const [row, z] of [p.z1 - 0.62, p.z0 + 0.62].entries()) {
        const s = (row ? 0.46 : 0.6) + r() * 0.2;
        const rock = new THREE.Mesh(rockGeo, rockM[(k + row) % 3]);
        rock.scale.set(s * 1.15, s * 0.85, s);
        rock.rotation.set(r() * 3, r() * 3, r() * 3);
        // Rounded rocks reach at most 1.15 s from their middle, whichever way they lie.
        const y = Math.min(sandFloor(z) + s * (row ? 0.25 : 0.5), MONTGAT_RIPRAP_TOP - s * 1.15);
        put(g, rock, x + row * 0.5 + (r() - 0.5) * 0.3, y - Y, z + (r() - 0.5) * 0.24);
      }
    }
    addBox({ x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, top: MONTGAT_RIPRAP_TOP, kind: 'rocks' });
  }

  const post = M(0x2b323c, 0.45, 0.55), red = M(0xd4382c, 0.55), white = M(0xf4f1ea, 0.75);
  const timber = M(0x9a7554, 0.85), darkTimber = M(0x7c5a3c, 0.88), sandM = M(0xd7c192, 0.96);
  const curbM = M(0xd8c3a5, 0.85), ropeM = M(0xcab690, 0.92), earthM = M(0x7c6248, 0.96);

  for (const [x, z] of MONTGAT_LIFEBUOYS) {
    put(g, cyl(0.04, 0.045, 1.7, post, 8), x, 0.85, z);
    put(g, box(0.62, 0.74, 0.05, white), x, 1.28, z - 0.05);
    const ring = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 8, 20), red), x, 1.28, z - 0.12);
    ring.rotation.z = 0.4;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4, b = put(g, box(0.1, 0.15, 0.145, white), x + Math.cos(a) * 0.24, 1.28 + Math.sin(a) * 0.24, z - 0.12);
      b.rotation.z = a + Math.PI / 2;
    }
    addCircle(x, z, 0.16, Y + 1.7, 'pole', true, false);
  }

  // ---- Wood strip separator curb along z = -16 (matches promCurb east of -92) ----
  for (const [x0, x1] of MONTGAT_WOOD_CURB_SPANS) {
    const curb = put(g, box(x1 - x0, 0.05, 0.26, curbM), (x0 + x1) / 2, 0.025, -16.02);
    curb.castShadow = false;
  }

  // ---- Wide backless slatted-timber sea-watching deck benches along the wood strip ----
  for (const [bx, bz] of MONTGAT_DECK_BENCHES) {
    for (const dx of [-1.02, 0, 1.02]) put(g, box(0.12, 0.4, 0.56, post), bx + dx, 0.2, bz);
    for (const dz of [-0.22, 0, 0.22]) put(g, box(2.6, 0.06, 0.16, timber), bx, 0.43, bz + dz);
    addBox({ x0: bx - 1.32, x1: bx + 1.32, z0: bz - 0.34, z1: bz + 0.34, top: Y + 0.48, kind: 'bench' });
  }

  // ---- Low weathered-timber post-and-rope coastal overlook rail above the storm rocks ----
  {
    const { x0, x1, z } = MONTGAT_ROPE_RAIL;
    const count = Math.round((x1 - x0) / 2.38);
    const step = (x1 - x0) / count;
    for (let i = 0; i <= count; i++) {
      const px = x0 + i * step;
      put(g, box(0.12, 0.86, 0.12, darkTimber), px, 0.43, z);
      put(g, box(0.15, 0.05, 0.15, timber), px, 0.88, z);
    }
    for (const ry of [0.38, 0.72]) {
      put(g, cyl(0.025, 0.025, x1 - x0, ropeM, 6), (x0 + x1) / 2, ry, z).rotation.z = Math.PI / 2;
    }
    addBox({ x0: x0 - 0.08, x1: x1 + 0.08, z0: z - 0.1, z1: z + 0.1, top: Y + 0.9, kind: 'rail' });
  }

  // ---- Coastal umbrella stone pines & weathered timber tree-pit surrounds at the Montgat end ----
  const addTimberPit = (px: number, pz: number, half: number) => {
    put(g, box(half * 2 - 0.24, 0.02, half * 2 - 0.24, earthM), px, 0.022, pz);
    for (const s of [-1, 1]) {
      put(g, box(half * 2, 0.08, 0.14, darkTimber), px, 0.04, pz + s * (half - 0.07));
      put(g, box(0.14, 0.08, half * 2 - 0.28, darkTimber), px + s * (half - 0.07), 0.04, pz);
    }
  };
  MONTGAT_PINES.forEach(([px, pz, h], i) => {
    const pine = makeStonePine(1940 + i * 29, h);
    put(g, pine.group, px, 0, pz, (i * 1.6) % Math.PI);
    addTimberPit(px, pz, 0.92);
    addCircle(px, pz, pine.radius, Y + 6.5, 'tree', true, true);
  });
  for (const [tx, tz] of MONTGAT_TAMARISK_PITS) addTimberPit(tx, tz, 0.74);

  // ---- Coastal timber shade pergola with wave-watching bench at the Montgat border ----
  addPergola(g, MONTGAT_WEST_PERGOLA, ctx, 2.95);
  {
    const px = (MONTGAT_WEST_PERGOLA.x0 + MONTGAT_WEST_PERGOLA.x1) / 2;
    const pz = MONTGAT_WEST_PERGOLA.z1 - 0.9;
    put(g, makeBench(), px, 0, pz, Math.PI);
    addBox({ x0: px - 0.9, x1: px + 0.9, z0: pz - 0.45, z1: pz + 0.45, top: Y + 0.5, kind: 'bench' });
  }

  // ---- Timber-framed coastal dune & rosemary planters tucked along the wood strip ----
  MONTGAT_DUNE_PLANTERS.forEach(([px, pz], i) => {
    const w = 2.6, d = 1.15;
    put(g, box(w, 0.42, d, darkTimber), px, 0.21, pz);
    put(g, box(w + 0.08, 0.06, d + 0.08, timber), px, 0.43, pz);
    put(g, box(w - 0.2, 0.05, d - 0.2, sandM), px, 0.435, pz);
    for (let k = -1; k <= 1; k++) {
      put(g, makeShrub(1980 + i * 7 + k, 0.36, 0.32, k === 0 ? 'cypress' : 'leaves'), px + k * 0.68, 0.62, pz + (k % 2 ? 0.08 : -0.06), i + k);
    }
    addBox({ x0: px - w / 2 - 0.04, x1: px + w / 2 + 0.04, z0: pz - d / 2 - 0.04, z1: pz + d / 2 + 0.04, top: Y + 0.85, kind: 'planter' });
  });

  // ---- Slatted-timber wind-break L-screens beside the Montgat beach showers ----
  for (const [sx, sz] of MONTGAT_SHOWER_SCREENS) {
    const sy = sandFloor(sz) - Y;
    // West screen arm (x = sx - 1.05, z = sz - 0.7..sz + 0.7) and landward arm (z = sz + 0.72)
    for (const [ax, az] of [[sx - 1.05, sz - 0.68], [sx - 1.05, sz + 0.68], [sx + 0.85, sz + 0.68]] as const) {
      put(g, box(0.09, 1.85, 0.09, darkTimber), ax, sy + 0.92, az);
    }
    for (let h = 0.28; h <= 1.72; h += 0.24) {
      put(g, box(0.05, 0.14, 1.38, timber), sx - 1.05, sy + h, sz);
      put(g, box(1.92, 0.14, 0.05, timber), sx - 0.1, sy + h, sz + 0.68);
    }
    addBox({ x0: sx - 1.12, x1: sx - 0.98, z0: sz - 0.74, z1: sz + 0.74, top: Y + sy + 1.85, kind: 'wall' });
    addBox({ x0: sx - 1.12, x1: sx + 0.92, z0: sz + 0.62, z1: sz + 0.76, top: Y + sy + 1.85, kind: 'wall' });
  }

  addWaySign(g, [
    { title: 'Platja de la Barca Maria', sub: 'Badalona', color: '#1fc9b7' },
    { title: 'Montgat', sub: 'Passeig Marítim', color: '#ffb020' },
  ], MONTGAT_SIGN.x, MONTGAT_SIGN.z, ctx, Math.PI / 2);
  evenShadows(g);
  g.position.y = Y;
  root.add(g);
}

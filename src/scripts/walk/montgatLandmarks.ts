/*
  The Montgat end of the promenade: a rock revetment along the foot of the sea wall, lifebuoy
  posts at the ramps and a wayfinding sign where the walk ends. Built with the resident level
  (level.ts) and baked here. Uses its own seeded generator, never the shared one.
*/
import * as THREE from 'three';
import { bakeStatic } from './bake';
import { M, box, cyl, shadowed } from './models';
import { rng } from './textures';
import { addWaySign, put, type LandmarkCtx } from './civicKit';
import { MONTGAT_LIFEBUOYS, MONTGAT_RIPRAP, MONTGAT_RIPRAP_TOP, MONTGAT_SIGN } from './montgatLandmarksGeom';

export function buildMontgatExtras(root: THREE.Object3D, ctx: LandmarkCtx & { sandFloor: (z: number) => number }): void {
  const { groundY: Y, addCircle, addBox, sandFloor } = ctx;
  const g = new THREE.Group();
  g.name = 'montgatExtras';
  const r = rng(1907);
  const rockM = [M(0xb8b4aa, 0.95, 0, { flatShading: true }), M(0xa39e94, 0.95, 0, { flatShading: true }), M(0xc9c4b8, 0.95, 0, { flatShading: true })];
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
  addWaySign(g, [
    { title: 'Platja de la Barca Maria', sub: 'Badalona', color: '#1fc9b7' },
    { title: 'Montgat', sub: 'Passeig Marítim', color: '#ffb020' },
  ], MONTGAT_SIGN.x, MONTGAT_SIGN.z, ctx, Math.PI / 2);
  shadowed(g, true, true);
  bakeStatic(g, 0, false);
  g.position.y = Y;
  root.add(g);
}
